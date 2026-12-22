import {
  CourseEnrollmentStatus,
  CourseOfferingStatus,
  CourseStatus,
} from './courses.entity';

export enum EnrollmentSyncAction {
  ADD = 'ADD',
  REMOVE = 'REMOVE',
  NONE = 'NONE',
}

export const courseTransitions: Record<CourseStatus, CourseStatus[]> = {
  [CourseStatus.DRAFT]: [CourseStatus.ACTIVE, CourseStatus.ARCHIVED],
  [CourseStatus.ACTIVE]: [CourseStatus.ARCHIVED],
  [CourseStatus.ARCHIVED]: [CourseStatus.DRAFT],
};

export const offeringTransitions: Record<
  CourseOfferingStatus,
  CourseOfferingStatus[]
> = {
  [CourseOfferingStatus.DRAFT]: [
    CourseOfferingStatus.ACTIVE,
    CourseOfferingStatus.ARCHIVED,
  ],
  [CourseOfferingStatus.ACTIVE]: [CourseOfferingStatus.COMPLETED],
  [CourseOfferingStatus.COMPLETED]: [
    CourseOfferingStatus.ACTIVE,
    CourseOfferingStatus.ARCHIVED,
  ],
  [CourseOfferingStatus.ARCHIVED]: [],
};

export const enrollmentTransitions: Record<
  CourseEnrollmentStatus,
  CourseEnrollmentStatus[]
> = {
  [CourseEnrollmentStatus.ACTIVE]: [
    CourseEnrollmentStatus.COMPLETED,
    CourseEnrollmentStatus.TRANSFERRED,
    CourseEnrollmentStatus.WITHDRAWN,
  ],
  [CourseEnrollmentStatus.COMPLETED]: [CourseEnrollmentStatus.ACTIVE],
  [CourseEnrollmentStatus.TRANSFERRED]: [CourseEnrollmentStatus.ACTIVE],
  [CourseEnrollmentStatus.WITHDRAWN]: [CourseEnrollmentStatus.ACTIVE],
};

export function normalizeOptionalCode(
  value: string | null | undefined,
): string | null | undefined {
  if (value === undefined || value === null) return value;
  const normalized = value.trim().normalize('NFC').toUpperCase();
  return normalized || null;
}

export function normalizeOptionalText(
  value: string | null | undefined,
): string | null | undefined {
  if (value === undefined || value === null) return value;
  const normalized = value.trim();
  return normalized || null;
}

export function canTransition<S extends string>(
  transitions: Record<S, S[]>,
  from: S,
  to: S,
): boolean {
  return transitions[from]?.includes(to) ?? false;
}
