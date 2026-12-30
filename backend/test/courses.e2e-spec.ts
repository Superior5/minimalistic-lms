import { setupLessonBodyParser } from '../src/content/document/body-parser';
import { mkdtemp, rm, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import type { FileView } from '../src/content/files/files.dto';
import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { DataSource, In } from 'typeorm';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import {
  AcademicTerm,
  AcademicTermStatusAction,
  AcademicTermStatusEvent,
  AcademicYear,
  AcademicYearStatus,
} from '../src/academic/academic.entity';
import {
  Group,
  GroupAcademicYear as GroupState,
  StudentGroupMembership as Membership,
  StudentGroupMembershipStatus,
} from '../src/groups/groups.entity';
import {
  Role,
  StudentProfile,
  TeacherProfile,
  User,
  UserRole,
} from '../src/users/entities';
import { RoleCode } from '../src/users/constants/role-code.enum';
import {
  CourseEnrollment,
  CourseEnrollmentDecisionAction,
  CourseEnrollmentSource,
  CourseEnrollmentStatus,
  CourseEnrollmentStatusEvent,
  CourseEnrollmentManualDecision,
  CourseOfferingStatus,
  CourseStatus,
} from '../src/courses/courses.entity';
import { EnrollmentSyncAction } from '../src/courses/courses.rules';
import {
  LessonCompletion,
  CourseSectionRevision,
} from '../src/content/content.entity';
import type {
  SectionOutline,
  PublicationView,
} from '../src/content/content.dto';
import { checkTestDatabase } from './local-database';

describe('Subjects, courses, offerings and enrollment (e2e)', () => {
  let fileRoot: string;
  const previousRoot = process.env.LMS_FILE_ROOT;
  let app: INestApplication<App>;
  let db: DataSource;
  let http: ReturnType<typeof request>;
  let jwt: JwtService;
  type Actor = { id: string; token: string; email: string };
  let admin: Actor;
  let adminTeacher: Actor;
  let teacherA: Actor;
  let teacherB: Actor;
  let studentA: Actor;
  let studentB: Actor;
  let studentC: Actor;
  let studentD: Actor;
  let studentE: Actor;
  const userIds: string[] = [];
  const yearIds: string[] = [];
  const groupIds: string[] = [];
  const stateIds: string[] = [];
  let year: AcademicYear;
  let otherYear: AcademicYear;
  let closedYear: AcademicYear;
  let termMain: AcademicTerm;
  let termClose: AcademicTerm;
  let closedTerm: AcademicTerm;
  let groupA: GroupState;
  let groupA2: GroupState;
  let groupB: GroupState;
  let groupOther: GroupState;
  let groupEmpty: GroupState;
  let subject1Id: string;
  let subject2Id: string;
  let courseId: string;
  let offeringMainId: string;
  let offering2Id: string;
  let linkAId: string;
  let linkA2Id: string;
  let linkBId: string;

  const auth = (who: Actor) => ({ Authorization: who.token });
  const post = (who: Actor, path: string, body: object = {}) =>
    http.post(path).set(auth(who)).send(body);
  const patch = (who: Actor, path: string, body: object = {}) =>
    http.patch(path).set(auth(who)).send(body);
  const get = (who: Actor, path: string) => http.get(path).set(auth(who));
  const del = (who: Actor, path: string, body?: object) => {
    const req = http.delete(path).set(auth(who));
    return body ? req.send(body) : req;
  };
  const coursePath = (id = courseId) => '/courses/' + id;
  const offeringPath = (id = offeringMainId, course = courseId) =>
    coursePath(course) + '/offerings/' + id;
  const groupsPath = (id = offeringMainId, course = courseId) =>
    offeringPath(id, course) + '/groups';
  const enrollmentsPath = (id = offeringMainId, course = courseId) =>
    offeringPath(id, course) + '/enrollments';
  const email = (label: string) => label + '-' + randomUUID() + '@example.test';
  function bodyOf<T>(res: { body: unknown }): T {
    return res.body as T;
  }

  async function actor(
    roles: RoleCode[],
    profile?: 'teacher' | 'student',
  ): Promise<Actor> {
    const user = await db.manager.save(
      db.manager.create(User, {
        email: email('actor'),
        firstName: 'Test',
        lastName: 'Actor',
        passwordHash: 'disabled',
      }),
    );
    userIds.push(user.id);
    for (const code of roles) {
      const role = await db.manager.findOneByOrFail(Role, { code });
      await db.manager.insert(UserRole, { userId: user.id, roleId: role.id });
    }
    if (profile === 'teacher')
      await db.manager.insert(TeacherProfile, { userId: user.id });
    if (profile === 'student')
      await db.manager.insert(StudentProfile, { userId: user.id });
    return {
      id: user.id,
      email: user.email,
      token: 'Bearer ' + jwt.sign({ sub: user.id, version: 0 }),
    };
  }

  async function makeYear(start: number, status = AcademicYearStatus.PLANNED) {
    const row = await db.manager.save(
      db.manager.create(AcademicYear, {
        name: 'Y-' + randomUUID().slice(0, 12),
        startDate: start + '-09-01',
        endDate: start + 1 + '-08-31',
        status,
      }),
    );
    yearIds.push(row.id);
    return row;
  }
  async function makeTerm(
    academicYear: AcademicYear,
    number: number,
    startDate: string,
    endDate: string,
  ) {
    const row = await db.manager.save(
      db.manager.create(AcademicTerm, {
        academicYearId: academicYear.id,
        number,
        name: 'Term ' + number + '-' + randomUUID().slice(0, 6),
        startDate,
        endDate,
      }),
    );
    return row;
  }
  async function makeState(
    owner: Actor,
    academicYear: AcademicYear,
    members: Actor[],
  ) {
    const group = await db.manager.save(
      db.manager.create(Group, {
        name: 'Group ' + randomUUID().slice(0, 6),
        code: randomUUID().slice(0, 12),
        admissionYear: Number(academicYear.startDate.slice(0, 4)),
        ownerTeacherId: owner.id,
        createdByUserId: owner.id,
      }),
    );
    groupIds.push(group.id);
    const state = await db.manager.save(
      db.manager.create(GroupState, {
        groupId: group.id,
        academicYearId: academicYear.id,
        studyYear: 1,
      }),
    );
    stateIds.push(state.id);
    for (const member of members)
      await db.manager.save(
        db.manager.create(Membership, {
          studentId: member.id,
          groupAcademicYearId: state.id,
          createdByUserId: owner.id,
          joinedAt: new Date(Date.now() - 3600000),
          leftAt: null,
          status: StudentGroupMembershipStatus.ACTIVE,
        }),
      );
    return state;
  }

  beforeAll(async () => {
    checkTestDatabase();
    fileRoot = await mkdtemp(join(tmpdir(), 'hikma-files-'));
    process.env.LMS_FILE_ROOT = fileRoot;
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    setupLessonBodyParser(app);
    await app.init();
    db = app.get(DataSource);
    jwt = app.get(JwtService);
    http = request(app.getHttpServer());
    admin = await actor([RoleCode.ADMIN]);
    adminTeacher = await actor([RoleCode.ADMIN, RoleCode.TEACHER], 'teacher');
    teacherA = await actor([RoleCode.TEACHER], 'teacher');
    teacherB = await actor([RoleCode.TEACHER], 'teacher');
    studentA = await actor([RoleCode.STUDENT], 'student');
    studentB = await actor([RoleCode.STUDENT], 'student');
    studentC = await actor([RoleCode.STUDENT], 'student');
    studentD = await actor([RoleCode.STUDENT], 'student');
    studentE = await actor([RoleCode.STUDENT], 'student');

    const base = 2140 + Math.floor(Math.random() * 40);
    year = await makeYear(base);
    otherYear = await makeYear(base + 1);
    closedYear = await makeYear(base + 2, AcademicYearStatus.CLOSED);
    termMain = await makeTerm(year, 1, base + '-09-01', base + '-12-31');
    termClose = await makeTerm(
      year,
      2,
      base + 1 + '-02-01',
      base + 1 + '-06-30',
    );
    await makeTerm(otherYear, 1, base + 1 + '-09-01', base + 1 + '-12-31');
    closedTerm = await makeTerm(
      closedYear,
      1,
      base + 2 + '-09-01',
      base + 2 + '-12-31',
    );
    groupA = await makeState(teacherA, year, [studentA, studentB]);
    groupA2 = await makeState(teacherA, year, [studentA, studentC]);
    groupB = await makeState(teacherB, year, [studentB]);
    groupOther = await makeState(teacherA, otherYear, [studentC]);
    groupEmpty = await makeState(teacherA, year, []);
  });

  afterAll(async () => {
    if (db) {
      for (const table of [
        'thread_replies',
        'lesson_threads',
        'personal_marks',
        'resource_publications',
        'course_resources',
        'file_versions',
        'library_files',
        'lesson_completions',
        'course_navigation_versions',
        'course_enrollment_manual_decisions',
        'course_enrollment_status_events',
        'course_enrollments',
        'course_offering_groups',
        'section_publications',
        'lesson_document_versions',
        'course_lessons',
        'course_offerings',
        'course_section_revisions',
        'course_sections',
        'courses',
        'subjects',
        'academic_term_status_events',
      ])
        await db.query(`DELETE FROM "${table}"`);
      await db.manager.delete(Membership, {
        studentId: In(userIds),
      });
      await db.manager.delete(GroupState, { id: In(stateIds) });
      await db.manager.delete(Group, { id: In(groupIds) });
      await db.manager.delete(AcademicTerm, {
        academicYearId: In(yearIds),
      });
      await db.manager.delete(AcademicYear, { id: In(yearIds) });
      await db.manager.delete(User, { id: In(userIds) });
    }
    await app?.close();
    if (previousRoot === undefined) delete process.env.LMS_FILE_ROOT;
    else process.env.LMS_FILE_ROOT = previousRoot;
    if (fileRoot) await rm(fileRoot, { recursive: true, force: true });
  });

  it('enforces subject and course roles, code normalization and ownership', async () => {
    await post(teacherA, '/admin/subjects', { name: 'Math' }).expect(403);
    await get(studentA, '/subjects').expect(403);
    const byAdminOnly = await post(admin, '/admin/subjects', {
      name: 'Algebra',
    }).expect(201);
    expect(byAdminOnly.body).toMatchObject({
      name: 'Algebra',
      code: null,
      description: null,
    });
    const s1 = await post(admin, '/admin/subjects', {
      name: '  Математика  ',
      code: ' math-101 ',
      description: '  ',
    }).expect(201);
    expect(s1.body).toMatchObject({
      name: 'Математика',
      code: 'MATH-101',
      description: null,
    });
    subject1Id = (s1.body as { id: string }).id;
    const s2 = await post(admin, '/admin/subjects', {
      name: 'Физика',
    }).expect(201);
    subject2Id = (s2.body as { id: string }).id;
    const duplicate = await post(admin, '/admin/subjects', {
      name: 'Duplicate',
      code: 'math-101',
    }).expect(409);
    expect(duplicate.body).toMatchObject({
      code: 'SUBJECT_CODE_ALREADY_EXISTS',
    });
    await patch(admin, '/admin/subjects/' + subject2Id, {
      code: ' phys-2 ',
    })
      .expect(200)
      .expect((r) => expect(r.body).toMatchObject({ code: 'PHYS-2' }));
    await get(teacherA, '/subjects').expect(200);
    const subjectRead = await get(teacherA, '/subjects/' + subject1Id).expect(
      200,
    );
    expect(bodyOf<{ code: string }>(subjectRead).code).toBe('MATH-101');

    const adminCreate = await post(admin, '/courses', {
      subjectId: subject1Id,
      title: 'Admin only cannot create',
    }).expect(403);
    expect(adminCreate.body).toMatchObject({ code: 'TEACHER_ROLE_REQUIRED' });

    const created = await post(teacherA, '/courses', {
      subjectId: subject1Id,
      title: '  Algorithms  ',
      description: '  course description ',
      coverId: 'cover-1',
      color: 'paper',
    }).expect(201);
    courseId = (created.body as { id: string }).id;
    expect(created.body).toMatchObject({
      subjectId: subject1Id,
      ownerId: teacherA.id,
      createdById: teacherA.id,
      title: 'Algorithms',
      description: 'course description',
      coverId: 'cover-1',
      color: 'paper',
      status: CourseStatus.DRAFT,
      archivedAt: null,
      subject: { id: subject1Id, name: 'Математика', code: 'MATH-101' },
    });
    const adminTeacherCourse = await post(adminTeacher, '/courses', {
      subjectId: subject1Id,
      title: 'Admin teacher course',
    }).expect(201);
    const adminTeacherCourseId = (adminTeacherCourse.body as { id: string }).id;
    expect(adminTeacherCourse.body).toMatchObject({
      ownerId: adminTeacher.id,
      createdById: adminTeacher.id,
    });

    await get(teacherB, coursePath()).expect(404);
    await patch(teacherB, coursePath(), { title: 'Hijack' }).expect(404);
    const ownList = await get(teacherA, '/courses').expect(200);
    expect(
      (ownList.body as { items: Array<{ id: string }> }).items.map(
        (item) => item.id,
      ),
    ).toContain(courseId);
    expect(
      (ownList.body as { items: Array<{ id: string }> }).items.map(
        (item) => item.id,
      ),
    ).not.toContain(adminTeacherCourseId);
    const allList = await get(admin, '/courses?ownerId=' + teacherA.id).expect(
      200,
    );
    expect(
      (allList.body as { items: Array<{ id: string }> }).items.map(
        (item) => item.id,
      ),
    ).toContain(courseId);
    const adminUpdate = await patch(admin, coursePath(), {
      title: 'Algorithms edited by admin',
    }).expect(200);
    expect(adminUpdate.body).toMatchObject({
      title: 'Algorithms edited by admin',
      ownerId: teacherA.id,
    });
    await patch(teacherA, coursePath(), { subjectId: subject2Id })
      .expect(200)
      .expect((r) => expect(r.body).toMatchObject({ subjectId: subject2Id }));
    await patch(teacherA, coursePath(), { subjectId: subject1Id }).expect(200);
  });

  it('scopes draft outlines and preserves revisions during concurrent appends', async () => {
    const path = coursePath() + '/sections';
    await http.get(path).expect(401);
    await get(studentA, path).expect(403);
    await get(teacherB, path).expect(404);
    await post(teacherB, path, { title: 'Private' }).expect(404);
    await post(teacherA, path, { title: '  ' }).expect(400);
    await get(teacherA, path).expect(200, []);
    const first = bodyOf<SectionOutline>(
      await post(teacherA, path, {
        title: ' Intro ',
        description: 'Start',
      }).expect(201),
    );
    const second = bodyOf<SectionOutline>(
      await post(teacherA, path, { title: 'Next' }).expect(201),
    );
    const suffix = '/sections/' + first.id + '/lessons';
    const lessons = coursePath() + suffix;
    await post(teacherA, lessons, { title: 'First', id: randomUUID() }).expect(
      400,
    );
    const other = bodyOf<{ id: string }>(
      await post(teacherA, '/courses', {
        subjectId: subject1Id,
        title: 'Other',
      }).expect(201),
    );
    await post(teacherA, coursePath(other.id) + suffix, {
      title: 'Wrong course',
    }).expect(404);
    await patch(teacherA, coursePath(other.id) + '/archive').expect(200);
    await post(teacherA, coursePath(other.id) + '/sections', {
      title: 'Frozen',
    }).expect(409);
    await Promise.all(
      ['One', 'Two'].map((title) =>
        post(teacherA, lessons, { title }).expect(201),
      ),
    );
    const rows = bodyOf<SectionOutline[]>(await get(admin, path).expect(200));
    expect(rows.map((r) => r.id)).toEqual([first.id, second.id]);
    expect(rows[0]).toMatchObject({ title: 'Intro', description: 'Start' });
    expect(rows[0].lessons.map((l) => l.title).sort()).toEqual(['One', 'Two']);
    const history = await db.manager.find(CourseSectionRevision, {
      where: { sectionId: first.id },
      order: { revision: 'ASC' },
    });
    expect(history.map((r) => r.lessons.length)).toEqual([0, 1, 2]);
    expect(history[0].id).toBe(first.revisionId);
    expect(history[2].id).toBe(rows[0].revisionId);
    expect(history[2].lessons[0]).toEqual(history[1].lessons[0]);
  });

  it('validates offerings, status transitions and course archive guards', async () => {
    await post(teacherA, offeringPath('00000000-0000-4000-8000-000000000000'), {
      academicTermId: termMain.id,
    }).expect(404);
    const badHours = await post(teacherA, coursePath() + '/offerings', {
      academicTermId: termMain.id,
      academicHours: 0,
    }).expect(400);
    expect(bodyOf<{ message: unknown }>(badHours).message).toBeDefined();
    const badCredits = await post(teacherA, coursePath() + '/offerings', {
      academicTermId: termMain.id,
      credits: 100.01,
    }).expect(400);
    expect(badCredits.body).toBeDefined();
    const duplicateTypes = await post(teacherA, coursePath() + '/offerings', {
      academicTermId: termMain.id,
      assessmentTypes: ['EXAM', 'EXAM'],
    }).expect(400);
    expect(duplicateTypes.body).toBeDefined();

    const created = await post(teacherA, coursePath() + '/offerings', {
      academicTermId: termMain.id,
      title: '  Поток 1  ',
      code: ' stream-1 ',
      academicHours: 72,
      credits: 2.5,
      assessmentTypes: ['EXAM', 'COURSE_WORK'],
    }).expect(201);
    offeringMainId = (created.body as { id: string }).id;
    expect(created.body).toMatchObject({
      courseId,
      academicTermId: termMain.id,
      title: 'Поток 1',
      code: 'STREAM-1',
      academicHours: 72,
      credits: 2.5,
      assessmentTypes: ['EXAM', 'COURSE_WORK'],
      status: CourseOfferingStatus.DRAFT,
      archivedAt: null,
      academicTerm: {
        id: termMain.id,
        academicYearId: year.id,
        closedAt: null,
      },
    });
    const duplicate = await post(teacherA, coursePath() + '/offerings', {
      academicTermId: termMain.id,
      code: 'stream-1',
    }).expect(409);
    expect(duplicate.body).toMatchObject({
      code: 'COURSE_OFFERING_CODE_ALREADY_EXISTS',
    });
    const blankCode = await post(teacherA, coursePath() + '/offerings', {
      academicTermId: termMain.id,
      code: '   ',
    }).expect(201);
    offering2Id = (blankCode.body as { id: string }).id;
    expect(blankCode.body).toMatchObject({ code: null, assessmentTypes: [] });

    const subjectLocked = await patch(teacherA, coursePath(), {
      subjectId: subject2Id,
    }).expect(409);
    expect(subjectLocked.body).toMatchObject({
      code: 'COURSE_SUBJECT_LOCKED',
    });
    const archiveBlocked = await patch(
      teacherA,
      coursePath() + '/archive',
    ).expect(409);
    expect(archiveBlocked.body).toMatchObject({
      code: 'COURSE_HAS_OFFERINGS',
    });
    expect(
      (archiveBlocked.body as { blockingOfferings: unknown[] })
        .blockingOfferings,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: offeringMainId, status: 'DRAFT' }),
      ]),
    );

    const activateInDraftCourse = await patch(
      teacherA,
      offeringPath() + '/activate',
    ).expect(409);
    expect(activateInDraftCourse.body).toMatchObject({
      code: 'COURSE_NOT_ACTIVE',
    });
    await patch(teacherA, coursePath() + '/activate').expect(200);
    const repeatedActivate = await patch(
      teacherA,
      coursePath() + '/activate',
    ).expect(200);
    expect(bodyOf<{ status: string }>(repeatedActivate).status).toBe('ACTIVE');
    await patch(teacherA, offeringPath() + '/activate').expect(200);
    const archiveActive = await patch(
      teacherA,
      offeringPath() + '/archive',
    ).expect(409);
    expect(archiveActive.body).toMatchObject({
      code: 'INVALID_COURSE_OFFERING_STATUS_TRANSITION',
    });
    const completed = await patch(
      teacherA,
      offeringPath() + '/complete',
    ).expect(200);
    expect(bodyOf<{ status: string }>(completed).status).toBe('COMPLETED');
    const reopened = await patch(teacherA, offeringPath() + '/reopen').expect(
      200,
    );
    expect(bodyOf<{ status: string }>(reopened).status).toBe('ACTIVE');
    await patch(teacherA, offeringPath() + '/complete').expect(200);
    const archived = await patch(teacherA, offeringPath() + '/archive').expect(
      200,
    );
    expect(bodyOf<{ status: string }>(archived).status).toBe('ARCHIVED');
    const terminal = await patch(teacherA, offeringPath() + '/reopen').expect(
      409,
    );
    expect(terminal.body).toMatchObject({
      code: 'INVALID_COURSE_OFFERING_STATUS_TRANSITION',
    });
    const archiveOther = await patch(
      teacherA,
      offeringPath(offering2Id) + '/archive',
    ).expect(200);
    expect(archiveOther.body).toMatchObject({ status: 'ARCHIVED' });
    expect(
      bodyOf<{ archivedAt: string | null }>(archiveOther).archivedAt,
    ).not.toBeNull();
    const archivedCourse = await patch(
      teacherA,
      coursePath() + '/archive',
    ).expect(200);
    expect(archivedCourse.body).toMatchObject({ status: 'ARCHIVED' });
    expect(
      bodyOf<{ archivedAt: string | null }>(archivedCourse).archivedAt,
    ).not.toBeNull();
    const editArchived = await patch(teacherA, coursePath(), {
      title: 'No',
    }).expect(409);
    expect(editArchived.body).toMatchObject({ code: 'COURSE_ARCHIVED' });
    await patch(teacherA, coursePath() + '/restore')
      .expect(200)
      .expect((r) => expect(r.body).toMatchObject({ status: 'DRAFT' }));
    await patch(teacherA, coursePath() + '/activate').expect(200);
    const mainAgain = await post(teacherA, coursePath() + '/offerings', {
      academicTermId: termMain.id,
      title: 'Main offering',
      code: 'MAIN',
    }).expect(201);
    offeringMainId = (mainAgain.body as { id: string }).id;
    await patch(teacherA, offeringPath() + '/activate').expect(200);
  });

  it('serializes draft edits and pins published document versions per offering', async () => {
    const sections = coursePath() + '/sections';
    const initial = bodyOf<SectionOutline>(
      await post(teacherA, sections, { title: 'Draft' }).expect(201),
    );
    const path = sections + '/' + initial.id;
    const history = path + '/publications';
    const lessons = path + '/lessons';
    await post(teacherA, lessons, { title: 'One' }).expect(201);
    const draft = bodyOf<SectionOutline>(
      await post(teacherA, lessons, { title: 'Two' }).expect(201),
    );
    const [one, two] = draft.lessons.map((l) => l.id);
    const lesson = lessons + '/' + one;
    await get(teacherB, lesson).expect(404);
    await get(studentA, lesson).expect(403);
    expect((await get(admin, lesson).expect(200)).body).toMatchObject({
      document: { schemaVersion: 1, blocks: [] },
    });
    const base = { expectedRevisionId: draft.revisionId };
    for (const lessonOrder of [[one], [one, one], [one, randomUUID()]])
      await patch(teacherA, path, { ...base, lessonOrder }).expect(400);
    const race = await Promise.all(
      ['A', 'B'].map((title) =>
        patch(teacherA, path, { ...base, title, lessonOrder: [two, one] }),
      ),
    );
    expect(race.map((r) => r.status).sort()).toEqual([200, 409]);
    const current = bodyOf<SectionOutline>(race.find((r) => r.status === 200)!);
    expect(current.lessons.map((l) => l.id)).toEqual([two, one]);
    const block = {
      id: randomUUID(),
      type: 'code',
      language: 'go',
      text: '  x := 1\n',
    };
    const document = { schemaVersion: 1, blocks: [block] };
    const save = {
      expectedRevisionId: current.revisionId,
      title: 'Code',
      document,
    };
    for (const bad of [
      { ...document, schemaVersion: 2 },
      { blocks: [block] },
      ...[
        [block, block],
        [null],
        [[block]],
        [{ ...block, html: 'raw' }],
        [{ ...block, id: 'bad' }],
        [{ ...block, type: 'script' }],
      ].map((blocks) => ({ schemaVersion: 1, blocks })),
    ]) {
      await patch(teacherA, lesson, { ...save, document: bad }).expect(400);
    }
    const saved = bodyOf<SectionOutline>(
      await patch(teacherA, lesson, save).expect(200),
    );
    expect(saved.lessons[1]).toEqual({ id: one, title: 'Code' });
    await patch(teacherA, lesson, save).expect(409);
    await patch(teacherA, lesson, {
      ...save,
      expectedRevisionId: saved.revisionId,
    }).expect(200, saved);
    await get(teacherA, history).expect(200, []);
    const preview = path + '/revisions/' + saved.revisionId;
    await get(teacherA, preview + '/lessons/' + one).expect(404);
    const second = bodyOf<{ id: string }>(
      await post(teacherA, coursePath() + '/offerings', {
        academicTermId: termMain.id,
      }).expect(201),
    );
    const publish = {
      revisionId: saved.revisionId,
      offeringIds: [offeringMainId, second.id],
    };
    await post(teacherB, history, publish).expect(404);
    await post(studentA, history, publish).expect(403);
    await post(admin, history, {
      ...publish,
      offeringIds: [offeringMainId, offering2Id],
    }).expect(409);
    await post(admin, history, {
      ...publish,
      offeringIds: [offeringMainId, randomUUID()],
    }).expect(404);
    await get(admin, history).expect(200, []);
    await post(teacherA, history, publish).expect(201);
    const edited = bodyOf<SectionOutline>(
      await patch(teacherA, lesson, {
        expectedRevisionId: saved.revisionId,
        document: { schemaVersion: 1, blocks: [{ ...block, text: 'new' }] },
      }).expect(200),
    );
    await post(admin, history, {
      revisionId: edited.revisionId,
      offeringIds: [offeringMainId],
    }).expect(201);
    const removed = bodyOf<SectionOutline>(
      await post(teacherA, lesson + '/remove', {
        expectedRevisionId: edited.revisionId,
      }).expect(201),
    );
    expect(removed.lessons.map((l) => l.id)).toEqual([two]);
    await get(teacherA, lesson).expect(404);
    expect(
      (await get(admin, preview + '/lessons/' + one).expect(200)).body,
    ).toMatchObject({ document });
    const restore = { expectedRevisionId: removed.revisionId, confirm: true };
    await post(teacherA, preview + '/restore', {
      ...restore,
      confirm: false,
    }).expect(400);
    const restored = bodyOf<SectionOutline>(
      await post(teacherA, preview + '/restore', restore).expect(201),
    );
    expect(restored.revisionId).not.toBe(saved.revisionId);
    expect(restored.lessons).toEqual(saved.lessons);
    expect((await get(admin, lesson).expect(200)).body).toMatchObject({
      document,
    });
    const events = bodyOf<PublicationView[]>(
      await get(admin, history).expect(200),
    );
    expect(events).toHaveLength(3);
    expect(events[0]).toMatchObject({
      publisherId: admin.id,
      authorId: teacherA.id,
      section: edited,
    });
    expect(events.find((e) => e.offeringId === second.id)?.section).toEqual(
      saved,
    );
    await patch(teacherA, offeringPath(second.id) + '/archive').expect(200);
  });

  it('assigns owned groups, auto-enrolls without duplicates and enforces history-aware links', async () => {
    await post(teacherA, groupsPath(), {
      groupAcademicYearId: groupA.id,
    })
      .expect(201)
      .expect((r) =>
        expect(r.body).toMatchObject({
          groupAcademicYearId: groupA.id,
          groupId: groupA.groupId,
          enrolledCount: 2,
          endedAt: null,
          assignedByUserId: teacherA.id,
        }),
      );
    linkAId = bodyOf<Array<{ id: string }>>(
      await get(teacherA, groupsPath()).expect(200),
    )[0].id;
    const duplicate = await post(teacherA, groupsPath(), {
      groupAcademicYearId: groupA.id,
    }).expect(409);
    expect(duplicate.body).toMatchObject({
      code: 'COURSE_OFFERING_GROUP_ALREADY_ACTIVE',
    });
    const foreignGroup = await post(teacherA, groupsPath(), {
      groupAcademicYearId: groupB.id,
    }).expect(404);
    expect(foreignGroup.body).toMatchObject({ code: 'GROUP_NOT_FOUND' });
    const adminForeign = await post(adminTeacher, groupsPath(), {
      groupAcademicYearId: groupB.id,
    }).expect(201);
    expect(adminForeign.body).toMatchObject({
      groupAcademicYearId: groupB.id,
      enrolledCount: 0,
    });
    linkBId = (adminForeign.body as { id: string }).id;
    const mismatch = await post(teacherA, groupsPath(), {
      groupAcademicYearId: groupOther.id,
    }).expect(409);
    expect(mismatch.body).toMatchObject({
      code: 'GROUP_ACADEMIC_YEAR_MISMATCH',
    });
    const secondOwn = await post(teacherA, groupsPath(), {
      groupAcademicYearId: groupA2.id,
    }).expect(201);
    expect(secondOwn.body).toMatchObject({ enrolledCount: 1 });
    linkA2Id = (secondOwn.body as { id: string }).id;

    const enrollments = await get(teacherA, enrollmentsPath()).expect(200);
    expect(enrollments.body).toMatchObject({ total: 3 });
    const ids = (
      enrollments.body as { items: Array<{ student: { id: string } }> }
    ).items.map((item) => item.student.id);
    expect(ids).toEqual(
      expect.arrayContaining([studentA.id, studentB.id, studentC.id]),
    );
    expect(new Set(ids).size).toBe(3);
    const events = await db.manager.find(CourseEnrollmentStatusEvent, {
      where: { source: CourseEnrollmentSource.GROUP_ASSIGNMENT },
    });
    expect(events.length).toBeGreaterThanOrEqual(3);
    expect(events[0]).toMatchObject({
      fromStatus: null,
      toStatus: CourseEnrollmentStatus.ACTIVE,
      source: CourseEnrollmentSource.GROUP_ASSIGNMENT,
      actorUserId: teacherA.id,
    });
    expect(events[0].reason).toContain('Assigned to group');
    const hasHistory = await del(teacherA, groupsPath() + '/' + linkAId).expect(
      409,
    );
    expect(hasHistory.body).toMatchObject({
      code: 'COURSE_OFFERING_GROUP_HAS_HISTORY',
    });
    const ended = await patch(teacherA, groupsPath() + '/' + linkAId + '/end', {
      reason: '  group rotation ',
    }).expect(200);
    expect(ended.body).toMatchObject({
      id: linkAId,
      endedByUserId: teacherA.id,
      endReason: 'group rotation',
    });
    expect(bodyOf<{ endedAt: string | null }>(ended).endedAt).not.toBeNull();
    // End link does not mutate enrollments by itself.
    const afterEnd = await get(teacherA, enrollmentsPath()).expect(200);
    expect(afterEnd.body).toMatchObject({ total: 3 });

    const empty = await post(teacherA, groupsPath(), {
      groupAcademicYearId: groupEmpty.id,
    }).expect(201);
    expect(empty.body).toMatchObject({ enrolledCount: 0 });
    const emptyLinkId = (empty.body as { id: string }).id;
    await del(teacherA, groupsPath() + '/' + emptyLinkId)
      .expect(200)
      .expect((r) =>
        expect(r.body).toMatchObject({ id: emptyLinkId, deleted: true }),
      );
    await get(teacherA, groupsPath()).expect(200);
    expect(linkA2Id).toBeDefined();
    expect(linkBId).toBeDefined();
  });

  it('computes enrollment diff, protects manual decisions, syncs transactionally and records history', async () => {
    // Add a new active member to assigned groupA. Recreate an active link for groupA first.
    const reassignA = await post(teacherA, groupsPath(), {
      groupAcademicYearId: groupA.id,
    }).expect(201);
    linkAId = (reassignA.body as { id: string }).id;
    await db.manager.save(
      db.manager.create(Membership, {
        studentId: studentD.id,
        groupAcademicYearId: groupA.id,
        createdByUserId: teacherA.id,
        joinedAt: new Date(Date.now() - 1800000),
        leftAt: null,
        status: StudentGroupMembershipStatus.ACTIVE,
      }),
    );
    // Close C's only group membership; B still has groupB as another ground.
    await db.query(
      `UPDATE student_group_memberships SET left_at = now(), status = 'COMPLETED' WHERE student_id = $1 AND group_academic_year_id = $2 AND left_at IS NULL`,
      [studentB.id, groupA.id],
    );
    await db.query(
      `UPDATE student_group_memberships SET left_at = now(), status = 'COMPLETED' WHERE student_id = $1 AND group_academic_year_id = $2 AND left_at IS NULL`,
      [studentC.id, groupA2.id],
    );

    const diff = await get(
      teacherA,
      offeringPath() + '/enrollment-diff',
    ).expect(200);
    const diffItems = (
      diff.body as {
        items: Array<{
          student: { id: string };
          proposedAction: string;
          grounds: Array<{ groupCode: string }>;
          manualOverride: string | null;
        }>;
      }
    ).items;
    const find = (id: string) =>
      diffItems.find((item) => item.student.id === id);
    expect(find(studentD.id)).toMatchObject({
      proposedAction: 'ADD',
      currentStatus: null,
      manualOverride: null,
    });
    expect(find(studentB.id)).toMatchObject({ proposedAction: 'NONE' });
    expect(find(studentC.id)).toMatchObject({ proposedAction: 'REMOVE' });
    const groupBRow = await db.manager.findOneByOrFail(Group, {
      id: groupB.groupId,
    });
    expect(
      find(studentB.id)?.grounds.some(
        (ground) => ground.groupCode === groupBRow.code,
      ),
    ).toBe(true);

    const wrong = await post(teacherA, offeringPath() + '/enrollment-sync', {
      confirm: true,
      items: [{ studentId: studentD.id, action: EnrollmentSyncAction.REMOVE }],
    }).expect(409);
    expect(wrong.body).toMatchObject({ code: 'ENROLLMENT_SYNC_CONFLICT' });
    expect((wrong.body as { conflicts: unknown[] }).conflicts).toHaveLength(1);
    expect(
      await db.manager.existsBy(CourseEnrollment, { studentId: studentD.id }),
    ).toBe(false);

    const applied = await post(teacherA, offeringPath() + '/enrollment-sync', {
      confirm: true,
      reason: '  first sync  ',
      items: [
        { studentId: studentD.id, action: EnrollmentSyncAction.ADD },
        { studentId: studentC.id, action: EnrollmentSyncAction.REMOVE },
      ],
    }).expect(201);
    expect(applied.body).toMatchObject({
      offeringId: offeringMainId,
      applied: 2,
    });
    expect(
      (applied.body as { items: Array<{ status: string }> }).items.map(
        (item) => item.status,
      ),
    ).toEqual(expect.arrayContaining(['ACTIVE', 'WITHDRAWN']));

    const list = await get(teacherA, enrollmentsPath()).expect(200);
    const byStudent = new Map(
      (
        list.body as {
          items: Array<{ student: { id: string }; id: string; status: string }>;
        }
      ).items.map((item) => [item.student.id, item]),
    );
    expect(byStudent.get(studentD.id)).toMatchObject({ status: 'ACTIVE' });
    expect(byStudent.get(studentC.id)).toMatchObject({ status: 'WITHDRAWN' });
    const dEnrollment = byStudent.get(studentD.id)!;
    const cEnrollment = byStudent.get(studentC.id)!;
    const cHistory = await db.manager.find(CourseEnrollmentStatusEvent, {
      where: { courseEnrollmentId: cEnrollment.id },
      order: { occurredAt: 'ASC', createdAt: 'ASC' },
    });
    expect(cHistory.map((row) => row.toStatus)).toEqual(
      expect.arrayContaining([
        CourseEnrollmentStatus.ACTIVE,
        CourseEnrollmentStatus.WITHDRAWN,
      ]),
    );
    expect(
      cHistory.some(
        (row) => row.source === CourseEnrollmentSource.ENROLLMENT_SYNC,
      ),
    ).toBe(true);

    // Manual INCLUDE protects an active enrollment with no group ground.
    const manualActive = await patch(
      teacherA,
      enrollmentsPath() + '/' + cEnrollment.id + '/status',
      { status: 'ACTIVE', reason: '  reinstated manually ' },
    ).expect(200);
    expect(manualActive.body).toMatchObject({
      status: 'ACTIVE',
      manualOverride: 'INCLUDE',
    });
    const protectedDiff = await get(
      teacherA,
      offeringPath() + '/enrollment-diff',
    ).expect(200);
    const protectedC = (
      protectedDiff.body as {
        items: Array<{
          student: { id: string };
          proposedAction: string;
          manualOverride: string | null;
        }>;
      }
    ).items.find((item) => item.student.id === studentC.id);
    expect(protectedC).toMatchObject({
      proposedAction: 'NONE',
      manualOverride: 'INCLUDE',
    });

    const cleared = await del(
      teacherA,
      enrollmentsPath() + '/' + cEnrollment.id + '/override',
      { reason: 'return to sync' },
    ).expect(200);
    expect(cleared.body).toMatchObject({ manualOverride: null });
    const afterClear = await get(
      teacherA,
      offeringPath() + '/enrollment-diff',
    ).expect(200);
    expect(
      (
        afterClear.body as {
          items: Array<{ student: { id: string }; proposedAction: string }>;
        }
      ).items.find((item) => item.student.id === studentC.id),
    ).toMatchObject({ proposedAction: 'REMOVE' });

    // Manual EXCLUDE blocks reactivation even while group ground exists.
    const manualWithdraw = await patch(
      teacherA,
      enrollmentsPath() + '/' + dEnrollment.id + '/status',
      { status: 'WITHDRAWN', reason: 'teacher decision' },
    ).expect(200);
    expect(manualWithdraw.body).toMatchObject({
      status: 'WITHDRAWN',
      manualOverride: 'EXCLUDE',
    });
    const excludedDiff = await get(
      teacherA,
      offeringPath() + '/enrollment-diff',
    ).expect(200);
    expect(
      (
        excludedDiff.body as {
          items: Array<{ student: { id: string }; proposedAction: string }>;
        }
      ).items.find((item) => item.student.id === studentD.id),
    ).toMatchObject({ proposedAction: 'NONE' });
    const blockedAdd = await post(
      teacherA,
      offeringPath() + '/enrollment-sync',
      {
        confirm: true,
        items: [{ studentId: studentD.id, action: EnrollmentSyncAction.ADD }],
      },
    ).expect(409);
    expect(blockedAdd.body).toMatchObject({ code: 'ENROLLMENT_SYNC_CONFLICT' });
    await del(
      teacherA,
      enrollmentsPath() + '/' + dEnrollment.id + '/override',
      { reason: 'sync again' },
    ).expect(200);
    const dDiff = await get(
      teacherA,
      offeringPath() + '/enrollment-diff',
    ).expect(200);
    expect(
      (
        dDiff.body as {
          items: Array<{ student: { id: string }; proposedAction: string }>;
        }
      ).items.find((item) => item.student.id === studentD.id),
    ).toMatchObject({ proposedAction: 'ADD' });
    await post(teacherA, offeringPath() + '/enrollment-sync', {
      confirm: true,
      items: [{ studentId: studentD.id, action: EnrollmentSyncAction.ADD }],
    }).expect(201);

    // Manual add for an ungrouped student and invalid manual transition.
    const manualE = await post(teacherA, enrollmentsPath(), {
      studentId: studentE.id,
      reason: 'visiting student',
    }).expect(201);
    expect(manualE.body).toMatchObject({
      status: 'ACTIVE',
      manualOverride: 'INCLUDE',
    });
    const eId = (manualE.body as { id: string }).id;
    await patch(teacherA, enrollmentsPath() + '/' + eId + '/status', {
      status: 'WITHDRAWN',
      reason: 'left',
    }).expect(200);
    const invalidTransition = await patch(
      teacherA,
      enrollmentsPath() + '/' + eId + '/status',
      { status: 'COMPLETED', reason: 'invalid' },
    ).expect(409);
    expect(invalidTransition.body).toMatchObject({
      code: 'INVALID_COURSE_ENROLLMENT_STATUS_TRANSITION',
    });
    await patch(teacherA, enrollmentsPath() + '/' + eId + '/status', {
      status: 'ACTIVE',
      reason: 'returned',
    }).expect(200);
    const eHistory = await db.manager.find(CourseEnrollmentStatusEvent, {
      where: { courseEnrollmentId: eId },
    });
    expect(eHistory.length).toBeGreaterThanOrEqual(3);
    expect(
      await db.manager.existsBy(CourseEnrollmentManualDecision, {
        courseEnrollmentId: eId,
        action: CourseEnrollmentDecisionAction.INCLUDE,
      }),
    ).toBe(true);

    const directory = await get(teacherA, '/courses').expect(200);
    const listed = bodyOf<{
      items: {
        id: string;
        ownerName: string;
        openOfferings: { id: string; students: number }[];
      }[];
    }>(directory).items.find((item) => item.id === courseId);
    expect(listed?.ownerName).toBeTruthy();
    expect(
      listed?.openOfferings.find((flow) => flow.id === offeringMainId)
        ?.students,
    ).toBeGreaterThanOrEqual(1);
    const periods = await Promise.all(
      ['current', 'upcoming', 'archive'].map((period) =>
        get(studentA, '/student/courses?period=' + period).expect(200),
      ),
    );
    await get(studentA, '/student/courses?period=bad').expect(400);
    const studentCourses = await get(studentA, '/student/courses').expect(200);
    expect(
      bodyOf<{ items: Array<{ offeringId: string }> }>(studentCourses).items
        .length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      bodyOf<{ items: Array<{ offeringId: string }> }>(
        studentCourses,
      ).items.map((item) => item.offeringId),
    ).toContain(offeringMainId);
    expect(
      periods.reduce(
        (sum, page) => sum + bodyOf<{ total: number }>(page).total,
        0,
      ),
    ).toBe(bodyOf<{ total: number }>(studentCourses).total);
    await get(teacherA, '/student/courses').expect(403);
    const forbiddenStudent = await get(studentB, '/student/courses').expect(
      200,
    );
    expect(
      (forbiddenStudent.body as { items: Array<{ course: { title: string } }> })
        .items.length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('closes and reopens terms with audit, blockers and closed-period guards', async () => {
    const offering = await post(teacherA, coursePath() + '/offerings', {
      academicTermId: termClose.id,
      title: 'Close term offering',
      code: 'CLOSE-1',
    }).expect(201);
    const closeOfferingId = (offering.body as { id: string }).id;
    await patch(teacherA, offeringPath(closeOfferingId) + '/activate').expect(
      200,
    );
    const blocked = await patch(
      admin,
      '/admin/academic-terms/' + termClose.id + '/close',
      {},
    ).expect(409);
    expect(blocked.body).toMatchObject({
      code: 'ACADEMIC_TERM_HAS_OFFERINGS',
    });
    expect(
      (blocked.body as { blockingOfferings: unknown[] }).blockingOfferings,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: closeOfferingId,
          courseId,
          status: 'ACTIVE',
        }),
      ]),
    );
    await post(teacherA, offeringPath(closeOfferingId) + '/groups', {
      groupAcademicYearId: groupA.id,
    }).expect(201);
    await patch(teacherA, offeringPath(closeOfferingId) + '/complete').expect(
      200,
    );
    await patch(
      teacherA,
      '/admin/academic-terms/' + termClose.id + '/close',
      {},
    ).expect(403);
    const closed = await patch(
      admin,
      '/admin/academic-terms/' + termClose.id + '/close',
      { reason: 'term finished' },
    ).expect(200);
    expect(closed.body).toMatchObject({ closedById: admin.id });
    const section = bodyOf<SectionOutline>(
      await post(teacherA, coursePath() + '/sections', {
        title: 'Still editable',
      }).expect(201),
    );
    const publications =
      coursePath() + '/sections/' + section.id + '/publications';
    const refused = await post(teacherA, publications, {
      revisionId: section.revisionId,
      offeringIds: [offeringMainId, closeOfferingId],
    }).expect(409);
    expect(refused.body).toMatchObject({ code: 'ACADEMIC_TERM_CLOSED' });
    await get(admin, publications).expect(200, []);
    const closedAtValue = bodyOf<{ closedAt: string | null }>(closed).closedAt;
    expect(closedAtValue).not.toBeNull();
    const closedAt = new Date(closedAtValue!);
    const events = await db.manager.find(AcademicTermStatusEvent, {
      where: { academicTermId: termClose.id },
      order: { occurredAt: 'ASC', createdAt: 'ASC' },
    });
    expect(events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          action: AcademicTermStatusAction.CLOSED,
          actorUserId: admin.id,
          occurredAt: closedAt,
          reason: 'term finished',
        }),
      ]),
    );
    const editTerm = await patch(
      admin,
      '/admin/academic-terms/' + termClose.id,
      { name: 'Changed' },
    ).expect(409);
    expect(editTerm.body).toMatchObject({ code: 'ACADEMIC_TERM_CLOSED' });
    const createClosed = await post(teacherA, coursePath() + '/offerings', {
      academicTermId: termClose.id,
    }).expect(409);
    expect(createClosed.body).toMatchObject({ code: 'ACADEMIC_TERM_CLOSED' });
    const editOffering = await patch(teacherA, offeringPath(closeOfferingId), {
      title: 'Changed',
    }).expect(409);
    expect(editOffering.body).toMatchObject({ code: 'ACADEMIC_TERM_CLOSED' });

    const closeEnrollments = await get(
      teacherA,
      enrollmentsPath(closeOfferingId),
    ).expect(200);
    const closeEnrollment = (
      closeEnrollments.body as { items: Array<{ id: string }> }
    ).items[0];
    expect(closeEnrollment).toBeDefined();
    const changeClosed = await patch(
      teacherA,
      enrollmentsPath(closeOfferingId) + '/' + closeEnrollment.id + '/status',
      { status: 'COMPLETED', reason: 'closed' },
    ).expect(409);
    expect(changeClosed.body).toMatchObject({ code: 'ACADEMIC_TERM_CLOSED' });
    const syncClosed = await post(
      teacherA,
      offeringPath(closeOfferingId) + '/enrollment-sync',
      {
        confirm: true,
        items: [
          { studentId: studentA.id, action: EnrollmentSyncAction.REMOVE },
        ],
      },
    ).expect(409);
    expect(syncClosed.body).toMatchObject({ code: 'ACADEMIC_TERM_CLOSED' });
    const closeOfferingGroups = bodyOf<Array<{ id: string }>>(
      await get(teacherA, groupsPath(closeOfferingId)).expect(200),
    );
    const endClosed = await patch(
      teacherA,
      groupsPath(closeOfferingId) + '/' + closeOfferingGroups[0].id + '/end',
    ).expect(409);
    expect(endClosed.body).toMatchObject({ code: 'ACADEMIC_TERM_CLOSED' });

    const reopenNoReason = await patch(
      admin,
      '/admin/academic-terms/' + termClose.id + '/reopen',
      {},
    ).expect(400);
    expect(reopenNoReason.body).toBeDefined();
    await patch(teacherA, '/admin/academic-terms/' + termClose.id + '/reopen', {
      reason: 'no',
    }).expect(403);
    const reopened = await patch(
      admin,
      '/admin/academic-terms/' + termClose.id + '/reopen',
      { reason: '  correction  ' },
    ).expect(200);
    expect(reopened.body).toMatchObject({
      closedAt: null,
      closedById: null,
    });
    const audit = await db.manager.findOneByOrFail(AcademicTermStatusEvent, {
      academicTermId: termClose.id,
      action: AcademicTermStatusAction.REOPENED,
    });
    expect(audit).toMatchObject({
      actorUserId: admin.id,
      reason: 'correction',
    });
    // Everything is mutable again in the reopened period.
    await patch(teacherA, offeringPath(closeOfferingId), {
      title: 'Reopened title',
    }).expect(200);

    await patch(admin, '/admin/academic-terms/' + closedTerm.id + '/close', {
      reason: 'year closed',
    })
      .expect(409)
      .expect((r) =>
        expect(r.body).toMatchObject({ code: 'ACADEMIC_YEAR_CLOSED' }),
      );
    const closedYearOffer = await post(teacherA, coursePath() + '/offerings', {
      academicTermId: closedTerm.id,
    }).expect(409);
    expect(closedYearOffer.body).toMatchObject({
      code: 'ACADEMIC_YEAR_CLOSED',
    });
  });
  it('delivers only selected publications, serializes completion and retains an archive snapshot', async () => {
    const base = coursePath();
    const navigation = base + '/navigation';
    const defaults = { sequential: true, numbering: false };
    await get(teacherA, navigation).expect(200, defaults);
    await patch(studentA, navigation, defaults).expect(403);
    await patch(teacherB, navigation, defaults).expect(404);
    const offering = bodyOf<{ id: string }>(
      await post(teacherA, base + '/offerings', {
        academicTermId: termMain.id,
      }).expect(201),
    );
    const flow = offeringPath(offering.id);
    const archive = flow + '/archive-access';
    const unlimited = { archiveEndsWithOffering: false, archiveUntil: null };
    await get(admin, archive).expect(200, unlimited);
    const enroll = async (student: Actor) =>
      bodyOf<{ id: string }>(
        await post(teacherA, flow + '/enrollments', {
          studentId: student.id,
          reason: 'Delivery test',
        }).expect(201),
      ).id;
    const a = await enroll(studentA);
    const b = await enroll(studentB);
    const root = '/student/enrollments/' + a;
    const outline = root + '/outline';
    const other = '/student/enrollments/' + b + '/outline';
    const sections = base + '/sections';
    const section = bodyOf<SectionOutline>(
      await post(teacherA, sections, { title: 'Delivery' }).expect(201),
    );
    const draft = sections + '/' + section.id;
    const append = async (title: string) =>
      bodyOf<SectionOutline>(
        await post(teacherA, draft + '/lessons', { title }).expect(201),
      );
    await append('First');
    await append('Scheduled');
    const row = await append('Private');
    const [one, two, three] = row.lessons.map((l) => l.id);
    const document = {
      schemaVersion: 1,
      blocks: [{ id: randomUUID(), type: 'paragraph', text: 'Published text' }],
    };
    const saved = bodyOf<SectionOutline>(
      await patch(teacherA, draft + '/lessons/' + one, {
        expectedRevisionId: row.revisionId,
        document,
      }).expect(200),
    );
    const publish = {
      offeringIds: [offering.id],
      revisionId: saved.revisionId,
    };
    const path = draft + '/publications';
    const now = { lessonId: one };
    const later = { lessonId: two, opensAt: '2300-01-01T10:00:00Z' };
    for (const releases of [
      [now, now],
      [{ lessonId: randomUUID() }],
      [{ ...later, opensAt: '2030-01-01' }],
      [null],
    ]) {
      await post(teacherA, path, { ...publish, releases }).expect(400);
    }
    const release = async (releases: object[]) =>
      bodyOf<PublicationView[]>(
        await post(teacherA, path, { ...publish, releases }).expect(201),
      )[0].id;
    const publicationId = await release([later, now]);
    await get(studentA, outline).expect(404);
    await patch(teacherA, flow + '/activate').expect(200);
    await http.get(outline).expect(401);
    await get(teacherA, outline).expect(403);
    await get(studentB, outline).expect(404);
    const initial = await get(studentA, outline)
      .expect(200)
      .expect('Cache-Control', /no-store/);
    expect(initial.body).toMatchObject({
      ...defaults,
      readOnly: false,
      sections: [
        {
          publicationId,
          lessons: [
            { id: one, locked: false },
            { id: two, locked: true, requiresLessonId: one },
          ],
        },
      ],
      progress: {
        lessons: { total: 2, completed: 0 },
        assignments: { percent: null },
      },
    });
    expect(initial.text).not.toMatch(/Published text|Private|documentId/);
    const lesson = root + '/lessons/';
    await get(studentA, lesson + three).expect(404);
    await get(studentA, lesson + two).expect(403);
    await get(studentB, lesson + one).expect(404);
    const complete = { publicationId, action: 'CONTINUE_FROM_END' };
    const finish = lesson + one + '/complete';
    await post(studentA, lesson + two + '/complete', complete).expect(403);
    await post(studentA, finish, { ...complete, action: 'REACH_END' }).expect(
      400,
    );
    await post(studentA, finish, {
      ...complete,
      publicationId: randomUUID(),
    }).expect(409);
    await patch(teacherA, draft + '/lessons/' + one, {
      expectedRevisionId: saved.revisionId,
      document: { schemaVersion: 1, blocks: [] },
    }).expect(200);
    expect((await get(studentA, lesson + one).expect(200)).body).toMatchObject({
      document,
      completed: false,
    });
    const results = await Promise.all(
      [1, 2].map(() => post(studentA, finish, complete).expect(201)),
    );
    for (const res of results)
      expect(res.body).toMatchObject({
        sections: [
          {
            lessons: [
              { completed: true },
              { locked: true, requiresLessonId: null },
            ],
          },
        ],
        progress: { lessons: { percent: 50 } },
      });
    expect(
      await db.manager.countBy(LessonCompletion, { enrollmentId: a }),
    ).toBe(1);
    expect((await get(studentB, other).expect(200)).body).toMatchObject({
      progress: { lessons: { completed: 0 } },
    });
    await patch(teacherA, navigation, {
      sequential: false,
      numbering: true,
    }).expect(200);
    await get(studentA, lesson + two).expect(403);
    const updated = await release([now, { lessonId: two }]);
    await post(studentA, finish, complete).expect(409);
    expect((await get(studentB, other).expect(200)).body).toMatchObject({
      numbering: true,
      sections: [{ lessons: [{ completed: false }, { locked: false }] }],
    });
    const last = await post(studentA, lesson + two + '/complete', {
      ...complete,
      publicationId: updated,
    }).expect(201);
    expect(last.body).toMatchObject({
      progress: { lessons: { completed: 2, percent: 100 } },
    });
    expect(
      (await db.manager.findOneByOrFail(CourseEnrollment, { id: a })).status,
    ).toBe('ACTIVE');
    await patch(teacherA, flow + '/enrollments/' + a + '/status', {
      status: 'COMPLETED',
      reason: 'Archive',
    }).expect(200);
    await release([]);
    await patch(teacherA, navigation, defaults).expect(200);
    expect((await get(studentB, other).expect(200)).body).toMatchObject({
      sections: [],
      progress: { lessons: { total: 0, percent: null } },
    });
    expect((await get(studentA, outline).expect(200)).body).toMatchObject({
      readOnly: true,
      numbering: true,
      sections: [{ publicationId: updated }],
    });
    await get(studentA, lesson + two).expect(200);
    await post(studentA, finish, {
      ...complete,
      publicationId: updated,
    }).expect(409);
    await patch(teacherA, archive, {
      ...unlimited,
      archiveUntil: '2000-01-01T00:00:00Z',
    }).expect(200);
    await get(studentA, lesson + one).expect(404);
    await get(studentB, other).expect(200);
    await patch(teacherA, archive, unlimited).expect(200);
    await patch(teacherA, flow + '/enrollments/' + b + '/status', {
      status: 'TRANSFERRED',
      reason: 'Transfer',
    }).expect(200);
    await get(studentB, other).expect(404);
    await patch(teacherA, flow + '/complete').expect(200);
    await get(studentA, lesson + one).expect(200);
    await patch(teacherA, archive, {
      ...unlimited,
      archiveEndsWithOffering: true,
    }).expect(200);
    await get(studentA, outline).expect(404);
  });
  it('pins media, isolates libraries and checks each student range request against release and archive access', async () => {
    const personal = '/teacher/files';
    const pdf = Buffer.from('%PDF-1.7\nOriginal\n%%EOF');
    const name = 'Лекция.pdf';
    const upload = (
      actor: Actor,
      filename: string,
      bytes: Buffer,
      fileId?: string,
    ) =>
      http
        .post(fileId ? personal + '/' + fileId + '/versions' : personal)
        .set(auth(actor))
        .query({ name: filename })
        .type('application/octet-stream')
        .send(bytes);
    await upload(studentA, name, pdf).expect(403);
    await upload(admin, name, pdf).expect(403);
    await upload(teacherA, '../path.pdf', pdf).expect(400);
    await upload(teacherA, 'script.svg', pdf).expect(400);
    await upload(teacherA, name, Buffer.from('bad')).expect(400);
    await post(teacherA, personal + '?name=test.pdf', {}).expect(415);
    expect(await readdir(fileRoot)).toHaveLength(0);
    const v1 = bodyOf<FileView>(await upload(teacherA, name, pdf).expect(201));
    expect(v1).toMatchObject({
      name,
      version: 1,
      category: 'DOCUMENT',
      bytes: pdf.length,
      mediaType: 'application/pdf',
    });
    expect(await readdir(fileRoot)).toEqual([v1.id]);
    await upload(teacherB, name, pdf, v1.fileId).expect(404);
    const privatePath = personal + '/versions/' + v1.id;
    await get(teacherB, privatePath).expect(404);
    await get(teacherA, privatePath)
      .expect(200)
      .expect('Content-Disposition', /attachment/);
    expect((await get(teacherB, personal).expect(200)).body).toMatchObject({
      total: 0,
    });
    const library = coursePath() + '/library';
    const link = { versionId: v1.id };
    await post(teacherB, library, link).expect(404);
    const courseB = bodyOf<{ id: string }>(
      await post(teacherB, '/courses', {
        title: 'B',
        subjectId: subject1Id,
      }).expect(201),
    );
    await post(teacherB, coursePath(courseB.id) + '/library', link).expect(404);
    const sections = coursePath() + '/sections';
    const section = bodyOf<SectionOutline>(
      await post(teacherA, sections, { title: 'Media' }).expect(201),
    );
    const draft = sections + '/' + section.id;
    const row = bodyOf<SectionOutline>(
      await post(teacherA, draft + '/lessons', { title: 'PDF' }).expect(201),
    );
    const id = row.lessons[0].id;
    const path = draft + '/lessons/' + id;
    const block = {
      id: randomUUID(),
      type: 'pdf',
      text: 'Handout',
      fileVersionId: v1.id,
    };
    const save = (blocks: object[]) =>
      patch(teacherA, path, {
        expectedRevisionId: row.revisionId,
        document: { schemaVersion: 1, blocks },
      });
    await save([block]).expect(404);
    await post(teacherA, library, link).expect(201, v1);
    await post(teacherA, library, link).expect(201, v1);
    expect((await get(admin, library).expect(200)).body).toMatchObject({
      total: 1,
    });
    await get(studentA, library + '/' + v1.id).expect(403);
    await get(admin, library + '/' + v1.id).expect(200);
    await save([{ ...block, type: 'image' }]).expect(400);
    await save([{ ...block, type: 'paragraph' }]).expect(400);
    const embed = {
      id: randomUUID(),
      type: 'embed',
      text: 'Video',
      url: 'https://video.example.org/watch/1',
    };
    await save([{ ...embed, url: 'javascript:alert(1)' }]).expect(400);
    const saved = bodyOf<SectionOutline>(
      await save([block, embed]).expect(200),
    );
    const offering = bodyOf<{ id: string }>(
      await post(teacherA, coursePath() + '/offerings', {
        academicTermId: termMain.id,
      }).expect(201),
    );
    const flow = offeringPath(offering.id);
    await patch(teacherA, flow + '/activate').expect(200);
    const enrollment = bodyOf<{ id: string }>(
      await post(teacherA, flow + '/enrollments', {
        studentId: studentA.id,
        reason: 'File access',
      }).expect(201),
    );
    const student = '/student/enrollments/' + enrollment.id;
    const lesson = student + '/lessons/' + id;
    const attachment = lesson + '/files/' + v1.id;
    const resource = student + '/library/' + v1.id;
    await get(studentA, attachment).expect(404);
    await get(studentA, resource).expect(404);
    const target = { revisionId: saved.revisionId, offeringIds: [offering.id] };
    await post(teacherA, draft + '/publications', {
      ...target,
      releases: [{ lessonId: id, opensAt: '2300-01-01T00:00:00Z' }],
    }).expect(201);
    await get(studentA, attachment).set('Range', 'bytes=0-4').expect(403);
    await post(teacherA, draft + '/publications', target).expect(201);
    const v2 = bodyOf<FileView>(
      await upload(
        teacherA,
        name,
        Buffer.from('%PDF-1.7 new'),
        v1.fileId,
      ).expect(201),
    );
    expect(v2).toMatchObject({ version: 2, fileId: v1.fileId });
    expect((await get(studentA, lesson).expect(200)).body).toMatchObject({
      files: [v1],
    });
    await get(studentB, attachment).expect(404);
    await get(studentA, lesson + '/files/' + v2.id).expect(404);
    const full = await get(studentA, attachment + '?disposition=inline')
      .expect(200)
      .expect('Content-Type', 'application/pdf')
      .expect('Content-Disposition', /^inline/)
      .expect('Cache-Control', /no-store/);
    expect(full.body).toEqual(pdf);
    const part = await get(studentA, attachment)
      .set('Range', 'bytes=0-4')
      .expect(206)
      .expect('Content-Range', 'bytes 0-4/' + pdf.length);
    expect(part.body).toEqual(pdf.subarray(0, 5));
    await get(studentA, attachment).set('Range', 'bytes=999-').expect(416);
    await get(studentA, resource).expect(404);
    await post(teacherA, flow + '/library', { ...link, visible: true }).expect(
      201,
    );
    await get(studentA, student + '/library').expect(200, [v1]);
    await get(studentA, resource).expect(200);
    await post(teacherA, flow + '/library', { ...link, visible: false }).expect(
      201,
    );
    await get(studentA, resource).expect(404);
    const publicationId = bodyOf<{ publicationId: string }>(
      await get(studentA, lesson).expect(200),
    ).publicationId;
    const media = { lessonId: id, publicationId, blockId: block.id };
    await post(studentA, student + '/marks', {
      ...media,
      start: 0,
      end: 1,
    }).expect(400);
    const bookmark = bodyOf<{ id: string }>(
      await post(studentA, student + '/marks', media).expect(201),
    );
    const image = bodyOf<FileView>(
      await upload(
        teacherA,
        'example.png',
        Buffer.from('89504e470d0a1a0a', 'hex'),
      ).expect(201),
    );
    const picture = {
      type: 'image',
      id: randomUUID(),
      fileVersionId: image.id,
      alt: 'Diagram',
      width: 320,
      height: 240,
    };
    const gallery = (fileVersionId: string) => ({
      expectedRevisionId: saved.revisionId,
      document: {
        schemaVersion: 2,
        blocks: [
          {
            id: randomUUID(),
            type: 'columns',
            columns: [
              { id: randomUUID(), blocks: [] },
              {
                id: randomUUID(),
                blocks: [
                  {
                    id: randomUUID(),
                    type: 'gallery',
                    images: [{ ...picture, fileVersionId }],
                  },
                ],
              },
            ],
          },
        ],
      },
    });
    await patch(teacherA, path, gallery(image.id)).expect(404);
    await patch(teacherA, path, gallery(v1.id)).expect(400);
    await post(teacherA, library, { versionId: image.id }).expect(201);
    const revised = bodyOf<SectionOutline>(
      await patch(teacherA, path, gallery(image.id.toUpperCase())).expect(200),
    );
    await post(teacherA, draft + '/publications', {
      ...target,
      revisionId: revised.revisionId,
    }).expect(201);
    const rich = bodyOf<{ publicationId: string; files: FileView[] }>(
      await get(studentA, lesson).expect(200),
    );
    expect(rich.files).toEqual([image]);
    await get(studentA, lesson + '/files/' + image.id).expect(200);
    await post(studentA, student + '/marks', {
      publicationId: rich.publicationId,
      lessonId: id,
      blockId: picture.id,
    }).expect(201);
    const history = lesson + '/versions/' + publicationId + '/files/';
    await get(studentA, attachment).expect(404);
    await get(studentA, history + v2.id).expect(404);
    await get(studentA, history + v1.id)
      .set('Range', 'bytes=0-4')
      .expect(206);
    await patch(teacherA, flow + '/complete').expect(200);
    await get(studentA, history + v1.id).expect(200);
    await del(studentA, student + '/marks/' + bookmark.id).expect(200);
    await get(studentA, history + v1.id).expect(404);
    await patch(teacherA, flow + '/archive-access', {
      archiveEndsWithOffering: true,
      archiveUntil: null,
    }).expect(200);
    await get(studentA, attachment).set('Range', 'bytes=0-').expect(404);
  });
  it('separates marks, private questions and discussions across readers and revisions', async () => {
    const base = coursePath();
    const flowId = bodyOf<{ id: string }>(
      await post(teacherA, base + '/offerings', {
        academicTermId: termMain.id,
      }).expect(201),
    ).id;
    const flow = offeringPath(flowId);
    await patch(teacherA, flow + '/activate').expect(200);
    const enroll = async (student: Actor) =>
      bodyOf<{ id: string }>(
        await post(teacherA, flow + '/enrollments', {
          studentId: student.id,
          reason: 'Annotations',
        }).expect(201),
      ).id;
    const a = await enroll(studentA);
    const b = await enroll(studentB);
    const c = await enroll(studentC);
    const student = '/student/enrollments/';
    const mine = student + a;
    const peer = student + b;
    const marks = mine + '/marks';
    const topics = mine + '/threads';
    const teacher = flow + '/threads';
    const settings = flow + '/discussion-settings';
    const section = bodyOf<SectionOutline>(
      await post(teacherA, base + '/sections', { title: 'Questions' }).expect(
        201,
      ),
    );
    const draft = base + '/sections/' + section.id;
    const row = bodyOf<SectionOutline>(
      await post(teacherA, draft + '/lessons', { title: 'Lesson' }).expect(201),
    );
    const lessonId = row.lessons[0].id;
    const blockId = randomUUID();
    const block = { id: blockId, type: 'code', text: 'a📚b' };
    const save = async (expectedRevisionId: string, text: string) =>
      bodyOf<SectionOutline>(
        await patch(teacherA, draft + '/lessons/' + lessonId, {
          expectedRevisionId,
          document: { schemaVersion: 1, blocks: [{ ...block, text }] },
        }).expect(200),
      );
    const first = await save(row.revisionId, block.text);
    const publish = async (revisionId: string, releases?: object[]) =>
      bodyOf<PublicationView[]>(
        await post(teacherA, draft + '/publications', {
          revisionId,
          offeringIds: [flowId],
          releases,
        }).expect(201),
      )[0].id;
    const publicationId = await publish(first.revisionId);
    const target = { publicationId, lessonId, blockId };
    const original = '/lessons/' + lessonId + '/versions/' + publicationId;
    await get(teacherA, marks).expect(403);
    await get(studentB, marks).expect(404);
    for (const invalid of [
      { start: 1 },
      { start: 1, end: 2 },
      { start: 3, end: 5 },
      { start: 0, end: 0 },
      { color: 'GREEN' },
      { blockId: randomUUID() },
      { authorId: studentB.id },
    ])
      await post(studentA, marks, { ...target, ...invalid }).expect(400);
    const mark = bodyOf<{ id: string }>(
      await post(studentA, marks, {
        ...target,
        start: 1,
        end: 3,
        note: 'Only me',
        color: 'GREEN',
      }).expect(201),
    );
    expect(mark).toMatchObject({
      revisionId: first.revisionId,
      note: 'Only me',
      start: 1,
      end: 3,
      color: 'GREEN',
    });
    const markPath = marks + '/' + mark.id;
    await patch(studentB, peer + '/marks/' + mark.id, { note: 'Other' }).expect(
      404,
    );
    await del(studentB, peer + '/marks/' + mark.id).expect(404);
    await patch(studentA, markPath, { blockId: randomUUID() }).expect(400);
    await patch(studentA, markPath, { note: 'Updated', color: null }).expect(
      200,
    );
    expect(
      (await get(studentA, marks + '?lessonId=' + lessonId).expect(200)).body,
    ).toMatchObject({ total: 1, items: [{ note: 'Updated', color: null }] });
    expect(
      (await get(studentB, peer + '/marks').expect(200)).body,
    ).toMatchObject({ total: 0 });
    const ask = { ...target, kind: 'QUESTION', text: 'Private' };
    const discuss = { ...target, kind: 'DISCUSSION', text: 'Shared' };
    const question = bodyOf<{ id: string }>(
      await post(studentA, topics, ask).expect(201),
    );
    const discussion = bodyOf<{ id: string }>(
      await post(studentA, topics, discuss).expect(201),
    );
    const privateReplies = '/' + question.id + '/replies';
    const sharedReplies = '/' + discussion.id + '/replies';
    await get(teacherB, teacher).expect(404);
    await get(admin, teacher).expect(403);
    await get(adminTeacher, teacher).expect(404);
    const inbox = await get(teacherA, teacher).expect(200);
    expect(inbox.body).toMatchObject({
      total: 2,
      discussionsEnabled: true,
      items: [{ sectionId: section.id }, { sectionId: section.id }],
    });
    expect(inbox.text).not.toContain('Updated');
    const publicList = await get(studentB, peer + '/threads').expect(200);
    expect(publicList.body).toMatchObject({
      total: 1,
      items: [{ id: discussion.id }],
    });
    expect(publicList.text).not.toContain('Private');
    const reply = { text: 'Answer' };
    await post(teacherA, teacher + privateReplies, reply).expect(201);
    await get(studentB, peer + '/threads' + privateReplies).expect(404);
    await post(studentB, peer + '/threads' + privateReplies, reply).expect(404);
    await post(
      teacherA,
      offeringPath() + '/threads' + privateReplies,
      reply,
    ).expect(404);
    expect(
      (await get(studentA, topics + privateReplies).expect(200)).body,
    ).toMatchObject({
      total: 1,
      items: [{ authorId: teacherA.id, text: 'Answer' }],
    });
    await post(studentB, peer + '/threads' + sharedReplies, reply).expect(201);
    await patch(teacherB, settings, { discussionsEnabled: false }).expect(404);
    await patch(teacherA, settings, { discussionsEnabled: false }).expect(200);
    await post(studentA, topics, discuss).expect(409);
    await post(studentB, peer + '/threads' + sharedReplies, reply).expect(409);
    await post(teacherA, teacher + sharedReplies, reply).expect(409);
    await post(studentA, topics + privateReplies, reply).expect(201);
    await post(studentA, topics, ask).expect(201);
    await get(studentB, peer + '/threads' + sharedReplies).expect(200);
    await patch(teacherA, settings, { discussionsEnabled: true }).expect(200);
    const next = await save(first.revisionId, 'Replacement');
    await publish(next.revisionId);
    await post(studentA, marks, target).expect(409);
    await post(studentA, topics, ask).expect(409);
    const history = await get(studentA, mine + original).expect(200);
    expect(history.body).toMatchObject({
      readOnly: true,
      revisionId: first.revisionId,
      document: { blocks: [block] },
    });
    await get(studentB, peer + original).expect(200);
    await get(studentC, student + c + original).expect(404);
    await get(studentC, student + c + '/threads' + sharedReplies).expect(404);
    await get(studentB, peer + '/threads' + sharedReplies).expect(200);
    expect((await get(studentA, marks).expect(200)).body).toMatchObject({
      items: [{ revisionId: first.revisionId }],
    });
    await publish(next.revisionId, []);
    await get(studentA, mine + original).expect(404);
    expect((await get(studentA, marks).expect(200)).body).toMatchObject({
      total: 0,
    });
    expect((await get(studentA, topics).expect(200)).body).toMatchObject({
      total: 0,
    });
    const current = await publish(next.revisionId);
    await patch(teacherA, flow + '/enrollments/' + b + '/status', {
      status: 'WITHDRAWN',
      reason: 'End',
    }).expect(200);
    await get(studentB, peer + original).expect(404);
    await get(studentB, peer + '/threads').expect(404);
    await patch(teacherA, flow + '/complete').expect(200);
    await get(studentA, topics + privateReplies).expect(200);
    await post(studentA, topics + privateReplies, reply).expect(409);
    await post(teacherA, teacher + privateReplies, reply).expect(409);
    await post(studentA, marks, { ...target, publicationId: current }).expect(
      201,
    );
    await patch(studentA, markPath, { note: 'Archive' }).expect(200);
    await del(studentA, markPath).expect(200, { id: mark.id });
    await patch(teacherA, flow + '/archive-access', {
      archiveEndsWithOffering: true,
      archiveUntil: null,
    }).expect(200);
    await get(studentA, marks).expect(404);
    await get(studentA, mine + original).expect(404);
    await get(studentA, topics + privateReplies).expect(404);
  });
  it('round-trips rich documents, anchors nested selections and restores a v1 publication', async () => {
    const base = coursePath();
    const offering = bodyOf<{ id: string }>(
      await post(teacherA, base + '/offerings', {
        academicTermId: termMain.id,
      }).expect(201),
    );
    const flow = offeringPath(offering.id);
    await patch(teacherA, flow + '/activate').expect(200);
    const enrollment = bodyOf<{ id: string }>(
      await post(teacherA, flow + '/enrollments', {
        studentId: studentA.id,
        reason: 'Rich documents',
      }).expect(201),
    );
    const root = '/student/enrollments/' + enrollment.id;
    const section = bodyOf<SectionOutline>(
      await post(teacherA, base + '/sections', { title: 'V2' }).expect(201),
    );
    const path = base + '/sections/' + section.id;
    const initial = bodyOf<SectionOutline>(
      await post(teacherA, path + '/lessons', { title: 'Article' }).expect(201),
    );
    const lessonId = initial.lessons[0].id;
    const route = '/lessons/' + lessonId;
    const publish = async (revisionId: string) =>
      bodyOf<PublicationView[]>(
        await post(teacherA, path + '/publications', {
          revisionId,
          offeringIds: [offering.id],
        }).expect(201),
      )[0];
    const save = (expectedRevisionId: string, document: object) =>
      patch(teacherA, path + route, { expectedRevisionId, document });
    const old = {
      schemaVersion: 1,
      blocks: [{ id: randomUUID(), type: 'paragraph', text: 'Original' }],
    };
    const first = bodyOf<SectionOutline>(
      await save(initial.revisionId, old).expect(200),
    );
    await publish(first.revisionId);
    const cellId = randomUUID(),
      noteId = randomUUID(),
      codeId = randomUUID(),
      fileId = randomUUID();
    const run = {
      type: 'text',
      text: 'Check ',
      marks: ['bold', 'italic', 'underline', 'strike', 'code'],
      background: 'green',
      color: 'blue',
    };
    const paragraphId = randomUUID();
    const rich = {
      schemaVersion: 2,
      blocks: [
        {
          id: paragraphId,
          type: 'paragraph',
          content: [
            { type: 'text', text: 'a'.repeat(60000) },
            { type: 'text', text: 'b'.repeat(60000) },
            { type: 'text', text: '📚' },
          ],
        },
        {
          type: 'heading',
          id: randomUUID(),
          level: 2,
          align: 'center',
          content: [run],
        },
        {
          type: 'details',
          id: randomUUID(),
          title: 'Show',
          blocks: [
            {
              id: randomUUID(),
              type: 'table',
              headerRow: true,
              rows: [
                [
                  {
                    id: cellId,
                    content: [
                      run,
                      {
                        id: randomUUID(),
                        type: 'footnote-ref',
                        footnoteId: noteId,
                      },
                    ],
                  },
                ],
              ],
            },
          ],
        },
        {
          type: 'footnote',
          id: noteId,
          content: [{ type: 'text', text: 'Source', href: '#' + codeId }],
        },
        {
          type: 'code',
          id: codeId,
          files: [
            {
              id: fileId,
              fileName: 'main.go',
              language: 'go',
              text: 'package main\n',
              lineNumbers: true,
              highlights: [{ from: 1, to: 1 }],
            },
            {
              id: randomUUID(),
              fileName: 'example.js',
              language: 'javascript',
              text: 'x'.repeat(55000),
            },
          ],
        },
        {
          type: 'terminal',
          id: randomUUID(),
          text: 'go run main.go',
          exampleId: codeId,
        },
        {
          type: 'diff',
          id: randomUUID(),
          exampleId: codeId,
          lines: [{ id: randomUUID(), kind: 'added', text: 'new' }],
        },
        {
          type: 'output',
          id: randomUUID(),
          text: 'y'.repeat(55000),
          exampleId: codeId,
        },
      ],
    };
    await save(first.revisionId, {
      schemaVersion: 2,
      blocks: [{ ...rich.blocks[2], blocks: [null] }],
    }).expect(400);
    await save(first.revisionId, {
      ...rich,
      blocks: rich.blocks.slice(0, 3),
    }).expect(400);
    await save(first.revisionId, {
      schemaVersion: 2,
      blocks: [],
      extra: 'x',
    }).expect(400);
    await save(first.revisionId, {
      schemaVersion: 2,
      blocks: [],
      extra: 'x'.repeat(2097152),
    })
      .expect(413)
      .expect((res) =>
        expect(res.body).toMatchObject({ code: 'LESSON_BODY_TOO_LARGE' }),
      );
    const saved = bodyOf<SectionOutline>(
      await save(first.revisionId, rich).expect(200),
    );
    await save(saved.revisionId, rich).expect(200, saved);
    expect(
      bodyOf<{ document: object }>(
        await get(teacherA, path + route).expect(200),
      ).document,
    ).toEqual(rich);
    expect(
      bodyOf<{ document: object }>(
        await get(studentA, root + route).expect(200),
      ).document,
    ).toEqual(old);
    const published = await publish(saved.revisionId);
    expect(
      bodyOf<{ document: object }>(
        await get(studentA, root + route).expect(200),
      ).document,
    ).toEqual(rich);
    const target = { lessonId, publicationId: published.id, start: 0, end: 7 };
    // A v2 selection may start beyond the maximum length of a single run.
    for (const [end, status] of [
      [120001, 400],
      [120002, 201],
      [120003, 400],
    ] as const) {
      await post(studentA, root + '/marks', {
        ...target,
        blockId: paragraphId,
        start: 120000,
        end,
      }).expect(status);
    }
    for (const blockId of [cellId, fileId])
      await post(studentA, root + '/marks', {
        ...target,
        blockId,
        color: 'YELLOW',
      }).expect(201);
    await post(studentA, root + '/marks', {
      ...target,
      blockId: cellId,
      end: 8,
    }).expect(400);
    const restored = bodyOf<SectionOutline>(
      await post(
        teacherA,
        path + '/revisions/' + first.revisionId + '/restore',
        { expectedRevisionId: saved.revisionId, confirm: true },
      ).expect(201),
    );
    await publish(restored.revisionId);
    expect(
      bodyOf<{ document: object }>(
        await get(studentA, root + route).expect(200),
      ).document,
    ).toEqual(old);
    expect(
      bodyOf<{ document: object }>(
        await get(studentA, root + route + '/versions/' + published.id).expect(
          200,
        ),
      ).document,
    ).toEqual(rich);
  });
});
