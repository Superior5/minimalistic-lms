import { EntityManager, In, IsNull, MoreThan } from 'typeorm';
import { fail } from '../common/domain';
import { ownedGroup, groupState } from '../groups/group-access';
import {
  Group,
  GroupStatus,
  GroupAcademicYear as State,
  GroupAcademicYearStatus as StateStatus,
  StudentGroupMembership as Membership,
  StudentGroupMembershipStatus as Status,
} from '../groups/groups.entity';
import { RoleCode } from '../users/constants/role-code.enum';
import { User } from '../users/entities';

export interface Location {
  groupId: string;
  groupYearId: string;
}
export interface Path extends Location {
  membershipId: string;
}
export interface Context {
  group: Group;
  state: State;
}

// Complete the group lock phase before locking any child. Sort each set by
// canonical UUID so opposite transfers take the same locks in the same order.
export async function lockLocations(
  m: EntityManager,
  owner: string,
  paths: Location[],
) {
  const normalized = paths.map((p) => ({
    groupId: p.groupId.toLowerCase(),
    groupYearId: p.groupYearId.toLowerCase(),
  }));
  const groups = new Map<string, Group>();
  for (const id of [...new Set(normalized.map((p) => p.groupId))].sort())
    groups.set(id, await ownedGroup(m, owner, id, true));
  const contexts = new Map<Location, Context>();
  for (const p of [...normalized].sort((a, b) =>
    a.groupYearId.localeCompare(b.groupYearId),
  )) {
    const group = groups.get(p.groupId)!;
    contexts.set(p, {
      group,
      state: await groupState(m, group, p.groupYearId, true),
    });
  }
  return normalized.map((p) => contexts.get(p)!);
}
export function requireActive({ group, state }: Context) {
  if (group.status !== GroupStatus.ACTIVE) fail(409, 'GROUP_NOT_ACTIVE');
  if (state.status !== StateStatus.ACTIVE)
    fail(409, 'GROUP_ACADEMIC_YEAR_NOT_ACTIVE');
}
export async function lockMembership(
  m: EntityManager,
  state: State,
  id: string,
) {
  return (
    (await m.findOne(Membership, {
      where: { id, groupAcademicYearId: state.id },
      lock: { mode: 'pessimistic_write' },
    })) ?? fail(404, 'MEMBERSHIP_NOT_FOUND')
  );
}

export enum Reason {
  Inactive = 'STUDENT_ACCOUNT_INACTIVE',
  Unavailable = 'STUDENT_ACCOUNT_UNAVAILABLE',
  Profile = 'STUDENT_PROFILE_INVALID',
  Open = 'TARGET_MEMBERSHIP_ALREADY_EXISTS',
  Overlap = 'TARGET_MEMBERSHIP_PERIOD_OVERLAP',
  Closed = 'MEMBERSHIP_ALREADY_CLOSED',
  Time = 'MEMBERSHIP_TIME_CONFLICT',
}
export function accountIssue(user?: User) {
  if (
    !user ||
    user.deletedAt ||
    !user.userRoles.some((r) => r.role.code === RoleCode.STUDENT)
  )
    return Reason.Unavailable;
  if (!user.isActive) return Reason.Inactive;
  if (!user.studentProfile) return Reason.Profile;
  return null;
}
export async function accounts(
  m: EntityManager,
  where: { email: string } | { ids: string[] },
  lock: boolean,
) {
  if ('ids' in where && !where.ids.length) return [];
  const criteria =
    'email' in where ? { email: where.email } : { id: In(where.ids) };
  if (lock) {
    // Re-read roles and profiles after waiting for any concurrent account write.
    const locked = await m
      .createQueryBuilder(User, 'account')
      .withDeleted()
      .select('account.id')
      .where(criteria)
      .orderBy('account.id', 'ASC')
      .setLock('pessimistic_write')
      .getMany();
    if (!locked.length) return [];
  }
  return m.find(User, {
    where: criteria,
    withDeleted: true,
    relations: { studentProfile: true, userRoles: { role: true } },
  });
}
export async function availableStudent(
  m: EntityManager,
  where: { email: string } | { ids: string[] },
) {
  const [user] = await accounts(m, where, true);
  if (accountIssue(user)) fail(409, 'STUDENT_ACCOUNT_UNAVAILABLE');
  return user;
}
export async function targetIssues(
  m: EntityManager,
  groupAcademicYearId: string,
  studentIds: string[],
  at: Date,
) {
  const issues = new Map<string, Reason>();
  if (!studentIds.length) return issues;
  const pair = { studentId: In(studentIds), groupAcademicYearId };
  const conflicts = await m.find(Membership, {
    where: [
      { ...pair, leftAt: IsNull() },
      { ...pair, leftAt: MoreThan(at) },
    ],
    select: { studentId: true, leftAt: true },
  });
  for (const row of conflicts)
    if (!issues.has(row.studentId) || !row.leftAt)
      issues.set(row.studentId, row.leftAt ? Reason.Overlap : Reason.Open);
  return issues;
}
export function ensureOpen(row: Membership, at: Date) {
  if (row.leftAt || row.status !== Status.ACTIVE)
    fail(409, 'MEMBERSHIP_ALREADY_CLOSED');
  if (row.joinedAt >= at) fail(409, 'MEMBERSHIP_TIME_CONFLICT');
}
export async function finish(
  m: EntityManager,
  rows: Membership[],
  status: Exclude<Status, Status.ACTIVE>,
  at: Date,
) {
  for (const row of rows) ensureOpen(row, at);
  const result = await m.update(
    Membership,
    { id: In(rows.map((r) => r.id)), leftAt: IsNull(), status: Status.ACTIVE },
    { leftAt: at, status },
  );
  if (result.affected !== rows.length) fail(409, 'MEMBERSHIP_ALREADY_CLOSED');
}
export async function openPeriods(
  m: EntityManager,
  actor: string,
  state: State,
  studentIds: string[],
  at: Date,
) {
  const periods = studentIds.map((studentId) =>
    m.create(Membership, {
      studentId,
      groupAcademicYearId: state.id,
      joinedAt: at,
      leftAt: null,
      status: Status.ACTIVE,
      createdByUserId: actor,
    }),
  );
  await m.insert(Membership, periods);
  return periods;
}
