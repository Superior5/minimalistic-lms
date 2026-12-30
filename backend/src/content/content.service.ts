import { normalizeIds } from './document/v2.validation';
import { lessonFiles } from './files/lesson-files';
import { isDeepStrictEqual } from 'node:util';
import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { fail, write } from '../common/domain';
import {
  CourseAccessPolicy,
  loadCourseForManage,
} from '../courses/courses.access';
import { CourseStatus } from '../courses/courses.entity';
import {
  CourseLesson,
  LessonDocumentVersion,
  SectionPublication,
  CourseSection,
  CourseSectionRevision,
} from './content.entity';
import {
  CreateSectionDto,
  EditLessonDto,
  EditSectionDto,
  DraftBase,
  DraftLesson,
  CreateLessonDto,
  SectionOutline,
} from './content.dto';

// Match JSONB semantics: optional DTO fields with undefined values are absent.
function jsonCopy<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function outline(row: CourseSectionRevision): SectionOutline {
  return {
    id: row.sectionId,
    revisionId: row.id,
    title: row.title,
    description: row.description,
    lessons: row.lessons.map(({ id, title }) => ({ id, title })),
  };
}

@Injectable()
export class ContentService {
  constructor(
    private readonly db: DataSource,
    private readonly policy: CourseAccessPolicy,
  ) {}
  async list(user: AuthenticatedUser, courseId: string) {
    await loadCourseForManage(this.db.manager, user, this.policy, courseId);
    const rows = await this.db
      .getRepository(CourseSectionRevision)
      .createQueryBuilder('r')
      .innerJoinAndSelect('r.section', 's')
      .where('s.courseId = :courseId', { courseId })
      .distinctOn(['r.sectionId'])
      .orderBy('r.sectionId')
      .addOrderBy('r.revision', 'DESC')
      .getMany();
    return rows
      .sort((a, b) => a.section.position - b.section.position)
      .map(outline);
  }
  // Serialize outline changes with each other and course archival.
  private async lockCourse(
    m: EntityManager,
    user: AuthenticatedUser,
    courseId: string,
  ) {
    const course = await loadCourseForManage(
      m,
      user,
      this.policy,
      courseId,
      true,
    );
    if (course.status === CourseStatus.ARCHIVED) fail(409, 'COURSE_ARCHIVED');
  }
  createSection(
    user: AuthenticatedUser,
    courseId: string,
    dto: CreateSectionDto,
  ) {
    return write(this.db, async (m) => {
      await this.lockCourse(m, user, courseId);
      const last = await m.findOne(CourseSection, {
        where: { courseId },
        order: { position: 'DESC' },
      });
      const section = await m.save(CourseSection, {
        courseId,
        position: (last?.position ?? 0) + 1,
      });
      const revision = m.create(CourseSectionRevision, {
        sectionId: section.id,
        authorId: user.id,
        revision: 1,
        title: dto.title,
        description: dto.description || null,
        lessons: [],
      });
      return outline(await m.save(revision));
    });
  }
  createLesson(
    user: AuthenticatedUser,
    courseId: string,
    sectionId: string,
    dto: CreateLessonDto,
  ) {
    return this.change(
      user,
      courseId,
      sectionId,
      undefined,
      async (m, draft) => {
        const lesson = await m.save(CourseLesson, {
          sectionId: draft.sectionId,
        });
        draft.lessons.push({ id: lesson.id, title: dto.title });
      },
    );
  }

  private async latest(m: EntityManager, courseId: string, sectionId: string) {
    return (
      (await m.findOne(CourseSectionRevision, {
        where: { sectionId, section: { courseId } },
        order: { revision: 'DESC' },
      })) ?? fail(404, 'COURSE_SECTION_NOT_FOUND')
    );
  }

  private change(
    user: AuthenticatedUser,
    courseId: string,
    sectionId: string,
    base: DraftBase | undefined,
    edit: (
      m: EntityManager,
      draft: CourseSectionRevision,
    ) => Promise<void> | void,
    forceRevision = false,
  ) {
    return write(this.db, async (m) => {
      await this.lockCourse(m, user, courseId);
      const previous = await this.latest(m, courseId, sectionId);
      if (base && previous.id !== base.expectedRevisionId.toLowerCase())
        fail(409, 'SECTION_REVISION_CONFLICT');
      const draft = m.create(CourseSectionRevision, {
        sectionId: previous.sectionId,
        authorId: user.id,
        revision: previous.revision + 1,
        title: previous.title,
        description: previous.description,
        lessons: jsonCopy(previous.lessons),
      });
      await edit(m, draft);
      if (
        !forceRevision &&
        draft.title === previous.title &&
        draft.description === previous.description &&
        isDeepStrictEqual(draft.lessons, previous.lessons)
      )
        return outline(previous);
      return outline(await m.save(draft));
    });
  }

  editSection(
    user: AuthenticatedUser,
    courseId: string,
    sectionId: string,
    dto: EditSectionDto,
  ) {
    return this.change(user, courseId, sectionId, dto, (_, draft) => {
      if (dto.title !== undefined) draft.title = dto.title;
      if (dto.description !== undefined)
        draft.description = dto.description || null;
      if (dto.lessonOrder) {
        const byId = new Map(draft.lessons.map((l) => [l.id, l]));
        const ids = dto.lessonOrder.map((id) => id.toLowerCase());
        if (ids.length !== byId.size || new Set(ids).size !== ids.length)
          fail(400, 'INVALID_LESSON_ORDER');
        draft.lessons = ids.map(
          (id) => byId.get(id) ?? fail(400, 'INVALID_LESSON_ORDER'),
        );
      }
    });
  }

  removeLesson(
    user: AuthenticatedUser,
    courseId: string,
    sectionId: string,
    lessonId: string,
    dto: DraftBase,
  ) {
    return this.change(user, courseId, sectionId, dto, (_, draft) => {
      const index = draft.lessons.findIndex(
        (l) => l.id === lessonId.toLowerCase(),
      );
      if (index < 0) fail(404, 'LESSON_NOT_FOUND');
      draft.lessons.splice(index, 1);
    });
  }

  private async document(m: EntityManager, lessonId: string, id?: string) {
    if (!id) return { schemaVersion: 1 as const, blocks: [] };
    return (await m.findOneByOrFail(LessonDocumentVersion, { id, lessonId }))
      .document;
  }

  editLesson(
    user: AuthenticatedUser,
    courseId: string,
    sectionId: string,
    lessonId: string,
    dto: EditLessonDto,
  ) {
    return this.change(user, courseId, sectionId, dto, async (m, draft) => {
      const lesson =
        draft.lessons.find((l) => l.id === lessonId.toLowerCase()) ??
        fail(404, 'LESSON_NOT_FOUND');
      if (dto.title !== undefined) lesson.title = dto.title;
      if (dto.document) {
        const document = jsonCopy(dto.document);
        normalizeIds(document.blocks);
        await lessonFiles(m, courseId, document);
        if (
          !isDeepStrictEqual(
            document,
            await this.document(m, lesson.id, lesson.documentId),
          )
        ) {
          const version = m.create(LessonDocumentVersion, {
            lessonId: lesson.id,
            document,
          });
          lesson.documentId = (await m.save(version)).id;
        }
      }
    });
  }

  async lesson(
    user: AuthenticatedUser,
    courseId: string,
    sectionId: string,
    lessonId: string,
    revisionId?: string,
  ): Promise<DraftLesson> {
    const m = this.db.manager;
    await loadCourseForManage(m, user, this.policy, courseId);
    const revision = revisionId
      ? await this.published(m, courseId, sectionId, revisionId)
      : await this.latest(m, courseId, sectionId);
    const lesson =
      revision.lessons.find((l) => l.id === lessonId.toLowerCase()) ??
      fail(404, 'LESSON_NOT_FOUND');
    const document = await this.document(m, lesson.id, lesson.documentId);
    return {
      files: await lessonFiles(m, courseId, document),
      revisionId: revision.id,
      id: lesson.id,
      title: lesson.title,
      document,
    };
  }

  private async published(
    m: EntityManager,
    courseId: string,
    sectionId: string,
    revisionId: string,
  ) {
    const row = await m.findOne(SectionPublication, {
      where: { revisionId, revision: { sectionId, section: { courseId } } },
      relations: { revision: true },
    });
    return row?.revision ?? fail(404, 'PUBLISHED_REVISION_NOT_FOUND');
  }

  restore(
    user: AuthenticatedUser,
    courseId: string,
    sectionId: string,
    revisionId: string,
    dto: DraftBase,
  ) {
    return this.change(
      user,
      courseId,
      sectionId,
      dto,
      async (m, draft) => {
        const source = await this.published(m, courseId, sectionId, revisionId);
        draft.title = source.title;
        draft.description = source.description;
        draft.lessons = source.lessons;
      },
      true,
    );
  }
}
