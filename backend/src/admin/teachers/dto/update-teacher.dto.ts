import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  ValidateIf,
  IsOptional,
  IsString,
  MaxLength,
  Matches,
  MinLength,
} from 'class-validator';
import { normalizeEmail } from '../../../common/utils/email.util';

export class UpdateTeacherDto {
  @ValidateIf((_, value: unknown) => value !== undefined)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? normalizeEmail(value) : value,
  )
  @IsEmail()
  @MaxLength(320)
  @ApiPropertyOptional({ format: 'email', maxLength: 320 })
  email?: string;

  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  @Matches(/\S/, { message: 'firstName must not be blank' })
  @ApiPropertyOptional({ minLength: 1, maxLength: 100 })
  firstName?: string;

  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  @Matches(/\S/, { message: 'lastName must not be blank' })
  @ApiPropertyOptional({ minLength: 1, maxLength: 100 })
  lastName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 100 })
  middleName?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 255 })
  department?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 255 })
  position?: string | null;
}
