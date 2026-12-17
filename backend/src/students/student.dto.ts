import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsString,
  IsOptional,
  Length,
  MaxLength,
  IsUUID,
  IsEnum,
  IsBoolean,
} from 'class-validator';
import { PageQuery } from '../common/page.dto';
import { trim } from '../common/utils/trim';
import { normalizeEmail } from '../common/utils/email.util';
import { StudentGroupMembershipStatus as Status } from '../groups/groups.entity';

export class AssignStudentRoleDto {
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: 100,
    example: '20260001',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  studentNumber?: string | null;
}
export class StudentEmailDto {
  @ApiProperty({
    format: 'email',
    maxLength: 320,
    example: 'learner@example.test',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? normalizeEmail(value) : value,
  )
  @IsEmail()
  @MaxLength(320)
  email: string;
}
export class CreateStudentDto extends StudentEmailDto {
  @ApiProperty({ example: 'Alex', minLength: 1, maxLength: 100 })
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  firstName: string;
  @ApiProperty({ example: 'Example', minLength: 1, maxLength: 100 })
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  lastName: string;
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: 100,
    example: null,
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  middleName?: string | null;
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: 100,
    example: '20260001',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  studentNumber?: string | null;
}
export class UpdateStudentDto extends PartialType(CreateStudentDto, {
  skipNullProperties: false,
}) {}
export class StudentStatusDto {
  @ApiProperty({ example: false }) @IsBoolean() isActive: boolean;
}
export class AdminStudentsQueryDto extends PageQuery {
  @ApiPropertyOptional({ example: 'Alex', maxLength: 255 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 255)
  search?: string;
  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  isActive?: boolean;
}
export class TeacherStudentsQueryDto extends AdminStudentsQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  groupId?: string;
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  groupAcademicYearId?: string;
  @ApiPropertyOptional({ enum: Status, default: Status.ACTIVE })
  @IsEnum(Status)
  membershipStatus: Status = Status.ACTIVE;
}
export class MembershipsQueryDto extends PageQuery {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  groupId?: string;
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;
  @ApiPropertyOptional({ enum: Status })
  @IsOptional()
  @IsEnum(Status)
  status?: Status;
}
