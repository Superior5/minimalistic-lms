import {
  createAccount,
  grantRole,
  editIdentity,
  lockedAccount,
  setAccountStatus,
  resetAccountPassword,
} from '../../users/account-operations';
import { write } from '../../common/domain';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import {
  DataSource,
  EntityManager,
  QueryFailedError,
  Repository,
} from 'typeorm';
import { PasswordService } from '../../auth/password.service';
import { normalizeEmail } from '../../common/utils/email.util';
import { RoleCode } from '../../users/constants/role-code.enum';
import { TeacherProfile, User } from '../../users/entities';
import { CreateTeacherDto } from './dto/create-teacher.dto';
import { ListTeachersQueryDto } from './dto/list-teachers-query.dto';
import { UpdateTeacherDto } from './dto/update-teacher.dto';
import { toTeacherResponse } from './teacher.mapper';

@Injectable()
export class TeachersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly passwordService: PasswordService,
  ) {}

  async create(dto: CreateTeacherDto, adminUserId: string) {
    const email = normalizeEmail(dto.email);
    try {
      const { userId, temporaryPassword } = await this.dataSource.transaction(
        async (manager) => {
          await this.ensureEmailAvailable(manager, email);
          const { user, temporaryPassword } = await createAccount(
            manager,
            this.passwordService,
            dto,
          );
          await manager.save(
            TeacherProfile,
            manager.create(TeacherProfile, {
              userId: user.id,
              department: dto.department?.trim() || null,
              position: dto.position?.trim() || null,
              createdByUserId: adminUserId,
            }),
          );
          await grantRole(manager, user.id, RoleCode.TEACHER);
          return { userId: user.id, temporaryPassword };
        },
      );

      return {
        user: toTeacherResponse(await this.getTeacherEntity(userId)),
        temporaryPassword,
      };
    } catch (error) {
      this.handleUniqueViolation(error);
      throw error;
    }
  }

  async findAll(query: ListTeachersQueryDto) {
    const builder = this.usersRepository
      .createQueryBuilder('user')
      .innerJoin('user.userRoles', 'teacherUserRole')
      .innerJoin(
        'teacherUserRole.role',
        'teacherRole',
        'teacherRole.code = :role',
        {
          role: RoleCode.TEACHER,
        },
      )
      .leftJoinAndSelect('user.userRoles', 'userRole')
      .leftJoinAndSelect('userRole.role', 'role')
      .innerJoinAndSelect('user.teacherProfile', 'teacherProfile')
      .distinct(true)
      .orderBy('user.lastName', 'ASC')
      .addOrderBy('user.firstName', 'ASC')
      .addOrderBy('user.id', 'ASC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit);

    if (query.isActive !== undefined) {
      builder.andWhere('user.isActive = :isActive', {
        isActive: query.isActive,
      });
    }
    const search = query.search?.trim();
    if (search) {
      builder.andWhere(
        `(user.email ILIKE :search OR user.firstName ILIKE :search OR
          user.lastName ILIKE :search OR user.middleName ILIKE :search)`,
        { search: `%${search}%` },
      );
    }

    const [users, total] = await builder.getManyAndCount();
    return {
      items: users.map(toTeacherResponse),
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    };
  }

  async findOne(id: string) {
    return toTeacherResponse(await this.getTeacherEntity(id));
  }

  async update(id: string, dto: UpdateTeacherDto) {
    try {
      await this.dataSource.transaction(async (manager) => {
        const account = await lockedAccount(manager, id, 'TEACHER_NOT_FOUND');
        await this.getTeacherEntity(id, manager);
        await editIdentity(manager, account, dto);
        const profileUpdates: Partial<TeacherProfile> = {};
        if (dto.department !== undefined)
          profileUpdates.department = dto.department?.trim() || null;
        if (dto.position !== undefined)
          profileUpdates.position = dto.position?.trim() || null;
        if (Object.keys(profileUpdates).length) {
          await manager.update(TeacherProfile, { userId: id }, profileUpdates);
        }
      });
    } catch (error) {
      this.handleUniqueViolation(error);
      throw error;
    }
    return this.findOne(id);
  }

  async updateStatus(id: string, isActive: boolean, actorId: string) {
    return write(this.dataSource, async (m) => {
      await this.getTeacherEntity(id, m);
      await setAccountStatus(m, actorId, id, isActive);
      return toTeacherResponse(await this.getTeacherEntity(id, m));
    });
  }
  async resetPassword(id: string) {
    return write(this.dataSource, async (m) => {
      await lockedAccount(m, id, 'TEACHER_NOT_FOUND');
      await this.getTeacherEntity(id, m);
      return {
        temporaryPassword: await resetAccountPassword(
          m,
          this.passwordService,
          id,
        ),
      };
    });
  }

  private async getTeacherEntity(
    id: string,
    manager?: EntityManager,
  ): Promise<User> {
    const repository = manager
      ? manager.getRepository(User)
      : this.usersRepository;
    const user = await repository.findOne({
      where: { id },
      relations: { userRoles: { role: true }, teacherProfile: true },
    });
    if (
      !user ||
      !user.userRoles.some((item) => item.role.code === RoleCode.TEACHER) ||
      !user.teacherProfile
    ) {
      throw new NotFoundException('Teacher not found');
    }
    return user;
  }

  private async ensureEmailAvailable(
    manager: EntityManager,
    email: string,
  ): Promise<void> {
    const existing = await manager.getRepository(User).findOne({
      where: { email },
      withDeleted: true,
    });
    if (existing) {
      throw new ConflictException('A user with this email already exists');
    }
  }

  private handleUniqueViolation(error: unknown): void {
    if (
      error instanceof QueryFailedError &&
      (error.driverError as { code?: string }).code === '23505'
    ) {
      throw new ConflictException('A user with this email already exists');
    }
  }
}
