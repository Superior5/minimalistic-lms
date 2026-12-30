import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BaseEntity } from '../common/entities/base.entity';
import type { DocumentBody } from './document/elements';
import {
  Course,
  CourseOffering,
  CourseEnrollment,
} from '../courses/courses.entity';
import { User } from '../users/entities';

@Entity('course_sections')
@Unique('uq_section_position', ['courseId', 'position'])
export class CourseSection extends BaseEntity {
  @Column('uuid', { name: 'course_id' }) courseId: string;
  @ManyToOne(() => Course, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'course_id',
    foreignKeyConstraintName: 'fk_section_course',
  })
  course: Course;
  @Column('integer') position: number;
}

@Entity('course_section_revisions')
@Unique('uq_section_revision', ['sectionId', 'revision'])
export class CourseSectionRevision extends BaseEntity {
  @Column('uuid', { name: 'section_id' }) sectionId: string;
  @ManyToOne(() => CourseSection, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'section_id',
    foreignKeyConstraintName: 'fk_revision_section',
  })
  section: CourseSection;
  @Column('uuid', { name: 'author_id' }) authorId: string;
  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'author_id',
    foreignKeyConstraintName: 'fk_revision_author',
  })
  author: User;
  @Column('integer') revision: number;
  @Column('varchar', { length: 255 }) title: string;
  @Column('text', { nullable: true }) description: string | null;
  @Column('jsonb') lessons: {
    id: string;
    title: string;
    documentId?: string;
  }[];
}

@Entity('course_lessons')
export class CourseLesson extends BaseEntity {
  @Column('uuid', { name: 'section_id' }) sectionId: string;
  @ManyToOne(() => CourseSection, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'section_id',
    foreignKeyConstraintName: 'fk_course_lessons_section',
  })
  section: CourseSection;
}

@Entity('lesson_document_versions')
export class LessonDocumentVersion extends BaseEntity {
  @Column('uuid', { name: 'lesson_id' }) lessonId: string;
  @ManyToOne(() => CourseLesson, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'lesson_id',
    foreignKeyConstraintName: 'fk_lesson_document_versions_lesson',
  })
  lesson: CourseLesson;
  @Column('jsonb') document: DocumentBody;
}

@Entity('section_publications')
@Index('idx_publication_offering_time', ['offeringId', 'createdAt'])
@Index('idx_publication_revision', ['revisionId'])
export class SectionPublication extends BaseEntity {
  @Column('jsonb', { nullable: true }) releases:
    { lessonId: string; opensAt?: string }[] | null;
  @Column('uuid', { name: 'offering_id' }) offeringId: string;
  @ManyToOne(() => CourseOffering, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'offering_id',
    foreignKeyConstraintName: 'fk_section_publications_offering',
  })
  offering: CourseOffering;
  @Column('uuid', { name: 'revision_id' }) revisionId: string;
  @ManyToOne(() => CourseSectionRevision, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'revision_id',
    foreignKeyConstraintName: 'fk_section_publications_revision',
  })
  revision: CourseSectionRevision;
  @Column('uuid', { name: 'publisher_id' }) publisherId: string;
  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'publisher_id',
    foreignKeyConstraintName: 'fk_section_publications_publisher',
  })
  publisher: User;
  @Column('bigint', { generated: 'increment' }) sequence: string;
}

@Entity('lesson_completions')
@Unique('uq_lesson_completion', ['enrollmentId', 'lessonId'])
export class LessonCompletion extends BaseEntity {
  @Column('uuid', { name: 'enrollment_id' }) enrollmentId: string;
  @ManyToOne(() => CourseEnrollment, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'enrollment_id',
    foreignKeyConstraintName: 'fk_completion_enrollment',
  })
  enrollment: CourseEnrollment;
  @Column('uuid', { name: 'lesson_id' }) lessonId: string;
  @ManyToOne(() => CourseLesson, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'lesson_id',
    foreignKeyConstraintName: 'fk_completion_lesson',
  })
  lesson: CourseLesson;
  @Column('uuid', { name: 'publication_id' }) publicationId: string;
  @ManyToOne(() => SectionPublication, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'publication_id',
    foreignKeyConstraintName: 'fk_completion_publication',
  })
  publication: SectionPublication;
}
@Entity('course_navigation_versions')
@Index('idx_navigation_course_sequence', ['courseId', 'sequence'])
export class CourseNavigationVersion extends BaseEntity {
  @Column('boolean') sequential: boolean;
  @Column('boolean') numbering: boolean;
  @Column('bigint', { generated: 'increment' }) sequence: string;
  @Column('uuid', { name: 'course_id' }) courseId: string;
  @ManyToOne(() => Course, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'course_id',
    foreignKeyConstraintName: 'fk_navigation_course',
  })
  course: Course;
}
