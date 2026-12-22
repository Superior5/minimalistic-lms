import { EntityManager, In } from 'typeorm';
import {
  CourseEnrollment,
  CourseEnrollmentDecisionAction,
  CourseEnrollmentManualDecision,
  CourseEnrollmentSource,
  CourseEnrollmentStatus,
  CourseEnrollmentStatusEvent,
} from './courses.entity';
import { canTransition, enrollmentTransitions } from './courses.rules';
import { fail } from '../common/domain';

export type OverrideAction =
  | CourseEnrollmentDecisionAction.INCLUDE
  | CourseEnrollmentDecisionAction.EXCLUDE;

export async function latestOverrides(
  m: EntityManager,
  enrollmentIds: string[],
): Promise<Map<string, OverrideAction>> {
  const result = new Map<string, OverrideAction>();
  if (!enrollmentIds.length) return result;
  const rows = await m.find(CourseEnrollmentManualDecision, {
    where: { courseEnrollmentId: In(enrollmentIds) },
    order: { decidedAt: 'ASC', createdAt: 'ASC', id: 'ASC' },
  });
  for (const row of rows) {
    if (row.action === CourseEnrollmentDecisionAction.CLEAR)
      result.delete(row.courseEnrollmentId);
    else result.set(row.courseEnrollmentId, row.action);
  }
  return result;
}

export async function latestOverride(
  m: EntityManager,
  enrollmentId: string,
): Promise<OverrideAction | null> {
  const map = await latestOverrides(m, [enrollmentId]);
  return map.get(enrollmentId) ?? null;
}

export async function appendStatusEvent(
  m: EntityManager,
  input: {
    enrollmentId: string;
    fromStatus: CourseEnrollmentStatus | null;
    toStatus: CourseEnrollmentStatus;
    occurredAt: Date;
    actorUserId: string;
    reason: string | null;
    source: CourseEnrollmentSource;
    courseOfferingGroupId?: string | null;
    groupAcademicYearId?: string | null;
  },
) {
  await m.save(
    m.create(CourseEnrollmentStatusEvent, {
      courseEnrollmentId: input.enrollmentId,
      fromStatus: input.fromStatus,
      toStatus: input.toStatus,
      occurredAt: input.occurredAt,
      actorUserId: input.actorUserId,
      reason: input.reason,
      source: input.source,
      courseOfferingGroupId: input.courseOfferingGroupId ?? null,
      groupAcademicYearId: input.groupAcademicYearId ?? null,
    }),
  );
}

export async function transitionEnrollment(
  m: EntityManager,
  enrollment: CourseEnrollment,
  input: {
    toStatus: CourseEnrollmentStatus;
    at: Date;
    actorUserId: string;
    reason: string | null;
    source: CourseEnrollmentSource;
    courseOfferingGroupId?: string | null;
    groupAcademicYearId?: string | null;
  },
): Promise<CourseEnrollment> {
  if (enrollment.status === input.toStatus) return enrollment;
  if (!canTransition(enrollmentTransitions, enrollment.status, input.toStatus))
    fail(409, 'INVALID_COURSE_ENROLLMENT_STATUS_TRANSITION');
  const fromStatus = enrollment.status;
  enrollment.status = input.toStatus;
  enrollment.statusChangedAt = input.at;
  const saved = await m.save(enrollment);
  await appendStatusEvent(m, {
    enrollmentId: saved.id,
    fromStatus,
    toStatus: input.toStatus,
    occurredAt: input.at,
    actorUserId: input.actorUserId,
    reason: input.reason,
    source: input.source,
    courseOfferingGroupId: input.courseOfferingGroupId ?? null,
    groupAcademicYearId: input.groupAcademicYearId ?? null,
  });
  return saved;
}
