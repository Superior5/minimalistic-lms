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
}
