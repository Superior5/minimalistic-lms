import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ApiRoute } from '../common/api';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { RoleCode } from '../users/constants/role-code.enum';
import { StudentCoursesQueryDto } from './courses.dto';
import { StudentCoursesPage } from './courses.response';
import { StudentCoursesService } from './student-courses.service';

@Controller('student/courses')
@ApiTags('Student / Courses')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleCode.STUDENT)
export class StudentCoursesController {
  constructor(private readonly service: StudentCoursesService) {}

  @Get()
  @ApiRoute(
    'STUDENT — List own current and historical course enrollments',
    StudentCoursesPage,
  )
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() q: StudentCoursesQueryDto,
  ): Promise<StudentCoursesPage> {
    return this.service.list(user.id, q);
  }
}
