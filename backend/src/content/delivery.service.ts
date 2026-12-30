import { lessonFiles } from './files/lesson-files';
import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { fail, write } from '../common/domain';
import { AcademicYearStatus } from '../academic/academic.entity';
import { lockOpenPeriod } from '../courses/courses.access';
import {
  Course,
  CourseEnrollment,
  CourseOffering,
} from '../courses/courses.entity';
import {
  LessonCompletion,
  LessonDocumentVersion,
  SectionPublication,
} from './content.entity';
import { navigationAt } from './delivery-settings.service';
import type {
  CompleteLessonDto,
  StudentLesson,
  StudentOutline,
} from './delivery.dto';
import { accessWindow, buildOutline } from './delivery.rules';
import { lessonCompletion } from './progress.rules';

type AccessMode = 'read' | 'personal' | 'academic';

@Injectable()
export class DeliveryService {
  constructor(private readonly db: DataSource) {}

  async access(
    m: EntityManager,
    studentId: string,
    enrollmentId: string,
    mode: AccessMode = 'read',
  ) {
    const where = { id: enrollmentId, studentId };
    const enrollment =
      (await m.findOne(CourseEnrollment, {
        where,
        relations: { courseOffering: { academicTerm: { academicYear: true } } },
      })) ?? fail(404, 'CONTENT_NOT_FOUND');
    let offering = enrollment.courseOffering;
    if (mode !== 'read') {
      // Serialize with publication, course settings and enrollment transitions.
      await m.findOneOrFail(Course, {
        where: { id: offering.courseId },
        lock: { mode: 'pessimistic_read' },
      });
      offering = await m.findOneOrFail(CourseOffering, {
        where: { id: offering.id },
        lock: { mode: 'pessimistic_read' },
      });
      if (mode === 'academic') await lockOpenPeriod(m, offering.academicTermId);
      const locked =
        (await m.findOne(CourseEnrollment, {
          where,
          lock: { mode: 'pessimistic_write' },
        })) ?? fail(404, 'CONTENT_NOT_FOUND');
      enrollment.status = locked.status;
      enrollment.statusChangedAt = locked.statusChangedAt;
    }
    const window =
      accessWindow(enrollment, offering, new Date()) ??
      fail(404, 'CONTENT_NOT_FOUND');
    const term = enrollment.courseOffering.academicTerm;
    if (term.closedAt || term.academicYear.status === AcademicYearStatus.CLOSED)
      window.readOnly = true;
    if (mode === 'academic' && window.readOnly) fail(409, 'CONTENT_READ_ONLY');
    return { offering, window };
  }

  async load(
    m: EntityManager,
    studentId: string,
    enrollmentId: string,
    mode: AccessMode = 'read',
  ) {
    const { offering, window } = await this.access(
      m,
      studentId,
      enrollmentId,
      mode,
    );
    const settings = await navigationAt(m, offering.courseId, window.at);
    const publications = await m
      .createQueryBuilder(SectionPublication, 'p')
      .innerJoinAndSelect('p.revision', 'r')
      .innerJoinAndSelect('r.section', 's')
      .where('p.offeringId = :offeringId AND s.courseId = :courseId', {
        offeringId: offering.id,
        courseId: offering.courseId,
      })
      .andWhere('p.createdAt <= :at', { at: window.at })
      .distinctOn(['r.sectionId'])
      .orderBy('r.sectionId')
      .addOrderBy('p.sequence', 'DESC')
      .getMany();
    publications.sort(
      (a, b) => a.revision.section.position - b.revision.section.position,
    );
    const rows = await m.find(LessonCompletion, {
      where: { enrollmentId },
      select: { lessonId: true },
    });
    const completed = new Set(rows.map((r) => r.lessonId));
    const outline = () =>
      buildOutline(publications, settings, window, completed);
    function resolve(lessonId: string) {
      const id = lessonId.toLowerCase();
      const section =
        outline().sections.find((s) => s.lessons.some((l) => l.id === id)) ??
        fail(404, 'CONTENT_NOT_FOUND');
      const lesson = section.lessons.find((l) => l.id === id)!;
      if (lesson.locked) fail(403, 'LESSON_LOCKED');
      const publication = publications.find(
        (p) => p.id === section.publicationId,
      )!;
      return { lesson, publication };
    }
    return { outline, resolve, completed, window, offering };
  }

  outline(studentId: string, enrollmentId: string): Promise<StudentOutline> {
    return this.db.transaction('REPEATABLE READ', async (m) =>
      (await this.load(m, studentId, enrollmentId)).outline(),
    );
  }

  lesson(
    studentId: string,
    enrollmentId: string,
    lessonId: string,
  ): Promise<StudentLesson> {
    return this.db.transaction('REPEATABLE READ', async (m) => {
      const state = await this.load(m, studentId, enrollmentId);
      const { lesson, publication } = state.resolve(lessonId);
      return this.snapshot(
        m,
        publication,
        lesson.id,
        lesson.completed,
        state.window.readOnly,
        state.offering.courseId,
      );
    });
  }

  async document(
    m: EntityManager,
    publication: SectionPublication,
    lessonId: string,
  ) {
    const ref =
      publication.revision.lessons.find((l) => l.id === lessonId) ??
      fail(404, 'CONTENT_NOT_FOUND');
    return ref.documentId
      ? (
          await m.findOneByOrFail(LessonDocumentVersion, {
            id: ref.documentId,
            lessonId,
          })
        ).document
      : { schemaVersion: 1 as const, blocks: [] };
  }

  async snapshot(
    m: EntityManager,
    publication: SectionPublication,
    lessonId: string,
    completed: boolean,
    readOnly: boolean,
    courseId: string,
  ): Promise<StudentLesson> {
    const document = await this.document(m, publication, lessonId);
    return {
      id: lessonId,
      title: publication.revision.lessons.find((l) => l.id === lessonId)!.title,
      completed,
      readOnly,
      publicationId: publication.id,
      revisionId: publication.revisionId,
      document,
      files: await lessonFiles(m, courseId, document),
    };
  }

  complete(
    studentId: string,
    enrollmentId: string,
    lessonId: string,
    dto: CompleteLessonDto,
  ): Promise<StudentOutline> {
    return write(this.db, async (m) => {
      const state = await this.load(m, studentId, enrollmentId, 'academic');
      const { lesson, publication } = state.resolve(lessonId);
      if (dto.publicationId.toLowerCase() !== publication.id)
        fail(409, 'PUBLICATION_CHANGED');
      const result = lessonCompletion(
        { id: lesson.id, assignmentIds: [] },
        {
          completedLessons: state.completed,
          completedAssignments: new Set<string>(),
        },
        dto.action,
      );
      if (result === 'ASSIGNMENTS_PENDING') fail(409, 'ASSIGNMENTS_PENDING');
      if (result === 'COMPLETE') {
        await m.insert(LessonCompletion, {
          lessonId: lesson.id,
          enrollmentId,
          publicationId: publication.id,
        });
        state.completed.add(lesson.id);
      }
      return state.outline();
    });
  }
}
