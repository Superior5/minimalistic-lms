import {
  Body,
  Controller,
  Get,
  Header,
  Patch,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ApiRoute } from '../common/api';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { RoleCode } from '../users/constants/role-code.enum';
import { DeliveryService } from './delivery.service';
import { DeliverySettingsService } from './delivery-settings.service';
import {
  NavigationSettings,
  ArchiveSettings,
  CompleteLessonDto,
  StudentOutline,
  StudentLesson,
} from './delivery.dto';

@Controller('courses/:courseId')
@ApiTags('Course delivery')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleCode.ADMIN, RoleCode.TEACHER)
export class DeliverySettingsController {
  constructor(private readonly service: DeliverySettingsService) {}

  @Get('navigation')
  @Header('Cache-Control', 'private, no-store')
  @ApiRoute(
    'ADMIN or owning TEACHER — Read navigation settings',
    NavigationSettings,
    { ids: ['courseId'] },
  )
  navigation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ) {
    return this.service.navigation(user, courseId);
  }

  @Patch('navigation')
  @Header('Cache-Control', 'private, no-store')
  @ApiRoute(
    'ADMIN or owning TEACHER — Set course navigation and numbering',
    NavigationSettings,
    { ids: ['courseId'], conflict: 'COURSE_ARCHIVED' },
  )
  setNavigation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Body() dto: NavigationSettings,
  ) {
    return this.service.navigation(user, courseId, dto);
  }

  @Get('offerings/:offeringId/archive-access')
  @Header('Cache-Control', 'private, no-store')
  @ApiRoute(
    'ADMIN or owning TEACHER — Read archive restrictions',
    ArchiveSettings,
    { ids: ['courseId', 'offeringId'] },
  )
  archive(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('offeringId', ParseUUIDPipe) offeringId: string,
  ) {
    return this.service.archive(user, courseId, offeringId);
  }

  @Patch('offerings/:offeringId/archive-access')
  @Header('Cache-Control', 'private, no-store')
  @ApiRoute(
    'ADMIN or owning TEACHER — Set archive restrictions',
    ArchiveSettings,
    {
      ids: ['courseId', 'offeringId'],
      conflict:
        'COURSE_ARCHIVED, COURSE_OFFERING_ARCHIVED, ACADEMIC_YEAR_CLOSED, ACADEMIC_TERM_CLOSED',
    },
  )
  setArchive(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('offeringId', ParseUUIDPipe) offeringId: string,
    @Body() dto: ArchiveSettings,
  ) {
    return this.service.archive(user, courseId, offeringId, dto);
  }
}

@Controller('student/enrollments/:enrollmentId')
@ApiTags('Course delivery')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleCode.STUDENT)
export class DeliveryController {
  constructor(private readonly service: DeliveryService) {}

  @Get('outline')
  @Header('Cache-Control', 'private, no-store')
  @ApiRoute('STUDENT — Read available outline and progress', StudentOutline, {
    ids: ['enrollmentId'],
  })
  outline(
    @CurrentUser() user: AuthenticatedUser,
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
  ) {
    return this.service.outline(user.id, enrollmentId);
  }

  @Get('lessons/:lessonId')
  @Header('Cache-Control', 'private, no-store')
  @ApiRoute('STUDENT — Read an unlocked lesson', StudentLesson, {
    ids: ['enrollmentId', 'lessonId'],
  })
  lesson(
    @CurrentUser() user: AuthenticatedUser,
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
  ) {
    return this.service.lesson(user.id, enrollmentId, lessonId);
  }

  @Post('lessons/:lessonId/complete')
  @Header('Cache-Control', 'private, no-store')
  @ApiRoute(
    'STUDENT — Continue from lesson end and return refreshed outline',
    StudentOutline,
    {
      ids: ['enrollmentId', 'lessonId'],
      conflict:
        'CONTENT_READ_ONLY, PUBLICATION_CHANGED, ASSIGNMENTS_PENDING, ACADEMIC_YEAR_CLOSED, ACADEMIC_TERM_CLOSED',
      created: true,
    },
  )
  complete(
    @CurrentUser() user: AuthenticatedUser,
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Body() dto: CompleteLessonDto,
  ) {
    return this.service.complete(user.id, enrollmentId, lessonId, dto);
  }
}
