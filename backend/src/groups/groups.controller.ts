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
import { ApiRoute, EmptyAction, EmptyActionDto } from '../common/api';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { RoleCode } from '../users/constants/role-code.enum';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import {
  CreateGroupDto,
  GroupsQueryDto,
  UpdateGroupDto,
  CreateGroupAcademicYearDto,
  UpdateGroupAcademicYearDto,
  GroupStudentsQueryDto,
} from './groups.dto';
import {
  CreatedGroup,
  GroupsPage,
  GroupView,
  StateView,
  StudentsPage,
} from './groups.response';
import { GroupsService } from './groups.service';

@Controller('teacher/groups')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleCode.TEACHER)
export class GroupsController {
  constructor(private readonly service: GroupsService) {}
  @Post()
  @ApiTags('Teacher / Groups')
  @ApiRoute(
    'TEACHER (owner) — Create a personal group and its first state atomically',
    CreatedGroup,
    {
      created: true,
      notFound: true,
      conflict: 'GROUP_CODE_ALREADY_EXISTS or ACADEMIC_YEAR_CLOSED',
    },
  )
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateGroupDto,
  ): Promise<CreatedGroup> {
    return this.service.create(user.id, dto);
  }
  @Get()
  @ApiTags('Teacher / Groups')
  @ApiRoute(
    'TEACHER (owner) — List own groups. Both year filters match the same state',
    GroupsPage,
  )
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() dto: GroupsQueryDto,
  ): Promise<GroupsPage> {
    return this.service.list(user.id, dto);
  }
  @Get(':groupId')
  @ApiTags('Teacher / Groups')
  @ApiRoute('TEACHER (owner) — Read own group and current state', GroupView, {
    ids: ['groupId'],
  })
  detail(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
  ): Promise<GroupView> {
    return this.service.detail(user.id, groupId);
  }
  @Patch(':groupId')
  @ApiTags('Teacher / Groups')
  @ApiRoute(
    'TEACHER (owner) — Edit active group without changing ownership',
    GroupView,
    {
      ids: ['groupId'],
      conflict: 'GROUP_CODE_ALREADY_EXISTS or GROUP_NOT_ACTIVE',
    },
  )
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Body() dto: UpdateGroupDto,
  ): Promise<GroupView> {
    return this.service.update(user.id, groupId, dto);
  }
  @Patch(':groupId/archive')
  @ApiTags('Teacher / Groups')
  @ApiRoute(
    'TEACHER (owner) — Archive group without changing history',
    GroupView,
    { ids: ['groupId'], conflict: 'GROUP_NOT_ACTIVE' },
  )
  @EmptyAction()
  archive(
    @Body() _body: EmptyActionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
  ): Promise<GroupView> {
    return this.service.archive(user.id, groupId);
  }
  @Get(':groupId/academic-years')
  @ApiTags('Teacher / Group Academic Years')
  @ApiRoute('TEACHER (owner) — Read history in calendar order', [StateView], {
    ids: ['groupId'],
  })
  history(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
  ): Promise<StateView[]> {
    return this.service.history(user.id, groupId);
  }
  @Post(':groupId/academic-years')
  @ApiTags('Teacher / Group Academic Years')
  @ApiRoute(
    'TEACHER (owner) — Add a year manually without moving students',
    StateView,
    {
      ids: ['groupId'],
      created: true,
      conflict:
        'GROUP_ACADEMIC_YEAR_ALREADY_EXISTS, ACADEMIC_YEAR_CLOSED or GROUP_NOT_ACTIVE',
    },
  )
  addState(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Body() dto: CreateGroupAcademicYearDto,
  ): Promise<StateView> {
    return this.service.addState(user.id, groupId, dto);
  }
  @Get(':groupId/academic-years/:groupYearId')
  @ApiTags('Teacher / Group Academic Years')
  @ApiRoute('TEACHER (owner) — Read one state of this group', StateView, {
    ids: ['groupId', 'groupYearId'],
  })
  detailState(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Param('groupYearId', ParseUUIDPipe) groupYearId: string,
  ): Promise<StateView> {
    return this.service.detailState(user.id, groupId, groupYearId);
  }
  @Patch(':groupId/academic-years/:groupYearId')
  @ApiTags('Teacher / Group Academic Years')
  @ApiRoute(
    'TEACHER (owner) — Correct study year before any memberships exist',
    StateView,
    {
      ids: ['groupId', 'groupYearId'],
      conflict:
        'GROUP_ACADEMIC_YEAR_HAS_MEMBERSHIPS or inactive group, state or closed calendar',
    },
  )
  editState(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Param('groupYearId', ParseUUIDPipe) groupYearId: string,
    @Body() dto: UpdateGroupAcademicYearDto,
  ): Promise<StateView> {
    return this.service.editState(user.id, groupId, groupYearId, dto.studyYear);
  }
  @Patch(':groupId/academic-years/:groupYearId/archive')
  @ApiTags('Teacher / Group Academic Years')
  @ApiRoute(
    'TEACHER (owner) — Archive a state with no open memberships',
    StateView,
    {
      ids: ['groupId', 'groupYearId'],
      conflict:
        'GROUP_ACADEMIC_YEAR_HAS_OPEN_MEMBERSHIPS or inactive group or state',
    },
  )
  @EmptyAction()
  archiveState(
    @Body() _body: EmptyActionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Param('groupYearId', ParseUUIDPipe) groupYearId: string,
  ): Promise<StateView> {
    return this.service.archiveState(user.id, groupId, groupYearId);
  }
  @Get(':groupId/academic-years/:groupYearId/students')
  @ApiTags('Teacher / Group Students')
  @ApiRoute(
    'TEACHER (owner) — Read membership periods in this state only',
    StudentsPage,
    { ids: ['groupId', 'groupYearId'] },
  )
  students(
    @CurrentUser() user: AuthenticatedUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Param('groupYearId', ParseUUIDPipe) groupYearId: string,
    @Query() dto: GroupStudentsQueryDto,
  ): Promise<StudentsPage> {
    return this.service.students(user.id, groupId, groupYearId, dto);
  }
}
