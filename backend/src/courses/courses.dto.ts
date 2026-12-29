import {
  ApiProperty,
  ApiPropertyOptional,
  PartialType,
  IntersectionType,
} from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  Equals,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { PageQuery } from '../common/page.dto';
import { trim } from '../common/utils/trim';
import {
  AssessmentType,
  CourseEnrollmentStatus,
  CourseOfferingStatus,
  CourseStatus,
} from './courses.entity';
import { EnrollmentSyncAction, normalizeOptionalCode } from './courses.rules';

const codeTransform = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? normalizeOptionalCode(value) : value;
const textTransform = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value;

class SubjectFields {
  @ApiProperty({ minLength: 1, maxLength: 255, example: 'Математика' })
  @Transform(trim)
  @IsString()
  @Length(1, 255)
  name: string;
  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 50 })
  @IsOptional()
  @Transform(codeTransform)
  @IsString()
  @Length(1, 50)
  code?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 5000 })
  @IsOptional()
  @Transform(textTransform)
  @IsString()
  @Length(1, 5000)
  description?: string | null;
}
export class CreateSubjectDto extends SubjectFields {}
export class UpdateSubjectDto extends PartialType(SubjectFields, {
  skipNullProperties: false,
}) {}
export class SubjectsQueryDto extends PageQuery {
  @ApiPropertyOptional({ minLength: 1, maxLength: 255 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 255)
  search?: string;
}
export class SubjectQueryDto extends PageQuery {}

class CourseFields {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  subjectId: string;
  @ApiProperty({ minLength: 1, maxLength: 255 })
  @Transform(trim)
  @IsString()
  @Length(1, 255)
  title: string;
  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 5000 })
  @IsOptional()
  @Transform(textTransform)
  @IsString()
  @Length(1, 5000)
  description?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 100 })
  @IsOptional()
  @Transform(textTransform)
  @IsString()
  @Length(1, 100)
  coverId?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 50 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 50)
  color?: string | null;
}
export class CreateCourseDto extends CourseFields {}
export class UpdateCourseDto extends PartialType(CourseFields, {
  skipNullProperties: false,
}) {}
export class CoursesQueryDto extends PageQuery {
  @ApiPropertyOptional({ minLength: 1, maxLength: 255 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 255)
  search?: string;
  @ApiPropertyOptional({ enum: CourseStatus })
  @IsOptional()
  @IsEnum(CourseStatus)
  status?: CourseStatus;
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  subjectId?: string;
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  ownerId?: string;
}

class OfferingFields {
  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 255 })
  @IsOptional()
  @Transform(textTransform)
  @IsString()
  @Length(1, 255)
  title?: string | null;
  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 50 })
  @IsOptional()
  @Transform(codeTransform)
  @IsString()
  @Length(1, 50)
  code?: string | null;
  @ApiPropertyOptional({
    type: 'integer',
    nullable: true,
    minimum: 1,
    maximum: 5000,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5000)
  academicHours?: number | null;
  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    minimum: 0.01,
    maximum: 100,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(100)
  credits?: number | null;
  @ApiPropertyOptional({
    enum: AssessmentType,
    isArray: true,
    uniqueItems: true,
    maxItems: 6,
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsEnum(AssessmentType, { each: true })
  assessmentTypes?: AssessmentType[];
}
class OfferingTermFields {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  academicTermId: string;
}
export class CreateCourseOfferingDto extends IntersectionType(
  OfferingFields,
  OfferingTermFields,
) {}
export class UpdateCourseOfferingDto extends PartialType(OfferingFields, {
  skipNullProperties: false,
}) {}
export class OfferingsQueryDto extends PageQuery {
  @ApiPropertyOptional({ enum: CourseOfferingStatus })
  @IsOptional()
  @IsEnum(CourseOfferingStatus)
  status?: CourseOfferingStatus;
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  academicTermId?: string;
}
export class AssignOfferingGroupDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  groupAcademicYearId: string;
}
export class EndOfferingGroupDto {
  @ApiPropertyOptional({ minLength: 1, maxLength: 500 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 500)
  reason?: string;
}
export class EnrollmentQueryDto extends PageQuery {
  @ApiPropertyOptional({ minLength: 1, maxLength: 255 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 255)
  search?: string;
  @ApiPropertyOptional({ enum: CourseEnrollmentStatus })
  @IsOptional()
  @IsEnum(CourseEnrollmentStatus)
  status?: CourseEnrollmentStatus;
}
export class CreateManualEnrollmentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  studentId: string;
  @ApiProperty({ minLength: 1, maxLength: 500 })
  @Transform(trim)
  @IsString()
  @Length(1, 500)
  reason: string;
}
export class UpdateEnrollmentStatusDto {
  @ApiProperty({ enum: CourseEnrollmentStatus })
  @IsEnum(CourseEnrollmentStatus)
  status: CourseEnrollmentStatus;
  @ApiProperty({ minLength: 1, maxLength: 500 })
  @Transform(trim)
  @IsString()
  @Length(1, 500)
  reason: string;
}
export class ClearEnrollmentOverrideDto {
  @ApiProperty({ minLength: 1, maxLength: 500 })
  @Transform(trim)
  @IsString()
  @Length(1, 500)
  reason: string;
}
export class EnrollmentSyncItemDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  studentId: string;
  @ApiProperty({
    enum: [EnrollmentSyncAction.ADD, EnrollmentSyncAction.REMOVE],
  })
  @IsIn([EnrollmentSyncAction.ADD, EnrollmentSyncAction.REMOVE])
  action: EnrollmentSyncAction.ADD | EnrollmentSyncAction.REMOVE;
}
export class EnrollmentSyncDto {
  @ApiProperty({
    type: [EnrollmentSyncItemDto],
    minItems: 1,
    maxItems: 500,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => EnrollmentSyncItemDto)
  items: EnrollmentSyncItemDto[];
  @ApiPropertyOptional({ minLength: 1, maxLength: 500 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 500)
  reason?: string;
  @ApiProperty({ type: Boolean, example: true, enum: [true] })
  @IsBoolean()
  @Equals(true)
  confirm: true;
}
const periods = ['current', 'upcoming', 'archive'] as const;
export class StudentCoursesQueryDto extends PageQuery {
  @ApiPropertyOptional({ enum: periods })
  @IsOptional()
  @IsIn(periods)
  period?: (typeof periods)[number];

  @ApiPropertyOptional({ enum: CourseEnrollmentStatus })
  @IsOptional()
  @IsEnum(CourseEnrollmentStatus)
  status?: CourseEnrollmentStatus;
}
