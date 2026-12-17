import { User } from '../users/entities';
import { StudentGroupMembership as Membership } from '../groups/groups.entity';

export function studentIdentity(user: User) {
  const { id, email, firstName, lastName, middleName, isActive } = user;
  return { id, email, firstName, lastName, middleName, isActive };
}
export function studentView(user: User) {
  return {
    ...studentIdentity(user),
    studentNumber: user.studentProfile?.studentNumber ?? null,
  };
}
export function adminView(user: User) {
  const { mustChangePassword, lastLoginAt, createdAt, updatedAt } = user;
  return {
    ...studentView(user),
    mustChangePassword,
    lastLoginAt,
    createdAt,
    updatedAt,
  };
}
export function membershipView(m: Membership) {
  const { id, groupAcademicYearId, status, joinedAt, leftAt } = m;
  return { id, groupAcademicYearId, status, joinedAt, leftAt };
}
