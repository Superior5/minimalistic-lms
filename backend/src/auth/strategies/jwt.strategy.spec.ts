import { ConfigService } from '@nestjs/config';
import { RoleCode } from '../../users/constants/role-code.enum';
import { UsersService } from '../../users/users.service';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  const config = { getOrThrow: jest.fn().mockReturnValue('test-secret') };
  const users = { findActiveByIdWithRoles: jest.fn() };
  const strategy = new JwtStrategy(
    config as unknown as ConfigService,
    users as unknown as UsersService,
  );

  it('loads the current active user and current roles', async () => {
    users.findActiveByIdWithRoles.mockResolvedValue({
      id: '5dd4a542-8570-451f-9dcc-8cc66e619a8a',
      tokenVersion: 0,
      email: 'teacher@example.com',
      firstName: 'Ivan',
      lastName: 'Ivanov',
      middleName: null,
      isActive: true,
      mustChangePassword: true,
      userRoles: [{ role: { code: RoleCode.TEACHER } }],
    });

    await expect(
      strategy.validate({
        version: 0,
        sub: '5dd4a542-8570-451f-9dcc-8cc66e619a8a',
      }),
    ).resolves.toMatchObject({ roles: [RoleCode.TEACHER], isActive: true });
  });

  it.each([undefined, null, 'invalid'])(
    'rejects sub %p before lookup',
    async (sub) => {
      users.findActiveByIdWithRoles.mockClear();
      await expect(strategy.validate({ sub, version: 0 })).rejects.toThrow(
        'Unauthorized',
      );
      expect(users.findActiveByIdWithRoles).not.toHaveBeenCalled();
    },
  );

  it('rejects a token when its user is no longer active or present', async () => {
    users.findActiveByIdWithRoles.mockResolvedValue(null);
    await expect(
      strategy.validate({
        version: 0,
        sub: '5dd4a542-8570-451f-9dcc-8cc66e619a8a',
      }),
    ).rejects.toThrow();
  });
});
