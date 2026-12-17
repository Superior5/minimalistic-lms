import { InternalServerErrorException } from '@nestjs/common';
import { EntityManager, In } from 'typeorm';
import { PasswordService } from '../auth/password.service';
import { fail } from '../common/domain';
import { normalizeEmail } from '../common/utils/email.util';
import { RoleCode } from './constants/role-code.enum';
import { Role, User, UserRole } from './entities';

type Identity = Pick<User, 'email' | 'firstName' | 'lastName'> & {
  middleName?: string | null;
};

export async function grantRole(
  m: EntityManager,
  userId: string,
  code: RoleCode,
) {
  const role = await m.findOne(Role, { where: { code } });
  if (!role)
    throw new InternalServerErrorException('Required role is not configured');
  await m.save(UserRole, m.create(UserRole, { userId, roleId: role.id }));
}

export async function createAccount(
  m: EntityManager,
  passwords: PasswordService,
  data: Identity,
) {
  const temporaryPassword = passwords.generateTemporaryPassword();
  const user = await m.save(
    User,
    m.create(User, {
      email: normalizeEmail(data.email),
      firstName: data.firstName.trim(),
      lastName: data.lastName.trim(),
      middleName: data.middleName?.trim() || null,
      passwordHash: await passwords.hash(temporaryPassword),
      isActive: true,
      mustChangePassword: true,
    }),
  );
  return { user, temporaryPassword };
}

export async function hasRole(
  m: EntityManager,
  userId: string,
  code: RoleCode,
) {
  return m.exists(UserRole, { where: { userId, role: { code } } });
}

export async function lockedAccount(
  m: EntityManager,
  id: string,
  code = 'USER_NOT_FOUND',
) {
  return (
    (await m.findOne(User, {
      where: { id },
      lock: { mode: 'pessimistic_write' },
    })) ?? fail(404, code)
  );
}

export const revokeSessions = () => 'token_version + 1';

async function protectLogin(m: EntityManager, id: string) {
  if (await hasRole(m, id, RoleCode.ADMIN))
    fail(403, 'ADMIN_ACCOUNT_PROTECTED');
}

export async function editIdentity(
  m: EntityManager,
  user: User,
  data: Partial<Identity>,
) {
  const email =
    data.email === undefined ? user.email : normalizeEmail(data.email);
  const changed = email !== user.email;
  if (changed) await protectLogin(m, user.id);
  if (
    changed ||
    data.firstName !== undefined ||
    data.lastName !== undefined ||
    data.middleName !== undefined
  ) {
    await m.update(User, user.id, {
      ...(changed ? { email, tokenVersion: revokeSessions } : {}),
      firstName: data.firstName?.trim(),
      lastName: data.lastName?.trim(),
      middleName:
        data.middleName === undefined
          ? undefined
          : data.middleName?.trim() || null,
    });
  }
}

// Lock actor and target in one UUID order. Concurrent administrators cannot
// disable each other after the first commit leaves only one active administrator.
export async function setAccountStatus(
  m: EntityManager,
  actorId: string,
  id: string,
  isActive: boolean,
) {
  const users = await m
    .createQueryBuilder(User, 'account')
    .where({ id: In([actorId, id]) })
    .orderBy('account.id', 'ASC')
    .setLock('pessimistic_write')
    .getMany();
  const target =
    users.find((u) => u.id === id.toLowerCase()) ?? fail(404, 'USER_NOT_FOUND');
  if (target.isActive === isActive) return;
  if (
    !isActive &&
    (target.id === actorId ||
      !users.some((u) => u.id === actorId && u.isActive) ||
      !(await hasRole(m, actorId, RoleCode.ADMIN)))
  )
    fail(403, 'ADMIN_ACCOUNT_PROTECTED');
  await m.update(
    User,
    target.id,
    isActive ? { isActive } : { isActive, tokenVersion: revokeSessions },
  );
}

export async function resetAccountPassword(
  m: EntityManager,
  passwords: PasswordService,
  id: string,
) {
  await protectLogin(m, id);
  const temporaryPassword = passwords.generateTemporaryPassword();
  await m.update(User, id, {
    passwordHash: await passwords.hash(temporaryPassword),
    tokenVersion: revokeSessions,
    mustChangePassword: true,
  });
  return temporaryPassword;
}
