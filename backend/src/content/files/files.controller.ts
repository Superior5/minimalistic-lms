import { download } from './download.decorator';
import {
  applyDecorators,
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiTags,
  ApiBody,
  ApiConsumes,
  ApiResponse,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../auth/interfaces/authenticated-user.interface';
import { RoleCode } from '../../users/constants/role-code.enum';
import { ApiRoute } from '../../common/api';
import { PageQuery } from '../../common/page.dto';
import {
  DownloadQuery,
  UploadQuery,
  LinkResourceDto,
  PublishResourceDto,
  FileView,
  FilePage,
} from './files.dto';
import { FilesService } from './files.service';
import { FileStore } from './file-store';

const binary = { type: 'string', format: 'binary' };
const upload = (summary: string, ids: string[] = []) =>
  applyDecorators(
    ApiRoute(summary, FileView, { created: true, ids }),
    ApiConsumes('application/octet-stream'),
    ApiBody({ schema: binary }),
    ApiResponse({ status: 413, description: 'Category size limit exceeded' }),
    ApiResponse({
      status: 415,
      description: 'Expected unencoded application/octet-stream',
    }),
  );
@Controller()
@ApiTags('Material files')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleCode.TEACHER)
export class FilesController {
  constructor(
    private readonly files: FilesService,
    private readonly store: FileStore,
  ) {}

  @Post('teacher/files')
  @Roles(RoleCode.TEACHER)
  @Header('Cache-Control', 'private, no-store')
  @upload('TEACHER — Upload to personal library', [])
  async upload(
    @CurrentUser() user: AuthenticatedUser,
    @Query() q: UploadQuery,
    @Req() req: Request,
  ) {
    return this.files.upload(user.id, req, q.name);
  }

  @Post('teacher/files/:fileId/versions')
  @Roles(RoleCode.TEACHER)
  @Header('Cache-Control', 'private, no-store')
  @upload('TEACHER — Append a private file version', ['fileId'])
  async replace(
    @CurrentUser() user: AuthenticatedUser,
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @Query() q: UploadQuery,
    @Req() req: Request,
  ) {
    return this.files.upload(user.id, req, q.name, fileId);
  }

  @Get('teacher/files')
  @Roles(RoleCode.TEACHER)
  @Header('Cache-Control', 'private, no-store')
  @ApiRoute('TEACHER — List personal file versions', FilePage, { ids: [] })
  async personal(
    @CurrentUser() user: AuthenticatedUser,
    @Query() q: PageQuery,
  ) {
    return this.files.personal(user.id, q);
  }

  @Get('teacher/files/versions/:versionId')
  @Roles(RoleCode.TEACHER)
  @Header('Cache-Control', 'private, no-store')
  @download('TEACHER — Download a personal version', ['versionId'])
  async personalDownload(
    @CurrentUser() user: AuthenticatedUser,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Query() q: DownloadQuery,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.store.send(
      await this.files.ownVersion(user.id, versionId),
      req,
      res,
      q.disposition === 'inline',
    );
  }

  @Get('courses/:courseId/library')
  @Roles(RoleCode.ADMIN, RoleCode.TEACHER)
  @Header('Cache-Control', 'private, no-store')
  @ApiRoute(
    'ADMIN or owning TEACHER — List course library versions',
    FilePage,
    { ids: ['courseId'] },
  )
  async course(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Query() q: PageQuery,
  ) {
    return this.files.course(user, courseId, q);
  }

  @Post('courses/:courseId/library')
  @Roles(RoleCode.TEACHER)
  @Header('Cache-Control', 'private, no-store')
  @ApiRoute('TEACHER — Link own file version to a course', FileView, {
    ids: ['courseId'],
    created: true,
    conflict: 'COURSE_ARCHIVED',
  })
  async link(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Body() dto: LinkResourceDto,
  ) {
    return this.files.link(user, courseId, dto.versionId);
  }

  @Get('courses/:courseId/library/:versionId')
  @Roles(RoleCode.ADMIN, RoleCode.TEACHER)
  @Header('Cache-Control', 'private, no-store')
  @download('ADMIN or owning TEACHER — Download a course version', [
    'courseId',
    'versionId',
  ])
  async courseDownload(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Query() q: DownloadQuery,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.store.send(
      await this.files.courseVersion(user, courseId, versionId),
      req,
      res,
      q.disposition === 'inline',
    );
  }

  @Post('courses/:courseId/offerings/:offeringId/library')
  @Roles(RoleCode.ADMIN, RoleCode.TEACHER)
  @Header('Cache-Control', 'private, no-store')
  @ApiRoute(
    'ADMIN or owning TEACHER — Publish or withdraw a standalone resource',
    PublishResourceDto,
    {
      ids: ['courseId', 'offeringId'],
      created: true,
      conflict:
        'COURSE_ARCHIVED, COURSE_OFFERING_ARCHIVED, ACADEMIC_YEAR_CLOSED, ACADEMIC_TERM_CLOSED',
    },
  )
  async publish(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('offeringId', ParseUUIDPipe) offeringId: string,
    @Body() dto: PublishResourceDto,
  ) {
    return this.files.publish(user, courseId, offeringId, dto);
  }

  @Get('courses/:courseId/offerings/:offeringId/library')
  @Roles(RoleCode.ADMIN, RoleCode.TEACHER)
  @Header('Cache-Control', 'private, no-store')
  @ApiRoute(
    'ADMIN or owning TEACHER — List currently published standalone resources',
    [FileView],
    { ids: ['courseId', 'offeringId'] },
  )
  async published(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('offeringId', ParseUUIDPipe) offeringId: string,
  ) {
    return this.files.offering(user, courseId, offeringId);
  }

  @Get('student/enrollments/:enrollmentId/library')
  @Roles(RoleCode.STUDENT)
  @Header('Cache-Control', 'private, no-store')
  @ApiRoute('STUDENT — Read available standalone resources', [FileView], {
    ids: ['enrollmentId'],
  })
  async library(
    @CurrentUser() user: AuthenticatedUser,
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
  ) {
    return this.files.studentLibrary(user.id, enrollmentId);
  }

  @Get('student/enrollments/:enrollmentId/library/:versionId')
  @Roles(RoleCode.STUDENT)
  @Header('Cache-Control', 'private, no-store')
  @download('STUDENT — Download available standalone resource', [
    'enrollmentId',
    'versionId',
  ])
  async resource(
    @CurrentUser() user: AuthenticatedUser,
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Query() q: DownloadQuery,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.store.send(
      await this.files.studentVersion(user.id, enrollmentId, versionId),
      req,
      res,
      q.disposition === 'inline',
    );
  }

  @Get('student/enrollments/:enrollmentId/lessons/:lessonId/files/:versionId')
  @Roles(RoleCode.STUDENT)
  @Header('Cache-Control', 'private, no-store')
  @download('STUDENT — Download an unlocked lesson attachment', [
    'enrollmentId',
    'lessonId',
    'versionId',
  ])
  async attachment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Query() q: DownloadQuery,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.store.send(
      await this.files.studentVersion(
        user.id,
        enrollmentId,
        versionId,
        lessonId,
      ),
      req,
      res,
      q.disposition === 'inline',
    );
  }
}
