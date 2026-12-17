import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  Param,
  UseGuards,
  ParseUUIDPipe,
  Header,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { ApiRoute, EmptyAction, EmptyActionDto } from '../common/api';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { RoleCode } from '../users/constants/role-code.enum';
import { StudentsService } from './students.service';
import { RegistrationGuard } from './registration.guard';
import {
  AdminStudentsQueryDto,
  TeacherStudentsQueryDto,
  MembershipsQueryDto,
  CreateStudentDto,
  UpdateStudentDto,
  AssignStudentRoleDto,
  StudentStatusDto,
} from './student.dto';
import {
  AdminStudent,
  TeacherStudent,
  CreatedStudent,
  ResetStudentPassword,
  AdminStudentsPage,
  TeacherStudentsPage,
  HistoryPage,
} from './student.response';
const ids = ['studentId'];
@Controller('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleCode.ADMIN)
export class AdminStudentsController {
  constructor(private readonly service: StudentsService) {}
  @Post('students')
  @ApiTags('Admin / Students')
  @Header('Cache-Control', 'no-store')
  @UseGuards(RegistrationGuard)
  @ApiTooManyRequestsResponse({ description: 'Registration limit exceeded' })
  @ApiRoute(
    'ADMIN — create a global student without enrollment. Password is returned once',
    CreatedStudent,
    { created: true, conflict: 'STUDENT_EMAIL_ALREADY_EXISTS' },
  )
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateStudentDto,
  ): Promise<CreatedStudent> {
    return this.service.create(user.id, dto);
  }
  @Get('students')
  @ApiTags('Admin / Students')
  @ApiRoute('ADMIN — search global student accounts', AdminStudentsPage)
  list(@Query() q: AdminStudentsQueryDto): Promise<AdminStudentsPage> {
    return this.service.list(q);
  }
  @Get('students/:studentId')
  @ApiTags('Admin / Students')
  @ApiRoute(
    'ADMIN — read global student profile without group history',
    AdminStudent,
    { ids },
  )
  detail(@Param('studentId', ParseUUIDPipe) id: string): Promise<AdminStudent> {
    return this.service.detail(id);
  }
  @Patch('students/:studentId')
  @ApiTags('Admin / Students')
  @ApiRoute(
    'ADMIN — edit global profile. Changing email revokes sessions. ADMIN email is protected',
    AdminStudent,
    {
      ids,
      conflict: 'STUDENT_EMAIL_ALREADY_EXISTS or STUDENT_PROFILE_INVALID',
    },
  )
  update(
    @Param('studentId', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStudentDto,
  ): Promise<AdminStudent> {
    return this.service.update(id, dto);
  }
  @Patch('students/:studentId/status')
  @ApiTags('Admin / Students')
  @ApiRoute(
    'ADMIN — block or unblock all roles without closing memberships. Self-blocking is forbidden',
    AdminStudent,
    { ids },
  )
  status(
    @CurrentUser() user: AuthenticatedUser,
    @Param('studentId', ParseUUIDPipe) id: string,
    @Body() dto: StudentStatusDto,
  ): Promise<AdminStudent> {
    return this.service.status(user.id, id, dto.isActive);
  }
  @Post('students/:studentId/reset-password')
  @ApiTags('Admin / Students')
  @Header('Cache-Control', 'no-store')
  @EmptyAction()
  @ApiRoute(
    'ADMIN — issue one-time password and revoke sessions without unblocking. ADMIN accounts are protected',
    ResetStudentPassword,
    { ids, created: true },
  )
  reset(
    @Body() _body: EmptyActionDto,
    @Param('studentId', ParseUUIDPipe) id: string,
  ): Promise<ResetStudentPassword> {
    return this.service.reset(id);
  }
  @Post('users/:userId/student-role')
  @ApiTags('Admin / Users')
  @ApiRoute(
    'ADMIN — assign STUDENT and create a missing profile without overwriting existing fields',
    AdminStudent,
    { ids: ['userId'], created: true, conflict: 'STUDENT_ACCOUNT_UNAVAILABLE' },
  )
  assign(
    @CurrentUser() user: AuthenticatedUser,
    @Param('userId', ParseUUIDPipe) id: string,
    @Body() dto: AssignStudentRoleDto,
  ): Promise<AdminStudent> {
    return this.service.assign(user.id, id, dto.studentNumber);
  }
}
@Controller('teacher/students')
@ApiTags('Teacher / Students')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleCode.TEACHER)
export class TeacherStudentsController {
  constructor(private readonly service: StudentsService) {}
  @Get()
  @ApiRoute(
    'TEACHER — unique students in own groups, active memberships by default',
    TeacherStudentsPage,
  )
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() q: TeacherStudentsQueryDto,
  ): Promise<TeacherStudentsPage> {
    return this.service.teacherList(user.id, q);
  }
  @Get(':studentId')
  @ApiRoute(
    'TEACHER — limited identity through a current or previous membership in an owned group',
    TeacherStudent,
    { ids },
  )
  detail(
    @CurrentUser() user: AuthenticatedUser,
    @Param('studentId', ParseUUIDPipe) id: string,
  ): Promise<TeacherStudent> {
    return this.service.teacherDetail(user.id, id);
  }
  @Get(':studentId/memberships')
  @ApiRoute('TEACHER — history in own groups only, newest first', HistoryPage, {
    ids,
  })
  history(
    @CurrentUser() user: AuthenticatedUser,
    @Param('studentId', ParseUUIDPipe) id: string,
    @Query() q: MembershipsQueryDto,
  ): Promise<HistoryPage> {
    return this.service.history(user.id, id, q);
  }
}
