import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ApiRoute } from '../common/api';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { RoleCode } from '../users/constants/role-code.enum';
import {
  CreateSubjectDto,
  SubjectsQueryDto,
  UpdateSubjectDto,
} from './courses.dto';
import { SubjectView, SubjectsPage } from './courses.response';
import { SubjectsService } from './subjects.service';

@Controller()
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiTags('Subjects')
export class SubjectsController {
  constructor(private readonly service: SubjectsService) {}

  @Get('subjects')
  @Roles(RoleCode.ADMIN, RoleCode.TEACHER)
  @ApiRoute('ADMIN or TEACHER — List global subjects', SubjectsPage)
  list(@Query() q: SubjectsQueryDto): Promise<SubjectsPage> {
    return this.service.list(q);
  }

  @Get('subjects/:subjectId')
  @Roles(RoleCode.ADMIN, RoleCode.TEACHER)
  @ApiRoute('ADMIN or TEACHER — Read a global subject', SubjectView, {
    ids: ['subjectId'],
  })
  detail(@Param('subjectId', ParseUUIDPipe) id: string): Promise<SubjectView> {
    return this.service.detail(id);
  }

  @Get('admin/subjects')
  @Roles(RoleCode.ADMIN)
  @ApiRoute('ADMIN — List global subjects', SubjectsPage)
  adminList(@Query() q: SubjectsQueryDto): Promise<SubjectsPage> {
    return this.service.list(q);
  }

  @Get('admin/subjects/:subjectId')
  @Roles(RoleCode.ADMIN)
  @ApiRoute('ADMIN — Read a global subject', SubjectView, {
    ids: ['subjectId'],
  })
  adminDetail(
    @Param('subjectId', ParseUUIDPipe) id: string,
  ): Promise<SubjectView> {
    return this.service.detail(id);
  }

  @Post('admin/subjects')
  @Roles(RoleCode.ADMIN)
  @ApiRoute('ADMIN — Create a global subject', SubjectView, {
    created: true,
    conflict: 'SUBJECT_CODE_ALREADY_EXISTS',
  })
  create(@Body() dto: CreateSubjectDto): Promise<SubjectView> {
    return this.service.create(dto);
  }

  @Patch('admin/subjects/:subjectId')
  @Roles(RoleCode.ADMIN)
  @ApiRoute('ADMIN — Edit a global subject', SubjectView, {
    ids: ['subjectId'],
    conflict: 'SUBJECT_CODE_ALREADY_EXISTS',
  })
  update(
    @Param('subjectId', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSubjectDto,
  ): Promise<SubjectView> {
    return this.service.update(id, dto);
  }
}
