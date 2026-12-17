import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ApiRoute, EmptyAction, EmptyActionDto } from '../../common/api';
import {
  CreatedTeacher,
  TeacherView,
  TeachersPage,
  TemporaryPassword,
} from './teacher.response';
import {
  Body,
  Header,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import type { AuthenticatedUser } from '../../auth/interfaces/authenticated-user.interface';
import { RoleCode } from '../../users/constants/role-code.enum';
import { CreateTeacherDto } from './dto/create-teacher.dto';
import { ListTeachersQueryDto } from './dto/list-teachers-query.dto';
import { UpdateTeacherStatusDto } from './dto/update-teacher-status.dto';
import { UpdateTeacherDto } from './dto/update-teacher.dto';
import { TeachersService } from './teachers.service';

@ApiTags('Admin / Teachers')
@ApiBearerAuth()
@Controller('admin/teachers')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleCode.ADMIN)
export class TeachersController {
  constructor(private readonly teachersService: TeachersService) {}

  @Post()
  @Header('Cache-Control', 'no-store')
  @ApiRoute(
    'ADMIN — Create teacher and return one-time password',
    CreatedTeacher,
    { created: true, conflict: 'Email already registered' },
  )
  create(
    @Body() dto: CreateTeacherDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.teachersService.create(dto, user.id);
  }

  @Get()
  @ApiRoute('ADMIN — List and search teachers', TeachersPage)
  findAll(@Query() query: ListTeachersQueryDto) {
    return this.teachersService.findAll(query);
  }

  @Get(':id')
  @ApiRoute('ADMIN — Read teacher', TeacherView, { ids: ['id'] })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.teachersService.findOne(id);
  }

  @Patch(':id')
  @ApiRoute(
    'ADMIN — Edit account and profile. A login change revokes sessions. ADMIN email is protected',
    TeacherView,
    {
      ids: ['id'],
      conflict: 'Email already registered',
    },
  )
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTeacherDto,
  ) {
    return this.teachersService.update(id, dto);
  }

  @Patch(':id/status')
  @ApiRoute(
    'ADMIN — Block or unblock. Blocking revokes all tokens. Self-blocking is forbidden',
    TeacherView,
    { ids: ['id'] },
  )
  updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTeacherStatusDto,
  ) {
    return this.teachersService.updateStatus(id, dto.isActive, user.id);
  }

  @Post(':id/reset-password')
  @Header('Cache-Control', 'no-store')
  @ApiRoute(
    'ADMIN — Revoke tokens and issue one-time password except for ADMIN accounts',
    TemporaryPassword,
    { ids: ['id'], created: true },
  )
  @EmptyAction()
  resetPassword(
    @Body() _body: EmptyActionDto,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.teachersService.resetPassword(id);
  }
}
