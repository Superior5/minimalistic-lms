import { User } from '../../users/entities/user.entity';

export function toTeacherResponse(user: User) {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    middleName: user.middleName,
    isActive: user.isActive,
    mustChangePassword: user.mustChangePassword,
    roles: (user.userRoles ?? []).map((item) => item.role.code),
    teacherProfile: user.teacherProfile
      ? {
          department: user.teacherProfile.department,
          position: user.teacherProfile.position,
          createdAt: user.teacherProfile.createdAt,
          updatedAt: user.teacherProfile.updatedAt,
        }
      : null,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
