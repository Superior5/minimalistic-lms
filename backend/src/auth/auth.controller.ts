import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ApiRoute } from '../common/api';
import { LoginView, IdentityView, PasswordChanged } from './auth.response';
import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { CurrentUser } from './decorators/current-user.decorator';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { AllowTemporaryPassword, JwtAuthGuard } from './guards/jwt-auth.guard';
import type { SessionUser } from './interfaces/authenticated-user.interface';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @ApiRoute('Public — login, including with a temporary password', LoginView, {
    created: true,
    login: true,
    authOnly: true,
  })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiRoute(
    'Any authenticated account, including temporary passwords',
    IdentityView,
    { authOnly: true },
  )
  @UseGuards(JwtAuthGuard)
  @AllowTemporaryPassword()
  me(@CurrentUser() user: SessionUser) {
    return this.authService.getCurrentUser(user);
  }

  @Post('change-password')
  @ApiBearerAuth()
  @ApiRoute(
    'Any authenticated account — change the password, revoke all tokens and log in again',
    PasswordChanged,
    { created: true, authOnly: true, currentPasswordError: true },
  )
  @UseGuards(JwtAuthGuard)
  @AllowTemporaryPassword()
  changePassword(
    @CurrentUser() user: SessionUser,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(user, dto);
  }
}
