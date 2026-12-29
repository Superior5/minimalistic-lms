import { ApiProperty } from '@nestjs/swagger';
import { PageView, RecordView } from '../common/api';
import { StudentIdentity } from '../students/student.response';
import {
  AssessmentType,
  CourseEnrollmentDecisionAction,
  CourseEnrollmentStatus,
  CourseOfferingStatus,
  CourseStatus,
} from './courses.entity';
import { EnrollmentSyncAction } from './courses.rules';

export class SubjectView extends RecordView {
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) code: string | null;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
}
export class SubjectsPage extends PageView {
  @ApiProperty({ type: [SubjectView] }) items: SubjectView[];
}
export class SubjectSummary {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) code: string | null;
}
export class CourseView extends RecordView {
  @ApiProperty({ format: 'uuid' }) subjectId: string;
  @ApiProperty({ format: 'uuid' }) ownerId: string;
  @ApiProperty({ format: 'uuid' }) createdById: string;
  @ApiProperty() title: string;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
  @ApiProperty({ type: String, nullable: true }) coverId: string | null;
  @ApiProperty({ type: String, nullable: true }) color: string | null;
  @ApiProperty({ enum: CourseStatus }) status: CourseStatus;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  archivedAt: Date | null;
  @ApiProperty({ type: SubjectSummary }) subject: SubjectSummary;
}
export class OpenOfferingSummary {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: 'integer' }) students: number;
}
export class CourseListItem extends CourseView {
  @ApiProperty() ownerName: string;
  @ApiProperty({ type: [OpenOfferingSummary] })
  openOfferings: OpenOfferingSummary[];
}
export class CoursesPage extends PageView {
  @ApiProperty({ type: [CourseListItem] }) items: CourseListItem[];
}
export class TermSummary {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) academicYearId: string;
  @ApiProperty({ type: 'integer' }) number: number;
  @ApiProperty() name: string;
  @ApiProperty({ format: 'date' }) startDate: string;
  @ApiProperty({ format: 'date' }) endDate: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  closedAt: Date | null;
}
export class OfferingView extends RecordView {
  @ApiProperty({ format: 'uuid' }) courseId: string;
  @ApiProperty({ format: 'uuid' }) academicTermId: string;
  @ApiProperty({ type: String, nullable: true }) title: string | null;
  @ApiProperty({ type: String, nullable: true }) code: string | null;
  @ApiProperty({ type: 'integer', nullable: true })
  academicHours: number | null;
  @ApiProperty({ type: Number, nullable: true }) credits: number | null;
  @ApiProperty({ enum: AssessmentType, isArray: true })
  assessmentTypes: AssessmentType[];
  @ApiProperty({ enum: CourseOfferingStatus })
  status: CourseOfferingStatus;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  archivedAt: Date | null;
  @ApiProperty({ type: TermSummary }) academicTerm: TermSummary;
}
export class OfferingsPage extends PageView {
  @ApiProperty({ type: [OfferingView] }) items: OfferingView[];
}
export class OfferingGroupView extends RecordView {
  @ApiProperty({ format: 'uuid' }) courseOfferingId: string;
  @ApiProperty({ format: 'uuid' }) groupAcademicYearId: string;
  @ApiProperty({ format: 'uuid' }) groupId: string;
  @ApiProperty() groupCode: string;
  @ApiProperty() groupName: string;
  @ApiProperty({ format: 'uuid' }) academicYearId: string;
  @ApiProperty({ type: 'integer' }) studyYear: number;
  @ApiProperty({ format: 'date-time' }) assignedAt: Date;
  @ApiProperty({ format: 'uuid' }) assignedByUserId: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  endedAt: Date | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  endedByUserId: string | null;
  @ApiProperty({ type: String, nullable: true }) endReason: string | null;
}
export class OfferingGroupAssignment extends OfferingGroupView {
  @ApiProperty({ type: 'integer' }) enrolledCount: number;
}
export class DeletedOfferingGroup {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() deleted: boolean;
}
export class EnrollmentView extends RecordView {
  @ApiProperty({ format: 'uuid' }) courseOfferingId: string;
  @ApiProperty({ type: StudentIdentity }) student: StudentIdentity;
  @ApiProperty({ enum: CourseEnrollmentStatus })
  status: CourseEnrollmentStatus;
  @ApiProperty({ type: String, format: 'date-time' }) statusChangedAt: Date;
  @ApiProperty({
    enum: CourseEnrollmentDecisionAction,
    nullable: true,
    description: 'Standing manual override, null when absent or cleared',
  })
  manualOverride:
    | CourseEnrollmentDecisionAction.INCLUDE
    | CourseEnrollmentDecisionAction.EXCLUDE
    | null;
}
export class EnrollmentsPage extends PageView {
  @ApiProperty({ type: [EnrollmentView] }) items: EnrollmentView[];
}
export class EnrollmentGroundView {
  @ApiProperty({ format: 'uuid' }) courseOfferingGroupId: string;
  @ApiProperty({ format: 'uuid' }) groupAcademicYearId: string;
  @ApiProperty({ format: 'uuid' }) groupId: string;
  @ApiProperty() groupCode: string;
  @ApiProperty() groupName: string;
}
export class EnrollmentDiffItem {
  @ApiProperty({ type: StudentIdentity }) student: StudentIdentity;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  enrollmentId: string | null;
  @ApiProperty({ enum: CourseEnrollmentStatus, nullable: true })
  currentStatus: CourseEnrollmentStatus | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  statusChangedAt: Date | null;
  @ApiProperty({ type: [EnrollmentGroundView] })
  grounds: EnrollmentGroundView[];
  @ApiProperty({
    enum: [
      CourseEnrollmentDecisionAction.INCLUDE,
      CourseEnrollmentDecisionAction.EXCLUDE,
    ],
    nullable: true,
  })
  manualOverride:
    | CourseEnrollmentDecisionAction.INCLUDE
    | CourseEnrollmentDecisionAction.EXCLUDE
    | null;
  @ApiProperty({ enum: EnrollmentSyncAction })
  proposedAction: EnrollmentSyncAction;
  @ApiProperty({ type: String, nullable: true }) reason: string | null;
}
export class EnrollmentDiffSummary {
  @ApiProperty({ type: 'integer' }) add: number;
  @ApiProperty({ type: 'integer' }) remove: number;
  @ApiProperty({ type: 'integer' }) none: number;
}
export class EnrollmentDiffView {
  @ApiProperty({ format: 'uuid' }) offeringId: string;
  @ApiProperty({ type: String, format: 'date-time' }) generatedAt: Date;
  @ApiProperty({ type: EnrollmentDiffSummary }) summary: EnrollmentDiffSummary;
  @ApiProperty({ type: [EnrollmentDiffItem] }) items: EnrollmentDiffItem[];
}
export class EnrollmentSyncResultItem {
  @ApiProperty({ format: 'uuid' }) studentId: string;
  @ApiProperty({ enum: EnrollmentSyncAction }) action: EnrollmentSyncAction;
  @ApiProperty({ format: 'uuid' }) enrollmentId: string;
  @ApiProperty({ enum: CourseEnrollmentStatus }) status: CourseEnrollmentStatus;
}
export class EnrollmentSyncResult {
  @ApiProperty({ format: 'uuid' }) offeringId: string;
  @ApiProperty({ type: 'integer' }) applied: number;
  @ApiProperty({ type: [EnrollmentSyncResultItem] })
  items: EnrollmentSyncResultItem[];
}
class StudentCourseCourse {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() title: string;
  @ApiProperty({ type: String, nullable: true }) coverId: string | null;
  @ApiProperty({ type: String, nullable: true }) color: string | null;
}
export class StudentCourseView {
  @ApiProperty({ format: 'uuid' }) enrollmentId: string;
  @ApiProperty({ enum: CourseEnrollmentStatus }) status: CourseEnrollmentStatus;
  @ApiProperty({ type: String, format: 'date-time' }) statusChangedAt: Date;
  @ApiProperty({ type: StudentCourseCourse }) course: StudentCourseCourse;
  @ApiProperty({ type: SubjectSummary }) subject: SubjectSummary;
  @ApiProperty({ format: 'uuid' }) offeringId: string;
  @ApiProperty({ type: String, nullable: true }) offeringTitle: string | null;
  @ApiProperty({ type: String, nullable: true }) offeringCode: string | null;
  @ApiProperty({ enum: CourseOfferingStatus })
  offeringStatus: CourseOfferingStatus;
  @ApiProperty({ type: 'integer', nullable: true }) academicHours:
    number | null;
  @ApiProperty({ type: Number, nullable: true }) credits: number | null;
  @ApiProperty({ enum: AssessmentType, isArray: true })
  assessmentTypes: AssessmentType[];
  @ApiProperty({ type: TermSummary }) academicTerm: TermSummary;
}
export class StudentCoursesPage extends PageView {
  @ApiProperty({ type: [StudentCourseView] }) items: StudentCourseView[];
}
