import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class ChangePasswordDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  @ApiProperty({
    format: 'password',
    writeOnly: true,
    maxLength: 200,
    minLength: 1,
  })
  currentPassword: string;

  @IsString()
  @MinLength(8)
  @MaxLength(200)
  @ApiProperty({
    format: 'password',
    writeOnly: true,
    maxLength: 200,
    minLength: 8,
  })
  newPassword: string;
}
