import {
  BadRequestException,
  Injectable,
  PipeTransform,
  ValidationPipe,
} from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsUUID,
  Equals,
  IsArray,
  ArrayUnique,
  ArrayMinSize,
  ArrayMaxSize,
  IsIn,
} from 'class-validator';
import { StudentGroupMembershipStatus as Status } from '../groups/groups.entity';
import { CreateStudentDto, StudentEmailDto } from './student.dto';
import { validationOptions } from '../common/validation';
export class CreateNewStudentEnrollmentDto extends CreateStudentDto {
  @ApiProperty({ enum: ['CREATE_NEW'] })
  @Equals('CREATE_NEW')
  mode: 'CREATE_NEW';
}
export class ExistingStudentEnrollmentDto extends StudentEmailDto {
  @ApiProperty({ enum: ['EXISTING'] }) @Equals('EXISTING') mode: 'EXISTING';
}
export type Enrollment =
  CreateNewStudentEnrollmentDto | ExistingStudentEnrollmentDto;
@Injectable()
export class EnrollmentPipe implements PipeTransform {
  private readonly pipe = new ValidationPipe(validationOptions);
  transform(value: unknown): Promise<Enrollment> {
    if (
      !value ||
      typeof value !== 'object' ||
      !('mode' in value) ||
      (value.mode !== 'CREATE_NEW' && value.mode !== 'EXISTING')
    )
      throw new BadRequestException('Expected CREATE_NEW or EXISTING');
    const metatype =
      value.mode === 'CREATE_NEW'
        ? CreateNewStudentEnrollmentDto
        : ExistingStudentEnrollmentDto;
    return this.pipe.transform(value, {
      type: 'body',
      metatype,
    }) as Promise<Enrollment>;
  }
}
export const closeStatuses = [
  Status.EXPELLED,
  Status.ACADEMIC_LEAVE,
  Status.GRADUATED,
  Status.COMPLETED,
] as const;
export class CloseMembershipDto {
  @ApiProperty({ enum: [...closeStatuses], example: Status.COMPLETED })
  @IsIn(closeStatuses)
  status: (typeof closeStatuses)[number];
}
export class RolloverPreviewQueryDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() targetGroupAcademicYearId: string;
}
export class TransferMembershipDto extends RolloverPreviewQueryDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() targetGroupId: string;
}
export class ExecuteRolloverDto extends RolloverPreviewQueryDto {
  @ApiProperty({
    type: 'array',
    items: { type: 'string', format: 'uuid' },
    uniqueItems: true,
    minItems: 1,
    maxItems: 500,
    example: ['11111111-1111-4111-8111-111111111111'],
  })
  @Transform(({ value }: { value: unknown }) =>
    Array.isArray(value)
      ? value.map((v: unknown) => (typeof v === 'string' ? v.toLowerCase() : v))
      : value,
  )
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  membershipIds: string[];
  @ApiProperty({ type: Boolean, example: true, enum: [true] })
  @Equals(true)
  confirm: true;
}
