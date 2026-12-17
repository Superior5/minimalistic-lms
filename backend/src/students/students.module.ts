import { MembershipService } from './membership.service';
import { RolloverService } from './rollover.service';
import { MembershipController } from './membership.controller';
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { StudentsService } from './students.service';
import {
  AdminStudentsController,
  TeacherStudentsController,
} from './students.controller';
import { StudentRegistrationService } from './student-registration.service';
import { RegistrationGuard } from './registration.guard';
@Module({
  imports: [AuthModule],
  controllers: [
    MembershipController,
    AdminStudentsController,
    TeacherStudentsController,
  ],
  providers: [
    MembershipService,
    RolloverService,
    StudentsService,
    StudentRegistrationService,
    RegistrationGuard,
  ],
})
export class StudentsModule {}
