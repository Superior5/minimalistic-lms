import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager, LessThanOrEqual } from 'typeorm';
import { fail, write } from '../../common/domain';
import { pagination, result, PageQuery } from '../../common/page.dto';
import { DeliveryService } from '../delivery.service';
import { SectionPublication } from '../content.entity';
import { anchor } from './anchor.rules';
import {
  LessonThread,
  PersonalMark,
  ThreadKind,
  ThreadReply,
} from './annotations.entity';
import type {
  AnchorDto,
  CreateMarkDto,
  EditMarkDto,
  AnnotationQuery,
  MarkView,
  ThreadView,
  CreateThreadDto,
  ReplyDto,
  DiscussionSettings,
} from './annotations.dto';
import type { AuthenticatedUser } from '../../auth/interfaces/authenticated-user.interface';
import {
  CourseAccessPolicy,
  loadOfferingForManage,
  lockOpenPeriod,
} from '../../courses/courses.access';
import {
  CourseEnrollmentStatus,
  CourseOfferingStatus,
  CourseStatus,
} from '../../courses/courses.entity';

type State = Awaited<ReturnType<DeliveryService['load']>>;
function available(state: State) {
  const sections = state.outline().sections;
  return {
    lessonIds: sections.flatMap((s) =>
      s.lessons.filter((l) => !l.locked).map((l) => l.id),
    ),
    revisionIds: sections.map((s) => s.revisionId),
  };
}
function target(row: PersonalMark | LessonThread) {
  const {
    id,
    createdAt,
    updatedAt,
    lessonId,
    blockId,
    publicationId,
    start,
    end,
  } = row;
  return {
    id,
    createdAt,
    updatedAt,
    lessonId,
    blockId,
    publicationId,
    revisionId: row.publication.revisionId,
    sectionId: row.publication.revision.sectionId,
    start,
    end,
  };
}
function markView(row: PersonalMark): MarkView {
  return { ...target(row), color: row.color, note: row.note };
}
function threadView(row: LessonThread): ThreadView {
  return {
    ...target(row),
    kind: row.kind,
    text: row.text,
    authorId: row.enrollment.studentId,
  };
}

@Injectable()
export class AnnotationsService {
  constructor(
    private readonly db: DataSource,
    private readonly delivery: DeliveryService,
    private readonly policy: CourseAccessPolicy,
  ) {}

  private async newTarget(m: EntityManager, state: State, dto: AnchorDto) {
    const { publication, lesson } = state.resolve(dto.lessonId);
    if (publication.id !== dto.publicationId.toLowerCase())
      fail(409, 'PUBLICATION_CHANGED');
    const document = await this.delivery.document(m, publication, lesson.id);
    return {
      ...anchor(dto, document),
      lessonId: lesson.id,
      publicationId: publication.id,
      publication,
    };
  }

  marks(studentId: string, enrollmentId: string, q: AnnotationQuery) {
    return this.db.transaction('REPEATABLE READ', async (m) => {
      const state = await this.delivery.load(m, studentId, enrollmentId);
      const ids = q.lessonId
        ? [state.resolve(q.lessonId).lesson.id]
        : available(state).lessonIds;
      if (!ids.length) return result<MarkView>(q, [], 0);
      const { skip, take } = pagination(q);
      const [rows, total] = await m
        .createQueryBuilder(PersonalMark, 'mark')
        .innerJoin('mark.publication', 'p')
        .addSelect(['p.id', 'p.revisionId'])
        .innerJoin('p.revision', 'revision')
        .addSelect(['revision.id', 'revision.sectionId'])
        .where(
          'mark.enrollmentId = :enrollmentId AND p.offeringId = :offeringId',
          { enrollmentId, offeringId: state.offering.id },
        )
        .andWhere('mark.lessonId IN (:...ids)', { ids })
        .orderBy('mark.createdAt', 'DESC')
        .addOrderBy('mark.id', 'DESC')
        .skip(skip)
        .take(take)
        .getManyAndCount();
      return result(q, rows.map(markView), total);
    });
  }

  createMark(studentId: string, enrollmentId: string, dto: CreateMarkDto) {
    return write(this.db, async (m) => {
      const state = await this.delivery.load(
        m,
        studentId,
        enrollmentId,
        'personal',
      );
      const fields = await this.newTarget(m, state, dto);
      if (dto.color && fields.start === null)
        fail(400, 'HIGHLIGHT_REQUIRES_SELECTION');
      const row = m.create(PersonalMark, {
        ...fields,
        enrollmentId,
        color: dto.color ?? null,
        note: dto.note ?? null,
      });
      return markView(await m.save(row));
    });
  }

  private async ownMark(
    m: EntityManager,
    studentId: string,
    enrollmentId: string,
    id: string,
  ) {
    const state = await this.delivery.load(
      m,
      studentId,
      enrollmentId,
      'personal',
    );
    const row =
      (await m.findOne(PersonalMark, {
        where: {
          id,
          enrollmentId,
          publication: { offeringId: state.offering.id },
        },
        relations: { publication: { revision: true } },
      })) ?? fail(404, 'MARK_NOT_FOUND');
    state.resolve(row.lessonId);
    return row;
  }

  editMark(
    studentId: string,
    enrollmentId: string,
    id: string,
    dto: EditMarkDto,
  ) {
    return write(this.db, async (m) => {
      const row = await this.ownMark(m, studentId, enrollmentId, id);
      if (dto.color && row.start === null)
        fail(400, 'HIGHLIGHT_REQUIRES_SELECTION');
      if (dto.color !== undefined) row.color = dto.color;
      if (dto.note !== undefined) row.note = dto.note;
      return markView(await m.save(row));
    });
  }

  removeMark(studentId: string, enrollmentId: string, id: string) {
    return write(this.db, async (m) => {
      const row = await this.ownMark(m, studentId, enrollmentId, id);
      await m.delete(PersonalMark, { id: row.id });
      return { id: row.id };
    });
  }

  original(
    studentId: string,
    enrollmentId: string,
    lessonId: string,
    publicationId: string,
  ) {
    return this.db.transaction('REPEATABLE READ', async (m) => {
      const state = await this.delivery.load(m, studentId, enrollmentId);
      const { lesson, publication } = state.resolve(lessonId);
      if (publication.id === publicationId.toLowerCase())
        return this.delivery.snapshot(
          m,
          publication,
          lesson.id,
          lesson.completed,
          state.window.readOnly,
          state.offering.courseId,
        );
      const where = { enrollmentId, lessonId, publicationId };
      const referenced =
        (await m.existsBy(PersonalMark, where)) ||
        (await this.visibleThreads(m, state, enrollmentId, studentId)
          .andWhere(
            't.lessonId = :lessonId AND t.publicationId = :publicationId',
            { lessonId, publicationId },
          )
          .getExists());
      if (!referenced) fail(404, 'CONTENT_NOT_FOUND');
      const original =
        (await m.findOne(SectionPublication, {
          where: {
            id: publicationId,
            offeringId: state.offering.id,
            createdAt: LessThanOrEqual(state.window.at),
            revision: { sectionId: publication.revision.sectionId },
          },
          relations: { revision: true },
        })) ?? fail(404, 'CONTENT_NOT_FOUND');
      return this.delivery.snapshot(
        m,
        original,
        lesson.id,
        lesson.completed,
        true,
        state.offering.courseId,
      );
    });
  }

  createThread(studentId: string, enrollmentId: string, dto: CreateThreadDto) {
    return write(this.db, async (m) => {
      const state = await this.delivery.load(
        m,
        studentId,
        enrollmentId,
        'academic',
      );
      const fields = await this.newTarget(m, state, dto);
      this.checkDiscussion(state.offering.discussionsEnabled, dto.kind);
      const row = await m.save(
        m.create(LessonThread, {
          ...fields,
          enrollmentId,
          kind: dto.kind,
          text: dto.text,
          createdAt: new Date(),
        }),
      );
      return {
        ...target(row),
        text: row.text,
        kind: row.kind,
        authorId: studentId,
      };
    });
  }

  private checkDiscussion(enabled: boolean, kind: ThreadKind) {
    if (kind === ThreadKind.Discussion && !enabled)
      fail(409, 'DISCUSSIONS_DISABLED');
  }

  private threads(m: EntityManager, offeringId: string, q?: AnnotationQuery) {
    const query = m
      .createQueryBuilder(LessonThread, 't')
      .innerJoinAndSelect('t.publication', 'p')
      .innerJoin('p.revision', 'revision')
      .addSelect(['revision.id', 'revision.sectionId'])
      .innerJoinAndSelect('t.enrollment', 'e')
      .where(
        'p.offeringId = :offeringId AND e.courseOfferingId = :offeringId',
        { offeringId },
      );
    if (q?.lessonId)
      query.andWhere('t.lessonId = :lessonId', { lessonId: q.lessonId });
    return query;
  }

  private visibleThreads(
    m: EntityManager,
    state: State,
    enrollmentId: string,
    studentId: string,
    q?: AnnotationQuery,
  ) {
    if (q?.lessonId) state.resolve(q.lessonId);
    const { lessonIds, revisionIds } = available(state);
    const query = this.threads(m, state.offering.id, q);
    if (!lessonIds.length) return query.andWhere('FALSE');
    // Peers can discover discussions on the current revision. Authors and
    // participants keep their old threads while the lesson remains accessible.
    return query
      .andWhere('t.lessonId IN (:...lessonIds)', { lessonIds })
      .andWhere('t.createdAt <= :at AND p.createdAt <= :at', {
        at: state.window.at,
      })
      .andWhere(
        `(t.enrollmentId = :enrollmentId OR (t.kind = :discussion AND
      (p.revisionId IN (:...revisionIds) OR EXISTS
       (SELECT 1 FROM thread_replies r WHERE r.thread_id=t.id AND r.author_id=:studentId AND r.created_at <= :at))))`,
        {
          enrollmentId,
          discussion: ThreadKind.Discussion,
          revisionIds,
          studentId,
        },
      );
  }

  private async threadPage(
    query: ReturnType<AnnotationsService['threads']>,
    q: AnnotationQuery,
    discussionsEnabled: boolean,
  ) {
    const { skip, take } = pagination(q);
    const [rows, total] = await query
      .orderBy('t.createdAt', 'DESC')
      .addOrderBy('t.id', 'DESC')
      .skip(skip)
      .take(take)
      .getManyAndCount();
    return { ...result(q, rows.map(threadView), total), discussionsEnabled };
  }

  studentThreads(studentId: string, enrollmentId: string, q: AnnotationQuery) {
    return this.db.transaction('REPEATABLE READ', async (m) => {
      const state = await this.delivery.load(m, studentId, enrollmentId);
      return this.threadPage(
        this.visibleThreads(m, state, enrollmentId, studentId, q),
        q,
        state.offering.discussionsEnabled,
      );
    });
  }

  private async replies(
    m: EntityManager,
    thread: LessonThread | null,
    q: PageQuery,
    at?: Date,
  ) {
    if (!thread) fail(404, 'THREAD_NOT_FOUND');
    const [rows, total] = await m.findAndCount(ThreadReply, {
      where: {
        threadId: thread.id,
        ...(at ? { createdAt: LessThanOrEqual(at) } : {}),
      },
      order: { createdAt: 'ASC', id: 'ASC' },
      ...pagination(q),
    });
    return result(q, rows, total);
  }

  studentReplies(
    studentId: string,
    enrollmentId: string,
    threadId: string,
    q: PageQuery,
  ) {
    return this.db.transaction('REPEATABLE READ', async (m) => {
      const state = await this.delivery.load(m, studentId, enrollmentId);
      const thread = await this.visibleThreads(
        m,
        state,
        enrollmentId,
        studentId,
      )
        .andWhere('t.id = :threadId', { threadId })
        .getOne();
      return this.replies(m, thread, q, state.window.at);
    });
  }

  private reply(
    m: EntityManager,
    thread: LessonThread | null,
    enabled: boolean,
    authorId: string,
    dto: ReplyDto,
  ) {
    if (!thread) fail(404, 'THREAD_NOT_FOUND');
    this.checkDiscussion(enabled, thread.kind);
    return m.save(
      m.create(ThreadReply, {
        threadId: thread.id,
        authorId,
        text: dto.text,
        createdAt: new Date(),
      }),
    );
  }

  studentReply(
    studentId: string,
    enrollmentId: string,
    threadId: string,
    dto: ReplyDto,
  ) {
    return write(this.db, async (m) => {
      const state = await this.delivery.load(
        m,
        studentId,
        enrollmentId,
        'academic',
      );
      const thread = await this.visibleThreads(
        m,
        state,
        enrollmentId,
        studentId,
      )
        .andWhere('t.id = :threadId', { threadId })
        .getOne();
      return this.reply(
        m,
        thread,
        state.offering.discussionsEnabled,
        studentId,
        dto,
      );
    });
  }

  private async owner(
    m: EntityManager,
    user: AuthenticatedUser,
    courseId: string,
    offeringId: string,
    writing = false,
  ) {
    const { course, offering } = await loadOfferingForManage(
      m,
      user,
      this.policy,
      courseId,
      offeringId,
      writing,
    );
    if (course.ownerId !== user.id) fail(404, 'COURSE_NOT_FOUND');
    if (writing) {
      await lockOpenPeriod(m, offering.academicTermId);
      if (
        course.status === CourseStatus.ARCHIVED ||
        offering.status === CourseOfferingStatus.ARCHIVED
      )
        fail(409, 'CONTENT_READ_ONLY');
    }
    return offering;
  }

  settings(
    user: AuthenticatedUser,
    courseId: string,
    offeringId: string,
    dto?: DiscussionSettings,
  ) {
    return write(this.db, async (m) => {
      const offering = await this.owner(m, user, courseId, offeringId, !!dto);
      if (dto) {
        offering.discussionsEnabled = dto.discussionsEnabled;
        await m.save(offering);
      }
      return { discussionsEnabled: offering.discussionsEnabled };
    });
  }

  teacherThreads(
    user: AuthenticatedUser,
    courseId: string,
    offeringId: string,
    q: AnnotationQuery,
  ) {
    return this.db.transaction('REPEATABLE READ', async (m) => {
      const offering = await this.owner(m, user, courseId, offeringId);
      return this.threadPage(
        this.threads(m, offeringId, q),
        q,
        offering.discussionsEnabled,
      );
    });
  }

  teacherReplies(
    user: AuthenticatedUser,
    courseId: string,
    offeringId: string,
    threadId: string,
    q: PageQuery,
  ) {
    return this.db.transaction('REPEATABLE READ', async (m) => {
      await this.owner(m, user, courseId, offeringId);
      const thread = await this.threads(m, offeringId)
        .andWhere('t.id = :threadId', { threadId })
        .getOne();
      return this.replies(m, thread, q);
    });
  }

  teacherReply(
    user: AuthenticatedUser,
    courseId: string,
    offeringId: string,
    threadId: string,
    dto: ReplyDto,
  ) {
    return write(this.db, async (m) => {
      const offering = await this.owner(m, user, courseId, offeringId, true);
      if (offering.status !== CourseOfferingStatus.ACTIVE)
        fail(409, 'CONTENT_READ_ONLY');
      const thread = await this.threads(m, offeringId)
        .andWhere('t.id = :threadId', { threadId })
        .getOne();
      if (
        thread?.kind === ThreadKind.Question &&
        thread.enrollment.status !== CourseEnrollmentStatus.ACTIVE
      )
        fail(409, 'CONTENT_READ_ONLY');
      return this.reply(m, thread, offering.discussionsEnabled, user.id, dto);
    });
  }
}
