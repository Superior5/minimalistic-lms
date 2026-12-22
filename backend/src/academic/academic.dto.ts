import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsOptional,
  IsString,
  Length,
  Matches,
  IsISO8601,
  IsInt,
  Min,
  Max,
} from 'class-validator';
import { PageQuery } from '../common/page.dto';
import { AcademicYearStatus } from './academic.entity';
import { trim } from '../common/utils/trim';
class PeriodDto {
  @ApiProperty({ format: 'date', example: '2026-09-01' })
  @Matches(/^(?!0000)\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  startDate: string;
  @ApiProperty({ format: 'date', example: '2027-01-31' })
  @Matches(/^(?!0000)\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  endDate: string;
}
export class CreateAcademicYearDto extends PeriodDto {
  @ApiProperty({ minLength: 1, maxLength: 20, example: '2026/2027' })
  @Transform(trim)
  @IsString()
  @Length(1, 20)
  name: string;
}
export class UpdateAcademicYearDto extends PartialType(CreateAcademicYearDto, {
  skipNullProperties: false,
}) {}
export class AcademicYearsQueryDto extends PageQuery {
  @ApiPropertyOptional({ enum: AcademicYearStatus })
  @IsOptional()
  @IsEnum(AcademicYearStatus)
  status?: AcademicYearStatus;
}
export class CreateAcademicTermDto extends PeriodDto {
  @ApiProperty({ minLength: 1, maxLength: 100 })
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  name: string;
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 32767 })
  @IsInt()
  @Min(1)
  @Max(32767)
  number: number;
}
export class UpdateAcademicTermDto extends PartialType(CreateAcademicTermDto, {
  skipNullProperties: false,
}) {}
export class CloseAcademicTermDto {
  @ApiPropertyOptional({ minLength: 1, maxLength: 500 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 500)
  reason?: string;
}
export class ReopenAcademicTermDto {
  @ApiProperty({ minLength: 1, maxLength: 500 })
  @Transform(trim)
  @IsString()
  @Length(1, 500)
  reason: string;
}
