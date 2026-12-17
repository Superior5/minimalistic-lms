import {
  Body,
  Controller,
  Get,
  Post,
  Param,
  UseGuards,
  Header,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiTags,
  ApiExtraModels,
  ApiBody,
  ApiTooManyRequestsResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { ApiRoute, EmptyAction, EmptyActionDto } from '../common/api';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { RoleCode } from '../users/constants/role-code.enum';
import { RegistrationGuard } from './registration.guard';
import { MembershipService } from './membership.service';
import { RolloverService } from './rollover.service';
import { MembershipRecord } from './student.response';
import {
  NewEnrollment,
  ExistingEnrollment,
  MembershipDetail,
  TransferResult,
  RolloverPreview,
  RolloverResult,
  RolloverConflict,
} from './membership.response';
import {
  EnrollmentPipe,
  CreateNewStudentEnrollmentDto,
  ExistingStudentEnrollmentDto,
  CloseMembershipDto,
  TransferMembershipDto,
  RolloverPreviewQueryDto,
  ExecuteRolloverDto,
} from './membership.dto';
import type { Enrollment } from './membership.dto';

class GroupParams {
  @IsUUID() groupId: string;
  @IsUUID() groupYearId: string;
}
class MembershipParams extends GroupParams {
  @IsUUID() membershipId: string;
}
class RolloverParams {
  @IsUUID() groupId: string;
  @IsUUID() sourceGroupYearId: string;
}
const ids = ['groupId', 'groupYearId', 'membershipId'];
const rolloverIds = ['groupId', 'sourceGroupYearId'];
const membershipPath = ':groupYearId/memberships/:membershipId';
const newSchema = getSchemaPath(CreateNewStudentEnrollmentDto);
const existingSchema = getSchemaPath(ExistingStudentEnrollmentDto);
@Controller('teacher/groups/:groupId/academic-years')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleCode.TEACHER)
export class MembershipController {
  constructor(
    private readonly service: MembershipService,
    private readonly rollover: RolloverService,
  ) {}
  @Post(':groupYearId/students')
  @Header('Cache-Control', 'no-store')
  @UseGuards(RegistrationGuard)
  @ApiTags('Teacher / Group Students')
  @ApiExtraModels(
    CreateNewStudentEnrollmentDto,
    ExistingStudentEnrollmentDto,
    NewEnrollment,
    ExistingEnrollment,
  )
  @ApiBody({
    schema: {
      oneOf: [{ $ref: newSchema }, { $ref: existingSchema }],
      discriminator: {
        propertyName: 'mode',
        mapping: { CREATE_NEW: newSchema, EXISTING: existingSchema },
      },
    },
  })
  @ApiTooManyRequestsResponse({ description: 'Registration limit exceeded' })
  @ApiRoute(
    'TEACHER — enroll in own active state. CREATE_NEW issues a password once. EXISTING accepts email only and preserves credentials and profile',
    NewEnrollment,
    {
      ids: ['groupId', 'groupYearId'],
      created: true,
      alternatives: [NewEnrollment, ExistingEnrollment],
      conflict:
        'STUDENT_ACCOUNT_UNAVAILABLE, MEMBERSHIP_ALREADY_EXISTS, interval conflict or inactive destination',
    },
  )
  enroll(
    @CurrentUser() user: AuthenticatedUser,
    @Param() path: GroupParams,
    @Body(EnrollmentPipe) dto: Enrollment,
  ): Promise<NewEnrollment | ExistingEnrollment> {
    return this.service.enroll(user.id, path, dto);
  }
  @Get(membershipPath)
  @ApiTags('Teacher / Memberships')
  @ApiRoute(
    'TEACHER — read one membership under its owned group and annual state',
    MembershipDetail,
    { ids },
  )
  detail(
    @CurrentUser() user: AuthenticatedUser,
    @Param() path: MembershipParams,
  ): Promise<MembershipDetail> {
    return this.service.detail(user.id, path);
  }
  @Post(membershipPath + '/close')
  @ApiTags('Teacher / Memberships')
  @ApiRoute(
    'TEACHER — close an owned period, including after archive or calendar close. TRANSFERRED requires transfer',
    MembershipRecord,
    {
      ids,
      created: true,
      conflict: 'MEMBERSHIP_ALREADY_CLOSED or MEMBERSHIP_TIME_CONFLICT',
    },
  )
  close(
    @CurrentUser() user: AuthenticatedUser,
    @Param() path: MembershipParams,
    @Body() dto: CloseMembershipDto,
  ): Promise<MembershipRecord> {
    return this.service.close(user.id, path, dto);
  }
  @Post(membershipPath + '/transfer')
  @ApiTags('Teacher / Memberships')
  @ApiRoute(
    'TEACHER — close and append between different owned groups in the same open academic year',
    TransferResult,
    {
      ids,
      created: true,
      conflict:
        'Invalid destination, academic year mismatch, closed membership, unavailable student or existing target period',
    },
  )
  transfer(
    @CurrentUser() user: AuthenticatedUser,
    @Param() path: MembershipParams,
    @Body() dto: TransferMembershipDto,
  ): Promise<TransferResult> {
    return this.service.transfer(user.id, path, dto);
  }
  @Post(membershipPath + '/restore')
  @EmptyAction()
  @ApiTags('Teacher / Memberships')
  @ApiRoute(
    'TEACHER — append a new period in the owned state, preserving the completed period',
    MembershipRecord,
    {
      ids,
      created: true,
      conflict:
        'MEMBERSHIP_NOT_CLOSED, inactive destination, unavailable student or conflicting period',
    },
  )
  restore(
    @Body() _body: EmptyActionDto,
    @CurrentUser() user: AuthenticatedUser,
    @Param() path: MembershipParams,
  ): Promise<MembershipRecord> {
    return this.service.restore(user.id, path);
  }
  @Get(':sourceGroupYearId/rollover-preview')
  @ApiTags('Teacher / Academic Rollover')
  @ApiRoute(
    'TEACHER — preview open memberships for the next registered year of the same owned group. No reservation',
    RolloverPreview,
    {
      ids: rolloverIds,
      conflict: 'INVALID_ROLLOVER_TARGET or inactive destination',
    },
  )
  preview(
    @CurrentUser() user: AuthenticatedUser,
    @Param() path: RolloverParams,
    @Query() dto: RolloverPreviewQueryDto,
  ): Promise<RolloverPreview> {
    return this.rollover.preview(
      user.id,
      { groupId: path.groupId, groupYearId: path.sourceGroupYearId },
      dto.targetGroupAcademicYearId,
    );
  }
  @Post(':sourceGroupYearId/rollover')
  @ApiTags('Teacher / Academic Rollover')
  @ApiRoute(
    'TEACHER — confirm selected periods in one owned group after the source year closes. All or nothing. No automatic archive',
    RolloverResult,
    {
      ids: rolloverIds,
      created: true,
      conflict:
        'Stale or repeated selection, source not closed or invalid target. Refresh preview before retrying.',
      conflictType: RolloverConflict,
    },
  )
  execute(
    @CurrentUser() user: AuthenticatedUser,
    @Param() path: RolloverParams,
    @Body() dto: ExecuteRolloverDto,
  ): Promise<RolloverResult> {
    return this.rollover.execute(
      user.id,
      { groupId: path.groupId, groupYearId: path.sourceGroupYearId },
      dto,
    );
  }
}
