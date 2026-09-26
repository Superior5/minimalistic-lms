/* eslint-disable @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-return */
import { ConflictException } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { PasswordService } from '../../auth/password.service';
import { RoleCode } from '../../users/constants/role-code.enum';
import { Role, TeacherProfile, User, UserRole } from '../../users/entities';
import { TeachersService } from './teachers.service';

describe('TeachersService', () => {
  const teacherId = '8ba1a62c-cdaa-4b3d-981e-2eda73ca53ff';
  const role = {
    id: '34f817df-71dc-4652-afc2-cad64f048a25',
    code: RoleCode.TEACHER,
  } as Role;
  const finalTeacher = {
    id: teacherId,
    email: 'teacher@example.com',
    firstName: 'Ivan',
    lastName: 'Ivanov',
    middleName: null,
    isActive: true,
    mustChangePassword: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    userRoles: [{ role }],
    teacherProfile: {
      department: 'Computer Science',
      position: 'Assistant',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  } as User;

  const usersRepository = { findOne: jest.fn() };
  const passwordService = {
    generateTemporaryPassword: jest.fn().mockReturnValue('T!temporary9a'),
    hash: jest.fn().mockResolvedValue('hash'),
  };
  const manager = {
    getRepository: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn((_entity, value) => value),
    save: jest.fn(),
  };
  const dataSource = {
    transaction: jest.fn((callback) => callback(manager)),
  };

  const service = new TeachersService(
    usersRepository as unknown as Repository<User>,
    dataSource as unknown as DataSource,
    passwordService as unknown as PasswordService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    manager.getRepository.mockReturnValue({
      findOne: jest.fn().mockResolvedValue(null),
    });
    manager.findOne.mockResolvedValue(role);
    manager.save.mockImplementation((entity: unknown, value: object) =>
      Promise.resolve(entity === User ? { ...value, id: teacherId } : value),
    );
    usersRepository.findOne.mockResolvedValue(finalTeacher);
  });

  it('creates User, TeacherProfile and TEACHER UserRole in one transaction', async () => {
    const result = await service.create(
      {
        email: ' Teacher@Example.com ',
        firstName: 'Ivan',
        lastName: 'Ivanov',
        department: 'Computer Science',
        position: 'Assistant',
      },
      'd5bef5d8-8e31-468f-846b-52cc741b61c0',
    );

    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(manager.save.mock.calls.map(([entity]) => entity)).toEqual([
      User,
      TeacherProfile,
      UserRole,
    ]);
    expect(result.temporaryPassword).toBe('T!temporary9a');
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it('returns conflict for a duplicate normalized email', async () => {
    manager.getRepository.mockReturnValue({
      findOne: jest.fn().mockResolvedValue({ id: 'existing' }),
    });
    await expect(
      service.create(
        {
          email: 'TEACHER@example.com',
          firstName: 'Other',
          lastName: 'Teacher',
        },
        'd5bef5d8-8e31-468f-846b-52cc741b61c0',
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
