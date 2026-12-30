import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  Unique,
  Index,
} from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { User } from '../../users/entities';
import { Course, CourseOffering } from '../../courses/courses.entity';
import type { FileCategory } from './file-types';

@Entity('library_files')
@Index('idx_library_owner', ['ownerId'])
export class LibraryFile extends BaseEntity {
  @Column('uuid', { name: 'owner_id' }) ownerId: string;
  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'owner_id',
    foreignKeyConstraintName: 'fk_library_files_owner',
  })
  owner: User;
}

@Entity('file_versions')
@Check('ck_file_version_bytes', 'bytes > 0')
@Unique('uq_file_version', ['fileId', 'version'])
export class FileVersion extends BaseEntity {
  @Column('uuid', { name: 'file_id' }) fileId: string;
  @ManyToOne(() => LibraryFile, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'file_id',
    foreignKeyConstraintName: 'fk_file_versions_file',
  })
  file: LibraryFile;
  @Column('integer') version: number;
  @Column('varchar', { length: 255 }) name: string;
  @Column('varchar', { length: 32 }) category: FileCategory;
  @Column('varchar', { length: 100, name: 'media_type' }) mediaType: string;
  @Column('bigint', {
    transformer: {
      to: (value: number) => value,
      from: (value: string) => Number(value),
    },
  })
  bytes: number;
}

@Entity('course_resources')
@Unique('uq_course_resource', ['courseId', 'versionId'])
export class CourseResource extends BaseEntity {
  @Column('uuid', { name: 'course_id' }) courseId: string;
  @ManyToOne(() => Course, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'course_id',
    foreignKeyConstraintName: 'fk_course_resources_course',
  })
  course: Course;
  @Column('uuid', { name: 'version_id' }) versionId: string;
  @ManyToOne(() => FileVersion, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'version_id',
    foreignKeyConstraintName: 'fk_course_resources_version',
  })
  version: FileVersion;
}

@Entity('resource_publications')
@Index('idx_resource_offering', ['offeringId', 'resourceId', 'sequence'])
export class ResourcePublication extends BaseEntity {
  @Column('uuid', { name: 'offering_id' }) offeringId: string;
  @ManyToOne(() => CourseOffering, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'offering_id',
    foreignKeyConstraintName: 'fk_resource_publications_offering',
  })
  offering: CourseOffering;
  @Column('uuid', { name: 'resource_id' }) resourceId: string;
  @ManyToOne(() => CourseResource, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'resource_id',
    foreignKeyConstraintName: 'fk_resource_publications_resource',
  })
  resource: CourseResource;
  @Column('uuid', { name: 'publisher_id' }) publisherId: string;
  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'publisher_id',
    foreignKeyConstraintName: 'fk_resource_publications_publisher',
  })
  publisher: User;
  @Column('boolean') visible: boolean;
  @Column('bigint', { generated: 'increment' }) sequence: string;
}
