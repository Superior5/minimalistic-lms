import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import { toAuthenticatedUser } from './auth.mapper';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { AuthenticatedUser } from './interfaces/authenticated-user.interface';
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
      { sub: user.id },
      {
        expiresIn: this.configService.get<string>(
          'JWT_EXPIRES_IN',
          '1d',
        ) as never,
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

  getCurrentUser(user: AuthenticatedUser): AuthenticatedUser {
    return user;
  }

  async changePassword(
    authenticatedUser: AuthenticatedUser,
    dto: ChangePasswordDto,
  ): Promise<{ message: string }> {
    const user = await this.usersService.findByIdForAuthentication(
      authenticatedUser.id,
    );
    if (
      !user ||
      !(await this.passwordService.verify(
        user.passwordHash,
        dto.currentPassword,
      ))
    ) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    const passwordHash = await this.passwordService.hash(dto.newPassword);
    await this.usersService.updatePassword(user.id, passwordHash);
    return { message: 'Password changed successfully' };
  }
}
