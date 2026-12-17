import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { PasswordService } from '../auth/password.service';
import { fail } from '../common/domain';
import { normalizeEmail } from '../common/utils/email.util';
import {
  createAccount,
  grantRole,
  hasRole,
  lockedAccount,
} from '../users/account-operations';
import { StudentProfile, User } from '../users/entities';
import { RoleCode } from '../users/constants/role-code.enum';
import { CreateStudentDto } from './student.dto';

@Injectable()
export class StudentRegistrationService {
  constructor(private readonly passwords: PasswordService) {}
  async register(
    m: EntityManager,
    dto: CreateStudentDto,
    creator: string,
    duplicateCode = 'STUDENT_EMAIL_ALREADY_EXISTS',
  ) {
    const email = normalizeEmail(dto.email);
    if (await m.exists(User, { where: { email }, withDeleted: true }))
      fail(409, duplicateCode);
    const { user, temporaryPassword } = await createAccount(
      m,
      this.passwords,
      dto,
    );
    await grantRole(m, user.id, RoleCode.STUDENT);
    await this.profile(m, user.id, creator, dto.studentNumber);
    return { user, temporaryPassword };
  }
  async assign(
    m: EntityManager,
    id: string,
    creator: string,
    number?: string | null,
  ) {
    const user = await lockedAccount(m, id);
    if (!user.isActive) fail(409, 'STUDENT_ACCOUNT_UNAVAILABLE');
    if (!(await hasRole(m, user.id, RoleCode.STUDENT)))
      await grantRole(m, user.id, RoleCode.STUDENT);
    if (!(await m.existsBy(StudentProfile, { userId: user.id })))
      await this.profile(m, user.id, creator, number);
  }
  private async profile(
    m: EntityManager,
    userId: string,
    createdByUserId: string,
    studentNumber?: string | null,
  ) {
    await m.insert(StudentProfile, {
      userId,
      createdByUserId,
      studentNumber: studentNumber ?? null,
    });
  }
}
