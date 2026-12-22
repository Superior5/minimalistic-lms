import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CourseAccessPolicy } from './courses.access';
import { CoursesController } from './courses.controller';
import { CoursesService } from './courses.service';
import { EnrollmentsService } from './enrollments.service';
import { OfferingsService } from './offerings.service';
import { StudentCoursesController } from './student-courses.controller';
import { StudentCoursesService } from './student-courses.service';
import { SubjectsController } from './subjects.controller';
import { SubjectsService } from './subjects.service';

@Module({
  imports: [AuthModule],
  controllers: [
    SubjectsController,
    CoursesController,
    StudentCoursesController,
  ],
  providers: [
    CourseAccessPolicy,
    SubjectsService,
    CoursesService,
    OfferingsService,
    EnrollmentsService,
    StudentCoursesService,
  ],
})
export class CoursesModule {}
