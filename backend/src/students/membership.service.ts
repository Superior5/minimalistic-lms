import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { lockedYear } from '../academic/locked-year';
import { AcademicYearStatus } from '../academic/academic.entity';
import { fail, write } from '../common/domain';
import { ownedGroup, groupState } from '../groups/group-access';
import {
  GroupAcademicYear as State,
  StudentGroupMembership as Membership,
  StudentGroupMembershipStatus as Status,
} from '../groups/groups.entity';
import { StudentRegistrationService } from './student-registration.service';
import { studentIdentity, studentView, membershipView } from './student.mapper';
import {
  CloseMembershipDto,
  Enrollment,
  TransferMembershipDto,
} from './membership.dto';
import {
  Location,
  Path,
  requireActive,
  lockLocations,
  lockMembership,
  availableStudent,
  targetIssues,
  Reason,
  finish,
  openPeriods,
  ensureOpen,
} from './membership-operations';

@Injectable()
export class MembershipService {
  constructor(
    private readonly db: DataSource,
    private readonly registration: StudentRegistrationService,
  ) {}
  private async calendar(m: EntityManager, state: State) {
    const year = await lockedYear(m, state.academicYearId, 'pessimistic_read');
    if (year.status === AcademicYearStatus.CLOSED)
      fail(409, 'ACADEMIC_YEAR_CLOSED');
  }
  private async checkTarget(
    m: EntityManager,
    state: State,
    id: string,
    at: Date,
    transfer = false,
  ) {
    const issue = (await targetIssues(m, state.id, [id], at)).get(id);
    if (issue === Reason.Open)
      fail(
        409,
        transfer
          ? 'TRANSFER_TARGET_MEMBERSHIP_EXISTS'
          : 'MEMBERSHIP_ALREADY_EXISTS',
      );
    if (issue) fail(409, 'MEMBERSHIP_PERIOD_OVERLAP');
  }
  enroll(owner: string, path: Location, dto: Enrollment) {
    return write(
      this.db,
      async (m) => {
        const [target] = await lockLocations(m, owner, [path]);
        requireActive(target);
        await this.calendar(m, target.state);
        const account =
          dto.mode === 'CREATE_NEW'
            ? await this.registration.register(
                m,
                dto,
                owner,
                'STUDENT_ACCOUNT_UNAVAILABLE',
              )
            : { user: await availableStudent(m, { email: dto.email }) };
        const { user } = account;
        const at = new Date();
        await this.checkTarget(m, target.state, user.id, at);
        const [membership] = await openPeriods(
          m,
          owner,
          target.state,
          [user.id],
          at,
        );
        const data = {
          student: studentIdentity(user),
          membership: membershipView(membership),
        };
        return 'temporaryPassword' in account
          ? {
              ...data,
              accountCreated: true as const,
              temporaryPassword: account.temporaryPassword,
            }
          : { ...data, accountCreated: false as const };
      },
      { uq_users_email: 'STUDENT_ACCOUNT_UNAVAILABLE' },
    );
  }
  async detail(owner: string, path: Path) {
    const m = this.db.manager;
    const group = await ownedGroup(m, owner, path.groupId);
    const state = await groupState(m, group, path.groupYearId);
    const row =
      (await m.findOne(Membership, {
        where: { id: path.membershipId, groupAcademicYearId: state.id },
        withDeleted: true,
        relations: { student: { studentProfile: true } },
      })) ?? fail(404, 'MEMBERSHIP_NOT_FOUND');
    return { ...membershipView(row), student: studentView(row.student) };
  }
  close(owner: string, path: Path, dto: CloseMembershipDto) {
    return write(this.db, async (m) => {
      // Closing is permitted even after a group archive or calendar close.
      const [source] = await lockLocations(m, owner, [path]);
      const row = await lockMembership(m, source.state, path.membershipId);
      const at = new Date();
      await finish(m, [row], dto.status, at);
      return { ...membershipView(row), status: dto.status, leftAt: at };
    });
  }
  transfer(owner: string, path: Path, dto: TransferMembershipDto) {
    return write(this.db, async (m) => {
      const [source, target] = await lockLocations(m, owner, [
        path,
        {
          groupId: dto.targetGroupId,
          groupYearId: dto.targetGroupAcademicYearId,
        },
      ]);
      if (source.group.id === target.group.id)
        fail(409, 'INVALID_TRANSFER_TARGET');
      if (source.state.academicYearId !== target.state.academicYearId)
        fail(409, 'TRANSFER_ACADEMIC_YEAR_MISMATCH');
      requireActive(source);
      requireActive(target);
      await this.calendar(m, source.state);
      const row = await lockMembership(m, source.state, path.membershipId);
      await availableStudent(m, { ids: [row.studentId] });
      const at = new Date();
      ensureOpen(row, at);
      await this.checkTarget(m, target.state, row.studentId, at, true);
      await finish(m, [row], Status.TRANSFERRED, at);
      const [next] = await openPeriods(
        m,
        owner,
        target.state,
        [row.studentId],
        at,
      );
      return {
        previousMembership: {
          ...membershipView(row),
          status: Status.TRANSFERRED,
          leftAt: at,
        },
        newMembership: membershipView(next),
      };
    });
  }
  restore(owner: string, path: Path) {
    return write(this.db, async (m) => {
      const [target] = await lockLocations(m, owner, [path]);
      requireActive(target);
      await this.calendar(m, target.state);
      const row = await lockMembership(m, target.state, path.membershipId);
      if (!row.leftAt) fail(409, 'MEMBERSHIP_NOT_CLOSED');
      await availableStudent(m, { ids: [row.studentId] });
      const at = new Date();
      await this.checkTarget(m, target.state, row.studentId, at);
      const [next] = await openPeriods(
        m,
        owner,
        target.state,
        [row.studentId],
        at,
      );
      return membershipView(next);
    });
  }
}
