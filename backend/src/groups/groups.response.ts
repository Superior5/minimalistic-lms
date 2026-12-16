import { ApiProperty } from '@nestjs/swagger';
import { RecordView, PageView } from '../common/api';
import { AcademicYearStatus } from '../academic/academic.entity';
import {
  GroupStatus,
  GroupAcademicYearStatus,
  StudentGroupMembershipStatus,
} from './groups.entity';
class YearSummary {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty({ enum: AcademicYearStatus }) status: AcademicYearStatus;
}
export class StateView extends RecordView {
  @ApiProperty({ format: 'uuid' }) academicYearId: string;
  @ApiProperty({ type: 'integer' }) studyYear: number;
  @ApiProperty({ enum: GroupAcademicYearStatus })
  status: GroupAcademicYearStatus;
  @ApiProperty() academicYear: YearSummary;
}
class GroupBase extends RecordView {
  @ApiProperty() code: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: 'integer' }) admissionYear: number;
  @ApiProperty({ nullable: true, type: String }) description: string | null;
  @ApiProperty({ enum: GroupStatus }) status: GroupStatus;
}
export class CreatedGroup extends GroupBase {
  @ApiProperty() initialAcademicYear: StateView;
}
export class GroupView extends GroupBase {
  @ApiProperty({ type: StateView, nullable: true })
  currentAcademicYear: StateView | null;
}
export class GroupsPage extends PageView {
  @ApiProperty({ type: [GroupView] }) items: GroupView[];
}
class StudentView {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() firstName: string;
  @ApiProperty() lastName: string;
  @ApiProperty({ nullable: true, type: String }) middleName: string | null;
  @ApiProperty({ format: 'email' }) email: string;
}
class MembershipView {
  @ApiProperty({ format: 'uuid' }) membershipId: string;
  @ApiProperty() student: StudentView;
  @ApiProperty({ enum: StudentGroupMembershipStatus })
  status: StudentGroupMembershipStatus;
  @ApiProperty({ type: String, format: 'date-time' }) joinedAt: Date;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' })
  leftAt: Date | null;
}
export class StudentsPage extends PageView {
  @ApiProperty({ type: [MembershipView] }) items: MembershipView[];
}
