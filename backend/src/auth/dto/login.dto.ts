import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { normalizeEmail } from '../../common/utils/email.util';

export class LoginDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? normalizeEmail(value) : value,
  )
  @IsEmail()
  @MaxLength(320)
  @ApiProperty({ format: 'email', maxLength: 320 })
  email: string;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  @ApiProperty({
    format: 'password',
    writeOnly: true,
    maxLength: 200,
    minLength: 1,
  })
  password: string;
}
