import { ApiProperty } from '@nestjs/swagger';
import { IdentityView } from '../../auth/auth.response';
import { PageView } from '../../common/api';
class ProfileView {
  @ApiProperty({ type: String, nullable: true }) department: string | null;
  @ApiProperty({ type: String, nullable: true }) position: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt: Date;
  @ApiProperty({ type: String, format: 'date-time' }) updatedAt: Date;
}
export class TeacherView extends IdentityView {
  @ApiProperty() teacherProfile: ProfileView;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt: Date;
  @ApiProperty({ type: String, format: 'date-time' }) updatedAt: Date;
}
export class TeachersPage extends PageView {
  @ApiProperty({ type: [TeacherView] }) items: TeacherView[];
}
export class TemporaryPassword {
  @ApiProperty({
    description:
      'Returned once. The teacher must change it before using business endpoints.',
  })
  temporaryPassword: string;
}
export class CreatedTeacher extends TemporaryPassword {
  @ApiProperty() user: TeacherView;
}
