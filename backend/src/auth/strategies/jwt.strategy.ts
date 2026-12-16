import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { isUUID } from 'class-validator';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UsersService } from '../../users/users.service';
import { toAuthenticatedUser } from '../auth.mapper';
import { SessionUser } from '../interfaces/authenticated-user.interface';

interface JwtPayload {
  sub?: unknown;
  version?: unknown;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly usersService: UsersService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload): Promise<SessionUser> {
    if (
      typeof payload?.sub !== 'string' ||
      !isUUID(payload.sub) ||
      !Number.isInteger(payload.version)
    ) {
      throw new UnauthorizedException();
    }
    const user = await this.usersService.findActiveByIdWithRoles(payload.sub);
    if (!user || payload.version !== user.tokenVersion)
      throw new UnauthorizedException();
    return { ...toAuthenticatedUser(user), tokenVersion: user.tokenVersion };
  }
}
