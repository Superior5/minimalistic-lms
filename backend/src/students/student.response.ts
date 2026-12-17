import { ApiProperty } from '@nestjs/swagger';
import { PageView } from '../common/api';
import { StudentGroupMembershipStatus as Status } from '../groups/groups.entity';

export class StudentIdentity {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'email', example: 'learner@example.test' })
  email: string;
  @ApiProperty({ example: 'Alex' }) firstName: string;
  @ApiProperty({ example: 'Example' }) lastName: string;
  @ApiProperty({ type: String, nullable: true, example: null }) middleName:
    string | null;
  @ApiProperty({ example: true }) isActive: boolean;
}
export class TeacherStudent extends StudentIdentity {
  @ApiProperty({ type: String, nullable: true, example: '20260001' })
  studentNumber: string | null;
}
export class AdminStudent extends TeacherStudent {
  @ApiProperty({ example: true }) mustChangePassword: boolean;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lastLoginAt: Date | null;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt: Date;
  @ApiProperty({ type: String, format: 'date-time' }) updatedAt: Date;
}
export class CreatedStudent {
  @ApiProperty() student: AdminStudent;
  @ApiProperty({ example: '<one-time password>' }) temporaryPassword: string;
}
export class ResetStudentPassword {
  @ApiProperty({ format: 'uuid' }) studentId: string;
  @ApiProperty({ example: '<one-time password>' }) temporaryPassword: string;
  @ApiProperty({ example: true }) mustChangePassword: boolean;
}
export class AdminStudentsPage extends PageView {
  @ApiProperty({ type: [AdminStudent] }) items: AdminStudent[];
}
export class TeacherStudentsPage extends PageView {
  @ApiProperty({ type: [TeacherStudent] }) items: TeacherStudent[];
}
export class MembershipRecord {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) groupAcademicYearId: string;
  @ApiProperty({ enum: Status, example: Status.ACTIVE }) status: Status;
  @ApiProperty({ type: String, format: 'date-time' }) joinedAt: Date;
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    example: null,
  })
  leftAt: Date | null;
}
export class HistoryRecord extends MembershipRecord {
  @ApiProperty({ format: 'uuid' }) groupId: string;
  @ApiProperty({ example: 'ИВТ-24' }) groupCode: string;
  @ApiProperty({ format: 'uuid' }) academicYearId: string;
  @ApiProperty({ type: 'integer', example: 2 }) studyYear: number;
}
export class HistoryPage extends PageView {
  @ApiProperty({ type: [HistoryRecord] }) items: HistoryRecord[];
}
