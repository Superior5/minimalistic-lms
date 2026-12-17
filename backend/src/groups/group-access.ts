import { EntityManager } from 'typeorm';
import { fail } from '../common/domain';
import { Group, GroupAcademicYear as State } from './groups.entity';

export async function ownedGroup(
  m: EntityManager,
  ownerTeacherId: string,
  id: string,
  lock = false,
) {
  return (
    (await m.findOne(Group, {
      where: { ownerTeacherId, id },
      lock: lock ? { mode: 'pessimistic_write' } : undefined,
    })) ?? fail(404, 'GROUP_NOT_FOUND')
  );
}
export async function groupState(
  m: EntityManager,
  group: Group,
  id: string,
  lock = false,
) {
  return (
    (await m.findOne(State, {
      where: { groupId: group.id, id },
      relations: lock ? {} : { academicYear: true },
      lock: lock ? { mode: 'pessimistic_write' } : undefined,
    })) ?? fail(404, 'GROUP_ACADEMIC_YEAR_NOT_FOUND')
  );
}
