import { revokeSessions } from './account-operations';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { normalizeEmail } from '../common/utils/email.util';
import { User } from './entities/user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  findForAuthentication(email: string): Promise<User | null> {
    return this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .leftJoinAndSelect('user.userRoles', 'userRole')
      .leftJoinAndSelect('userRole.role', 'role')
      .where('user.email = :email', { email: normalizeEmail(email) })
      .getOne();
  }

  findByIdForAuthentication(id: string): Promise<User | null> {
    return this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .leftJoinAndSelect('user.userRoles', 'userRole')
      .leftJoinAndSelect('userRole.role', 'role')
      .where('user.id = :id', { id })
      .andWhere('user.isActive = true')
      .getOne();
  }

  findActiveByIdWithRoles(id: string): Promise<User | null> {
    return this.usersRepository.findOne({
      where: { id, isActive: true },
      relations: { userRoles: { role: true } },
    });
  }

  async updateLastLogin(user: User): Promise<void> {
    await this.usersRepository.update(user.id, { lastLoginAt: new Date() });
  }

  async updatePassword(
    userId: string,
    passwordHash: string,
    tokenVersion: number,
  ) {
    const result = await this.usersRepository.update(
      { id: userId, tokenVersion, isActive: true, deletedAt: IsNull() },
      {
        tokenVersion: revokeSessions,
        passwordHash,
        mustChangePassword: false,
      },
    );
    return result.affected === 1;
  }
}
