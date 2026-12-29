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
import { checkTestDatabase } from './local-database';

describe('Subjects, courses, offerings and enrollment (e2e)', () => {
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
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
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
        'course_enrollment_manual_decisions',
        'course_enrollment_status_events',
        'course_enrollments',
        'course_offering_groups',
        'course_offerings',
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
});
