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
import { AcademicYearStatus } from './academic.entity';
import {
  AcademicYearsQueryDto,
  CreateAcademicYearDto,
  UpdateAcademicYearDto,
  CreateAcademicTermDto,
  UpdateAcademicTermDto,
  CloseAcademicTermDto,
  ReopenAcademicTermDto,
} from './academic.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { YearsPage, YearView, TermView } from './academic.response';
import { AcademicService } from './academic.service';

@Controller()
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleCode.ADMIN, RoleCode.TEACHER)
export class AcademicController {
  constructor(private readonly service: AcademicService) {}
  @Get('academic-years')
  @ApiTags('Academic Years')
  @ApiRoute('ADMIN or TEACHER — List years by descending start date', YearsPage)
  list(@Query() dto: AcademicYearsQueryDto): Promise<YearsPage> {
    return this.service.list(dto);
  }
  @Get('academic-years/active')
  @ApiTags('Academic Years')
  @ApiRoute('ADMIN or TEACHER — Read the active year', YearView, {
    notFound: true,
  })
  active(): Promise<YearView> {
    return this.service.year();
  }
  @Get('academic-years/:id')
  @ApiTags('Academic Years')
  @ApiRoute('ADMIN or TEACHER — Read one year', YearView, { ids: ['id'] })
  year(@Param('id', ParseUUIDPipe) id: string): Promise<YearView> {
    return this.service.year(id);
  }
  @Post('admin/academic-years')
  @Roles(RoleCode.ADMIN)
  @ApiTags('Academic Years')
  @ApiRoute('ADMIN — Create a PLANNED year with inclusive dates', YearView, {
    created: true,
    conflict: 'ACADEMIC_YEAR_ALREADY_EXISTS or ACADEMIC_YEAR_DATE_OVERLAP',
  })
  create(@Body() dto: CreateAcademicYearDto): Promise<YearView> {
    return this.service.create(dto);
  }
  @Patch('admin/academic-years/:id')
  @Roles(RoleCode.ADMIN)
  @ApiTags('Academic Years')
  @ApiRoute('ADMIN — Edit a planned year or rename an active year', YearView, {
    ids: ['id'],
    conflict: 'Duplicate name, overlap, admission conflict or locked dates',
  })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAcademicYearDto,
  ): Promise<YearView> {
    return this.service.update(id, dto);
  }
  @Patch('admin/academic-years/:id/activate')
  @Roles(RoleCode.ADMIN)
  @ApiTags('Academic Years')
  @ApiRoute(
    'ADMIN — Activate a planned year without closing another',
    YearView,
    {
      ids: ['id'],
      conflict:
        'ACTIVE_ACADEMIC_YEAR_EXISTS or INVALID_ACADEMIC_YEAR_STATUS_TRANSITION',
    },
  )
  @EmptyAction()
  activate(
    @Body() _body: EmptyActionDto,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<YearView> {
    return this.service.transition(id, AcademicYearStatus.ACTIVE);
  }
  @Patch('admin/academic-years/:id/close')
  @Roles(RoleCode.ADMIN)
  @ApiTags('Academic Years')
  @ApiRoute(
    'ADMIN — Close active year without mutating its history',
    YearView,
    { ids: ['id'], conflict: 'INVALID_ACADEMIC_YEAR_STATUS_TRANSITION' },
  )
  @EmptyAction()
  close(
    @Body() _body: EmptyActionDto,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<YearView> {
    return this.service.transition(id, AcademicYearStatus.CLOSED);
  }
  @Get('academic-years/:yearId/terms')
  @ApiTags('Academic Terms')
  @ApiRoute('ADMIN or TEACHER — List terms by number', [TermView], {
    ids: ['yearId'],
  })
  terms(@Param('yearId', ParseUUIDPipe) yearId: string): Promise<TermView[]> {
    return this.service.terms(yearId);
  }
  @Get('academic-terms/:id')
  @ApiTags('Academic Terms')
  @ApiRoute('ADMIN or TEACHER — Read a term', TermView, { ids: ['id'] })
  term(@Param('id', ParseUUIDPipe) id: string): Promise<TermView> {
    return this.service.term(id);
  }
  @Post('admin/academic-years/:yearId/terms')
  @Roles(RoleCode.ADMIN)
  @ApiTags('Academic Terms')
  @ApiRoute('ADMIN — Create a term within the year', TermView, {
    ids: ['yearId'],
    created: true,
    conflict:
      'ACADEMIC_TERM_NUMBER_EXISTS, ACADEMIC_TERM_DATE_OVERLAP or ACADEMIC_YEAR_CLOSED',
  })
  createTerm(
    @Param('yearId', ParseUUIDPipe) yearId: string,
    @Body() dto: CreateAcademicTermDto,
  ): Promise<TermView> {
    return this.service.createTerm(yearId, dto);
  }
  @Patch('admin/academic-terms/:id')
  @Roles(RoleCode.ADMIN)
  @ApiTags('Academic Terms')
  @ApiRoute(
    'ADMIN — Edit dates, number or name within the same year',
    TermView,
    {
      ids: ['id'],
      conflict:
        'ACADEMIC_TERM_NUMBER_EXISTS, ACADEMIC_TERM_DATE_OVERLAP or ACADEMIC_YEAR_CLOSED',
    },
  )
  updateTerm(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAcademicTermDto,
  ): Promise<TermView> {
    return this.service.updateTerm(id, dto);
  }
  @Patch('admin/academic-terms/:id/close')
  @Roles(RoleCode.ADMIN)
  @ApiTags('Academic Terms')
  @ApiRoute(
    'ADMIN — Close a term without open offerings, recording audit metadata',
    TermView,
    {
      ids: ['id'],
      conflict:
        'ACADEMIC_YEAR_CLOSED or ACADEMIC_TERM_HAS_OFFERINGS with blockingOfferings',
    },
  )
  closeTerm(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CloseAcademicTermDto,
  ): Promise<TermView> {
    return this.service.closeTerm(user.id, id, dto);
  }
  @Patch('admin/academic-terms/:id/reopen')
  @Roles(RoleCode.ADMIN)
  @ApiTags('Academic Terms')
  @ApiRoute(
    'ADMIN — Reopen a closed term in an open year with a mandatory audit reason',
    TermView,
    {
      ids: ['id'],
      conflict:
        'ACADEMIC_YEAR_CLOSED or INVALID_ACADEMIC_TERM_STATUS_TRANSITION',
    },
  )
  reopenTerm(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReopenAcademicTermDto,
  ): Promise<TermView> {
    return this.service.reopenTerm(user.id, id, dto);
  }
}
