import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AcademicYearStatus } from '../academic/academic.entity';
import {
  StudentIdentity,
  TeacherStudent,
  MembershipRecord,
} from './student.response';
import { Reason } from './membership-operations';
export class EnrollmentResult {
  @ApiProperty() student: StudentIdentity;
  @ApiProperty() membership: MembershipRecord;
}
export class NewEnrollment extends EnrollmentResult {
  @ApiProperty({ type: Boolean, enum: [true], example: true })
  accountCreated: true;
  @ApiProperty({
    example: '<one-time password>',
    description: 'Only when a new account is created. Display once.',
  })
  temporaryPassword: string;
}
export class ExistingEnrollment extends EnrollmentResult {
  @ApiProperty({ type: Boolean, enum: [false], example: false })
  accountCreated: false;
}
export class MembershipDetail extends MembershipRecord {
  @ApiProperty() student: TeacherStudent;
}
export class TransferResult {
  @ApiProperty() previousMembership: MembershipRecord;
  @ApiProperty() newMembership: MembershipRecord;
}
class AnnualState {
  @ApiProperty({ format: 'uuid' }) groupAcademicYearId: string;
  @ApiProperty({ example: '2026/2027' }) academicYear: string;
  @ApiProperty({ enum: AcademicYearStatus })
  academicYearStatus: AcademicYearStatus;
  @ApiProperty({ type: 'integer', example: 3 }) studyYear: number;
}
class RolloverSummary {
  @ApiProperty({ type: 'integer', example: 3 }) totalActiveMemberships: number;
  @ApiProperty({ type: 'integer', example: 1 }) eligible: number;
  @ApiProperty({ type: 'integer', example: 1 }) alreadyEnrolled: number;
  @ApiProperty({ type: 'integer', example: 1 }) inactiveAccounts: number;
}
class Candidate {
  @ApiProperty({ format: 'uuid' }) membershipId: string;
  @ApiProperty({ type: StudentIdentity, nullable: true })
  student: StudentIdentity | null;
  @ApiProperty({ example: true }) eligible: boolean;
  @ApiProperty({ type: String, enum: Reason, nullable: true, example: null })
  reason: Reason | null;
}
export class RolloverPreview {
  @ApiProperty() source: AnnualState;
  @ApiProperty() target: AnnualState;
  @ApiProperty({
    description:
      'Source calendar is closed. Eligibility still applies per selection.',
  })
  canExecute: boolean;
  @ApiProperty({ type: [String], example: ['SOURCE_ACADEMIC_YEAR_NOT_CLOSED'] })
  blockingReasons: string[];
  @ApiProperty() summary: RolloverSummary;
  @ApiProperty({ type: [Candidate] }) items: Candidate[];
}
class RolloverItem {
  @ApiProperty({ format: 'uuid' }) studentId: string;
  @ApiProperty({ format: 'uuid' }) previousMembershipId: string;
  @ApiProperty({ format: 'uuid' }) newMembershipId: string;
}
export class RolloverResult {
  @ApiProperty({ format: 'uuid' }) sourceGroupAcademicYearId: string;
  @ApiProperty({ format: 'uuid' }) targetGroupAcademicYearId: string;
  @ApiProperty({ type: 'integer', example: 1 }) transferredCount: number;
  @ApiProperty({ type: String, format: 'date-time' }) completedAt: Date;
  @ApiProperty({ type: [RolloverItem] }) items: RolloverItem[];
}
class SelectedConflict {
  @ApiProperty({ format: 'uuid' }) membershipId: string;
  @ApiProperty({ enum: Reason }) reason: Reason;
}
export class RolloverConflict {
  @ApiProperty({ example: 409 }) statusCode: number;
  @ApiProperty({ example: 'ROLLOVER_MEMBERSHIP_CONFLICT' }) code: string;
  @ApiProperty({
    example: 'Refresh the preview and review selected memberships',
  })
  message: string;
  @ApiPropertyOptional({
    type: [SelectedConflict],
    description: 'Omitted when selection includes an inaccessible ID',
  })
  conflicts?: SelectedConflict[];
}
