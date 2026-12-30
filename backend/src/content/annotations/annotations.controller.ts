import {
  Body,
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Header,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
  Req,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../auth/interfaces/authenticated-user.interface';
import { RoleCode } from '../../users/constants/role-code.enum';
import { ApiRoute, EmptyAction, EmptyActionDto } from '../../common/api';
import { fail } from '../../common/domain';
import { PageQuery } from '../../common/page.dto';
import { StudentLesson } from '../delivery.dto';
import { FileStore } from '../files/file-store';
import { download } from '../files/download.decorator';
import { DownloadQuery } from '../files/files.dto';
import { AnnotationsService } from './annotations.service';
import {
  AnnotationQuery,
  MarkPage,
  MarkView,
  CreateMarkDto,
  EditMarkDto,
  RemovedMark,
  ThreadPage,
  ThreadView,
  CreateThreadDto,
  ReplyPage,
  ReplyView,
  ReplyDto,
  DiscussionSettings,
} from './annotations.dto';

@Controller()
@ApiTags('Lesson annotations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
export class AnnotationsController {
  constructor(
    private readonly annotations: AnnotationsService,
    private readonly store: FileStore,
  ) {}

  @Get('student/enrollments/:enrollmentId/marks')
  @Roles(RoleCode.STUDENT)
  @Header('Cache-Control', 'private, no-store')
  @ApiRoute('STUDENT — List my accessible bookmarks', MarkPage, {
    ids: ['enrollmentId'],
  })
  marks(
    @CurrentUser() user: AuthenticatedUser,
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
    @Query() q: AnnotationQuery,
  ) {
    return this.annotations.marks(user.id, enrollmentId, q);
  }

  @Post('student/enrollments/:enrollmentId/marks')
  @Roles(RoleCode.STUDENT)
  @Header('Cache-Control', 'private, no-store')
  @ApiRoute(
    'STUDENT — Bookmark a block or selection with an optional note or highlight',
    MarkView,
    { ids: ['enrollmentId'], created: true, conflict: 'PUBLICATION_CHANGED' },
  )
  createMark(
    @CurrentUser() user: AuthenticatedUser,
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
    @Body() dto: CreateMarkDto,
  ) {
    return this.annotations.createMark(user.id, enrollmentId, dto);
  }

  @Patch('student/enrollments/:enrollmentId/marks/:markId')
  @Roles(RoleCode.STUDENT)
  @Header('Cache-Control', 'private, no-store')
  @ApiRoute('STUDENT — Edit my note or highlight', MarkView, {
    ids: ['enrollmentId', 'markId'],
  })
  editMark(
    @CurrentUser() user: AuthenticatedUser,
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
    @Param('markId', ParseUUIDPipe) markId: string,
    @Body() dto: EditMarkDto,
  ) {
    return this.annotations.editMark(user.id, enrollmentId, markId, dto);
  }

  @Delete('student/enrollments/:enrollmentId/marks/:markId')
  @Roles(RoleCode.STUDENT)
  @Header('Cache-Control', 'private, no-store')
  @EmptyAction()
  @ApiRoute(
    'STUDENT — Remove my bookmark and its note and highlight',
    RemovedMark,
    { ids: ['enrollmentId', 'markId'] },
  )
  removeMark(
    @Body() _body: EmptyActionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
    @Param('markId', ParseUUIDPipe) markId: string,
  ) {
    return this.annotations.removeMark(user.id, enrollmentId, markId);
  }

  @Get(
    'student/enrollments/:enrollmentId/lessons/:lessonId/versions/:publicationId',
  )
  @Roles(RoleCode.STUDENT)
  @Header('Cache-Control', 'private, no-store')
  @ApiRoute('STUDENT — Reopen a referenced lesson publication', StudentLesson, {
    ids: ['enrollmentId', 'lessonId', 'publicationId'],
  })
  original(
    @CurrentUser() user: AuthenticatedUser,
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Param('publicationId', ParseUUIDPipe) publicationId: string,
  ) {
    return this.annotations.original(
      user.id,
      enrollmentId,
      lessonId,
      publicationId,
    );
  }

  @Get(
    'student/enrollments/:enrollmentId/lessons/:lessonId/versions/:publicationId/files/:versionId',
  )
  @Roles(RoleCode.STUDENT)
  @Header('Cache-Control', 'private, no-store')
  @download('STUDENT — Download from a referenced lesson publication', [
    'enrollmentId',
    'lessonId',
    'publicationId',
    'versionId',
  ])
  async originalFile(
    @CurrentUser() user: AuthenticatedUser,
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Param('publicationId', ParseUUIDPipe) publicationId: string,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Query() q: DownloadQuery,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const lesson = await this.annotations.original(
      user.id,
      enrollmentId,
      lessonId,
      publicationId,
    );
    const version =
      lesson.files.find((v) => v.id === versionId.toLowerCase()) ??
      fail(404, 'FILE_NOT_FOUND');
    return this.store.send(version, req, res, q.disposition === 'inline');
  }

  @Get('student/enrollments/:enrollmentId/threads')
  @Roles(RoleCode.STUDENT)
  @Header('Cache-Control', 'private, no-store')
  @ApiRoute('STUDENT — List visible questions and discussions', ThreadPage, {
    ids: ['enrollmentId'],
  })
  studentThreads(
    @CurrentUser() user: AuthenticatedUser,
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
    @Query() q: AnnotationQuery,
  ) {
    return this.annotations.studentThreads(user.id, enrollmentId, q);
  }

  @Post('student/enrollments/:enrollmentId/threads')
  @Roles(RoleCode.STUDENT)
  @Header('Cache-Control', 'private, no-store')
  @ApiRoute('STUDENT — Ask privately or start a discussion', ThreadView, {
    ids: ['enrollmentId'],
    created: true,
    conflict:
      'PUBLICATION_CHANGED, DISCUSSIONS_DISABLED, CONTENT_READ_ONLY, ACADEMIC_TERM_CLOSED, ACADEMIC_YEAR_CLOSED',
  })
  createThread(
    @CurrentUser() user: AuthenticatedUser,
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
    @Body() dto: CreateThreadDto,
  ) {
    return this.annotations.createThread(user.id, enrollmentId, dto);
  }

  @Get('student/enrollments/:enrollmentId/threads/:threadId/replies')
  @Roles(RoleCode.STUDENT)
  @Header('Cache-Control', 'private, no-store')
  @ApiRoute('STUDENT — Read visible replies', ReplyPage, {
    ids: ['enrollmentId', 'threadId'],
  })
  studentReplies(
    @CurrentUser() user: AuthenticatedUser,
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
    @Param('threadId', ParseUUIDPipe) threadId: string,
    @Query() q: PageQuery,
  ) {
    return this.annotations.studentReplies(user.id, enrollmentId, threadId, q);
  }

  @Post('student/enrollments/:enrollmentId/threads/:threadId/replies')
  @Roles(RoleCode.STUDENT)
  @Header('Cache-Control', 'private, no-store')
  @ApiRoute('STUDENT — Reply to an accessible thread', ReplyView, {
    ids: ['enrollmentId', 'threadId'],
    created: true,
    conflict:
      'DISCUSSIONS_DISABLED, CONTENT_READ_ONLY, ACADEMIC_TERM_CLOSED, ACADEMIC_YEAR_CLOSED',
  })
  studentReply(
    @CurrentUser() user: AuthenticatedUser,
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
    @Param('threadId', ParseUUIDPipe) threadId: string,
    @Body() dto: ReplyDto,
  ) {
    return this.annotations.studentReply(user.id, enrollmentId, threadId, dto);
  }

  @Get('courses/:courseId/offerings/:offeringId/threads')
  @Roles(RoleCode.TEACHER)
  @Header('Cache-Control', 'private, no-store')
  @ApiRoute(
    'Owning TEACHER — Read offering questions and discussions',
    ThreadPage,
    { ids: ['courseId', 'offeringId'] },
  )
  teacherThreads(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('offeringId', ParseUUIDPipe) offeringId: string,
    @Query() q: AnnotationQuery,
  ) {
    return this.annotations.teacherThreads(user, courseId, offeringId, q);
  }

  @Get('courses/:courseId/offerings/:offeringId/threads/:threadId/replies')
  @Roles(RoleCode.TEACHER)
  @Header('Cache-Control', 'private, no-store')
  @ApiRoute('Owning TEACHER — Read offering replies', ReplyPage, {
    ids: ['courseId', 'offeringId', 'threadId'],
  })
  teacherReplies(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('offeringId', ParseUUIDPipe) offeringId: string,
    @Param('threadId', ParseUUIDPipe) threadId: string,
    @Query() q: PageQuery,
  ) {
    return this.annotations.teacherReplies(
      user,
      courseId,
      offeringId,
      threadId,
      q,
    );
  }

  @Post('courses/:courseId/offerings/:offeringId/threads/:threadId/replies')
  @Roles(RoleCode.TEACHER)
  @Header('Cache-Control', 'private, no-store')
  @ApiRoute('Owning TEACHER — Answer a question or discussion', ReplyView, {
    ids: ['courseId', 'offeringId', 'threadId'],
    created: true,
    conflict:
      'DISCUSSIONS_DISABLED, CONTENT_READ_ONLY, ACADEMIC_TERM_CLOSED, ACADEMIC_YEAR_CLOSED',
  })
  teacherReply(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('offeringId', ParseUUIDPipe) offeringId: string,
    @Param('threadId', ParseUUIDPipe) threadId: string,
    @Body() dto: ReplyDto,
  ) {
    return this.annotations.teacherReply(
      user,
      courseId,
      offeringId,
      threadId,
      dto,
    );
  }

  @Get('courses/:courseId/offerings/:offeringId/discussion-settings')
  @Roles(RoleCode.TEACHER)
  @Header('Cache-Control', 'private, no-store')
  @ApiRoute('Owning TEACHER — Read discussion settings', DiscussionSettings, {
    ids: ['courseId', 'offeringId'],
  })
  settings(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('offeringId', ParseUUIDPipe) offeringId: string,
  ) {
    return this.annotations.settings(user, courseId, offeringId);
  }

  @Patch('courses/:courseId/offerings/:offeringId/discussion-settings')
  @Roles(RoleCode.TEACHER)
  @Header('Cache-Control', 'private, no-store')
  @ApiRoute(
    'Owning TEACHER — Enable or pause offering discussions',
    DiscussionSettings,
    {
      ids: ['courseId', 'offeringId'],
      conflict: 'CONTENT_READ_ONLY, ACADEMIC_TERM_CLOSED, ACADEMIC_YEAR_CLOSED',
    },
  )
  setSettings(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('offeringId', ParseUUIDPipe) offeringId: string,
    @Body() dto: DiscussionSettings,
  ) {
    return this.annotations.settings(user, courseId, offeringId, dto);
  }
}
