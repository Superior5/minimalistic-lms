import { Column, Entity, Index, JoinColumn, ManyToOne, Check } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { User } from '../../users/entities';
import { CourseEnrollment } from '../../courses/courses.entity';
import { CourseLesson, SectionPublication } from '../content.entity';

export enum MarkColor {
  Yellow = 'YELLOW',
  Green = 'GREEN',
  Blue = 'BLUE',
  Pink = 'PINK',
  Purple = 'PURPLE',
}
export enum ThreadKind {
  Question = 'QUESTION',
  Discussion = 'DISCUSSION',
}

abstract class LessonAnchor extends BaseEntity {
  @Column('uuid', { name: 'enrollment_id' }) enrollmentId: string;
  @Column('uuid', { name: 'publication_id' }) publicationId: string;
  @Column('uuid', { name: 'lesson_id' }) lessonId: string;
  @Column('uuid', { name: 'block_id' }) blockId: string;
  @Column('integer', { name: 'start_offset', nullable: true }) start:
    number | null;
  @Column('integer', { name: 'end_offset', nullable: true }) end: number | null;
}

const rangeCheck =
  '(start_offset IS NULL AND end_offset IS NULL) OR (start_offset IS NOT NULL AND end_offset IS NOT NULL AND start_offset >= 0 AND end_offset > start_offset)';

@Entity('personal_marks')
@Index('idx_mark_enrollment', ['enrollmentId', 'lessonId'])
@Check('ck_mark_offsets', rangeCheck)
export class PersonalMark extends LessonAnchor {
  @ManyToOne(() => CourseEnrollment, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'enrollment_id',
    foreignKeyConstraintName: 'fk_mark_enrollment',
  })
  enrollment: CourseEnrollment;
  @ManyToOne(() => CourseLesson, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'lesson_id', foreignKeyConstraintName: 'fk_mark_lesson' })
  lesson: CourseLesson;
  @ManyToOne(() => SectionPublication, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'publication_id',
    foreignKeyConstraintName: 'fk_mark_publication',
  })
  publication: SectionPublication;

  @Column('enum', { enum: MarkColor, enumName: 'mark_color', nullable: true })
  color: MarkColor | null;
  @Column('text', { nullable: true }) note: string | null;
}

@Entity('lesson_threads')
@Index('idx_thread_publication', ['publicationId', 'lessonId'])
@Index('idx_thread_enrollment', ['enrollmentId'])
@Check('ck_thread_offsets', rangeCheck)
export class LessonThread extends LessonAnchor {
  @ManyToOne(() => CourseEnrollment, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'enrollment_id',
    foreignKeyConstraintName: 'fk_thread_enrollment',
  })
  enrollment: CourseEnrollment;
  @ManyToOne(() => CourseLesson, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'lesson_id',
    foreignKeyConstraintName: 'fk_thread_lesson',
  })
  lesson: CourseLesson;
  @ManyToOne(() => SectionPublication, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'publication_id',
    foreignKeyConstraintName: 'fk_thread_publication',
  })
  publication: SectionPublication;

  @Column('enum', { enum: ThreadKind, enumName: 'thread_kind' })
  kind: ThreadKind;
  @Column('text') text: string;
}

@Entity('thread_replies')
@Index('idx_reply_thread', ['threadId', 'createdAt'])
export class ThreadReply extends BaseEntity {
  @Column('uuid', { name: 'thread_id' }) threadId: string;
  @ManyToOne(() => LessonThread, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'thread_id',
    foreignKeyConstraintName: 'fk_reply_thread',
  })
  thread: LessonThread;
  @Column('uuid', { name: 'author_id' }) authorId: string;
  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'author_id',
    foreignKeyConstraintName: 'fk_reply_author',
  })
  author: User;
  @Column('text') text: string;
}
