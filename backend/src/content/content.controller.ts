import { PublicationService } from './publication.service';
import {
  Body,
  Controller,
  Get,
  Patch,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiResponse } from '@nestjs/swagger';
import { ApiRoute } from '../common/api';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { RoleCode } from '../users/constants/role-code.enum';
import {
  CreateSectionDto,
  EditLessonDto,
  EditSectionDto,
  DraftBase,
  DraftLesson,
  PublicationView,
  PublishSectionDto,
  RestoreSectionDto,
  CreateLessonDto,
  SectionOutline,
} from './content.dto';
import { ContentService } from './content.service';

@Controller('courses/:courseId/sections')
@ApiTags('Course content')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleCode.ADMIN, RoleCode.TEACHER)
export class ContentController {
  constructor(
    private readonly content: ContentService,
    private readonly publications: PublicationService,
  ) {}
  @Get()
  @ApiRoute('ADMIN or owning TEACHER — Read draft outline', [SectionOutline], {
    ids: ['courseId'],
  })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ) {
    return this.content.list(user, courseId);
  }
  @Post()
  @ApiRoute('ADMIN or owning TEACHER — Append draft section', SectionOutline, {
    created: true,
    ids: ['courseId'],
    conflict: 'COURSE_ARCHIVED',
  })
  createSection(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Body() dto: CreateSectionDto,
  ) {
    return this.content.createSection(user, courseId, dto);
  }
  @Post(':sectionId/lessons')
  @ApiRoute(
    'ADMIN or owning TEACHER — Append draft lesson and return the new section outline',
    SectionOutline,
    {
      created: true,
      ids: ['courseId', 'sectionId'],
      conflict: 'COURSE_ARCHIVED',
    },
  )
  createLesson(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('sectionId', ParseUUIDPipe) sectionId: string,
    @Body() dto: CreateLessonDto,
  ) {
    return this.content.createLesson(user, courseId, sectionId, dto);
  }

  @Patch(':sectionId')
  @ApiRoute(
    'ADMIN or owning TEACHER — Edit draft metadata or reorder lessons',
    SectionOutline,
    {
      ids: ['courseId', 'sectionId'],
      conflict: 'COURSE_ARCHIVED, SECTION_REVISION_CONFLICT',
    },
  )
  editSection(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('sectionId', ParseUUIDPipe) sectionId: string,
    @Body() dto: EditSectionDto,
  ) {
    return this.content.editSection(user, courseId, sectionId, dto);
  }

  @Get(':sectionId/lessons/:lessonId')
  @ApiRoute('ADMIN or owning TEACHER — Read draft lesson', DraftLesson, {
    ids: ['courseId', 'sectionId', 'lessonId'],
  })
  lesson(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('sectionId', ParseUUIDPipe) sectionId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
  ) {
    return this.content.lesson(user, courseId, sectionId, lessonId);
  }

  @Patch(':sectionId/lessons/:lessonId')
  @ApiResponse({ status: 413, description: 'Lesson save JSON exceeds 2 MiB' })
  @ApiRoute(
    'ADMIN or owning TEACHER — Save lesson title or document',
    SectionOutline,
    {
      ids: ['courseId', 'sectionId', 'lessonId'],
      conflict: 'COURSE_ARCHIVED, SECTION_REVISION_CONFLICT',
    },
  )
  editLesson(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('sectionId', ParseUUIDPipe) sectionId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Body() dto: EditLessonDto,
  ) {
    return this.content.editLesson(user, courseId, sectionId, lessonId, dto);
  }

  @Post(':sectionId/lessons/:lessonId/remove')
  @ApiRoute(
    'ADMIN or owning TEACHER — Remove lesson from draft',
    SectionOutline,
    {
      ids: ['courseId', 'sectionId', 'lessonId'],
      created: true,
      conflict: 'COURSE_ARCHIVED, SECTION_REVISION_CONFLICT',
    },
  )
  removeLesson(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('sectionId', ParseUUIDPipe) sectionId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Body() dto: DraftBase,
  ) {
    return this.content.removeLesson(user, courseId, sectionId, lessonId, dto);
  }

  @Get(':sectionId/publications')
  @ApiRoute(
    'ADMIN or owning TEACHER — List publications newest first',
    [PublicationView],
    { ids: ['courseId', 'sectionId'] },
  )
  history(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('sectionId', ParseUUIDPipe) sectionId: string,
  ) {
    return this.publications.history(user, courseId, sectionId);
  }

  @Post(':sectionId/publications')
  @ApiRoute(
    'ADMIN or owning TEACHER — Publish a saved revision to selected offerings atomically',
    [PublicationView],
    {
      ids: ['courseId', 'sectionId'],
      created: true,
      conflict:
        'COURSE_ARCHIVED, COURSE_OFFERING_ARCHIVED, ACADEMIC_YEAR_CLOSED, ACADEMIC_TERM_CLOSED',
    },
  )
  publish(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('sectionId', ParseUUIDPipe) sectionId: string,
    @Body() dto: PublishSectionDto,
  ) {
    return this.publications.publish(user, courseId, sectionId, dto);
  }

  @Get(':sectionId/revisions/:revisionId/lessons/:lessonId')
  @ApiRoute(
    'ADMIN or owning TEACHER — Preview a published lesson',
    DraftLesson,
    { ids: ['courseId', 'sectionId', 'lessonId', 'revisionId'] },
  )
  preview(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('sectionId', ParseUUIDPipe) sectionId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Param('revisionId', ParseUUIDPipe) revisionId: string,
  ) {
    return this.content.lesson(user, courseId, sectionId, lessonId, revisionId);
  }

  @Post(':sectionId/revisions/:revisionId/restore')
  @ApiRoute(
    'ADMIN or owning TEACHER — Restore published section as a new draft',
    SectionOutline,
    {
      ids: ['courseId', 'sectionId', 'revisionId'],
      created: true,
      conflict: 'COURSE_ARCHIVED, SECTION_REVISION_CONFLICT',
    },
  )
  restore(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('sectionId', ParseUUIDPipe) sectionId: string,
    @Param('revisionId', ParseUUIDPipe) revisionId: string,
    @Body() dto: RestoreSectionDto,
  ) {
    return this.content.restore(user, courseId, sectionId, revisionId, dto);
  }
}
