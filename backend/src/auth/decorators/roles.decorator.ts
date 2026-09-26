import { SetMetadata } from '@nestjs/common';
import { RoleCode } from '../../users/constants/role-code.enum';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: RoleCode[]) => SetMetadata(ROLES_KEY, roles);
