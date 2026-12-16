import { RoleCode } from '../../users/constants/role-code.enum';

export interface AuthenticatedUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  middleName: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  roles: RoleCode[];
}

export interface SessionUser extends AuthenticatedUser {
  tokenVersion: number;
}
