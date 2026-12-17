import { ConflictException, Injectable } from '@nestjs/common';
import { DataSource, EntityManager, In, IsNull, MoreThan } from 'typeorm';
import {
  AcademicYear,
  AcademicYearStatus as YearStatus,
} from '../academic/academic.entity';
import { fail, write } from '../common/domain';
import { ownedGroup, groupState } from '../groups/group-access';
import {
  GroupAcademicYear as State,
  StudentGroupMembership as Membership,
  StudentGroupMembershipStatus as Status,
} from '../groups/groups.entity';
import {
  accounts,
  accountIssue,
  Location,
  lockLocations,
  requireActive,
  Reason,
  targetIssues,
  finish,
  openPeriods,
} from './membership-operations';
import { ExecuteRolloverDto } from './membership.dto';
import { studentIdentity } from './student.mapper';

function summaryOf(state: State, year: AcademicYear) {
  return {
    groupAcademicYearId: state.id,
    academicYear: year.name,
    academicYearStatus: year.status,
    studyYear: state.studyYear,
  };
}
const notClosed = 'SOURCE_ACADEMIC_YEAR_NOT_CLOSED';
@Injectable()
export class RolloverService {
  constructor(private readonly db: DataSource) {}
  private async plan(
    m: EntityManager,
    owner: string,
    path: Location,
    targetId: string,
    execute: boolean,
  ) {
    let source: State, target: State;
    if (execute) {
      const [from, to] = await lockLocations(m, owner, [
        path,
        { groupId: path.groupId, groupYearId: targetId },
      ]);
      requireActive(to);
      source = from.state;
      target = to.state;
      // Row locks alone cannot protect the gap between two years from a new
      // calendar insert. Allow other readers and rollovers while freezing writes.
      await m.query('LOCK TABLE academic_years IN SHARE MODE');
    } else {
      const group = await ownedGroup(m, owner, path.groupId);
      source = await groupState(m, group, path.groupYearId);
      target = await groupState(m, group, targetId);
      requireActive({ group, state: target });
    }
    const year = await m.findOneByOrFail(AcademicYear, {
      id: source.academicYearId,
    });
    const next = await m.findOne(AcademicYear, {
      where: { startDate: MoreThan(year.endDate) },
      order: { startDate: 'ASC' },
    });
    if (!next || next.id !== target.academicYearId)
      fail(409, 'INVALID_ROLLOVER_TARGET');
    if (next.status === YearStatus.CLOSED)
      fail(409, 'ROLLOVER_TARGET_NOT_AVAILABLE');
    const canExecute = year.status === YearStatus.CLOSED;
    if (execute && !canExecute) fail(409, notClosed);
    return {
      source: summaryOf(source, year),
      target: summaryOf(target, next),
      targetState: target,
      canExecute,
    };
  }
  private async candidates(
    m: EntityManager,
    sourceId: string,
    targetId: string,
    ids?: string[],
  ) {
    const query = m
      .createQueryBuilder(Membership, 'period')
      .where({
        groupAcademicYearId: sourceId,
        ...(ids ? { id: In(ids) } : { leftAt: IsNull() }),
      })
      .orderBy('period.id', 'ASC');
    if (ids) query.setLock('pessimistic_write');
    const rows = await query.getMany();
    if (ids && ids.length !== rows.length)
      fail(409, 'ROLLOVER_MEMBERSHIP_CONFLICT');
    const studentIds = rows.map((row) => row.studentId);
    const students = new Map(
      (await accounts(m, { ids: studentIds }, !!ids)).map((u) => [u.id, u]),
    );
    const at = new Date();
    const issues = await targetIssues(m, targetId, studentIds, at);
    const items = rows.map((row) => {
      const user = students.get(row.studentId);
      const reason = row.leftAt
        ? Reason.Closed
        : row.joinedAt >= at
          ? Reason.Time
          : (accountIssue(user) ?? issues.get(row.studentId) ?? null);
      return {
        membershipId: row.id,
        student: user ? studentIdentity(user) : null,
        eligible: !reason,
        reason,
      };
    });
    return { items, rows, studentIds, at };
  }
  preview(owner: string, path: Location, targetId: string) {
    return this.db.transaction('REPEATABLE READ', async (m) => {
      const { source, target, canExecute } = await this.plan(
        m,
        owner,
        path,
        targetId,
        false,
      );
      const { items } = await this.candidates(
        m,
        source.groupAcademicYearId,
        target.groupAcademicYearId,
      );
      return {
        source,
        target,
        canExecute,
        blockingReasons: canExecute ? [] : [notClosed],
        items,
        summary: {
          totalActiveMemberships: items.length,
          eligible: items.filter((i) => i.eligible).length,
          alreadyEnrolled: items.filter((i) => i.reason === Reason.Open).length,
          inactiveAccounts: items.filter((i) => i.reason === Reason.Inactive)
            .length,
        },
      };
    });
  }
  execute(owner: string, path: Location, dto: ExecuteRolloverDto) {
    return write(this.db, async (m) => {
      const { source, targetState } = await this.plan(
        m,
        owner,
        path,
        dto.targetGroupAcademicYearId,
        true,
      );
      const { items, rows, studentIds, at } = await this.candidates(
        m,
        source.groupAcademicYearId,
        targetState.id,
        dto.membershipIds,
      );
      const conflicts = items
        .filter((i) => !i.eligible)
        .map(({ membershipId, reason }) => ({ membershipId, reason }));
      if (conflicts.length)
        throw new ConflictException({
          statusCode: 409,
          code: 'ROLLOVER_MEMBERSHIP_CONFLICT',
          message: 'Refresh the preview and review selected memberships',
          conflicts,
        });
      await finish(m, rows, Status.COMPLETED, at);
      const created = await openPeriods(m, owner, targetState, studentIds, at);
      const byStudent = new Map(created.map((row) => [row.studentId, row.id]));
      return {
        sourceGroupAcademicYearId: source.groupAcademicYearId,
        targetGroupAcademicYearId: targetState.id,
        transferredCount: rows.length,
        completedAt: at,
        items: rows.map((row) => ({
          studentId: row.studentId,
          previousMembershipId: row.id,
          newMembershipId: byStudent.get(row.studentId)!,
        })),
      };
    });
  }
}
