import {
  Entity,
  Column,
  Check,
  Unique,
  Index,
  Exclusion,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { BaseEntity } from '../common/entities/base.entity';
import { AcademicTerm } from '../academic/academic.entity';
import { GroupAcademicYear } from '../groups/groups.entity';
import { User } from '../users/entities';

export enum CourseStatus {
  DRAFT = 'DRAFT',
  ACTIVE = 'ACTIVE',
  ARCHIVED = 'ARCHIVED',
}
export enum CourseOfferingStatus {
  DRAFT = 'DRAFT',
  ACTIVE = 'ACTIVE',
  COMPLETED = 'COMPLETED',
  ARCHIVED = 'ARCHIVED',
}
export enum AssessmentType {
  EXAM = 'EXAM',
  CREDIT = 'CREDIT',
  GRADED_CREDIT = 'GRADED_CREDIT',
  COURSE_WORK = 'COURSE_WORK',
  COURSE_PROJECT = 'COURSE_PROJECT',
  OTHER = 'OTHER',
}
export enum CourseEnrollmentStatus {
  ACTIVE = 'ACTIVE',
  COMPLETED = 'COMPLETED',
  TRANSFERRED = 'TRANSFERRED',
  WITHDRAWN = 'WITHDRAWN',
}
export enum CourseEnrollmentSource {
  GROUP_ASSIGNMENT = 'GROUP_ASSIGNMENT',
  ENROLLMENT_SYNC = 'ENROLLMENT_SYNC',
  MANUAL = 'MANUAL',
}
export enum CourseEnrollmentDecisionAction {
  INCLUDE = 'INCLUDE',
  EXCLUDE = 'EXCLUDE',
  CLEAR = 'CLEAR',
}

const numericTransformer = {
  to: (value: number | null | undefined) => value,
  from: (value: string | number | null | undefined) =>
    value === null || value === undefined ? value : Number(value),
};

@Entity('subjects')
@Unique('uq_subject_code', ['code'])
export class Subject extends BaseEntity {
  @Column({ type: 'varchar', length: 255 }) name: string;
  @Column({ type: 'varchar', length: 50, nullable: true }) code: string | null;
  @Column({ type: 'text', nullable: true }) description: string | null;
}

@Entity('courses')
@Index('idx_course_owner_status', ['ownerId', 'status'])
@Index('idx_course_subject', ['subjectId'])
@Check('ck_course_archive', "(status = 'ARCHIVED') = (archived_at IS NOT NULL)")
export class Course extends BaseEntity {
  @Column({ name: 'subject_id', type: 'uuid' }) subjectId: string;
  @ManyToOne(() => Subject, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({
    name: 'subject_id',
    foreignKeyConstraintName: 'fk_course_subject',
  })
  subject: Subject;
  @Column({ name: 'owner_id', type: 'uuid' }) ownerId: string;
  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({
    name: 'owner_id',
    foreignKeyConstraintName: 'fk_course_owner',
  })
  owner: User;
  @Column({ name: 'created_by_user_id', type: 'uuid' })
  createdById: string;
  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({
    name: 'created_by_user_id',
    foreignKeyConstraintName: 'fk_course_creator',
  })
  createdBy: User;
  @Column({ type: 'varchar', length: 255 }) title: string;
  @Column({ type: 'text', nullable: true }) description: string | null;
  @Column({ name: 'cover_id', type: 'varchar', length: 100, nullable: true })
  coverId: string | null;
  @Column({ type: 'varchar', length: 50, nullable: true }) color: string | null;
  @Column({
    type: 'enum',
    enum: CourseStatus,
    enumName: 'course_status',
    default: CourseStatus.DRAFT,
  })
  status: CourseStatus;
  @Column({ name: 'archived_at', type: 'timestamptz', nullable: true })
  archivedAt: Date | null;
}

@Entity('course_offerings')
@Unique('uq_offering_code', ['courseId', 'academicTermId', 'code'])
@Index('idx_offering_term_status', ['academicTermId', 'status'])
@Index('idx_offering_course_status', ['courseId', 'status'])
@Check(
  'ck_offering_hours',
  'academic_hours IS NULL OR academic_hours BETWEEN 1 AND 5000',
)
@Check(
  'ck_offering_credits',
  'credits IS NULL OR (credits >= 0.01 AND credits <= 100)',
)
@Check(
  'ck_offering_archive',
  "(status = 'ARCHIVED') = (archived_at IS NOT NULL)",
)
export class CourseOffering extends BaseEntity {
  @Column('boolean', { name: 'discussions_enabled', default: true })
  discussionsEnabled: boolean;
  @Column('timestamptz', { name: 'delivery_ended_at', nullable: true })
  deliveryEndedAt: Date | null;
  @Column('timestamptz', { name: 'delivery_started_at', nullable: true })
  deliveryStartedAt: Date | null;
  @Column('timestamptz', { name: 'archive_until', nullable: true })
  archiveUntil: Date | null;
  @Column('boolean', { name: 'archive_ends_with_offering', default: false })
  archiveEndsWithOffering: boolean;
  @Column({ name: 'course_id', type: 'uuid' }) courseId: string;
  @ManyToOne(() => Course, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({
    name: 'course_id',
    foreignKeyConstraintName: 'fk_offering_course',
  })
  course: Course;
  @Column({ name: 'academic_term_id', type: 'uuid' }) academicTermId: string;
  @ManyToOne(() => AcademicTerm, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({
    name: 'academic_term_id',
    foreignKeyConstraintName: 'fk_offering_term',
  })
  academicTerm: AcademicTerm;
  @Column({ type: 'varchar', length: 255, nullable: true })
  title: string | null;
  @Column({ type: 'varchar', length: 50, nullable: true }) code: string | null;
  @Column({ name: 'academic_hours', type: 'integer', nullable: true })
  academicHours: number | null;
  @Column({
    type: 'numeric',
    precision: 5,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  credits: number | null;
  @Column({
    name: 'assessment_types',
    type: 'enum',
    enum: AssessmentType,
    enumName: 'assessment_type',
    array: true,
  })
  assessmentTypes: AssessmentType[];
  @Column({
    type: 'enum',
    enum: CourseOfferingStatus,
    enumName: 'course_offering_status',
    default: CourseOfferingStatus.DRAFT,
  })
  status: CourseOfferingStatus;
  @Column({ name: 'archived_at', type: 'timestamptz', nullable: true })
  archivedAt: Date | null;
}

@Entity('course_offering_groups')
@Index('idx_offering_group_state', ['groupAcademicYearId'])
@Index('idx_offering_group_actor', ['assignedByUserId'])
@Index('uq_offering_group_open', ['courseOfferingId', 'groupAcademicYearId'], {
  unique: true,
  where: 'ended_at IS NULL',
})
@Check(
  'ck_offering_group_end',
  '(ended_at IS NULL) = (ended_by_user_id IS NULL)',
)
@Check('ck_offering_group_dates', 'ended_at IS NULL OR ended_at > assigned_at')
@Exclusion(
  'ex_offering_group_period',
  "USING gist (course_offering_id WITH =, group_academic_year_id WITH =, tstzrange(assigned_at, ended_at, '[)') WITH &&)",
)
export class CourseOfferingGroup extends BaseEntity {
  @Column({ name: 'course_offering_id', type: 'uuid' })
  courseOfferingId: string;
  @ManyToOne(() => CourseOffering, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({
    name: 'course_offering_id',
    foreignKeyConstraintName: 'fk_offering_group_offering',
  })
  courseOffering: CourseOffering;
  @Column({ name: 'group_academic_year_id', type: 'uuid' })
  groupAcademicYearId: string;
  @ManyToOne(() => GroupAcademicYear, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({
    name: 'group_academic_year_id',
    foreignKeyConstraintName: 'fk_offering_group_state',
  })
  groupAcademicYear: GroupAcademicYear;
  @Column({ name: 'assigned_at', type: 'timestamptz' }) assignedAt: Date;
  @Column({ name: 'assigned_by_user_id', type: 'uuid' })
  assignedByUserId: string;
  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({
    name: 'assigned_by_user_id',
    foreignKeyConstraintName: 'fk_offering_group_assigner',
  })
  assignedBy: User;
  @Column({ name: 'ended_at', type: 'timestamptz', nullable: true })
  endedAt: Date | null;
  @Column({ name: 'ended_by_user_id', type: 'uuid', nullable: true })
  endedByUserId: string | null;
  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({
    name: 'ended_by_user_id',
    foreignKeyConstraintName: 'fk_offering_group_ender',
  })
  endedBy?: User | null;
  @Column({ name: 'end_reason', type: 'text', nullable: true })
  endReason: string | null;
}

@Entity('course_enrollments')
@Unique('uq_course_enrollment_pair', ['courseOfferingId', 'studentId'])
@Index('idx_course_enrollment_student', ['studentId', 'status'])
@Index('idx_course_enrollment_offering_status', ['courseOfferingId', 'status'])
export class CourseEnrollment extends BaseEntity {
  @Column({ name: 'course_offering_id', type: 'uuid' })
  courseOfferingId: string;
  @ManyToOne(() => CourseOffering, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({
    name: 'course_offering_id',
    foreignKeyConstraintName: 'fk_enrollment_offering',
  })
  courseOffering: CourseOffering;
  @Column({ name: 'student_id', type: 'uuid' }) studentId: string;
  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({
    name: 'student_id',
    foreignKeyConstraintName: 'fk_enrollment_student',
  })
  student: User;
  @Column({
    type: 'enum',
    enum: CourseEnrollmentStatus,
    enumName: 'course_enrollment_status',
    default: CourseEnrollmentStatus.ACTIVE,
  })
  status: CourseEnrollmentStatus;
  @Column({ name: 'status_changed_at', type: 'timestamptz' })
  statusChangedAt: Date;
}

@Entity('course_enrollment_status_events')
@Index('idx_enrollment_event_enrollment', ['courseEnrollmentId', 'occurredAt'])
@Index('idx_enrollment_event_group', ['courseOfferingGroupId'])
export class CourseEnrollmentStatusEvent extends BaseEntity {
  @Column({ name: 'course_enrollment_id', type: 'uuid' })
  courseEnrollmentId: string;
  @ManyToOne(() => CourseEnrollment, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({
    name: 'course_enrollment_id',
    foreignKeyConstraintName: 'fk_enrollment_event_enrollment',
  })
  enrollment: CourseEnrollment;
  @Column({
    name: 'from_status',
    type: 'enum',
    enum: CourseEnrollmentStatus,
    enumName: 'course_enrollment_status',
    nullable: true,
  })
  fromStatus: CourseEnrollmentStatus | null;
  @Column({
    name: 'to_status',
    type: 'enum',
    enum: CourseEnrollmentStatus,
    enumName: 'course_enrollment_status',
  })
  toStatus: CourseEnrollmentStatus;
  @Column({ name: 'occurred_at', type: 'timestamptz' }) occurredAt: Date;
  @Column({ name: 'actor_user_id', type: 'uuid' }) actorUserId: string;
  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({
    name: 'actor_user_id',
    foreignKeyConstraintName: 'fk_enrollment_event_actor',
  })
  actor: User;
  @Column({ type: 'text', nullable: true }) reason: string | null;
  @Column({
    type: 'enum',
    enum: CourseEnrollmentSource,
    enumName: 'course_enrollment_source',
  })
  source: CourseEnrollmentSource;
  @Column({ name: 'course_offering_group_id', type: 'uuid', nullable: true })
  courseOfferingGroupId: string | null;
  @ManyToOne(() => CourseOfferingGroup, {
    onDelete: 'RESTRICT',
    nullable: true,
  })
  @JoinColumn({
    name: 'course_offering_group_id',
    foreignKeyConstraintName: 'fk_enrollment_event_offering_group',
  })
  courseOfferingGroup?: CourseOfferingGroup | null;
  @Column({ name: 'group_academic_year_id', type: 'uuid', nullable: true })
  groupAcademicYearId: string | null;
  @ManyToOne(() => GroupAcademicYear, {
    onDelete: 'RESTRICT',
    nullable: true,
  })
  @JoinColumn({
    name: 'group_academic_year_id',
    foreignKeyConstraintName: 'fk_enrollment_event_group_year',
  })
  groupAcademicYear?: GroupAcademicYear | null;
}

@Entity('course_enrollment_manual_decisions')
@Index('idx_enrollment_decision_enrollment', [
  'courseEnrollmentId',
  'decidedAt',
])
export class CourseEnrollmentManualDecision extends BaseEntity {
  @Column({ name: 'course_enrollment_id', type: 'uuid' })
  courseEnrollmentId: string;
  @ManyToOne(() => CourseEnrollment, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({
    name: 'course_enrollment_id',
    foreignKeyConstraintName: 'fk_enrollment_decision_enrollment',
  })
  enrollment: CourseEnrollment;
  @Column({
    type: 'enum',
    enum: CourseEnrollmentDecisionAction,
    enumName: 'course_enrollment_decision_action',
  })
  action: CourseEnrollmentDecisionAction;
  @Column({ name: 'actor_user_id', type: 'uuid' }) actorUserId: string;
  @ManyToOne(() => User, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({
    name: 'actor_user_id',
    foreignKeyConstraintName: 'fk_enrollment_decision_actor',
  })
  actor: User;
  @Column({ type: 'text' }) reason: string;
  @Column({ name: 'decided_at', type: 'timestamptz' }) decidedAt: Date;
}
