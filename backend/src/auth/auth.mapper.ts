import { User } from '../users/entities/user.entity';
import { AuthenticatedUser } from './interfaces/authenticated-user.interface';

export function toAuthenticatedUser(user: User): AuthenticatedUser {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    middleName: user.middleName,
    isActive: user.isActive,
    mustChangePassword: user.mustChangePassword,
    roles: (user.userRoles ?? []).map((userRole) => userRole.role.code),
  };
}
