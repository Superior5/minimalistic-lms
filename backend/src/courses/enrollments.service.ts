import { ConflictException, Injectable } from '@nestjs/common';
import { DataSource, EntityManager, In, IsNull } from 'typeorm';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { fail, write } from '../common/domain';
import { pagination, result } from '../common/page.dto';
import { studentIdentity } from '../students/student.mapper';
import { RoleCode } from '../users/constants/role-code.enum';
import { User } from '../users/entities';
import {
  Group,
  GroupAcademicYear as GroupState,
  StudentGroupMembership as Membership,
  StudentGroupMembershipStatus as MembershipStatus,
} from '../groups/groups.entity';
import {
  CourseEnrollment,
  CourseEnrollmentDecisionAction,
  CourseEnrollmentManualDecision,
  CourseEnrollmentSource,
  CourseEnrollmentStatus,
  CourseOffering,
  CourseOfferingGroup,
  CourseOfferingStatus,
  CourseStatus,
} from './courses.entity';
import {
  CourseAccessPolicy,
  loadOfferingForManage,
  lockOpenPeriod,
} from './courses.access';
import { EnrollmentSyncAction } from './courses.rules';
import {
  appendStatusEvent,
  latestOverride,
  latestOverrides,
  transitionEnrollment,
  type OverrideAction,
} from './enrollment-helpers';
import {
  ClearEnrollmentOverrideDto,
  CreateManualEnrollmentDto,
  EnrollmentQueryDto,
  EnrollmentSyncDto,
  UpdateEnrollmentStatusDto,
} from './courses.dto';
import {
  EnrollmentDiffItem,
  EnrollmentDiffView,
  EnrollmentGroundView,
  EnrollmentsPage,
  EnrollmentSyncResult,
  EnrollmentView,
} from './courses.response';

function enrollmentView(
  enrollment: CourseEnrollment,
  override: OverrideAction | null,
): EnrollmentView {
  return {
    id: enrollment.id,
    courseOfferingId: enrollment.courseOfferingId,
    student: studentIdentity(enrollment.student),
    status: enrollment.status,
    statusChangedAt: enrollment.statusChangedAt,
    manualOverride: override,
    createdAt: enrollment.createdAt,
    updatedAt: enrollment.updatedAt,
  };
}

@Injectable()
export class EnrollmentsService {
  constructor(
    private readonly db: DataSource,
    private readonly policy: CourseAccessPolicy,
  ) {}

  private async viewById(
    m: EntityManager,
    id: string,
  ): Promise<EnrollmentView> {
    const enrollment = await m.findOne(CourseEnrollment, {
      where: { id },
      relations: { student: true },
    });
    if (!enrollment) fail(404, 'COURSE_ENROLLMENT_NOT_FOUND');
    return enrollmentView(enrollment, await latestOverride(m, id));
  }

  async list(
    user: AuthenticatedUser,
    courseId: string,
    offeringId: string,
    q: EnrollmentQueryDto,
  ): Promise<EnrollmentsPage> {
    const m = this.db.manager;
    await loadOfferingForManage(m, user, this.policy, courseId, offeringId);
    const builder = m
      .getRepository(CourseEnrollment)
      .createQueryBuilder('enrollment')
      .innerJoinAndSelect('enrollment.student', 'student')
      .where('enrollment.courseOfferingId = :offeringId', { offeringId });
    if (q.status)
      builder.andWhere('enrollment.status = :status', { status: q.status });
    if (q.search)
      builder.andWhere(
        '(student.email ILIKE :search OR student.firstName ILIKE :search OR student.lastName ILIKE :search OR student.middleName ILIKE :search)',
        { search: '%' + q.search + '%' },
      );
    const { skip, take } = pagination(q);
    const [rows, total] = await builder
      .orderBy('student.lastName', 'ASC')
      .addOrderBy('student.firstName', 'ASC')
      .addOrderBy('enrollment.id', 'ASC')
      .skip(skip)
      .take(take)
      .getManyAndCount();
    const overrides = await latestOverrides(
      m,
      rows.map((row) => row.id),
    );
    return result(
      q,
      rows.map((row) => enrollmentView(row, overrides.get(row.id) ?? null)),
      total,
    );
  }

  createManual(
    user: AuthenticatedUser,
    courseId: string,
    offeringId: string,
    dto: CreateManualEnrollmentDto,
  ): Promise<EnrollmentView> {
    return write(this.db, async (m) => {
      const { course, offering } = await loadOfferingForManage(
        m,
        user,
        this.policy,
        courseId,
        offeringId,
        true,
      );
      await lockOpenPeriod(m, offering.academicTermId);
      if (course.status === CourseStatus.ARCHIVED) fail(409, 'COURSE_ARCHIVED');
      if (
        offering.status !== CourseOfferingStatus.DRAFT &&
        offering.status !== CourseOfferingStatus.ACTIVE
      )
        fail(409, 'COURSE_OFFERING_NOT_OPEN');
      const student = await m.findOne(User, {
        where: { id: dto.studentId },
        withDeleted: true,
        relations: { userRoles: { role: true }, studentProfile: true },
      });
      if (!student) fail(404, 'STUDENT_NOT_FOUND');
      if (
        student.deletedAt ||
        !student.isActive ||
        !student.studentProfile ||
        !student.userRoles.some((role) => role.role.code === RoleCode.STUDENT)
      )
        fail(409, 'STUDENT_ACCOUNT_UNAVAILABLE');
      const at = new Date();
      let enrollment = await m.findOne(CourseEnrollment, {
        where: { courseOfferingId: offering.id, studentId: student.id },
      });
      if (enrollment?.status === CourseEnrollmentStatus.ACTIVE)
        fail(409, 'COURSE_ENROLLMENT_ALREADY_ACTIVE');
      if (enrollment) {
        enrollment = await transitionEnrollment(m, enrollment, {
          toStatus: CourseEnrollmentStatus.ACTIVE,
          at,
          actorUserId: user.id,
          reason: dto.reason,
          source: CourseEnrollmentSource.MANUAL,
        });
      } else {
        enrollment = await m.save(
          m.create(CourseEnrollment, {
            courseOfferingId: offering.id,
            studentId: student.id,
            status: CourseEnrollmentStatus.ACTIVE,
            statusChangedAt: at,
          }),
        );
        await appendStatusEvent(m, {
          enrollmentId: enrollment.id,
          fromStatus: null,
          toStatus: CourseEnrollmentStatus.ACTIVE,
          occurredAt: at,
          actorUserId: user.id,
          reason: dto.reason,
          source: CourseEnrollmentSource.MANUAL,
        });
      }
      await m.save(
        m.create(CourseEnrollmentManualDecision, {
          courseEnrollmentId: enrollment.id,
          action: CourseEnrollmentDecisionAction.INCLUDE,
          actorUserId: user.id,
          reason: dto.reason,
          decidedAt: at,
        }),
      );
      return this.viewById(m, enrollment.id);
    });
  }

  changeStatus(
    user: AuthenticatedUser,
    courseId: string,
    offeringId: string,
    enrollmentId: string,
    dto: UpdateEnrollmentStatusDto,
  ): Promise<EnrollmentView> {
    return write(this.db, async (m) => {
      const { offering } = await loadOfferingForManage(
        m,
        user,
        this.policy,
        courseId,
        offeringId,
        true,
      );
      await lockOpenPeriod(m, offering.academicTermId);
      if (offering.status === CourseOfferingStatus.ARCHIVED)
        fail(409, 'COURSE_OFFERING_ARCHIVED');
      const enrollment = await m.findOne(CourseEnrollment, {
        where: { id: enrollmentId, courseOfferingId: offering.id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!enrollment) fail(404, 'COURSE_ENROLLMENT_NOT_FOUND');
      if (enrollment.status === dto.status)
        return this.viewById(m, enrollment.id);
      if (dto.status === CourseEnrollmentStatus.ACTIVE) {
        if (offering.status !== CourseOfferingStatus.ACTIVE)
          fail(409, 'COURSE_OFFERING_NOT_ACTIVE');
      }
      const at = new Date();
      await transitionEnrollment(m, enrollment, {
        toStatus: dto.status,
        at,
        actorUserId: user.id,
        reason: dto.reason,
        source: CourseEnrollmentSource.MANUAL,
      });
      await m.save(
        m.create(CourseEnrollmentManualDecision, {
          courseEnrollmentId: enrollment.id,
          action:
            dto.status === CourseEnrollmentStatus.ACTIVE
              ? CourseEnrollmentDecisionAction.INCLUDE
              : CourseEnrollmentDecisionAction.EXCLUDE,
          actorUserId: user.id,
          reason: dto.reason,
          decidedAt: at,
        }),
      );
      return this.viewById(m, enrollment.id);
    });
  }

  clearOverride(
    user: AuthenticatedUser,
    courseId: string,
    offeringId: string,
    enrollmentId: string,
    dto: ClearEnrollmentOverrideDto,
  ): Promise<EnrollmentView> {
    return write(this.db, async (m) => {
      const { offering } = await loadOfferingForManage(
        m,
        user,
        this.policy,
        courseId,
        offeringId,
        true,
      );
      await lockOpenPeriod(m, offering.academicTermId);
      if (offering.status === CourseOfferingStatus.ARCHIVED)
        fail(409, 'COURSE_OFFERING_ARCHIVED');
      const enrollment = await m.findOne(CourseEnrollment, {
        where: { id: enrollmentId, courseOfferingId: offering.id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!enrollment) fail(404, 'COURSE_ENROLLMENT_NOT_FOUND');
      const override = await latestOverride(m, enrollment.id);
      if (!override) fail(409, 'ENROLLMENT_OVERRIDE_NOT_FOUND');
      await m.save(
        m.create(CourseEnrollmentManualDecision, {
          courseEnrollmentId: enrollment.id,
          action: CourseEnrollmentDecisionAction.CLEAR,
          actorUserId: user.id,
          reason: dto.reason,
          decidedAt: new Date(),
        }),
      );
      return this.viewById(m, enrollment.id);
    });
  }

  async diff(
    user: AuthenticatedUser,
    courseId: string,
    offeringId: string,
  ): Promise<EnrollmentDiffView> {
    const m = this.db.manager;
    await loadOfferingForManage(m, user, this.policy, courseId, offeringId);
    const offering = await m.findOneByOrFail(CourseOffering, {
      id: offeringId,
    });
    return this.computeDiff(m, offering);
  }

  private async computeDiff(
    m: EntityManager,
    offering: CourseOffering,
  ): Promise<EnrollmentDiffView> {
    const links = await m.find(CourseOfferingGroup, {
      where: { courseOfferingId: offering.id, endedAt: IsNull() },
      relations: { groupAcademicYear: { group: true } },
    });
    const linksByState = new Map(
      links.map((link) => [link.groupAcademicYearId, link]),
    );
    const stateIds = [...linksByState.keys()];
    const memberships = stateIds.length
      ? await m.find(Membership, {
          where: {
            groupAcademicYearId: In(stateIds),
            leftAt: IsNull(),
            status: MembershipStatus.ACTIVE,
          },
          select: {
            id: true,
            studentId: true,
            groupAcademicYearId: true,
          },
        })
      : [];
    const grounds = new Map<string, EnrollmentGroundView[]>();
    for (const membership of memberships) {
      const link = linksByState.get(membership.groupAcademicYearId);
      if (!link) continue;
      const state = link.groupAcademicYear;
      const group = state.group;
      const list = grounds.get(membership.studentId) ?? [];
      list.push({
        courseOfferingGroupId: link.id,
        groupAcademicYearId: state.id,
        groupId: state.groupId,
        groupCode: group.code,
        groupName: group.name,
      });
      grounds.set(membership.studentId, list);
    }

    const enrollments = await m.find(CourseEnrollment, {
      where: { courseOfferingId: offering.id },
    });
    const byStudent = new Map(
      enrollments.map((enrollment) => [enrollment.studentId, enrollment]),
    );
    const overrides = await latestOverrides(
      m,
      enrollments.map((enrollment) => enrollment.id),
    );
    const keys = new Set<string>(grounds.keys());
    for (const enrollment of enrollments) {
      if (
        enrollment.status === CourseEnrollmentStatus.ACTIVE ||
        overrides.has(enrollment.id)
      )
        keys.add(enrollment.studentId);
    }
    const studentIds = [...keys];
    const users = studentIds.length
      ? await m.find(User, {
          where: { id: In(studentIds) },
          withDeleted: true,
        })
      : [];
    const usersById = new Map(users.map((user) => [user.id, user]));
    const items: EnrollmentDiffItem[] = studentIds.map((studentId) => {
      const enrollment = byStudent.get(studentId);
      const override = enrollment
        ? (overrides.get(enrollment.id) ?? null)
        : null;
      const studentGrounds = grounds.get(studentId) ?? [];
      const currentActive =
        enrollment?.status === CourseEnrollmentStatus.ACTIVE;
      const desired =
        override !== CourseEnrollmentDecisionAction.EXCLUDE &&
        (studentGrounds.length > 0 ||
          override === CourseEnrollmentDecisionAction.INCLUDE);
      let proposedAction = EnrollmentSyncAction.NONE;
      let reason: string | null = null;
      if (desired && !currentActive) {
        proposedAction = EnrollmentSyncAction.ADD;
        reason =
          override === CourseEnrollmentDecisionAction.INCLUDE &&
          !studentGrounds.length
            ? 'MANUAL_INCLUDE'
            : 'ACTIVE_GROUP_GROUND';
      } else if (!desired && currentActive) {
        proposedAction = EnrollmentSyncAction.REMOVE;
        reason =
          override === CourseEnrollmentDecisionAction.EXCLUDE
            ? 'MANUAL_EXCLUDE'
            : 'NO_ACTIVE_GROUP_GROUND';
      } else if (override) {
        reason =
          override === CourseEnrollmentDecisionAction.INCLUDE
            ? 'MANUAL_INCLUDE'
            : 'MANUAL_EXCLUDE';
      }
      const user = usersById.get(studentId);
      return {
        student: user
          ? studentIdentity(user)
          : {
              id: studentId,
              email: '',
              firstName: '',
              lastName: '',
              middleName: null,
              isActive: false,
            },
        enrollmentId: enrollment?.id ?? null,
        currentStatus: enrollment?.status ?? null,
        statusChangedAt: enrollment?.statusChangedAt ?? null,
        grounds: studentGrounds,
        manualOverride: override,
        proposedAction,
        reason,
      };
    });
    items.sort(
      (a, b) =>
        a.student.lastName.localeCompare(b.student.lastName) ||
        a.student.firstName.localeCompare(b.student.firstName) ||
        a.student.id.localeCompare(b.student.id),
    );
    return {
      offeringId: offering.id,
      generatedAt: new Date(),
      summary: {
        add: items.filter(
          (item) => item.proposedAction === EnrollmentSyncAction.ADD,
        ).length,
        remove: items.filter(
          (item) => item.proposedAction === EnrollmentSyncAction.REMOVE,
        ).length,
        none: items.filter(
          (item) => item.proposedAction === EnrollmentSyncAction.NONE,
        ).length,
      },
      items,
    };
  }

  sync(
    user: AuthenticatedUser,
    courseId: string,
    offeringId: string,
    dto: EnrollmentSyncDto,
  ): Promise<EnrollmentSyncResult> {
    return write(this.db, async (m) => {
      const { course, offering } = await loadOfferingForManage(
        m,
        user,
        this.policy,
        courseId,
        offeringId,
        true,
      );
      this.assertUniqueSyncItems(dto);
      await this.lockActiveGroups(m, offering.id);
      await lockOpenPeriod(m, offering.academicTermId);
      if (course.status === CourseStatus.ARCHIVED) fail(409, 'COURSE_ARCHIVED');
      if (
        offering.status !== CourseOfferingStatus.DRAFT &&
        offering.status !== CourseOfferingStatus.ACTIVE
      )
        fail(409, 'COURSE_OFFERING_NOT_OPEN');
      const diff = await this.computeDiff(m, offering);
      const byStudent = new Map(
        diff.items.map((item) => [item.student.id, item]),
      );
      const conflicts: Array<{
        studentId: string;
        requestedAction: EnrollmentSyncAction;
        proposedAction: EnrollmentSyncAction | null;
        reason: string;
      }> = [];
      for (const item of dto.items) {
        const current = byStudent.get(item.studentId);
        if (!current || current.proposedAction !== item.action)
          conflicts.push({
            studentId: item.studentId,
            requestedAction: item.action,
            proposedAction: current?.proposedAction ?? null,
            reason: current?.reason ?? 'NOT_IN_DIFF',
          });
      }
      if (conflicts.length) {
        throw new ConflictException({
          statusCode: 409,
          code: 'ENROLLMENT_SYNC_CONFLICT',
          message: 'enrollment sync conflict',
          conflicts,
        });
      }
      const at = new Date();
      const reason = dto.reason?.trim() || 'Enrollment synchronization';
      const results = new Map<
        string,
        { enrollmentId: string; status: CourseEnrollmentStatus }
      >();
      const ordered = [...dto.items].sort((a, b) =>
        a.studentId.localeCompare(b.studentId),
      );
      for (const item of ordered) {
        const existing = await m.findOne(CourseEnrollment, {
          where: {
            courseOfferingId: offering.id,
            studentId: item.studentId,
          },
          lock: { mode: 'pessimistic_write' },
        });
        if (item.action === EnrollmentSyncAction.ADD) {
          if (existing) {
            const saved = await transitionEnrollment(m, existing, {
              toStatus: CourseEnrollmentStatus.ACTIVE,
              at,
              actorUserId: user.id,
              reason,
              source: CourseEnrollmentSource.ENROLLMENT_SYNC,
            });
            results.set(item.studentId, {
              enrollmentId: saved.id,
              status: saved.status,
            });
          } else {
            const saved = await m.save(
              m.create(CourseEnrollment, {
                courseOfferingId: offering.id,
                studentId: item.studentId,
                status: CourseEnrollmentStatus.ACTIVE,
                statusChangedAt: at,
              }),
            );
            await appendStatusEvent(m, {
              enrollmentId: saved.id,
              fromStatus: null,
              toStatus: CourseEnrollmentStatus.ACTIVE,
              occurredAt: at,
              actorUserId: user.id,
              reason,
              source: CourseEnrollmentSource.ENROLLMENT_SYNC,
            });
            results.set(item.studentId, {
              enrollmentId: saved.id,
              status: saved.status,
            });
          }
        } else {
          if (!existing) fail(409, 'ENROLLMENT_SYNC_CONFLICT');
          const saved = await transitionEnrollment(m, existing, {
            toStatus: CourseEnrollmentStatus.WITHDRAWN,
            at,
            actorUserId: user.id,
            reason,
            source: CourseEnrollmentSource.ENROLLMENT_SYNC,
          });
          results.set(item.studentId, {
            enrollmentId: saved.id,
            status: saved.status,
          });
        }
      }
      return {
        offeringId: offering.id,
        applied: dto.items.length,
        items: dto.items.map((item) => ({
          studentId: item.studentId,
          action: item.action,
          ...results.get(item.studentId)!,
        })),
      };
    });
  }

  private assertUniqueSyncItems(dto: EnrollmentSyncDto) {
    const ids = dto.items.map((item) => item.studentId);
    if (new Set(ids).size !== ids.length)
      fail(400, 'DUPLICATE_ENROLLMENT_CHANGE');
  }

  private async lockActiveGroups(m: EntityManager, offeringId: string) {
    const links = await m.find(CourseOfferingGroup, {
      where: { courseOfferingId: offeringId, endedAt: IsNull() },
      select: { groupAcademicYearId: true },
    });
    const stateIds = links.map((link) => link.groupAcademicYearId);
    if (!stateIds.length) return;
    const states = await m.find(GroupState, {
      where: { id: In(stateIds) },
      select: { id: true, groupId: true },
    });
    const groupIds = [...new Set(states.map((state) => state.groupId))].sort();
    await m
      .createQueryBuilder(Group, 'group')
      .where('group.id IN (:...ids)', { ids: groupIds })
      .orderBy('group.id', 'ASC')
      .setLock('pessimistic_read')
      .getMany();
    await m
      .createQueryBuilder(GroupState, 'state')
      .where('state.id IN (:...ids)', { ids: stateIds })
      .orderBy('state.id', 'ASC')
      .setLock('pessimistic_read')
      .getMany();
  }
}
