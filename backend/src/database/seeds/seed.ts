import 'dotenv/config';
import { isEmail, length } from 'class-validator';
import dataSource from '../data-source';
import { PasswordService } from '../../auth/password.service';
import { normalizeEmail } from '../../common/utils/email.util';
import { RoleCode } from '../../users/constants/role-code.enum';
import { Role, User, UserRole } from '../../users/entities';

const roleNames: Record<RoleCode, string> = {
  [RoleCode.ADMIN]: 'Administrator',
  [RoleCode.TEACHER]: 'Teacher',
  [RoleCode.STUDENT]: 'Student',
};

async function seedRoles(): Promise<void> {
  const repository = dataSource.getRepository(Role);
  await repository.upsert(
    Object.values(RoleCode).map((code) => ({ code, name: roleNames[code] })),
    ['code'],
  );
  console.log('Roles seed completed');
}

async function seedAdmin(): Promise<void> {
  const requiredNames = [
    'ADMIN_EMAIL',
    'ADMIN_PASSWORD',
    'ADMIN_FIRST_NAME',
    'ADMIN_LAST_NAME',
  ] as const;
  const missing = requiredNames.filter((name) => !process.env[name]?.trim());
  if (missing.length) {
    console.log(
      `Admin bootstrap skipped; missing environment variables: ${missing.join(', ')}`,
    );
    return;
  }

  const email = normalizeEmail(process.env.ADMIN_EMAIL!);
  if (!isEmail(email)) throw new Error('Invalid ADMIN_EMAIL');
  if (!length(process.env.ADMIN_PASSWORD!, 8, 200)) {
    throw new Error('ADMIN_PASSWORD must contain 8 to 200 characters');
  }
  const passwordService = new PasswordService();

  await dataSource.transaction(async (manager) => {
    const adminRole = await manager.findOneByOrFail(Role, {
      code: RoleCode.ADMIN,
    });
    let user = await manager.getRepository(User).findOne({
      where: { email },
      withDeleted: true,
    });

    if (user?.deletedAt) {
      throw new Error(
        'Admin bootstrap email belongs to a soft-deleted user; restore or change it explicitly',
      );
    }

    if (!user) {
      user = await manager.save(
        User,
        manager.create(User, {
          email,
          passwordHash: await passwordService.hash(process.env.ADMIN_PASSWORD!),
          firstName: process.env.ADMIN_FIRST_NAME!.trim(),
          lastName: process.env.ADMIN_LAST_NAME!.trim(),
          middleName: process.env.ADMIN_MIDDLE_NAME?.trim() || null,
          isActive: true,
          mustChangePassword: false,
        }),
      );
    }

    await manager
      .getRepository(UserRole)
      .upsert({ userId: user.id, roleId: adminRole.id }, ['userId', 'roleId']);
  });
  console.log(`Admin bootstrap completed for ${email}`);
}

async function run(): Promise<void> {
  await dataSource.initialize();
  try {
    await seedRoles();
    await seedAdmin();
  } finally {
    await dataSource.destroy();
  }
}

run().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Seed failed');
  process.exitCode = 1;
});
