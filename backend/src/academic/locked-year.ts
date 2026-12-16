import { EntityManager } from 'typeorm';
import { AcademicYear } from './academic.entity';
import { fail } from '../common/domain';

// Calendar writes take an exclusive lock. Group operations can share a year
// but must finish before it can close or move its boundaries.
export async function lockedYear(
  m: EntityManager,
  id: string,
  mode: 'pessimistic_read' | 'pessimistic_write' = 'pessimistic_write',
) {
  return (
    (await m.findOne(AcademicYear, { where: { id }, lock: { mode } })) ??
    fail(404, 'ACADEMIC_YEAR_NOT_FOUND')
  );
}
