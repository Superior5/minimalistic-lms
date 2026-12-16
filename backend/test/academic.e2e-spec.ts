import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { DataSource, In } from 'typeorm';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import {
  User,
  UserRole,
  TeacherProfile,
  StudentProfile,
  Role,
} from '../src/users/entities';
import { RoleCode } from '../src/users/constants/role-code.enum';
import { AcademicYear, AcademicTerm } from '../src/academic/academic.entity';
import {
  Group,
  GroupAcademicYear as State,
  StudentGroupMembership as Membership,
  StudentGroupMembershipStatus as Status,
} from '../src/groups/groups.entity';
import { GroupsService } from '../src/groups/groups.service';
import { checkTestDatabase } from './local-database';

describe('Academic structure (PostgreSQL + HTTP)', () => {
  let app: INestApplication<App>,
    db: DataSource,
    http: ReturnType<typeof request>;
  type Actor = { id: string; token: string };
  let admin: Actor, a: Actor, b: Actor, student: Actor;
  const users: string[] = [],
    years: string[] = [];
  const calendar = '/academic-years',
    manage = '/admin' + calendar,
    groups = '/teacher/groups';
  const period = (start: number) => ({
    name: String(start),
    startDate: start + '-09-01',
    endDate: start + 1 + '-08-31',
  });
  async function actor(code: RoleCode) {
    const role = await db.manager.findOneByOrFail(Role, { code });
    const user = await db.manager.save(User, {
      firstName: 'Test',
      lastName: 'Learner',
      email: randomUUID() + '@example.test',
      passwordHash: 'disabled',
    });
    users.push(user.id);
    await db.manager.insert(UserRole, { userId: user.id, roleId: role.id });
    if (code === RoleCode.TEACHER)
      await db.manager.insert(TeacherProfile, { userId: user.id });
    if (code === RoleCode.STUDENT)
      await db.manager.insert(StudentProfile, { userId: user.id });
    return {
      id: user.id,
      token: 'Bearer ' + app.get(JwtService).sign({ sub: user.id, version: 0 }),
    };
  }
  beforeAll(async () => {
    checkTestDatabase();
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    await app.init();
    db = app.get(DataSource);
    http = request(app.getHttpServer());
    admin = await actor(RoleCode.ADMIN);
    a = await actor(RoleCode.TEACHER);
    b = await actor(RoleCode.TEACHER);
    student = await actor(RoleCode.STUDENT);
  });
  afterEach(async () => {
    if (!db) return;
    await db.transaction(async (m) => {
      const owned = await m.findBy(Group, { ownerTeacherId: In(users) });
      const ids = In(owned.map((g) => g.id));
      const states = await m.findBy(State, { groupId: ids });
      await m.delete(Membership, {
        groupAcademicYearId: In(states.map((s) => s.id)),
      });
      await m.delete(State, { groupId: ids });
      await m.delete(Group, { id: ids });
      await m.delete(AcademicTerm, { academicYearId: In(years) });
      await m.delete(AcademicYear, { id: In(years) });
    });
    years.length = 0;
  });
  afterAll(async () => {
    try {
      if (db) await db.manager.delete(User, { id: In(users) });
    } finally {
      await app?.close();
    }
  });
  function get(who: Actor, path: string) {
    return http.get(path).set('Authorization', who.token);
  }
  function post(who: Actor, path: string, body: object) {
    return http.post(path).set('Authorization', who.token).send(body);
  }
  function patch(who: Actor, path: string, body: object = {}) {
    return http.patch(path).set('Authorization', who.token).send(body);
  }
  async function year(start = 2080) {
    const r = await post(admin, manage, period(start)).expect(201);
    const { id } = r.body as { id: string };
    years.push(id);
    expect(r.body).toMatchObject({ ...period(start), status: 'PLANNED' });
    return id;
  }
  const groupDto = (academicYearId: string) => ({
    academicYearId,
    name: 'Computing',
    code: ' ивт-24 ',
    studyYear: 5,
    admissionYear: 2080,
  });
  async function group(id: string, who = a) {
    const r = await post(who, groups, groupDto(id)).expect(201);
    expect(r.body).toMatchObject({
      code: 'ИВТ-24',
      status: 'ACTIVE',
      initialAcademicYear: { studyYear: 5, academicYearId: id },
    });
    const {
      id: groupId,
      initialAcademicYear: { id: stateId },
    } = r.body as { id: string; initialAcademicYear: { id: string } };
    const path = groups + '/' + groupId,
      history = path + '/academic-years',
      state = history + '/' + stateId;
    return { groupId, stateId, path, history, state };
  }
  it('guards calendar and teacher routes by role', async () => {
    await http.get(calendar).expect(401);
    for (const who of [a, student]) {
      await post(who, manage, period(2080)).expect(403);
      await post(who, manage + '/' + randomUUID() + '/terms', {}).expect(403);
    }
    for (const who of [admin, student]) await post(who, groups, {}).expect(403);
    await get(student, calendar).expect(403);
    await get(a, calendar).expect(200);
    await get(a, calendar + '/active').expect(404);
  });
  it('enforces inclusive dates, names and status transitions', async () => {
    const id = await year(),
      next = await year(2081);
    await post(admin, manage, { ...period(2082), name: '2080' }).expect(409);
    await post(admin, manage, {
      ...period(2082),
      startDate: '2082-08-31',
    }).expect(409);
    await post(admin, manage, {
      ...period(2082),
      startDate: '2083-08-31',
    }).expect(400);
    await patch(admin, manage + '/' + next, { startDate: '2081-08-31' }).expect(
      409,
    );
    await patch(admin, manage + '/' + id, { status: 'ACTIVE' }).expect(400);
    await patch(admin, manage + '/' + id + '/activate', {
      status: 'ACTIVE',
    }).expect(400);
    await patch(admin, manage + '/' + id + '/close').expect(409);
    await patch(admin, manage + '/' + id + '/activate').expect(200);
    await patch(admin, manage + '/' + next + '/activate').expect(409);
    await patch(admin, manage + '/' + id, { name: 'Updated' }).expect(200);
    await patch(admin, manage + '/' + id, { startDate: '2080-09-02' }).expect(
      409,
    );
    const g = await group(id);
    await get(a, g.path)
      .expect(200)
      .expect((r) => {
        expect(r.body).toMatchObject({
          currentAcademicYear: { id: g.stateId },
        });
      });
    for (let i = 0; i < 2; i++)
      await patch(admin, manage + '/' + id + '/close').expect(200);
    await patch(admin, manage + '/' + id + '/activate').expect(409);
    await patch(admin, manage + '/' + id, { name: 'no' }).expect(409);
    await post(admin, manage + '/' + id + '/terms', term).expect(409);
    await post(a, groups, { ...groupDto(id), code: 'closed' }).expect(409);
    await post(a, g.history, { academicYearId: id, studyYear: 2 }).expect(409);
    await get(a, g.path)
      .expect(200)
      .expect((r) => {
        expect(r.body).toMatchObject({ currentAcademicYear: null });
      });
    await get(a, g.history)
      .expect(200)
      .expect((r) => {
        expect(r.body).toHaveLength(1);
      });
  });
  it('serializes competing activations', async () => {
    const ids = [await year(), await year(2081)];
    const r = await Promise.all(
      ids.map((id) => patch(admin, manage + '/' + id + '/activate')),
    );
    expect(r.map((x) => x.status).sort()).toEqual([200, 409]);
    await get(a, calendar + '/active').expect(200);
  });
  const term = {
    name: 'Autumn',
    number: 1,
    startDate: '2080-09-01',
    endDate: '2080-12-31',
  };
  it('serializes competing terms and revalidates edits to both calendars', async () => {
    const id = await year(),
      next = await year(2081),
      url = manage + '/' + id + '/terms';
    await post(admin, manage + '/' + randomUUID() + '/terms', term).expect(404);
    await post(admin, url, { ...term, startDate: '2080-08-31' }).expect(400);
    const r = await Promise.all(
      [1, 2].map((number) => post(admin, url, { ...term, number })),
    );
    expect(r.map((x) => x.status).sort()).toEqual([201, 409]);
    const first = r.find((x) => x.status === 201)!.body as {
      id: string;
      number: number;
    };
    const second = {
      ...term,
      number: 3,
      startDate: '2081-01-01',
      endDate: '2081-05-01',
    };
    await post(admin, url, { ...second, number: first.number }).expect(409);
    await post(admin, url, second).expect(201);
    await post(admin, manage + '/' + next + '/terms', {
      ...second,
      startDate: '2081-10-01',
      endDate: '2081-11-01',
    }).expect(201);
    const edit = '/admin/academic-terms/' + first.id;
    await patch(admin, edit, { endDate: second.startDate }).expect(409);
    await patch(admin, edit, { academicYearId: next }).expect(400);
    await patch(admin, edit, { name: 'Fall' }).expect(200);
    await patch(admin, manage + '/' + id, { startDate: '2080-09-02' }).expect(
      400,
    );
    await get(a, calendar + '/' + id + '/terms')
      .expect(200)
      .expect((res) => {
        expect(res.body).toMatchObject([
          { number: first.number },
          { number: 3 },
        ]);
      });
  });
  it('rolls back the group if the initial study year violates a database check', async () => {
    await expect(
      app
        .get(GroupsService)
        .create(a.id, { ...groupDto(await year()), studyYear: 0 }),
    ).rejects.toMatchObject({ status: 400 });
    expect(await db.manager.countBy(Group, { ownerTeacherId: a.id })).toBe(0);
  });
  it('checks ownership across group, state and roster, including mixed paths', async () => {
    const id = await year(),
      g = await group(id),
      other = await group(id, b);
    expect(await db.manager.findOneBy(Group, { id: g.groupId })).toMatchObject({
      ownerTeacherId: a.id,
      createdByUserId: a.id,
    });
    await post(a, groups, { ...groupDto(id), code: 'ИВТ-24' }).expect(409);
    await post(a, groups, { ...groupDto(id), ownerTeacherId: b.id }).expect(
      400,
    );
    await patch(a, g.path, { ownerTeacherId: b.id }).expect(400);
    for (const path of [
      other.path,
      other.history,
      other.state,
      other.state + '/students',
      g.history + '/' + other.stateId,
      g.history + '/' + other.stateId + '/students',
    ])
      await get(a, path).expect(404);
    await patch(a, other.path, { name: 'bad' }).expect(404);
    await patch(a, other.path + '/archive').expect(404);
    await patch(a, g.history + '/' + other.stateId, { studyYear: 7 }).expect(
      404,
    );
    await patch(a, g.history + '/' + other.stateId + '/archive').expect(404);
    await post(a, other.history, { academicYearId: id, studyYear: 1 }).expect(
      404,
    );
    await get(a, groups)
      .expect(200)
      .expect((r) => {
        expect(r.body).toMatchObject({ items: [{ id: g.groupId }], total: 1 });
      });
  });
  it('filters a single annual state, retains history and supports archive', async () => {
    const id = await year(),
      next = await year(2081),
      g = await group(id);
    await patch(a, g.path, { admissionYear: 2081 }).expect(400);
    await patch(admin, manage + '/' + id, { startDate: '2079-09-01' }).expect(
      409,
    );
    await patch(a, g.path, { code: '  test-1 ' })
      .expect(200)
      .expect((r) => {
        expect(r.body).toMatchObject({ code: 'TEST-1' });
      });
    await patch(a, g.state, { studyYear: 6 }).expect(200);
    for (const key of ['groupId', 'academicYearId'])
      await patch(a, g.state, { [key]: next, studyYear: 1 }).expect(400);
    const dto = { academicYearId: next, studyYear: 8 };
    await post(a, g.history, dto).expect(201);
    await post(a, g.history, dto).expect(409);
    await get(a, g.history)
      .expect(200)
      .expect((r) => {
        expect(r.body).toMatchObject([{ studyYear: 6 }, { studyYear: 8 }]);
      });
    for (const [query, total] of [
      [{ academicYearId: next, studyYear: 6 }, 0],
      [{ academicYearId: next, studyYear: 8 }, 1],
      [{ search: 'tEst', limit: 1 }, 1],
      [{ page: 2, limit: 1 }, 1],
    ] as const) {
      await get(a, groups)
        .query(query)
        .expect(200)
        .expect((r) => {
          expect(r.body).toMatchObject({ total });
        });
    }
    await patch(a, g.path + '/archive').expect(200);
    await post(a, g.history, dto).expect(409);
    await get(a, groups)
      .expect(200)
      .expect((r) => {
        expect(r.body).toMatchObject({ total: 0 });
      });
    await get(a, groups + '?status=ARCHIVED')
      .expect(200)
      .expect((r) => {
        expect(r.body).toMatchObject({ total: 1 });
      });
    await get(a, g.history)
      .expect(200)
      .expect((r) => {
        expect(r.body).toHaveLength(2);
      });
    await get(a, g.path).expect(200);
  });

  it('protects membership intervals and restricts history to the owning teacher', async () => {
    const id = await year(),
      g = await group(id),
      other = await group(id, b);
    const repo = db.getRepository(Membership);
    const joinedAt = new Date('2080-09-01T00:00Z'),
      leftAt = new Date('2080-10-01T00:00Z');
    const base = {
      studentId: student.id,
      groupAcademicYearId: g.stateId,
      createdByUserId: a.id,
      joinedAt,
    };
    for (const invalid of [
      { studentId: randomUUID() },
      { groupAcademicYearId: randomUUID() },
      { createdByUserId: randomUUID() },
    ]) {
      await expect(repo.insert({ ...base, ...invalid })).rejects.toMatchObject({
        code: '23503',
      });
    }
    for (const invalid of [
      { leftAt, status: Status.ACTIVE },
      { status: Status.COMPLETED },
      { leftAt: joinedAt, status: Status.EXPELLED },
      { leftAt: new Date(0), status: Status.TRANSFERRED },
    ]) {
      await expect(repo.insert({ ...base, ...invalid })).rejects.toMatchObject({
        code: '23514',
      });
    }
    const open = await repo.save(repo.create(base));
    await expect(repo.insert(base)).rejects.toMatchObject({
      code: expect.stringMatching(/23505|23P01/) as unknown,
    });
    await repo.insert({
      ...base,
      groupAcademicYearId: other.stateId,
      createdByUserId: b.id,
    });
    await expect(db.manager.delete(State, g.stateId)).rejects.toMatchObject({
      code: expect.stringMatching(/23001|23503/) as unknown,
    });
    await expect(db.manager.delete(User, student.id)).rejects.toMatchObject({
      code: expect.stringMatching(/23001|23503/) as unknown,
    });
    await patch(a, g.state, { studyYear: 2 }).expect(409);
    await patch(a, g.state + '/archive').expect(409);
    const roster = g.state + '/students';
    const r = await get(a, roster)
      .query({ search: 'learner', limit: 1 })
      .expect(200);
    expect(r.body).toMatchObject({
      items: [
        { membershipId: open.id, student: { id: student.id }, leftAt: null },
      ],
      total: 1,
    });
    expect(r.text).not.toMatch(
      /passwordHash|tokenVersion|roles|mustChangePassword|deletedAt/,
    );
    await get(b, roster).expect(404);
    const next = await post(a, g.history, {
      academicYearId: await year(2081),
      studyYear: 6,
    }).expect(201);
    await get(
      a,
      g.history + '/' + (next.body as { id: string }).id + '/students',
    )
      .expect(200)
      .expect((res) => {
        expect(res.body).toMatchObject({ total: 0 });
      });
    await repo.update(open.id, { leftAt, status: Status.TRANSFERRED });
    await expect(
      repo.insert({ ...base, joinedAt: new Date('2080-09-30T00:00Z') }),
    ).rejects.toMatchObject({ code: '23P01' });
    const restored = await repo.save(
      repo.create({ ...base, joinedAt: leftAt }),
    );
    await get(a, roster + '?status=TRANSFERRED')
      .expect(200)
      .expect((res) => {
        expect(res.body).toMatchObject({
          items: [{ membershipId: open.id }],
          total: 1,
        });
      });
    await repo.update(restored.id, {
      leftAt: new Date('2081-01-01T00:00Z'),
      status: Status.COMPLETED,
    });
    await patch(a, g.state, { studyYear: 2 }).expect(409);
    for (let i = 0; i < 2; i++)
      await patch(a, g.state + '/archive').expect(200);
    expect(await repo.countBy({ groupAcademicYearId: g.stateId })).toBe(2);
  });

  it('allows just one of two overlapping year creations', async () => {
    const responses = await Promise.all(
      ['parallel A', 'parallel B'].map((name) =>
        post(admin, manage, { ...period(2080), name }),
      ),
    );
    for (const r of responses)
      if (r.status === 201) years.push((r.body as { id: string }).id);
    expect(responses.map((r) => r.status).sort()).toEqual([201, 409]);
  });
  it('reloads multiple roles, requires a teacher profile and hides soft-deleted groups', async () => {
    const id = await year();
    const dual = await actor(RoleCode.ADMIN);
    const role = await db.manager.findOneByOrFail(Role, {
      code: RoleCode.TEACHER,
    });
    await db.manager.insert(UserRole, { roleId: role.id, userId: dual.id });
    await post(dual, groups, groupDto(id)).expect(403);
    await db.manager.insert(TeacherProfile, { userId: dual.id });
    const g = await group(id, dual);
    await patch(dual, manage + '/' + id + '/activate').expect(200);
    await db.manager.softDelete(Group, g.groupId);
    try {
      await get(dual, g.history).expect(404);
      await get(dual, groups)
        .expect(200)
        .expect((r) => {
          expect(r.body).toMatchObject({ total: 0 });
        });
    } finally {
      await db.manager.restore(Group, g.groupId);
    }
  });
  it('rejects invalid group inputs and enforces pagination limits', async () => {
    const dto = groupDto(await year());
    for (const invalid of [
      { code: '  ' },
      { studyYear: 0 },
      { studyYear: 1.5 },
      { name: null },
      { createdByUserId: a.id },
      { status: 'ACTIVE' },
      { academicYearId: 'bad' },
      { admissionYear: 2081 },
    ])
      await post(a, groups, { ...dto, ...invalid }).expect(400);
    await get(a, groups + '?limit=101').expect(400);
    await get(a, calendar + '?status=other').expect(400);
    await get(a, groups + '/invalid').expect(400);
  });
});
