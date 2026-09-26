import { Column, Entity, Index, OneToMany } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { RoleCode } from '../constants/role-code.enum';
import { UserRole } from './user-role.entity';

@Entity({ name: 'roles' })
export class Role extends BaseEntity {
  @Index('uq_roles_code', { unique: true })
  @Column({ type: 'varchar', length: 50 })
  code: RoleCode;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @OneToMany(() => UserRole, (userRole) => userRole.role)
  userRoles: UserRole[];
}
