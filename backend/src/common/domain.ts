import { HttpException } from '@nestjs/common';
import { DataSource, EntityManager, QueryFailedError } from 'typeorm';
export function fail(
  statusCode: 400 | 403 | 404 | 409 | 429,
  code: string,
): never {
  throw new HttpException(
    { statusCode, code, message: code.toLowerCase().replaceAll('_', ' ') },
    statusCode,
  );
}
const conflicts: Record<string, string> = {
  uq_users_email: 'STUDENT_EMAIL_ALREADY_EXISTS',
  uq_year_name: 'ACADEMIC_YEAR_ALREADY_EXISTS',
  uq_academic_years_active: 'ACTIVE_ACADEMIC_YEAR_EXISTS',
  ex_year_dates: 'ACADEMIC_YEAR_DATE_OVERLAP',
  uq_term_number: 'ACADEMIC_TERM_NUMBER_EXISTS',
  ex_term_dates: 'ACADEMIC_TERM_DATE_OVERLAP',
  uq_group_code: 'GROUP_CODE_ALREADY_EXISTS',
  uq_group_year: 'GROUP_ACADEMIC_YEAR_ALREADY_EXISTS',
  ex_membership_period: 'MEMBERSHIP_PERIOD_OVERLAP',
  uq_student_group_memberships_open: 'MEMBERSHIP_ALREADY_OPEN',
  uq_subject_code: 'SUBJECT_CODE_ALREADY_EXISTS',
  uq_offering_code: 'COURSE_OFFERING_CODE_ALREADY_EXISTS',
  uq_offering_group_open: 'COURSE_OFFERING_GROUP_ALREADY_ACTIVE',
  ex_offering_group_period: 'COURSE_OFFERING_GROUP_PERIOD_OVERLAP',
  uq_course_enrollment_pair: 'COURSE_ENROLLMENT_ALREADY_EXISTS',
};
export async function write<T>(
  db: DataSource,
  operation: (manager: EntityManager) => Promise<T>,
  overrides: Record<string, string> = {},
) {
  try {
    return await db.transaction(operation);
  } catch (error) {
    if (error instanceof QueryFailedError) {
      const { code, constraint } = error.driverError as {
        code: string;
        constraint: string;
      };
      if (code === '40P01' || code === '40001')
        fail(409, 'CONCURRENT_MODIFICATION');
      if (code === '23505' || code === '23P01')
        fail(
          409,
          overrides[constraint] ?? conflicts[constraint] ?? 'DATA_CONFLICT',
        );
      if (code === '23503' || code === '23001') fail(409, 'REFERENCE_CONFLICT');
      if (code === '23514' && constraint === 'ck_membership_dates')
        fail(409, 'MEMBERSHIP_TIME_CONFLICT');
      if (code === '23514') fail(400, 'INVALID_DATA');
    }
    throw error;
  }
}
