import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { PasswordService } from '../auth/password.service';
import { fail, write } from '../common/domain';
import { pagination, result } from '../common/page.dto';
import {
  editIdentity,
  lockedAccount,
  resetAccountPassword,
  setAccountStatus,
} from '../users/account-operations';
import { RoleCode } from '../users/constants/role-code.enum';
import { StudentProfile, User } from '../users/entities';
import { StudentGroupMembership as Membership } from '../groups/groups.entity';
import { StudentRegistrationService } from './student-registration.service';
import { adminView, studentView, membershipView } from './student.mapper';
import {
  AdminStudentsQueryDto,
  TeacherStudentsQueryDto,
  MembershipsQueryDto,
  CreateStudentDto,
  UpdateStudentDto,
} from './student.dto';

@Injectable()
export class StudentsService {
  constructor(
    private readonly db: DataSource,
    private readonly registration: StudentRegistrationService,
    private readonly passwords: PasswordService,
  ) {}
  private students(m: EntityManager) {
    return m
      .createQueryBuilder(User, 'u')
      .innerJoin('u.userRoles', 'ur')
      .innerJoin('ur.role', 'role', 'role.code = :studentRole', {
        studentRole: RoleCode.STUDENT,
      })
      .leftJoinAndSelect('u.studentProfile', 'profile');
  }
  private async student(m: EntityManager, id: string) {
    return (
      (await this.students(m).where('u.id = :id', { id }).getOne()) ??
      fail(404, 'STUDENT_NOT_FOUND')
    );
  }
  create(actor: string, dto: CreateStudentDto) {
    return write(this.db, async (m) => {
      const { user, temporaryPassword } = await this.registration.register(
        m,
        dto,
        actor,
      );
      return {
        student: adminView(await this.student(m, user.id)),
        temporaryPassword,
      };
    });
  }
  assign(actor: string, id: string, number?: string | null) {
    return write(this.db, async (m) => {
      await this.registration.assign(m, id, actor, number);
      return adminView(await this.student(m, id));
    });
  }
  async detail(id: string) {
    return adminView(await this.student(this.db.manager, id));
  }
  update(id: string, dto: UpdateStudentDto) {
    return write(this.db, async (m) => {
      await lockedAccount(m, id, 'STUDENT_NOT_FOUND');
      const user = await this.student(m, id);
      if (!user.studentProfile) fail(409, 'STUDENT_PROFILE_INVALID');
      await editIdentity(m, user, dto);
      if (dto.studentNumber !== undefined)
        await m.update(
          StudentProfile,
          { userId: id },
          { studentNumber: dto.studentNumber },
        );
      return adminView(await this.student(m, id));
    });
  }
  status(actor: string, id: string, isActive: boolean) {
    return write(this.db, async (m) => {
      await this.student(m, id);
      await setAccountStatus(m, actor, id, isActive);
      return adminView(await this.student(m, id));
    });
  }
  reset(id: string) {
    return write(this.db, async (m) => {
      await lockedAccount(m, id, 'STUDENT_NOT_FOUND');
      const user = await this.student(m, id);
      const temporaryPassword = await resetAccountPassword(
        m,
        this.passwords,
        user.id,
      );
      return {
        studentId: user.id,
        temporaryPassword,
        mustChangePassword: true,
      };
    });
  }
  private ownedMemberships(
    owner: string,
    q: { groupId?: string; academicYearId?: string } = {},
  ) {
    const query = this.db
      .createQueryBuilder(Membership, 'membership')
      .innerJoin('membership.groupAcademicYear', 'state')
      .innerJoin('state.group', 'g')
      .where('g.ownerTeacherId = :owner', { owner });
    if (q.groupId) query.andWhere('g.id = :groupId', { groupId: q.groupId });
    if (q.academicYearId)
      query.andWhere('state.academicYearId = :year', {
        year: q.academicYearId,
      });
    return query;
  }
  private directory(q: AdminStudentsQueryDto) {
    const query = this.students(this.db.manager);
    if (q.isActive !== undefined)
      query.andWhere('u.isActive = :active', { active: q.isActive });
    if (q.search)
      query.andWhere(
        '(u.email ILIKE :search OR u.firstName ILIKE :search OR u.lastName ILIKE :search OR u.middleName ILIKE :search OR profile.studentNumber ILIKE :search)',
        { search: '%' + q.search + '%' },
      );
    const { skip, take } = pagination(q);
    return query
      .orderBy('u.lastName', 'ASC')
      .addOrderBy('u.firstName', 'ASC')
      .addOrderBy('u.id', 'ASC')
      .skip(skip)
      .take(take);
  }
  async list(q: AdminStudentsQueryDto) {
    const [rows, total] = await this.directory(q).getManyAndCount();
    return result(q, rows.map(adminView), total);
  }
  async teacherList(owner: string, q: TeacherStudentsQueryDto) {
    const match = this.ownedMemberships(owner, q).andWhere(
      'membership.studentId = u.id AND membership.status = :status',
      { status: q.membershipStatus },
    );
    if (q.groupAcademicYearId)
      match.andWhere('state.id = :state', { state: q.groupAcademicYearId });
    const [rows, total] = await this.directory(q)
      .andWhereExists(match)
      .getManyAndCount();
    return result(q, rows.map(studentView), total);
  }
  async teacherDetail(owner: string, id: string) {
    const match = this.ownedMemberships(owner).andWhere(
      'membership.studentId = u.id',
    );
    const user =
      (await this.students(this.db.manager)
        .where('u.id = :id', { id })
        .andWhereExists(match)
        .getOne()) ?? fail(404, 'STUDENT_NOT_FOUND');
    return studentView(user);
  }
  async history(owner: string, id: string, q: MembershipsQueryDto) {
    await this.teacherDetail(owner, id);
    const query = this.ownedMemberships(owner, q)
      .addSelect([
        'state.id',
        'state.groupId',
        'state.academicYearId',
        'state.studyYear',
        'g.id',
        'g.code',
      ])
      .andWhere('membership.studentId = :id', { id });
    if (q.status)
      query.andWhere('membership.status = :status', { status: q.status });
    const { skip, take } = pagination(q);
    const [rows, total] = await query
      .orderBy('membership.joinedAt', 'DESC')
      .addOrderBy('membership.id', 'DESC')
      .skip(skip)
      .take(take)
      .getManyAndCount();
    return result(
      q,
      rows.map((row) => {
        const { groupId, academicYearId, group, studyYear } =
          row.groupAcademicYear;
        return {
          ...membershipView(row),
          groupId,
          groupCode: group.code,
          academicYearId,
          studyYear,
        };
      }),
      total,
    );
  }
}
