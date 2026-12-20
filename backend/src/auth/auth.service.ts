import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, type JwtSignOptions } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import { toAuthenticatedUser } from './auth.mapper';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import {
  SessionUser,
  AuthenticatedUser,
} from './interfaces/authenticated-user.interface';
import { PasswordService } from './password.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly passwordService: PasswordService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async login(dto: LoginDto) {
    const user = await this.usersService.findForAuthentication(dto.email);
    const passwordMatches =
      user &&
      (await this.passwordService.verify(user.passwordHash, dto.password));

    if (!user || !user.isActive || !passwordMatches) {
      throw new UnauthorizedException('Invalid email or password');
    }

    await this.usersService.updateLastLogin(user);
    const accessToken = await this.jwtService.signAsync(
      { sub: user.id, version: user.tokenVersion },
      {
        expiresIn: this.configService.get<string>(
          'JWT_EXPIRES_IN',
          '1d',
        ) as JwtSignOptions['expiresIn'],
      },
    );

    const safeUser = toAuthenticatedUser(user);
    return {
      accessToken,
      user: {
        id: safeUser.id,
        email: safeUser.email,
        firstName: safeUser.firstName,
        lastName: safeUser.lastName,
        middleName: safeUser.middleName,
        roles: safeUser.roles,
        mustChangePassword: safeUser.mustChangePassword,
      },
    };
  }

  getCurrentUser(user: SessionUser): AuthenticatedUser {
    const {
      id,
      email,
      firstName,
      lastName,
      middleName,
      isActive,
      mustChangePassword,
      roles,
    } = user;
    return {
      id,
      email,
      firstName,
      lastName,
      middleName,
      isActive,
      mustChangePassword,
      roles,
    };
  }

  async changePassword(
    authenticatedUser: SessionUser,
    dto: ChangePasswordDto,
  ): Promise<{ message: string }> {
    const user = await this.usersService.findByIdForAuthentication(
      authenticatedUser.id,
    );
    if (!user) {
      throw new UnauthorizedException();
    }
    if (
      !(await this.passwordService.verify(
        user.passwordHash,
        dto.currentPassword,
      ))
    ) {
      throw new UnauthorizedException({
        statusCode: 401,
        code: 'CURRENT_PASSWORD_INCORRECT',
        message: 'Current password is incorrect',
      });
    }

    const passwordHash = await this.passwordService.hash(dto.newPassword);
    if (
      !(await this.usersService.updatePassword(
        user.id,
        passwordHash,
        authenticatedUser.tokenVersion,
      ))
    )
      throw new UnauthorizedException();
    return { message: 'Password changed successfully' };
  }
}
