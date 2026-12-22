import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ApiRoute, EmptyAction, EmptyActionDto } from '../common/api';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { RoleCode } from '../users/constants/role-code.enum';
import { CourseOfferingStatus, CourseStatus } from './courses.entity';
import {
  AssignOfferingGroupDto,
  ClearEnrollmentOverrideDto,
  CoursesQueryDto,
  CreateCourseDto,
  CreateCourseOfferingDto,
  CreateManualEnrollmentDto,
  EndOfferingGroupDto,
  EnrollmentQueryDto,
  EnrollmentSyncDto,
  OfferingsQueryDto,
  UpdateCourseDto,
  UpdateCourseOfferingDto,
  UpdateEnrollmentStatusDto,
} from './courses.dto';
import {
  CourseView,
  CoursesPage,
  DeletedOfferingGroup,
  EnrollmentDiffView,
  EnrollmentsPage,
  EnrollmentSyncResult,
  EnrollmentView,
  OfferingGroupAssignment,
  OfferingGroupView,
  OfferingsPage,
  OfferingView,
} from './courses.response';
import { CoursesService } from './courses.service';
import { OfferingsService } from './offerings.service';
import { EnrollmentsService } from './enrollments.service';

@Controller('courses')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleCode.ADMIN, RoleCode.TEACHER)
export class CoursesController {
  constructor(
    private readonly courses: CoursesService,
    private readonly offerings: OfferingsService,
    private readonly enrollments: EnrollmentsService,
  ) {}

  @Post()
  @ApiTags('Courses')
  @ApiRoute(
    'TEACHER (owner or ADMIN with TEACHER) — Create a reusable DRAFT course',
    CourseView,
    {
      created: true,
      conflict: 'SUBJECT_NOT_FOUND',
    },
  )
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateCourseDto,
  ): Promise<CourseView> {
    return this.courses.create(user, dto);
  }

  @Get()
  @ApiTags('Courses')
  @ApiRoute(
    'ADMIN or TEACHER — List courses; TEACHER sees own courses only',
    CoursesPage,
  )
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() q: CoursesQueryDto,
  ): Promise<CoursesPage> {
    return this.courses.list(user, q);
  }

  @Get(':courseId')
  @ApiTags('Courses')
  @ApiRoute('ADMIN or TEACHER (owner) — Read a course', CourseView, {
    ids: ['courseId'],
  })
  detail(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ): Promise<CourseView> {
    return this.courses.detail(user, courseId);
  }

  @Patch(':courseId')
  @ApiTags('Courses')
  @ApiRoute(
    'ADMIN or TEACHER (owner) — Edit an active or draft course; archived is read-only',
    CourseView,
    {
      ids: ['courseId'],
      conflict: 'COURSE_ARCHIVED or COURSE_SUBJECT_LOCKED',
    },
  )
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Body() dto: UpdateCourseDto,
  ): Promise<CourseView> {
    return this.courses.update(user, courseId, dto);
  }

  @Patch(':courseId/activate')
  @ApiTags('Courses')
  @ApiRoute(
    'ADMIN or TEACHER (owner) — Move a DRAFT course to ACTIVE',
    CourseView,
    {
      ids: ['courseId'],
      conflict: 'INVALID_COURSE_STATUS_TRANSITION',
    },
  )
  @EmptyAction()
  activate(
    @Body() _body: EmptyActionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ): Promise<CourseView> {
    return this.courses.transition(user, courseId, CourseStatus.ACTIVE);
  }

  @Patch(':courseId/archive')
  @ApiTags('Courses')
  @ApiRoute(
    'ADMIN or TEACHER (owner) — Archive without DRAFT/ACTIVE offerings',
    CourseView,
    {
      ids: ['courseId'],
      conflict: 'COURSE_HAS_OFFERINGS or INVALID_COURSE_STATUS_TRANSITION',
    },
  )
  @EmptyAction()
  archive(
    @Body() _body: EmptyActionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ): Promise<CourseView> {
    return this.courses.transition(user, courseId, CourseStatus.ARCHIVED);
  }

  @Patch(':courseId/restore')
  @ApiTags('Courses')
  @ApiRoute(
    'ADMIN or TEACHER (owner) — Restore an archived course to DRAFT',
    CourseView,
    {
      ids: ['courseId'],
      conflict: 'INVALID_COURSE_STATUS_TRANSITION',
    },
  )
  @EmptyAction()
  restore(
    @Body() _body: EmptyActionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ): Promise<CourseView> {
    return this.courses.transition(user, courseId, CourseStatus.DRAFT);
  }

  @Get(':courseId/offerings')
  @ApiTags('Course Offerings')
  @ApiRoute(
    'ADMIN or TEACHER (owner) — List offerings of a course',
    OfferingsPage,
    { ids: ['courseId'] },
  )
  offeringsList(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Query() q: OfferingsQueryDto,
  ): Promise<OfferingsPage> {
    return this.offerings.list(user, courseId, q);
  }

  @Post(':courseId/offerings')
  @ApiTags('Course Offerings')
  @ApiRoute(
    'ADMIN or TEACHER (owner) — Create a DRAFT offering in an open term',
    OfferingView,
    {
      ids: ['courseId'],
      created: true,
      conflict:
        'COURSE_ARCHIVED, ACADEMIC_TERM_CLOSED, ACADEMIC_YEAR_CLOSED or COURSE_OFFERING_CODE_ALREADY_EXISTS',
    },
  )
  createOffering(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Body() dto: CreateCourseOfferingDto,
  ): Promise<OfferingView> {
    return this.offerings.create(user, courseId, dto);
  }

  @Get(':courseId/offerings/:offeringId')
  @ApiTags('Course Offerings')
  @ApiRoute('ADMIN or TEACHER (owner) — Read one offering', OfferingView, {
    ids: ['courseId', 'offeringId'],
  })
  offeringDetail(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('offeringId', ParseUUIDPipe) offeringId: string,
  ): Promise<OfferingView> {
    return this.offerings.detail(user, courseId, offeringId);
  }

  @Patch(':courseId/offerings/:offeringId')
  @ApiTags('Course Offerings')
  @ApiRoute(
    'ADMIN or TEACHER (owner) — Edit an offering in an open period',
    OfferingView,
    {
      ids: ['courseId', 'offeringId'],
      conflict:
        'ACADEMIC_YEAR_CLOSED, ACADEMIC_TERM_CLOSED, COURSE_ARCHIVED or COURSE_OFFERING_ARCHIVED',
    },
  )
  updateOffering(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('offeringId', ParseUUIDPipe) offeringId: string,
    @Body() dto: UpdateCourseOfferingDto,
  ): Promise<OfferingView> {
    return this.offerings.update(user, courseId, offeringId, dto);
  }

  @Patch(':courseId/offerings/:offeringId/activate')
  @ApiTags('Course Offerings')
  @ApiRoute(
    'ADMIN or TEACHER (owner) — Activate a DRAFT offering',
    OfferingView,
    {
      ids: ['courseId', 'offeringId'],
      conflict:
        'INVALID_COURSE_OFFERING_STATUS_TRANSITION, COURSE_NOT_ACTIVE, ACADEMIC_YEAR_CLOSED or ACADEMIC_TERM_CLOSED',
    },
  )
  @EmptyAction()
  activateOffering(
    @Body() _body: EmptyActionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('offeringId', ParseUUIDPipe) offeringId: string,
  ): Promise<OfferingView> {
    return this.offerings.transition(
      user,
      courseId,
      offeringId,
      CourseOfferingStatus.ACTIVE,
    );
  }

  @Patch(':courseId/offerings/:offeringId/complete')
  @ApiTags('Course Offerings')
  @ApiRoute(
    'ADMIN or TEACHER (owner) — Complete an ACTIVE offering',
    OfferingView,
    {
      ids: ['courseId', 'offeringId'],
      conflict:
        'INVALID_COURSE_OFFERING_STATUS_TRANSITION, ACADEMIC_YEAR_CLOSED or ACADEMIC_TERM_CLOSED',
    },
  )
  @EmptyAction()
  completeOffering(
    @Body() _body: EmptyActionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('offeringId', ParseUUIDPipe) offeringId: string,
  ): Promise<OfferingView> {
    return this.offerings.transition(
      user,
      courseId,
      offeringId,
      CourseOfferingStatus.COMPLETED,
    );
  }

  @Patch(':courseId/offerings/:offeringId/archive')
  @ApiTags('Course Offerings')
  @ApiRoute(
    'ADMIN or TEACHER (owner) — Archive a DRAFT or COMPLETED offering',
    OfferingView,
    {
      ids: ['courseId', 'offeringId'],
      conflict:
        'INVALID_COURSE_OFFERING_STATUS_TRANSITION, ACADEMIC_YEAR_CLOSED or ACADEMIC_TERM_CLOSED',
    },
  )
  @EmptyAction()
  archiveOffering(
    @Body() _body: EmptyActionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('offeringId', ParseUUIDPipe) offeringId: string,
  ): Promise<OfferingView> {
    return this.offerings.transition(
      user,
      courseId,
      offeringId,
      CourseOfferingStatus.ARCHIVED,
    );
  }

  @Patch(':courseId/offerings/:offeringId/reopen')
  @ApiTags('Course Offerings')
  @ApiRoute(
    'ADMIN or TEACHER (owner) — Reopen a COMPLETED offering in an open period with an ACTIVE course',
    OfferingView,
    {
      ids: ['courseId', 'offeringId'],
      conflict:
        'INVALID_COURSE_OFFERING_STATUS_TRANSITION, COURSE_NOT_ACTIVE, ACADEMIC_YEAR_CLOSED or ACADEMIC_TERM_CLOSED',
    },
  )
  @EmptyAction()
  reopenOffering(
    @Body() _body: EmptyActionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('offeringId', ParseUUIDPipe) offeringId: string,
  ): Promise<OfferingView> {
    return this.offerings.transition(
      user,
      courseId,
      offeringId,
      CourseOfferingStatus.ACTIVE,
    );
  }

  @Get(':courseId/offerings/:offeringId/groups')
  @ApiTags('Course Offering Groups')
  @ApiRoute(
    'ADMIN or TEACHER (owner) — List group links of an offering',
    [OfferingGroupView],
    { ids: ['courseId', 'offeringId'] },
  )
  offeringGroups(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('offeringId', ParseUUIDPipe) offeringId: string,
  ): Promise<OfferingGroupView[]> {
    return this.offerings.groups(user, courseId, offeringId);
  }

  @Post(':courseId/offerings/:offeringId/groups')
  @ApiTags('Course Offering Groups')
  @ApiRoute(
    'ADMIN or TEACHER (owner) — Assign an owned group-year and auto-enroll active group members',
    OfferingGroupAssignment,
    {
      ids: ['courseId', 'offeringId'],
      created: true,
      conflict:
        'GROUP_ACADEMIC_YEAR_MISMATCH, GROUP_NOT_ACTIVE, GROUP_ACADEMIC_YEAR_NOT_ACTIVE, COURSE_OFFERING_GROUP_ALREADY_ACTIVE or closed period',
    },
  )
  assignGroup(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('offeringId', ParseUUIDPipe) offeringId: string,
    @Body() dto: AssignOfferingGroupDto,
  ): Promise<OfferingGroupAssignment> {
    return this.offerings.assignGroup(user, courseId, offeringId, dto);
  }

  @Patch(':courseId/offerings/:offeringId/groups/:linkId/end')
  @ApiTags('Course Offering Groups')
  @ApiRoute(
    'ADMIN or TEACHER (owner) — End group participation with date and actor',
    OfferingGroupView,
    {
      ids: ['courseId', 'offeringId', 'linkId'],
      conflict:
        'ACADEMIC_YEAR_CLOSED, ACADEMIC_TERM_CLOSED or COURSE_OFFERING_ARCHIVED',
    },
  )
  endGroup(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('offeringId', ParseUUIDPipe) offeringId: string,
    @Param('linkId', ParseUUIDPipe) linkId: string,
    @Body() dto: EndOfferingGroupDto,
  ): Promise<OfferingGroupView> {
    return this.offerings.endGroup(user, courseId, offeringId, linkId, dto);
  }

  @Delete(':courseId/offerings/:offeringId/groups/:linkId')
  @ApiTags('Course Offering Groups')
  @ApiRoute(
    'ADMIN or TEACHER (owner) — Physically delete a group link only with no enrollment history in an open period',
    DeletedOfferingGroup,
    {
      ids: ['courseId', 'offeringId', 'linkId'],
      conflict:
        'COURSE_OFFERING_GROUP_HAS_HISTORY, ACADEMIC_YEAR_CLOSED, ACADEMIC_TERM_CLOSED or COURSE_OFFERING_ARCHIVED',
    },
  )
  deleteGroup(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('offeringId', ParseUUIDPipe) offeringId: string,
    @Param('linkId', ParseUUIDPipe) linkId: string,
  ): Promise<DeletedOfferingGroup> {
    return this.offerings.deleteGroup(user, courseId, offeringId, linkId);
  }

  @Get(':courseId/offerings/:offeringId/enrollments')
  @ApiTags('Course Enrollments')
  @ApiRoute(
    'ADMIN or TEACHER (owner) — List course enrollments and manual overrides',
    EnrollmentsPage,
    { ids: ['courseId', 'offeringId'] },
  )
  enrollmentList(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('offeringId', ParseUUIDPipe) offeringId: string,
    @Query() q: EnrollmentQueryDto,
  ): Promise<EnrollmentsPage> {
    return this.enrollments.list(user, courseId, offeringId, q);
  }

  @Post(':courseId/offerings/:offeringId/enrollments')
  @ApiTags('Course Enrollments')
  @ApiRoute(
    'ADMIN or TEACHER (owner) — Manually enroll a student with a standing INCLUDE decision',
    EnrollmentView,
    {
      ids: ['courseId', 'offeringId'],
      created: true,
      conflict:
        'COURSE_ENROLLMENT_ALREADY_ACTIVE, STUDENT_ACCOUNT_UNAVAILABLE or closed period',
    },
  )
  createManualEnrollment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('offeringId', ParseUUIDPipe) offeringId: string,
    @Body() dto: CreateManualEnrollmentDto,
  ): Promise<EnrollmentView> {
    return this.enrollments.createManual(user, courseId, offeringId, dto);
  }

  @Patch(':courseId/offerings/:offeringId/enrollments/:enrollmentId/status')
  @ApiTags('Course Enrollments')
  @ApiRoute(
    'ADMIN or TEACHER (owner) — Manually transition enrollment status with reason and standing override',
    EnrollmentView,
    {
      ids: ['courseId', 'offeringId', 'enrollmentId'],
      conflict:
        'INVALID_COURSE_ENROLLMENT_STATUS_TRANSITION, COURSE_OFFERING_NOT_ACTIVE or closed period',
    },
  )
  changeEnrollmentStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('offeringId', ParseUUIDPipe) offeringId: string,
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
    @Body() dto: UpdateEnrollmentStatusDto,
  ): Promise<EnrollmentView> {
    return this.enrollments.changeStatus(
      user,
      courseId,
      offeringId,
      enrollmentId,
      dto,
    );
  }

  @Delete(':courseId/offerings/:offeringId/enrollments/:enrollmentId/override')
  @ApiTags('Course Enrollments')
  @ApiRoute(
    'ADMIN or TEACHER (owner) — Clear a standing manual decision so sync may manage the enrollment again',
    EnrollmentView,
    {
      ids: ['courseId', 'offeringId', 'enrollmentId'],
      conflict: 'ENROLLMENT_OVERRIDE_NOT_FOUND or closed period',
    },
  )
  clearEnrollmentOverride(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('offeringId', ParseUUIDPipe) offeringId: string,
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
    @Body() dto: ClearEnrollmentOverrideDto,
  ): Promise<EnrollmentView> {
    return this.enrollments.clearOverride(
      user,
      courseId,
      offeringId,
      enrollmentId,
      dto,
    );
  }

  @Get(':courseId/offerings/:offeringId/enrollment-diff')
  @ApiTags('Course Enrollments')
  @ApiRoute(
    'ADMIN or TEACHER (owner) — Compute enrollment additions/removals from active grounds without writes',
    EnrollmentDiffView,
    { ids: ['courseId', 'offeringId'] },
  )
  enrollmentDiff(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('offeringId', ParseUUIDPipe) offeringId: string,
  ): Promise<EnrollmentDiffView> {
    return this.enrollments.diff(user, courseId, offeringId);
  }

  @Post(':courseId/offerings/:offeringId/enrollment-sync')
  @ApiTags('Course Enrollments')
  @ApiRoute(
    'ADMIN or TEACHER (owner) — Apply explicitly confirmed selected enrollment diff changes transactionally',
    EnrollmentSyncResult,
    {
      ids: ['courseId', 'offeringId'],
      created: true,
      conflict:
        'ENROLLMENT_SYNC_CONFLICT, closed period or COURSE_OFFERING_NOT_OPEN',
    },
  )
  enrollmentSync(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('offeringId', ParseUUIDPipe) offeringId: string,
    @Body() dto: EnrollmentSyncDto,
  ): Promise<EnrollmentSyncResult> {
    return this.enrollments.sync(user, courseId, offeringId, dto);
  }
}
