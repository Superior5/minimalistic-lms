import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { RoleCode } from '../users/constants/role-code.enum';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { SessionUser } from './interfaces/authenticated-user.interface';
import { PasswordService } from './password.service';

describe('AuthService', () => {
  const user = {
    id: '6bca6d07-e384-4655-afde-1fb180f62539',
    email: 'admin@example.com',
    tokenVersion: 0,
    passwordHash: 'hash',
    firstName: 'Admin',
    lastName: 'User',
    middleName: null,
    isActive: true,
    mustChangePassword: false,
    userRoles: [{ role: { code: RoleCode.ADMIN } }],
  } as User;

  const usersService = {
    findForAuthentication: jest.fn(),
    updateLastLogin: jest.fn(),
    findByIdForAuthentication: jest.fn(),
    updatePassword: jest.fn(),
  };
  const passwordService = {
    verify: jest.fn(),
    hash: jest.fn(),
  };
  const jwtService = { signAsync: jest.fn() };
  const configService = { get: jest.fn().mockReturnValue('1d') };

  const service = new AuthService(
    usersService as unknown as UsersService,
    passwordService as unknown as PasswordService,
    jwtService as unknown as JwtService,
    configService as unknown as ConfigService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('logs in with normalized lookup and returns safe user data', async () => {
    usersService.findForAuthentication.mockResolvedValue(user);
    passwordService.verify.mockResolvedValue(true);
    jwtService.signAsync.mockResolvedValue('token');

    await expect(
      service.login({
        email: ' Admin@Example.com ',
        password: 'correct password',
      }),
    ).resolves.toEqual({
      accessToken: 'token',
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        middleName: null,
        mustChangePassword: false,
        roles: [RoleCode.ADMIN],
      },
    });
    expect(jwtService.signAsync).toHaveBeenCalledWith(
      { sub: user.id, version: 0 },
      expect.anything(),
    );
    expect(usersService.updateLastLogin).toHaveBeenCalledWith(user);
  });

  it('uses the same error for a wrong password', async () => {
    usersService.findForAuthentication.mockResolvedValue(user);
    passwordService.verify.mockResolvedValue(false);
    await expect(
      service.login({ email: user.email, password: 'wrong password' }),
    ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));
  });

  it('rejects an inactive user', async () => {
    usersService.findForAuthentication.mockResolvedValue({
      ...user,
      isActive: false,
    });
    passwordService.verify.mockResolvedValue(true);
    await expect(
      service.login({ email: user.email, password: 'correct password' }),
    ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));
  });

  describe('changePassword', () => {
    const sessionUser: SessionUser = {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      middleName: null,
      isActive: true,
      mustChangePassword: false,
      roles: [RoleCode.ADMIN],
      tokenVersion: 0,
    };
    const dto = {
      currentPassword: 'wrong password',
      newPassword: 'new password',
    };

    it('returns a stable code for an incorrect current password', async () => {
      usersService.findByIdForAuthentication.mockResolvedValue(user);
      passwordService.verify.mockResolvedValue(false);

      const error = (await service
        .changePassword(sessionUser, dto)
        .catch((err: unknown) => err)) as UnauthorizedException;

      expect(error).toBeInstanceOf(UnauthorizedException);
      expect(error.getStatus()).toBe(401);
      expect(error.getResponse()).toEqual({
        statusCode: 401,
        code: 'CURRENT_PASSWORD_INCORRECT',
        message: 'Current password is incorrect',
      });
      expect(usersService.updatePassword).not.toHaveBeenCalled();
    });

    it('keeps a generic 401 when the authenticated user is missing', async () => {
      usersService.findByIdForAuthentication.mockResolvedValue(null);

      const error = (await service
        .changePassword(sessionUser, dto)
        .catch((err: unknown) => err)) as UnauthorizedException;

      expect(error).toBeInstanceOf(UnauthorizedException);
      expect(error.getStatus()).toBe(401);
      expect(error.getResponse()).toEqual({
        statusCode: 401,
        message: 'Unauthorized',
      });
      expect(passwordService.verify).not.toHaveBeenCalled();
    });
  });
});
