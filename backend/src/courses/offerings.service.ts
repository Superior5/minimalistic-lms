import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager, In, IsNull } from 'typeorm';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { fail, write } from '../common/domain';
import { pagination, result } from '../common/page.dto';
import { AcademicTerm } from '../academic/academic.entity';
import {
  Group,
  GroupAcademicYear as GroupState,
  GroupAcademicYearStatus as GroupStateStatus,
  GroupStatus,
  StudentGroupMembership as Membership,
  StudentGroupMembershipStatus as MembershipStatus,
} from '../groups/groups.entity';
import {
  CourseEnrollment,
  CourseEnrollmentDecisionAction,
  CourseEnrollmentSource,
  CourseEnrollmentStatus,
  CourseEnrollmentStatusEvent,
  CourseOffering,
  CourseOfferingGroup,
  CourseOfferingStatus,
  CourseStatus,
} from './courses.entity';
import {
  CourseAccessPolicy,
  loadCourseForManage,
  loadOfferingForManage,
  lockOpenPeriod,
} from './courses.access';
import { canTransition, offeringTransitions } from './courses.rules';
import { appendStatusEvent, latestOverrides } from './enrollment-helpers';
import {
  AssignOfferingGroupDto,
  CreateCourseOfferingDto,
  EndOfferingGroupDto,
  OfferingsQueryDto,
  UpdateCourseOfferingDto,
} from './courses.dto';
import {
  DeletedOfferingGroup,
  OfferingGroupAssignment,
  OfferingGroupView,
  OfferingsPage,
  OfferingView,
} from './courses.response';

function offeringView(offering: CourseOffering): OfferingView {
  const term = offering.academicTerm;
  return {
    id: offering.id,
    courseId: offering.courseId,
    academicTermId: offering.academicTermId,
    title: offering.title,
    code: offering.code,
    academicHours: offering.academicHours,
    credits: offering.credits,
    assessmentTypes: offering.assessmentTypes ?? [],
    status: offering.status,
    archivedAt: offering.archivedAt,
    academicTerm: {
      id: term.id,
      academicYearId: term.academicYearId,
      number: term.number,
      name: term.name,
      startDate: term.startDate,
      endDate: term.endDate,
      closedAt: term.closedAt ?? null,
    },
    createdAt: offering.createdAt,
    updatedAt: offering.updatedAt,
  };
}

function groupLinkView(
  link: CourseOfferingGroup,
  state: GroupState,
  group: Group,
): OfferingGroupView {
  return {
    id: link.id,
    courseOfferingId: link.courseOfferingId,
    groupAcademicYearId: link.groupAcademicYearId,
    groupId: state.groupId,
    groupCode: group.code,
    groupName: group.name,
    academicYearId: state.academicYearId,
    studyYear: state.studyYear,
    assignedAt: link.assignedAt,
    assignedByUserId: link.assignedByUserId,
    endedAt: link.endedAt,
    endedByUserId: link.endedByUserId,
    endReason: link.endReason,
    createdAt: link.createdAt,
    updatedAt: link.updatedAt,
  };
}

@Injectable()
export class OfferingsService {
  constructor(
    private readonly db: DataSource,
    private readonly policy: CourseAccessPolicy,
  ) {}

  private async offeringById(
    m: EntityManager,
    courseId: string,
    offeringId: string,
    lock = false,
  ) {
    const offering = await m.findOne(CourseOffering, {
      where: { id: offeringId, courseId },
      relations: { academicTerm: true },
      lock: lock ? { mode: 'pessimistic_write' } : undefined,
    });
    if (!offering) fail(404, 'COURSE_OFFERING_NOT_FOUND');
    return offering;
  }

  async list(
    user: AuthenticatedUser,
    courseId: string,
    q: OfferingsQueryDto,
  ): Promise<OfferingsPage> {
    const m = this.db.manager;
    await loadCourseForManage(m, user, this.policy, courseId);
    const builder = m
      .getRepository(CourseOffering)
      .createQueryBuilder('offering')
      .innerJoinAndSelect('offering.academicTerm', 'term')
      .where('offering.courseId = :courseId', { courseId });
    if (q.status)
      builder.andWhere('offering.status = :status', { status: q.status });
    if (q.academicTermId)
      builder.andWhere('offering.academicTermId = :term', {
        term: q.academicTermId,
      });
    const { skip, take } = pagination(q);
    const [rows, total] = await builder
      .addSelect(
        `CASE WHEN offering.status = 'ACTIVE' AND CURRENT_DATE BETWEEN term.start_date AND term.end_date THEN 0 WHEN offering.status = 'ACTIVE' THEN 1 WHEN offering.status = 'DRAFT' THEN 2 ELSE 3 END`,
        'flow_rank',
      )
      .orderBy('flow_rank', 'ASC')
      .addOrderBy('term.startDate', 'DESC')
      .addOrderBy('offering.createdAt', 'DESC')
      .addOrderBy('offering.id', 'ASC')
      .skip(skip)
      .take(take)
      .getManyAndCount();
    return result(q, rows.map(offeringView), total);
  }

  async detail(
    user: AuthenticatedUser,
    courseId: string,
    offeringId: string,
  ): Promise<OfferingView> {
    const m = this.db.manager;
    await loadCourseForManage(m, user, this.policy, courseId);
    return offeringView(await this.offeringById(m, courseId, offeringId));
  }

  create(
    user: AuthenticatedUser,
    courseId: string,
    dto: CreateCourseOfferingDto,
  ): Promise<OfferingView> {
    return write(this.db, async (m) => {
      const course = await loadCourseForManage(
        m,
        user,
        this.policy,
        courseId,
        true,
      );
      if (course.status === CourseStatus.ARCHIVED) fail(409, 'COURSE_ARCHIVED');
      const { term } = await lockOpenPeriod(m, dto.academicTermId);
      const offering = await m.save(
        m.create(CourseOffering, {
          courseId,
          academicTermId: term.id,
          title: dto.title ?? null,
          code: dto.code ?? null,
          academicHours: dto.academicHours ?? null,
          credits: dto.credits ?? null,
          assessmentTypes: dto.assessmentTypes ?? [],
          status: CourseOfferingStatus.DRAFT,
          archivedAt: null,
        }),
      );
      offering.academicTerm = term;
      return offeringView(offering);
    });
  }

  update(
    user: AuthenticatedUser,
    courseId: string,
    offeringId: string,
    dto: UpdateCourseOfferingDto,
  ): Promise<OfferingView> {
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
      if (offering.status === CourseOfferingStatus.ARCHIVED)
        fail(409, 'COURSE_OFFERING_ARCHIVED');
      m.merge<CourseOffering>(CourseOffering, offering, {
        title: dto.title,
        code: dto.code,
        academicHours: dto.academicHours,
        credits: dto.credits,
        assessmentTypes: dto.assessmentTypes,
      });
      const saved = await m.save(offering);
      saved.academicTerm = await this.offeringTerm(m, offering.academicTermId);
      return offeringView(saved);
    });
  }

  private async offeringTerm(m: EntityManager, id: string) {
    const term = await m.findOneBy(AcademicTerm, { id });
    if (!term) fail(404, 'ACADEMIC_TERM_NOT_FOUND');
    return term;
  }

  transition(
    user: AuthenticatedUser,
    courseId: string,
    offeringId: string,
    target: CourseOfferingStatus,
  ): Promise<OfferingView> {
    return write(this.db, async (m) => {
      const { course, offering } = await loadOfferingForManage(
        m,
        user,
        this.policy,
        courseId,
        offeringId,
        true,
      );
      const { term } = await lockOpenPeriod(m, offering.academicTermId);
      if (offering.status === target) {
        offering.academicTerm = term;
        return offeringView(offering);
      }
      if (!canTransition(offeringTransitions, offering.status, target))
        fail(409, 'INVALID_COURSE_OFFERING_STATUS_TRANSITION');
      if (target === CourseOfferingStatus.ACTIVE) {
        if (course.status !== CourseStatus.ACTIVE)
          fail(409, 'COURSE_NOT_ACTIVE');
        offering.deliveryStartedAt ??= new Date();
        offering.deliveryEndedAt = null;
      }
      if (target === CourseOfferingStatus.COMPLETED) {
        offering.deliveryEndedAt = new Date();
      }
      if (target === CourseOfferingStatus.ARCHIVED) {
        offering.archivedAt = new Date();
      }
      offering.status = target;
      const saved = await m.save(offering);
      saved.academicTerm = term;
      return offeringView(saved);
    });
  }

  async groups(
    user: AuthenticatedUser,
    courseId: string,
    offeringId: string,
  ): Promise<OfferingGroupView[]> {
    const m = this.db.manager;
    await loadCourseForManage(m, user, this.policy, courseId);
    await this.offeringById(m, courseId, offeringId);
    const links = await m.find(CourseOfferingGroup, {
      where: { courseOfferingId: offeringId },
      relations: { groupAcademicYear: { group: true } },
      order: { assignedAt: 'ASC', id: 'ASC' },
    });
    return links.map((link) =>
      groupLinkView(link, link.groupAcademicYear, link.groupAcademicYear.group),
    );
  }

  assignGroup(
    user: AuthenticatedUser,
    courseId: string,
    offeringId: string,
    dto: AssignOfferingGroupDto,
  ): Promise<OfferingGroupAssignment> {
    return write(this.db, async (m) => {
      const { course, offering } = await loadOfferingForManage(
        m,
        user,
        this.policy,
        courseId,
        offeringId,
        true,
      );
      const ref = await m.findOneBy(GroupState, {
        id: dto.groupAcademicYearId,
      });
      if (!ref) fail(404, 'GROUP_ACADEMIC_YEAR_NOT_FOUND');
      const group = await m.findOne(Group, {
        where: { id: ref.groupId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!group) fail(404, 'GROUP_NOT_FOUND');
      this.policy.assertCanAssignGroup(user, course, group);
      const state = await m.findOne(GroupState, {
        where: { id: ref.id, groupId: ref.groupId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!state) fail(404, 'GROUP_ACADEMIC_YEAR_NOT_FOUND');
      const { yearId } = await lockOpenPeriod(m, offering.academicTermId);
      if (group.status !== GroupStatus.ACTIVE) fail(409, 'GROUP_NOT_ACTIVE');
      if (state.status !== GroupStateStatus.ACTIVE)
        fail(409, 'GROUP_ACADEMIC_YEAR_NOT_ACTIVE');
      if (state.academicYearId !== yearId)
        fail(409, 'GROUP_ACADEMIC_YEAR_MISMATCH');
      if (
        offering.status !== CourseOfferingStatus.DRAFT &&
        offering.status !== CourseOfferingStatus.ACTIVE
      )
        fail(409, 'COURSE_OFFERING_NOT_OPEN');
      if (
        await m.existsBy(CourseOfferingGroup, {
          courseOfferingId: offering.id,
          groupAcademicYearId: state.id,
          endedAt: IsNull(),
        })
      )
        fail(409, 'COURSE_OFFERING_GROUP_ALREADY_ACTIVE');
      const at = new Date();
      const link = await m.save(
        m.create(CourseOfferingGroup, {
          courseOfferingId: offering.id,
          groupAcademicYearId: state.id,
          assignedAt: at,
          assignedByUserId: user.id,
          endedAt: null,
          endedByUserId: null,
          endReason: null,
        }),
      );
      const enrolledCount = await this.autoEnrollGroup(
        m,
        user.id,
        offering,
        link,
        state,
        group,
        at,
      );
      return {
        ...groupLinkView(link, state, group),
        enrolledCount,
      };
    });
  }

  private async autoEnrollGroup(
    m: EntityManager,
    actorUserId: string,
    offering: CourseOffering,
    link: CourseOfferingGroup,
    state: GroupState,
    group: Group,
    at: Date,
  ): Promise<number> {
    const memberships = await m.find(Membership, {
      where: {
        groupAcademicYearId: state.id,
        leftAt: IsNull(),
        status: MembershipStatus.ACTIVE,
      },
      select: { studentId: true },
    });
    const studentIds = [
      ...new Set(memberships.map((membership) => membership.studentId)),
    ].sort();
    if (!studentIds.length) return 0;
    const existing = await m.find(CourseEnrollment, {
      where: {
        courseOfferingId: offering.id,
        studentId: In(studentIds),
      },
    });
    const byStudent = new Map(
      existing.map((enrollment) => [enrollment.studentId, enrollment]),
    );
    const overrides = await latestOverrides(
      m,
      existing.map((enrollment) => enrollment.id),
    );
    let enrolledCount = 0;
    for (const studentId of studentIds) {
      const enrollment = byStudent.get(studentId);
      if (enrollment) {
        if (
          overrides.get(enrollment.id) ===
          CourseEnrollmentDecisionAction.EXCLUDE
        )
          continue;
        if (enrollment.status === CourseEnrollmentStatus.ACTIVE) continue;
        const fromStatus = enrollment.status;
        enrollment.status = CourseEnrollmentStatus.ACTIVE;
        enrollment.statusChangedAt = at;
        const saved = await m.save(enrollment);
        await appendStatusEvent(m, {
          enrollmentId: saved.id,
          fromStatus,
          toStatus: CourseEnrollmentStatus.ACTIVE,
          occurredAt: at,
          actorUserId,
          reason: `Assigned to group ${group.code}`,
          source: CourseEnrollmentSource.GROUP_ASSIGNMENT,
          courseOfferingGroupId: link.id,
          groupAcademicYearId: state.id,
        });
        enrolledCount++;
      } else {
        const saved = await m.save(
          m.create(CourseEnrollment, {
            courseOfferingId: offering.id,
            studentId,
            status: CourseEnrollmentStatus.ACTIVE,
            statusChangedAt: at,
          }),
        );
        byStudent.set(studentId, saved);
        await appendStatusEvent(m, {
          enrollmentId: saved.id,
          fromStatus: null,
          toStatus: CourseEnrollmentStatus.ACTIVE,
          occurredAt: at,
          actorUserId,
          reason: `Assigned to group ${group.code}`,
          source: CourseEnrollmentSource.GROUP_ASSIGNMENT,
          courseOfferingGroupId: link.id,
          groupAcademicYearId: state.id,
        });
        enrolledCount++;
      }
    }
    return enrolledCount;
  }

  private async linkById(
    m: EntityManager,
    offeringId: string,
    linkId: string,
    lock = false,
  ) {
    const link = await m.findOne(CourseOfferingGroup, {
      where: { id: linkId, courseOfferingId: offeringId },
      relations: lock ? {} : { groupAcademicYear: { group: true } },
      lock: lock ? { mode: 'pessimistic_write' } : undefined,
    });
    if (!link) fail(404, 'COURSE_OFFERING_GROUP_NOT_FOUND');
    if (lock) {
      const state = await m.findOne(GroupState, {
        where: { id: link.groupAcademicYearId },
        relations: { group: true },
      });
      if (!state) fail(404, 'GROUP_ACADEMIC_YEAR_NOT_FOUND');
      link.groupAcademicYear = state;
    }
    return link;
  }

  endGroup(
    user: AuthenticatedUser,
    courseId: string,
    offeringId: string,
    linkId: string,
    dto?: EndOfferingGroupDto,
  ): Promise<OfferingGroupView> {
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
      const link = await this.linkById(m, offering.id, linkId, true);
      if (offering.status === CourseOfferingStatus.ARCHIVED)
        fail(409, 'COURSE_OFFERING_ARCHIVED');
      if (!link.endedAt) {
        link.endedAt = new Date();
        link.endedByUserId = user.id;
        link.endReason = dto?.reason ?? null;
        await m.save(link);
      }
      return groupLinkView(
        link,
        link.groupAcademicYear,
        link.groupAcademicYear.group,
      );
    });
  }

  deleteGroup(
    user: AuthenticatedUser,
    courseId: string,
    offeringId: string,
    linkId: string,
  ): Promise<DeletedOfferingGroup> {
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
      const link = await this.linkById(m, offering.id, linkId, true);
      if (offering.status === CourseOfferingStatus.ARCHIVED)
        fail(409, 'COURSE_OFFERING_ARCHIVED');
      if (
        await m.existsBy(CourseEnrollmentStatusEvent, {
          courseOfferingGroupId: link.id,
        })
      )
        fail(409, 'COURSE_OFFERING_GROUP_HAS_HISTORY');
      await m.delete(CourseOfferingGroup, { id: link.id });
      return { id: link.id, deleted: true };
    });
  }
}
