import {
  ApiProperty,
  ApiPropertyOptional,
  PartialType,
  IntersectionType,
} from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsOptional,
  IsString,
  Length,
  IsInt,
  Min,
  Max,
  IsUUID,
} from 'class-validator';
import { PageQuery } from '../common/page.dto';
import { trim } from '../common/utils/trim';
import { GroupStatus, StudentGroupMembershipStatus } from './groups.entity';
export function normalizeCode(code: string) {
  return code.trim().normalize('NFC').toUpperCase();
}
class GroupFields {
  @ApiProperty({ minLength: 1, maxLength: 50, example: 'ИВТ-24-1' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? normalizeCode(value) : value,
  )
  @IsString()
  @Length(1, 50)
  code: string;
  @ApiProperty({ minLength: 1, maxLength: 255 })
  @Transform(trim)
  @IsString()
  @Length(1, 255)
  name: string;
  @ApiProperty({ type: 'integer', minimum: 1900, maximum: 2200 })
  @IsInt()
  @Min(1900)
  @Max(2200)
  admissionYear: number;
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    minLength: 1,
    maxLength: 5000,
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 5000)
  description?: string | null;
}
export class UpdateGroupAcademicYearDto {
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 32767 })
  @IsInt()
  @Min(1)
  @Max(32767)
  studyYear: number;
}
export class CreateGroupAcademicYearDto extends UpdateGroupAcademicYearDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() academicYearId: string;
}
export class CreateGroupDto extends IntersectionType(
  GroupFields,
  CreateGroupAcademicYearDto,
) {}
export class UpdateGroupDto extends PartialType(GroupFields, {
  skipNullProperties: false,
}) {}
class SearchQuery extends PageQuery {
  @ApiPropertyOptional({ minLength: 1, maxLength: 255 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 255)
  search?: string;
}
export class GroupsQueryDto extends SearchQuery {
  @ApiPropertyOptional({ enum: GroupStatus, default: GroupStatus.ACTIVE })
  @IsEnum(GroupStatus)
  status: GroupStatus = GroupStatus.ACTIVE;
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;
  @ApiPropertyOptional({ type: 'integer', minimum: 1, maximum: 32767 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(32767)
  studyYear?: number;
}
export class GroupStudentsQueryDto extends SearchQuery {
  @ApiPropertyOptional({
    enum: StudentGroupMembershipStatus,
    default: StudentGroupMembershipStatus.ACTIVE,
  })
  @IsEnum(StudentGroupMembershipStatus)
  status: StudentGroupMembershipStatus = StudentGroupMembershipStatus.ACTIVE;
}
