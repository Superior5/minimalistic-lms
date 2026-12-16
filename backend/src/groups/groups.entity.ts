import {
  Entity,
  Column,
  Check,
  Unique,
  Index,
  Exclusion,
  OneToMany,
  ManyToOne,
  JoinColumn,
  DeleteDateColumn,
} from 'typeorm';
import { BaseEntity } from '../common/entities/base.entity';
import { User } from '../users/entities';
import { AcademicYear } from '../academic/academic.entity';
export enum GroupStatus {
  ACTIVE = 'ACTIVE',
  ARCHIVED = 'ARCHIVED',
  GRADUATED = 'GRADUATED',
}
export enum GroupAcademicYearStatus {
  ACTIVE = 'ACTIVE',
  ARCHIVED = 'ARCHIVED',
  GRADUATED = 'GRADUATED',
}
export enum StudentGroupMembershipStatus {
  ACTIVE = 'ACTIVE',
  TRANSFERRED = 'TRANSFERRED',
  EXPELLED = 'EXPELLED',
  GRADUATED = 'GRADUATED',
  ACADEMIC_LEAVE = 'ACADEMIC_LEAVE',
  COMPLETED = 'COMPLETED',
}

@Entity('groups')
@Unique('uq_group_code', ['ownerTeacherId', 'code'])
@Index('idx_group_owner_status', ['ownerTeacherId', 'status'])
@Index('idx_group_creator', ['createdByUserId'])
@Check('ck_group_admission', 'admission_year BETWEEN 1900 AND 2200')
export class Group extends BaseEntity {
  @Column({ type: 'varchar', length: 50 }) code: string;
  @Column({ type: 'varchar', length: 255 }) name: string;
  @Column({ name: 'owner_teacher_id', type: 'uuid' }) ownerTeacherId: string;
  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({
    name: 'owner_teacher_id',
    foreignKeyConstraintName: 'fk_group_owner',
  })
  ownerTeacher: User;
  @Column({ name: 'created_by_user_id', type: 'uuid' }) createdByUserId: string;
  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({
    name: 'created_by_user_id',
    foreignKeyConstraintName: 'fk_group_creator',
  })
  createdByUser: User;
  @Column({ type: 'smallint', name: 'admission_year' }) admissionYear: number;
  @Column({ type: 'text', nullable: true }) description: string | null;
  @Column({
    type: 'enum',
    enum: GroupStatus,
    enumName: 'group_status',
    default: GroupStatus.ACTIVE,
  })
  status: GroupStatus;
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt: Date | null;
  @OneToMany(() => GroupAcademicYear, (y) => y.group)
  years: GroupAcademicYear[];
}
@Entity('group_academic_years')
@Unique('uq_group_year', ['groupId', 'academicYearId'])
@Index('idx_group_year_calendar', ['academicYearId'])
@Check('ck_study_year', 'study_year > 0')
export class GroupAcademicYear extends BaseEntity {
  @Column({ name: 'group_id', type: 'uuid' }) groupId: string;
  @ManyToOne(() => Group, (row) => row.years, {
    onDelete: 'RESTRICT',
    nullable: false,
  })
  @JoinColumn({
    name: 'group_id',
    foreignKeyConstraintName: 'fk_group_year_group',
  })
  group: Group;
  @Column({ name: 'academic_year_id', type: 'uuid' }) academicYearId: string;
  @ManyToOne(() => AcademicYear, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({
    name: 'academic_year_id',
    foreignKeyConstraintName: 'fk_group_year_calendar',
  })
  academicYear: AcademicYear;
  @Column({ type: 'smallint', name: 'study_year' }) studyYear: number;
  @Column({
    type: 'enum',
    enum: GroupAcademicYearStatus,
    enumName: 'group_academic_year_status',
    default: GroupAcademicYearStatus.ACTIVE,
  })
  status: GroupAcademicYearStatus;
  @OneToMany(() => StudentGroupMembership, (m) => m.groupAcademicYear)
  memberships: StudentGroupMembership[];
}
@Entity('student_group_memberships')
@Index('idx_membership_student', ['studentId'])
@Index('idx_membership_state_status', ['groupAcademicYearId', 'status'])
@Index('idx_membership_creator', ['createdByUserId'])
@Index(
  'uq_student_group_memberships_open',
  ['studentId', 'groupAcademicYearId'],
  { unique: true, where: 'left_at IS NULL' },
)
@Check('ck_membership_dates', 'left_at IS NULL OR left_at > joined_at')
@Check('ck_membership_status', "(status = 'ACTIVE') = (left_at IS NULL)")
@Exclusion(
  'ex_membership_period',
  "USING gist (student_id WITH =, group_academic_year_id WITH =, tstzrange(joined_at, left_at, '[)') WITH &&)",
)
export class StudentGroupMembership extends BaseEntity {
  @Column({ name: 'student_id', type: 'uuid' }) studentId: string;
  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({
    name: 'student_id',
    foreignKeyConstraintName: 'fk_membership_student',
  })
  student: User;
  @Column({ name: 'group_academic_year_id', type: 'uuid' })
  groupAcademicYearId: string;
  @ManyToOne(() => GroupAcademicYear, (row) => row.memberships, {
    onDelete: 'RESTRICT',
    nullable: false,
  })
  @JoinColumn({
    name: 'group_academic_year_id',
    foreignKeyConstraintName: 'fk_membership_state',
  })
  groupAcademicYear: GroupAcademicYear;
  @Column({ name: 'created_by_user_id', type: 'uuid' }) createdByUserId: string;
  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({
    name: 'created_by_user_id',
    foreignKeyConstraintName: 'fk_membership_creator',
  })
  createdByUser: User;
  @Column({ type: 'timestamptz', name: 'joined_at' }) joinedAt: Date;
  @Column({ type: 'timestamptz', name: 'left_at', nullable: true })
  leftAt: Date | null;
  @Column({
    type: 'enum',
    enum: StudentGroupMembershipStatus,
    enumName: 'student_group_membership_status',
    default: StudentGroupMembershipStatus.ACTIVE,
  })
  status: StudentGroupMembershipStatus;
}
