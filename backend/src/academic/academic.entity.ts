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
} from 'typeorm';
import { BaseEntity } from '../common/entities/base.entity';
import { User } from '../users/entities';
export enum AcademicYearStatus {
  PLANNED = 'PLANNED',
  ACTIVE = 'ACTIVE',
  CLOSED = 'CLOSED',
}
@Entity('academic_years')
@Unique('uq_year_name', ['name'])
@Index('uq_academic_years_active', ['status'], {
  unique: true,
  where: "status = 'ACTIVE'",
})
@Check('ck_year_dates', 'end_date > start_date')
@Exclusion(
  'ex_year_dates',
  "USING gist (daterange(start_date, end_date, '[]') WITH &&)",
)
export class AcademicYear extends BaseEntity {
  @Column({ type: 'varchar', length: 20 }) name: string;
  @Column({ type: 'date', name: 'start_date' }) startDate: string;
  @Column({ type: 'date', name: 'end_date' }) endDate: string;
  @Column({
    type: 'enum',
    enum: AcademicYearStatus,
    enumName: 'academic_year_status',
    default: AcademicYearStatus.PLANNED,
  })
  status: AcademicYearStatus;
  @OneToMany(() => AcademicTerm, (t) => t.academicYear) terms: AcademicTerm[];
}
@Entity('academic_terms')
@Unique('uq_term_number', ['academicYearId', 'number'])
@Check('ck_term_number', 'number > 0')
@Check('ck_term_dates', 'end_date > start_date')
@Check(
  'ck_term_closed_metadata',
  '(closed_at IS NULL) = (closed_by_user_id IS NULL)',
)
@Exclusion(
  'ex_term_dates',
  "USING gist (academic_year_id WITH =, daterange(start_date, end_date, '[]') WITH &&)",
)
export class AcademicTerm extends BaseEntity {
  @Column({ name: 'academic_year_id', type: 'uuid' }) academicYearId: string;
  @ManyToOne(() => AcademicYear, (row) => row.terms, {
    onDelete: 'RESTRICT',
    nullable: false,
  })
  @JoinColumn({
    name: 'academic_year_id',
    foreignKeyConstraintName: 'fk_term_year',
  })
  academicYear: AcademicYear;
  @Column({ type: 'smallint' }) number: number;
  @Column({ type: 'varchar', length: 100 }) name: string;
  @Column({ type: 'date', name: 'start_date' }) startDate: string;
  @Column({ type: 'date', name: 'end_date' }) endDate: string;
  @Column({ type: 'timestamptz', name: 'closed_at', nullable: true })
  closedAt: Date | null;
  @Column({ type: 'uuid', name: 'closed_by_user_id', nullable: true })
  closedById: string | null;
  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({
    name: 'closed_by_user_id',
    foreignKeyConstraintName: 'fk_term_closed_by',
  })
  closedBy?: User | null;
}

export enum AcademicTermStatusAction {
  CLOSED = 'CLOSED',
  REOPENED = 'REOPENED',
}

@Entity('academic_term_status_events')
@Index('idx_term_status_event_term', ['academicTermId', 'occurredAt'])
@Index('idx_term_status_event_actor', ['actorUserId'])
@Check(
  'ck_term_status_event_reopen_reason',
  "action <> 'REOPENED' OR length(btrim(coalesce(reason, ''))) > 0",
)
export class AcademicTermStatusEvent extends BaseEntity {
  @Column({ name: 'academic_term_id', type: 'uuid' }) academicTermId: string;
  @ManyToOne(() => AcademicTerm, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({
    name: 'academic_term_id',
    foreignKeyConstraintName: 'fk_term_status_event_term',
  })
  academicTerm: AcademicTerm;
  @Column({
    type: 'enum',
    enum: AcademicTermStatusAction,
    enumName: 'academic_term_status_action',
  })
  action: AcademicTermStatusAction;
  @Column({ name: 'actor_user_id', type: 'uuid' }) actorUserId: string;
  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({
    name: 'actor_user_id',
    foreignKeyConstraintName: 'fk_term_status_event_actor',
  })
  actor: User;
  @Column({ name: 'occurred_at', type: 'timestamptz' }) occurredAt: Date;
  @Column({ type: 'text', nullable: true }) reason: string | null;
}
