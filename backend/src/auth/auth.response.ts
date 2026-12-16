import { ApiProperty } from '@nestjs/swagger';
import { RoleCode } from '../users/constants/role-code.enum';
class LoginUser {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'email' }) email: string;
  @ApiProperty() firstName: string;
  @ApiProperty() lastName: string;
  @ApiProperty({ type: String, nullable: true }) middleName: string | null;
  @ApiProperty({ enum: RoleCode, isArray: true }) roles: RoleCode[];
  @ApiProperty({
    description:
      'When true, only me and change-password are available with this token.',
  })
  mustChangePassword: boolean;
}
export class IdentityView extends LoginUser {
  @ApiProperty() isActive: boolean;
}
export class LoginView {
  @ApiProperty() accessToken: string;
  @ApiProperty() user: LoginUser;
}
export class PasswordChanged {
  @ApiProperty() message: string;
}
