import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RoleCode } from '../../users/constants/role-code.enum';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  const reflector = {
    getAllAndOverride: jest.fn().mockReturnValue([RoleCode.ADMIN]),
  };
  const guard = new RolesGuard(reflector as unknown as Reflector);

  function contextWith(roles: RoleCode[]): ExecutionContext {
    return {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({
        getRequest: () => ({ user: { roles } }),
      }),
    } as unknown as ExecutionContext;
  }

  it('denies a teacher access to an admin endpoint', () => {
    expect(guard.canActivate(contextWith([RoleCode.TEACHER]))).toBe(false);
  });

  it('allows an admin access to an admin endpoint', () => {
    expect(guard.canActivate(contextWith([RoleCode.ADMIN]))).toBe(true);
  });
});
