import { AnnotationsController } from '../content/annotations/annotations.controller';
import { AnnotationsService } from '../content/annotations/annotations.service';
import { FilesController } from '../content/files/files.controller';
import { FilesService } from '../content/files/files.service';
import { FileStore } from '../content/files/file-store';
import {
  DeliveryController,
  DeliverySettingsController,
} from '../content/delivery.controller';
import { DeliveryService } from '../content/delivery.service';
import { DeliverySettingsService } from '../content/delivery-settings.service';
import { PublicationService } from '../content/publication.service';
import { ContentController } from '../content/content.controller';
import { ContentService } from '../content/content.service';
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
    ContentController,
    AnnotationsController,
    FilesController,
    DeliveryController,
    DeliverySettingsController,
    SubjectsController,
    CoursesController,
    StudentCoursesController,
  ],
  providers: [
    ContentService,
    AnnotationsService,
    FilesService,
    FileStore,
    DeliveryService,
    DeliverySettingsService,
    PublicationService,
    CourseAccessPolicy,
    SubjectsService,
    CoursesService,
    OfferingsService,
    EnrollmentsService,
    StudentCoursesService,
  ],
})
export class CoursesModule {}
