import * as operations from '../src/students/membership-operations';
import { ConflictException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { DataSource, In, IsNull } from 'typeorm';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PasswordService } from '../src/auth/password.service';
import {
  Role,
  User,
  UserRole,
  TeacherProfile,
  StudentProfile,
} from '../src/users/entities';
import { RoleCode } from '../src/users/constants/role-code.enum';
import {
  AcademicYear,
  AcademicYearStatus as YearStatus,
} from '../src/academic/academic.entity';
import {
  Group,
  GroupAcademicYear as State,
  StudentGroupMembership as Membership,
  StudentGroupMembershipStatus as Status,
} from '../src/groups/groups.entity';
import type {
  NewEnrollment,
  RolloverPreview,
  RolloverResult,
  TransferResult,
} from '../src/students/membership.response';
import type {
  CreatedStudent,
  MembershipRecord,
} from '../src/students/student.response';
import { checkTestDatabase } from './local-database';

describe('Students and membership periods', () => {
  let app: INestApplication<App>,
    http: ReturnType<typeof request>,
    db: DataSource,
    jwt: JwtService;
  let admin: User,
    teacher: User,
    other: User,
    student: User,
    year: AcademicYear,
    next: AcademicYear;
  let a: State, b: State, c: State, foreign: State, destination: State;
  const emails = new Set<string>(),
    years: string[] = [],
    groups: string[] = [];
  const globalPath = '/admin/students',
    directory = '/teacher/students';
  const path = (s: State) =>
    '/teacher/groups/' + s.groupId + '/academic-years/' + s.id;
  const roster = (s: State) => path(s) + '/students';
  const member = (s: State, id: string) => path(s) + '/memberships/' + id;
  const to = (s: State) => ({
    targetGroupId: s.groupId,
    targetGroupAcademicYearId: s.id,
  });
  const batch = (...ids: string[]) => ({
    targetGroupAcademicYearId: destination.id,
    membershipIds: ids,
    confirm: true,
  });
  function email() {
    const address = randomUUID() + '@example.test';
    emails.add(address);
    return address;
  }
  const input = () => ({
    email: email(),
    firstName: 'Alex',
    lastName: 'Example',
    middleName: 'S',
    studentNumber: 'A-4321',
  });
  const existing = (user = student) => ({
    email: user.email,
    mode: 'EXISTING',
  });
  const create = () => ({ ...input(), mode: 'CREATE_NEW' });
  function token(user: User) {
    return 'Bearer ' + jwt.sign({ sub: user.id, version: user.tokenVersion });
  }
  function get(url: string, who = teacher) {
    return http.get(url).set('Authorization', token(who));
  }
  function post(url: string, body: object = {}, who = teacher) {
    return http.post(url).set('Authorization', token(who)).send(body);
  }
  function patch(url: string, body: object = {}, who = admin) {
    return http.patch(url).set('Authorization', token(who)).send(body);
  }
  async function login(email: string, password: string) {
    const r = await http
      .post('/auth/login')
      .send({ email, password })
      .expect(201);
    return 'Bearer ' + (r.body as { accessToken: string }).accessToken;
  }
  async function account(code = RoleCode.STUDENT) {
    const data = input();
    const u = await db.manager.save(
      db.manager.create(User, {
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName,
        passwordHash: 'disabled',
      }),
    );
    const role = await db.manager.findOneByOrFail(Role, { code });
    await db.manager.insert(UserRole, { userId: u.id, roleId: role.id });
    if (code === RoleCode.TEACHER)
      await db.manager.insert(TeacherProfile, { userId: u.id });
    if (code === RoleCode.STUDENT)
      await db.manager.insert(StudentProfile, {
        userId: u.id,
        studentNumber: data.studentNumber,
        createdByUserId: teacher.id,
      });
    return u;
  }
  async function calendar(start: number) {
    const row = await db.manager.save(
      db.manager.create(AcademicYear, {
        startDate: start + '-09-01',
        endDate: start + 1 + '-08-31',
        name: String(start),
      }),
    );
    years.push(row.id);
    return row;
  }
  async function state(owner: User, period = year, groupId?: string) {
    if (!groupId) {
      const group = await db.manager.save(
        db.manager.create(Group, {
          name: 'Testing',
          code: randomUUID(),
          admissionYear: 2100,
          ownerTeacherId: owner.id,
          createdByUserId: owner.id,
        }),
      );
      groupId = group.id;
      groups.push(group.id);
    }
    return db.manager.save(
      db.manager.create(State, {
        groupId,
        academicYearId: period.id,
        studyYear: 2,
      }),
    );
  }
  async function join(s: State, user = student, actor = teacher) {
    const r = await post(roster(s), existing(user), actor).expect(201);
    expect(r.headers['cache-control']).toBe('no-store');
    expect(r.body).toMatchObject({
      accountCreated: false,
      student: { id: user.id },
      membership: { groupAcademicYearId: s.id, status: 'ACTIVE', leftAt: null },
    });
    expect(r.text).not.toMatch(
      /temporaryPassword|passwordHash|tokenVersion|mustChangePassword/,
    );
    return (r.body as NewEnrollment).membership;
  }
  const row = (id: string) => db.manager.findOneByOrFail(Membership, { id });
  const opened = (s: State) =>
    db.manager.countBy(Membership, {
      groupAcademicYearId: s.id,
      leftAt: IsNull(),
    });
  const closeYear = async () => {
    await db.manager.update(AcademicYear, year.id, {
      status: YearStatus.CLOSED,
    });
  };
  const preview = async (target = destination) => {
    const r = await get(path(a) + '/rollover-preview')
      .query({ targetGroupAcademicYearId: target.id })
      .expect(200);
    expect(r.text).not.toMatch(/passwordHash|tokenVersion|temporaryPassword/);
    return r.body as RolloverPreview;
  };
  const execute = (...ids: string[]) =>
    post(path(a) + '/rollover', batch(...ids));
  beforeAll(async () => {
    checkTestDatabase();
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    await app.init();
    http = request(app.getHttpServer());
    db = app.get(DataSource);
    jwt = app.get(JwtService);
  });
  beforeEach(async () => {
    admin = await account(RoleCode.ADMIN);
    teacher = await account(RoleCode.TEACHER);
    other = await account(RoleCode.TEACHER);
    student = await account();
    year = await calendar(2120);
    next = await calendar(2121);
    a = await state(teacher);
    b = await state(teacher);
    c = await state(teacher);
    foreign = await state(other);
    destination = await state(teacher, next, a.groupId);
  });
  afterEach(async () => {
    if (!db) return;
    await db.transaction(async (m) => {
      const states = await m.findBy(State, { groupId: In(groups) });
      await m.delete(Membership, {
        groupAcademicYearId: In(states.map((s) => s.id)),
      });
      await m.delete(State, { groupId: In(groups) });
      await m.delete(Group, { id: In(groups) });
      await m.delete(AcademicYear, { id: In(years) });
      await m.delete(User, { email: In([...emails]) });
    });
    groups.length = years.length = 0;
    emails.clear();
  });
  afterAll(async () => {
    await app?.close();
  });

  it('creates an independent account and forces password change before business access', async () => {
    const data = input();
    for (const who of [teacher, student])
      await post(globalPath, data, who).expect(403);
    const r = await post(
      globalPath,
      { ...data, email: ' ' + data.email.toUpperCase() + ' ' },
      admin,
    ).expect(201);
    expect(r.headers['cache-control']).toBe('no-store');
    const { student: created, temporaryPassword } = r.body as CreatedStudent;
    expect(created).toMatchObject({
      ...data,
      isActive: true,
      mustChangePassword: true,
    });
    const u = await db.manager.findOneOrFail(User, {
      where: { id: created.id },
      select: { id: true, passwordHash: true, tokenVersion: true },
      relations: { studentProfile: true, userRoles: { role: true } },
    });
    expect(u.studentProfile?.createdByUserId).toBe(admin.id);
    expect(u.userRoles.map((r) => r.role.code)).toEqual(['STUDENT']);
    expect(
      await app.get(PasswordService).verify(u.passwordHash, temporaryPassword),
    ).toBe(true);
    expect(u.tokenVersion).toBe(0);
    expect(await db.manager.countBy(Membership, { studentId: u.id })).toBe(0);
    await post(globalPath, data, admin).expect(409);
    const auth = await login(data.email, temporaryPassword);
    await http.get('/auth/me').set('Authorization', auth).expect(200);
    const denial = await http
      .get(directory)
      .set('Authorization', auth)
      .expect(403);
    expect(denial.body).toMatchObject({ code: 'PASSWORD_CHANGE_REQUIRED' });
    const newPassword = randomUUID();
    await http
      .post('/auth/change-password')
      .set('Authorization', auth)
      .send({ currentPassword: temporaryPassword, newPassword })
      .expect(201);
    await http.get('/auth/me').set('Authorization', auth).expect(401);
    await http
      .get('/auth/me')
      .set('Authorization', await login(data.email, newPassword))
      .expect(200);
    const read = await get(globalPath + '/' + u.id, admin).expect(200);
    expect(read.text).not.toMatch(
      /passwordHash|tokenVersion|temporaryPassword|userRoles/,
    );
  });
  it('edits the global profile, preserves periods, revokes JWT and handles idempotent status changes', async () => {
    const m = await join(a);
    const url = globalPath + '/' + student.id;
    await get(globalPath + '/' + teacher.id, admin).expect(404);
    await patch(url, { email: admin.email }).expect(409);
    for (const bad of [
      { firstName: null },
      { email: null },
      { roles: [] },
      { firstName: '  ' },
      { isActive: false },
      { studentNumber: '  ' },
    ])
      await patch(url, bad).expect(400);
    await patch(url, { firstName: 'Changed' }, teacher).expect(403);
    const address = email();
    const updated = await patch(url, {
      email: ' ' + address.toUpperCase() + ' ',
      studentNumber: null,
      middleName: null,
      firstName: 'Updated',
    }).expect(200);
    expect(updated.body).toMatchObject({
      id: student.id,
      email: address,
      firstName: 'Updated',
      studentNumber: null,
      middleName: null,
    });
    await get('/auth/me', student).expect(401);
    const fresh = await db.manager.findOneByOrFail(User, { id: student.id });
    await patch(url, { email: address.toUpperCase() }).expect(200);
    await get('/auth/me', fresh).expect(200);
    for (let i = 0; i < 2; i++)
      await patch(url + '/status', { isActive: false }).expect(200);
    expect(
      (await db.manager.findOneByOrFail(User, { id: student.id })).tokenVersion,
    ).toBe(fresh.tokenVersion + 1);
    await get('/auth/me', fresh).expect(401);
    expect((await row(m.id)).status).toBe(Status.ACTIVE);
    const list = await get(globalPath, admin)
      .query({ isActive: 'false', search: address.toUpperCase(), limit: 1 })
      .expect(200);
    expect(list.body).toMatchObject({
      total: 1,
      items: [{ id: student.id, isActive: false }],
    });
    expect((await get(roster(a)).expect(200)).body).toMatchObject({
      items: [{ student: { isActive: false }, status: 'ACTIVE' }],
    });
    await patch(url + '/status', { isActive: true }).expect(200);
    await get('/auth/me', fresh).expect(401);
    const unblocked = await db.manager.findOneByOrFail(User, {
      id: student.id,
    });
    await post(url + '/reset-password', {}, teacher).expect(403);
    const reset = await post(url + '/reset-password', {}, admin).expect(201);
    expect(reset.headers['cache-control']).toBe('no-store');
    await get('/auth/me', unblocked).expect(401);
    await login(address, (reset.body as CreatedStudent).temporaryPassword);
    await patch(url + '/status', { isActive: false }).expect(200);
    await post(url + '/reset-password', {}, admin).expect(201);
    expect(
      (await db.manager.findOneByOrFail(User, { id: student.id })).isActive,
    ).toBe(false);
  });
  it('assigns STUDENT once, preserves sessions and protects administrators across roles', async () => {
    const role = (u: User) => '/admin/users/' + u.id + '/student-role';
    await post(role(teacher), { studentNumber: '100' }, admin).expect(201);
    const assigned = await post(
      role(teacher),
      { studentNumber: '200' },
      admin,
    ).expect(201);
    expect(assigned.body).toMatchObject({ studentNumber: '100' });
    expect(await db.manager.countBy(UserRole, { userId: teacher.id })).toBe(2);
    await get(directory).expect(200);
    await post(role(admin), {}, admin).expect(201);
    const url = globalPath + '/' + admin.id;
    await patch(url + '/status', { isActive: false }).expect(403);
    await post(url + '/reset-password', {}, admin).expect(403);
    await patch(url, { email: email() }).expect(403);
    await get(globalPath, admin).expect(200);
    await db.manager.delete(StudentProfile, { userId: student.id });
    await post(role(student), {}, admin).expect(201);
    expect(
      await db.manager.countBy(StudentProfile, { userId: student.id }),
    ).toBe(1);
  });
  it('enrolls in explicit modes only and never rewrites an existing account', async () => {
    const data = create();
    const r = await post(roster(a), data).expect(201);
    const created = r.body as NewEnrollment;
    expect(created.accountCreated).toBe(true);
    expect(created.temporaryPassword).toBeTruthy();
    expect(r.headers['cache-control']).toBe('no-store');
    const snapshot = () =>
      db.manager.findOneOrFail(User, {
        where: { id: created.student.id },
        select: {
          id: true,
          email: true,
          passwordHash: true,
          tokenVersion: true,
          mustChangePassword: true,
          updatedAt: true,
        },
        relations: { studentProfile: true, userRoles: true },
      });
    const before = await snapshot();
    await post(roster(a), data).expect(409);
    await post(roster(a), existing(before)).expect(409);
    await join(b, before);
    await join(foreign, before, other);
    expect(await snapshot()).toEqual(before);
    expect(await db.manager.countBy(Membership, { studentId: before.id })).toBe(
      3,
    );
    expect((await row(created.membership.id)).createdByUserId).toBe(teacher.id);
    for (const bad of [
      { ...data, mode: 'EXISTING' },
      { ...existing(), studentNumber: null },
      { ...existing(), joinedAt: '2026-01-01' },
      { mode: 'CREATE_NEW', email: email() },
      { mode: 'BAD', email: email() },
      {},
    ])
      await post(roster(a), bad).expect(400);
  });
  it('rejects unusable emails neutrally without creating or repairing accounts', async () => {
    const missing = email();
    const blocked = await account(),
      deleted = await account();
    await db.manager.update(User, blocked.id, { isActive: false });
    await db.manager.softDelete(User, deleted.id);
    await db.manager.delete(StudentProfile, { userId: student.id });
    for (const address of [
      missing,
      teacher.email,
      blocked.email,
      deleted.email,
      student.email,
    ]) {
      const r = await post(roster(a), {
        mode: 'EXISTING',
        email: address,
      }).expect(409);
      expect(r.body).toMatchObject({ code: 'STUDENT_ACCOUNT_UNAVAILABLE' });
      expect(r.text).not.toContain(address);
    }
    await post(roster(a), { ...create(), email: deleted.email }).expect(409);
    expect(await db.manager.existsBy(User, { email: missing })).toBe(false);
    expect(await db.manager.countBy(UserRole, { userId: teacher.id })).toBe(1);
    expect(
      await db.manager.existsBy(StudentProfile, { userId: student.id }),
    ).toBe(false);
    expect(await opened(a)).toBe(0);
  });
  it('restricts student history, search and pagination to a matching owned period', async () => {
    const url = directory + '/' + student.id;
    await http.get(directory).expect(401);
    await get(url).expect(404);
    await get(url + '/memberships').expect(404);
    await post(roster(foreign), existing()).expect(404);
    const external = await join(foreign, student, other);
    await get(url).expect(404);
    const first = await join(a);
    await join(b);
    await join(destination);
    const list = await get(directory)
      .query({ search: 'a-4321', limit: 1 })
      .expect(200);
    expect(list.body).toMatchObject({ total: 1, items: [{ id: student.id }] });
    expect(list.text).not.toMatch(
      /tokenVersion|passwordHash|roles|mustChangePassword|lastLoginAt|temporaryPassword/,
    );
    const mismatch = await get(directory)
      .query({ groupId: b.groupId, academicYearId: next.id })
      .expect(200);
    expect(mismatch.body).toMatchObject({ total: 0 });
    const history = await get(url + '/memberships').expect(200);
    expect(history.body).toMatchObject({ total: 3 });
    expect(history.text).not.toContain(external.id);
    await get(member(a, external.id)).expect(404);
    await get(member(b, first.id)).expect(404);
    await get(member(a, first.id), other).expect(404);
    await get(member(a, first.id)).expect(200);
    await post(member(a, first.id) + '/close', { status: 'EXPELLED' }).expect(
      201,
    );
    expect(
      (
        await get(directory)
          .query({ groupAcademicYearId: a.id, membershipStatus: 'EXPELLED' })
          .expect(200)
      ).body,
    ).toMatchObject({ total: 1 });
    expect(
      (
        await get(url + '/memberships')
          .query({ status: 'EXPELLED', groupId: a.groupId })
          .expect(200)
      ).body,
    ).toMatchObject({ total: 1 });
  });

  it('rolls back registration and transfer when the final membership write fails', async () => {
    const original = operations.openPeriods;
    const failAfterInsert = () =>
      jest
        .spyOn(operations, 'openPeriods')
        .mockImplementationOnce(async (...args) => {
          await original(...args);
          throw new ConflictException('Test rollback');
        });
    const data = create();
    const before = await Promise.all(
      [User, UserRole, StudentProfile].map((t) => db.manager.count(t)),
    );
    const insert = failAfterInsert();
    try {
      await post(roster(a), data).expect(409);
    } finally {
      insert.mockRestore();
    }
    expect(
      await Promise.all(
        [User, UserRole, StudentProfile].map((t) => db.manager.count(t)),
      ),
    ).toEqual(before);
    expect(await opened(a)).toBe(0);
    const source = await join(a);
    const transfer = failAfterInsert();
    try {
      await post(member(a, source.id) + '/transfer', to(b)).expect(409);
    } finally {
      transfer.mockRestore();
    }
    expect((await row(source.id)).status).toBe(Status.ACTIVE);
    expect(await opened(b)).toBe(0);
  });
  it('only closes open periods, including in archived groups and closed calendars', async () => {
    const one = await join(a),
      two = await join(b);
    const url = member(a, one.id);
    for (const status of ['ACTIVE', 'TRANSFERRED', 'OTHER'])
      await post(url + '/close', { status }).expect(400);
    await post(url + '/restore').expect(409);
    await post(url + '/close', { status: 'COMPLETED' }, other).expect(404);
    await patch(
      '/teacher/groups/' + a.groupId + '/archive',
      {},
      teacher,
    ).expect(200);
    await post(roster(a), create()).expect(409);
    await post(url + '/close', { status: 'EXPELLED' }).expect(201);
    await post(url + '/close', { status: 'COMPLETED' }).expect(409);
    await post(url + '/restore').expect(409);
    expect(await row(one.id)).toMatchObject({
      status: Status.EXPELLED,
      studentId: student.id,
      groupAcademicYearId: a.id,
    });
    expect((await row(two.id)).leftAt).toBeNull();
    await closeYear();
    await post(roster(c), create()).expect(409);
    await post(member(b, two.id) + '/close', { status: 'COMPLETED' }).expect(
      201,
    );
    await post(member(b, two.id) + '/restore').expect(409);
    await get('/auth/me', student).expect(200);
    await get(directory + '/' + student.id).expect(200);
    expect((await get(directory).expect(200)).body).toMatchObject({ total: 0 });
    expect(
      (await get(directory + '?membershipStatus=EXPELLED').expect(200)).body,
    ).toMatchObject({ total: 1 });
    expect((await row(one.id)).leftAt!.getTime()).toBeGreaterThan(
      new Date(one.joinedAt).getTime(),
    );
  });
  it('transfers exactly one open membership and preserves shared interval boundaries', async () => {
    const source = await join(a),
      extra = await join(c);
    const url = member(a, source.id) + '/transfer';
    const different = await state(teacher, next);
    await post(url, to(different)).expect(409);
    await post(url, to(a)).expect(409);
    await post(url, to(foreign)).expect(404);
    await post(url, to(c)).expect(409);
    await post(url, to(b), other).expect(404);
    await patch(globalPath + '/' + student.id + '/status', {
      isActive: false,
    }).expect(200);
    await post(url, to(b)).expect(409);
    await patch(globalPath + '/' + student.id + '/status', {
      isActive: true,
    }).expect(200);
    expect((await row(source.id)).status).toBe(Status.ACTIVE);
    const result = (await post(url, to(b)).expect(201)).body as TransferResult;
    expect(result.previousMembership.leftAt).toEqual(
      result.newMembership.joinedAt,
    );
    expect(await row(source.id)).toMatchObject({
      status: Status.TRANSFERRED,
      groupAcademicYearId: a.id,
    });
    expect((await row(source.id)).leftAt).toEqual(
      (await row(result.newMembership.id)).joinedAt,
    );
    expect((await row(extra.id)).status).toBe(Status.ACTIVE);
    await post(url, to(b)).expect(409);
    const archived = await state(teacher);
    await patch(path(archived) + '/archive', {}, teacher).expect(200);
    await post(
      member(b, result.newMembership.id) + '/transfer',
      to(archived),
    ).expect(409);
  });
  it('restores by appending and refuses blocked, duplicate and foreign restores', async () => {
    const source = await join(a);
    const url = member(a, source.id);
    await post(url + '/close', { status: 'ACADEMIC_LEAVE' }).expect(201);
    const historical = await row(source.id);
    await post(url + '/restore', {}, other).expect(404);
    await patch(globalPath + '/' + student.id + '/status', {
      isActive: false,
    }).expect(200);
    await post(url + '/restore').expect(409);
    await patch(globalPath + '/' + student.id + '/status', {
      isActive: true,
    }).expect(200);
    const restored = (await post(url + '/restore').expect(201))
      .body as MembershipRecord;
    expect(restored.id).not.toBe(source.id);
    expect((await row(restored.id)).joinedAt.getTime()).toBeGreaterThanOrEqual(
      historical.leftAt!.getTime(),
    );
    await post(url + '/restore').expect(409);
    expect(await row(source.id)).toEqual(historical);
  });
  it('rejects inconsistent profiles and target interval overlaps during rollover', async () => {
    const missing = await account();
    const expired = await account();
    const first = await join(a);
    const second = await join(a, missing);
    const third = await join(a, expired);
    await db.manager.delete(StudentProfile, { userId: missing.id });
    await db.manager.softDelete(User, expired.id);
    await db.manager.insert(Membership, {
      studentId: student.id,
      groupAcademicYearId: destination.id,
      createdByUserId: teacher.id,
      joinedAt: new Date(Date.now() - 60000),
      leftAt: new Date(Date.now() + 60000),
      status: Status.COMPLETED,
    });
    await closeYear();
    const result = await preview();
    expect(result.summary.eligible).toBe(0);
    expect(result.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          membershipId: first.id,
          reason: 'TARGET_MEMBERSHIP_PERIOD_OVERLAP',
        }),
        expect.objectContaining({
          membershipId: second.id,
          reason: 'STUDENT_PROFILE_INVALID',
        }),
        expect.objectContaining({
          membershipId: third.id,
          reason: 'STUDENT_ACCOUNT_UNAVAILABLE',
        }),
      ]),
    );
    await execute(first.id, second.id, third.id).expect(409);
    expect(await opened(a)).toBe(3);
    expect(await opened(destination)).toBe(0);
  });
  it('rolls back both sides after a failure following the batch insert', async () => {
    const one = await join(a);
    const two = await join(a, await account());
    await closeYear();
    const original = operations.openPeriods;
    const spy = jest
      .spyOn(operations, 'openPeriods')
      .mockImplementationOnce(async (...args) => {
        await original(...args);
        throw new ConflictException('Test rollback');
      });
    try {
      await execute(one.id, two.id).expect(409);
      expect(spy).toHaveBeenCalledTimes(1);
    } finally {
      spy.mockRestore();
    }
    expect(await opened(a)).toBe(2);
    expect(await opened(destination)).toBe(0);
    await execute(one.id, two.id).expect(201);
  });
  it('preserves one active administrator when two multi-role administrators block each other', async () => {
    const peer = await account(RoleCode.ADMIN);
    for (const user of [admin, peer])
      await post('/admin/users/' + user.id + '/student-role', {}, admin).expect(
        201,
      );
    const results = await Promise.all([
      patch(globalPath + '/' + peer.id + '/status', { isActive: false }, admin),
      patch(globalPath + '/' + admin.id + '/status', { isActive: false }, peer),
    ]);
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.every((r) => [200, 401, 403].includes(r.status))).toBe(true);
    expect(
      await db.manager.countBy(User, {
        id: In([admin.id, peer.id]),
        isActive: true,
      }),
    ).toBe(1);
  });
  it('previews open periods without reserving them and identifies ineligible accounts', async () => {
    const first = await join(a),
      inactive = await account(),
      already = await account(),
      past = await account();
    await join(a, inactive);
    await join(a, already);
    await join(destination, already);
    const closed = await join(a, past);
    await post(member(a, closed.id) + '/close', { status: 'COMPLETED' }).expect(
      201,
    );
    await patch(globalPath + '/' + inactive.id + '/status', {
      isActive: false,
    }).expect(200);
    const before = await preview();
    expect(before).toMatchObject({
      canExecute: false,
      blockingReasons: ['SOURCE_ACADEMIC_YEAR_NOT_CLOSED'],
      summary: {
        totalActiveMemberships: 3,
        eligible: 1,
        alreadyEnrolled: 1,
        inactiveAccounts: 1,
      },
    });
    expect(
      before.items.find((i) => i.student?.id === inactive.id)?.reason,
    ).toBe('STUDENT_ACCOUNT_INACTIVE');
    expect(before.items.find((i) => i.student?.id === already.id)?.reason).toBe(
      'TARGET_MEMBERSHIP_ALREADY_EXISTS',
    );
    expect(before.items.some((i) => i.membershipId === closed.id)).toBe(false);
    await execute(first.id).expect(409);
    expect(await opened(a)).toBe(3);
    expect(await opened(destination)).toBe(1);
  });
  it('validates explicit selection, ownership, calendar adjacency and direction', async () => {
    const id = (await join(a)).id;
    const url = path(a) + '/rollover';
    for (const data of [
      {},
      batch(),
      batch(id, id),
      batch(id, id.toUpperCase()),
      batch('bad'),
      batch(...Array.from({ length: 501 }, () => randomUUID())),
      { ...batch(id), confirm: false },
      { ...batch(id), confirm: 'true' },
      { ...batch(id), studentIds: [student.id] },
    ])
      await post(url, data).expect(400);
    await closeYear();
    await post(url, batch(id), other).expect(404);
    for (const target of [foreign, b])
      await post(url, {
        ...batch(id),
        targetGroupAcademicYearId: target.id,
      }).expect(404);
    const later = await state(teacher, await calendar(2122), a.groupId);
    for (const target of [later, a])
      await post(url, {
        ...batch(id),
        targetGroupAcademicYearId: target.id,
      }).expect(409);
    await post(path(destination) + '/rollover', {
      ...batch(id),
      targetGroupAcademicYearId: a.id,
    }).expect(409);
    const otherPeriod = await join(destination);
    const inaccessible = await execute(otherPeriod.id).expect(409);
    expect(inaccessible.text).not.toContain(otherPeriod.id);
    await db.manager.update(AcademicYear, next.id, {
      status: YearStatus.CLOSED,
    });
    await execute(id).expect(409);
    expect(await opened(a)).toBe(1);
  });
  it('atomically rechecks stale previews, transfers only selected students and rejects replay', async () => {
    const first = await join(a),
      secondUser = await account(),
      thirdUser = await account();
    const second = await join(a, secondUser),
      third = await join(a, thirdUser);
    await closeYear();
    expect((await preview()).summary.eligible).toBe(3);
    await join(destination, thirdUser);
    const conflict = await execute(first.id, second.id, third.id).expect(409);
    expect(conflict.body).toMatchObject({
      code: 'ROLLOVER_MEMBERSHIP_CONFLICT',
      conflicts: [
        { membershipId: third.id, reason: 'TARGET_MEMBERSHIP_ALREADY_EXISTS' },
      ],
    });
    expect(await opened(a)).toBe(3);
    expect(await opened(destination)).toBe(1);
    const before = await db.manager.find(User, {
      order: { id: 'ASC' },
      select: {
        id: true,
        passwordHash: true,
        tokenVersion: true,
        updatedAt: true,
      },
    });
    const r = await execute(first.id, second.id).expect(201);
    const result = r.body as RolloverResult;
    expect(result.transferredCount).toBe(2);
    expect(result.items).toHaveLength(2);
    for (const item of result.items) {
      const previous = await row(item.previousMembershipId);
      expect(previous.status).toBe(Status.COMPLETED);
      expect(previous.leftAt?.toISOString()).toBe(result.completedAt);
      expect(await row(item.newMembershipId)).toMatchObject({
        status: Status.ACTIVE,
        studentId: previous.studentId,
        joinedAt: previous.leftAt,
        groupAcademicYearId: destination.id,
      });
    }
    expect(
      await db.manager.find(User, {
        order: { id: 'ASC' },
        select: {
          id: true,
          passwordHash: true,
          tokenVersion: true,
          updatedAt: true,
        },
      }),
    ).toEqual(before);
    expect((await row(third.id)).status).toBe(Status.ACTIVE);
    expect(await db.manager.findOneByOrFail(State, { id: a.id })).toMatchObject(
      { status: 'ACTIVE', studyYear: 2 },
    );
    expect(
      (await db.manager.findOneByOrFail(AcademicYear, { id: year.id })).status,
    ).toBe(YearStatus.CLOSED);
    await execute(first.id, second.id).expect(409);
    expect(await opened(a)).toBe(1);
    expect(await opened(destination)).toBe(3);
  });
  describe('concurrent HTTP transactions', () => {
    async function race(left: request.Test, right: request.Test) {
      const responses = await Promise.all([left, right]);
      expect(responses.map((r) => r.status).sort()).toEqual([201, 409]);
    }
    it('commits only one registration for a normalized email', async () => {
      const data = create();
      await race(
        post(roster(a), data),
        post(
          roster(foreign),
          { ...data, email: data.email.toUpperCase() },
          other,
        ),
      );
      const user = await db.manager.findOneByOrFail(User, {
        email: data.email,
      });
      expect(await db.manager.countBy(UserRole, { userId: user.id })).toBe(1);
      expect(
        await db.manager.countBy(StudentProfile, { userId: user.id }),
      ).toBe(1);
      expect(await db.manager.countBy(Membership, { studentId: user.id })).toBe(
        1,
      );
    });
    it('opens one period on duplicate enrollment', async () => {
      await race(post(roster(a), existing()), post(roster(a), existing()));
      expect(await opened(a)).toBe(1);
    });
    it.each(['transfer', 'close'])(
      'serializes transfer against %s',
      async (operation) => {
        const source = await join(a);
        const url = member(a, source.id);
        await race(
          post(url + '/transfer', to(b)),
          operation === 'close'
            ? post(url + '/close', { status: 'EXPELLED' })
            : post(url + '/transfer', to(c)),
        );
        const previous = await row(source.id);
        expect(previous.leftAt).not.toBeNull();
        const open = await db.manager.findBy(Membership, {
          studentId: student.id,
          leftAt: IsNull(),
        });
        if (previous.status === Status.TRANSFERRED) {
          expect(open).toHaveLength(1);
          expect(open[0].joinedAt).toEqual(previous.leftAt);
        } else {
          expect(previous.status).toBe(Status.EXPELLED);
          expect(open).toHaveLength(0);
        }
      },
    );
    it('appends exactly one period when restoring twice', async () => {
      const source = await join(a);
      const url = member(a, source.id);
      await post(url + '/close', { status: 'COMPLETED' }).expect(201);
      await race(post(url + '/restore'), post(url + '/restore'));
      expect(await opened(a)).toBe(1);
      expect(
        await db.manager.countBy(Membership, { groupAcademicYearId: a.id }),
      ).toBe(2);
      expect((await row(source.id)).status).toBe(Status.COMPLETED);
    });
    it.each(['rollover', 'close'])(
      'serializes rollover against %s',
      async (operation) => {
        const one = await join(a),
          two = await join(a, await account());
        await closeYear();
        await race(
          execute(one.id, two.id),
          operation === 'close'
            ? post(member(a, one.id) + '/close', { status: 'EXPELLED' })
            : execute(one.id, two.id),
        );
        const moved = (await row(one.id)).status === Status.COMPLETED;
        expect(await opened(destination)).toBe(moved ? 2 : 0);
        expect(await opened(a)).toBe(moved ? 0 : 1);
        expect((await row(two.id)).status).toBe(
          moved ? Status.COMPLETED : Status.ACTIVE,
        );
      },
    );
    it.each(['archive', 'close', 'block'])(
      'linearizes enrollment against %s',
      async (action) => {
        await db.manager.update(AcademicYear, year.id, {
          status: YearStatus.ACTIVE,
        });
        const restriction =
          action === 'archive'
            ? patch('/teacher/groups/' + a.groupId + '/archive', {}, teacher)
            : action === 'block'
              ? patch(globalPath + '/' + student.id + '/status', {
                  isActive: false,
                })
              : patch('/admin/academic-years/' + year.id + '/close');
        const [enrollment, change] = await Promise.all([
          post(roster(a), existing()),
          restriction,
        ]);
        expect(change.status).toBe(200);
        expect([201, 409]).toContain(enrollment.status);
        expect(await opened(a)).toBe(enrollment.status === 201 ? 1 : 0);
        if (action === 'archive')
          expect(
            (await db.manager.findOneByOrFail(Group, { id: a.groupId })).status,
          ).toBe('ARCHIVED');
        if (action === 'close')
          expect(
            (await db.manager.findOneByOrFail(AcademicYear, { id: year.id }))
              .status,
          ).toBe('CLOSED');
        if (action === 'block')
          expect(
            (await db.manager.findOneByOrFail(User, { id: student.id }))
              .isActive,
          ).toBe(false);
        await post(roster(a), existing()).expect(409);
      },
    );
  });
});
