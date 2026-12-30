import {
  PersonalMark,
  LessonThread,
  ThreadReply,
} from '../content/annotations/annotations.entity';
import {
  LibraryFile,
  FileVersion,
  CourseResource,
  ResourcePublication,
} from '../content/files/files.entity';
import {
  CourseSection,
  CourseSectionRevision,
  CourseLesson,
  LessonDocumentVersion,
  SectionPublication,
  CourseNavigationVersion,
  LessonCompletion,
} from '../content/content.entity';
import {
  AcademicTermStatusEvent,
  AcademicYear,
  AcademicTerm,
} from '../academic/academic.entity';
import {
  Group,
  GroupAcademicYear,
  StudentGroupMembership,
} from '../groups/groups.entity';
import {
  Subject,
  Course,
  CourseOffering,
  CourseOfferingGroup,
  CourseEnrollment,
  CourseEnrollmentStatusEvent,
  CourseEnrollmentManualDecision,
} from '../courses/courses.entity';
import { extname } from 'node:path';
import { DataSourceOptions } from 'typeorm';
import { entities } from '../users/entities';

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function databasePort(): number {
  const rawPort = process.env.DB_PORT?.trim() || '5432';
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error('DB_PORT must be a valid TCP port');
  }
  return port;
}

export function getDatabaseOptions(): DataSourceOptions {
  return {
    type: 'postgres',
    host: required('DB_HOST'),
    port: databasePort(),
    username: required('DB_USERNAME'),
    password: required('DB_PASSWORD'),
    database: required('DB_DATABASE'),
    entities: [
      ...entities,
      AcademicYear,
      AcademicTerm,
      Group,
      GroupAcademicYear,
      StudentGroupMembership,
      AcademicTermStatusEvent,
      Subject,
      Course,
      CourseSection,
      CourseSectionRevision,
      CourseLesson,
      LessonDocumentVersion,
      SectionPublication,
      CourseNavigationVersion,
      LessonCompletion,
      PersonalMark,
      LessonThread,
      ThreadReply,
      LibraryFile,
      FileVersion,
      CourseResource,
      ResourcePublication,
      CourseOffering,
      CourseOfferingGroup,
      CourseEnrollment,
      CourseEnrollmentStatusEvent,
      CourseEnrollmentManualDecision,
    ],
    installExtensions: false,
    migrations: [__dirname + '/migrations/*' + extname(__filename)],
    synchronize: false,
    migrationsRun: false,
  };
}
