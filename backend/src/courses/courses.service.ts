import { ConflictException, Injectable } from '@nestjs/common';
import { DataSource, EntityManager, In } from 'typeorm';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { fail, write } from '../common/domain';
import { pagination, result } from '../common/page.dto';
import { TeacherProfile } from '../users/entities';
import {
  Course,
  CourseOffering,
  CourseEnrollment,
  CourseOfferingStatus,
  CourseStatus,
  Subject,
} from './courses.entity';
import { CourseAccessPolicy, loadCourseForManage } from './courses.access';
import { canTransition, courseTransitions } from './courses.rules';
import {
  CoursesQueryDto,
  CreateCourseDto,
  UpdateCourseDto,
} from './courses.dto';
import { CoursesPage, CourseView } from './courses.response';

export function courseView(course: Course): CourseView {
  return {
    id: course.id,
    subjectId: course.subjectId,
    ownerId: course.ownerId,
    createdById: course.createdById,
    title: course.title,
    description: course.description,
    coverId: course.coverId,
    color: course.color,
    status: course.status,
    archivedAt: course.archivedAt,
    subject: {
      id: course.subject.id,
      name: course.subject.name,
      code: course.subject.code,
    },
    createdAt: course.createdAt,
    updatedAt: course.updatedAt,
  };
}

@Injectable()
export class CoursesService {
  constructor(
    private readonly db: DataSource,
    private readonly policy: CourseAccessPolicy,
  ) {}

  private async byId(m: EntityManager, id: string, lock = false) {
    const course = await m.findOne(Course, {
      where: { id },
      relations: lock ? {} : { subject: true },
      lock: lock ? { mode: 'pessimistic_write' } : undefined,
    });
    if (!course) fail(404, 'COURSE_NOT_FOUND');
    if (lock) {
      const subject = await m.findOneBy(Subject, { id: course.subjectId });
      if (!subject) fail(404, 'SUBJECT_NOT_FOUND');
      course.subject = subject;
    }
    return course;
  }

  async list(
    user: AuthenticatedUser,
    q: CoursesQueryDto,
  ): Promise<CoursesPage> {
    const builder = this.db.manager
      .getRepository(Course)
      .createQueryBuilder('course')
      .innerJoinAndSelect('course.subject', 'subject')
      .leftJoin('course.owner', 'owner')
      .addSelect([
        'owner.id',
        'owner.firstName',
        'owner.lastName',
        'owner.middleName',
      ]);
    if (!this.policy.isAdmin(user))
      builder.andWhere('course.ownerId = :ownerId', { ownerId: user.id });
    else if (q.ownerId)
      builder.andWhere('course.ownerId = :ownerId', { ownerId: q.ownerId });
    if (q.status)
      builder.andWhere('course.status = :status', { status: q.status });
    if (q.subjectId)
      builder.andWhere('course.subjectId = :subjectId', {
        subjectId: q.subjectId,
      });
    if (q.search)
      builder.andWhere(
        '(course.title ILIKE :search OR course.description ILIKE :search OR subject.name ILIKE :search OR subject.code ILIKE :search)',
        { search: '%' + q.search + '%' },
      );
    const { skip, take } = pagination(q);
    const [rows, total] = await builder
      .orderBy('course.title', 'ASC')
      .addOrderBy('course.id', 'ASC')
      .skip(skip)
      .take(take)
      .getManyAndCount();
    const summaries = rows.length
      ? await this.db.manager
          .createQueryBuilder(CourseOffering, 'o')
          .innerJoin('o.academicTerm', 'term')
          .leftJoin(
            CourseEnrollment,
            'e',
            "e.courseOfferingId = o.id AND e.status = 'ACTIVE'",
          )
          .select('o.courseId', 'courseId')
          .addSelect('o.id', 'id')
          .addSelect('COALESCE(o.title, o.code, term.name)', 'name')
          .addSelect('COUNT(e.id)::int', 'students')
          .where('o.courseId IN (:...ids)', { ids: rows.map((c) => c.id) })
          .andWhere("o.status = 'ACTIVE'")
          .groupBy('o.id')
          .addGroupBy('term.id')
          .orderBy('term.startDate', 'ASC')
          .addOrderBy('o.id', 'ASC')
          .getRawMany<{
            courseId: string;
            id: string;
            name: string;
            students: number;
          }>()
      : [];
    return result(
      q,
      rows.map((c) => ({
        ...courseView(c),
        ownerName: c.owner
          ? [c.owner.lastName, c.owner.firstName, c.owner.middleName]
              .filter(Boolean)
              .join(' ')
          : '—',
        openOfferings: summaries
          .filter((s) => s.courseId === c.id)
          .map(({ id, name, students }) => ({ id, name, students })),
      })),
      total,
    );
  }

  async detail(user: AuthenticatedUser, id: string): Promise<CourseView> {
    const m = this.db.manager;
    const course = await this.byId(m, id);
    this.policy.assertCanManageCourse(user, course);
    return courseView(course);
  }

  create(user: AuthenticatedUser, dto: CreateCourseDto): Promise<CourseView> {
    this.policy.assertCanCreateCourse(user);
    return write(this.db, async (m) => {
      if (!(await m.existsBy(TeacherProfile, { userId: user.id })))
        fail(403, 'TEACHER_PROFILE_REQUIRED');
      const subject = await m.findOneBy(Subject, { id: dto.subjectId });
      if (!subject) fail(404, 'SUBJECT_NOT_FOUND');
      const course = await m.save(
        m.create(Course, {
          subjectId: subject.id,
          ownerId: user.id,
          createdById: user.id,
          title: dto.title,
          description: dto.description ?? null,
          coverId: dto.coverId ?? null,
          color: dto.color ?? null,
          status: CourseStatus.DRAFT,
          archivedAt: null,
        }),
      );
      course.subject = subject;
      return courseView(course);
    });
  }

  update(
    user: AuthenticatedUser,
    id: string,
    dto: UpdateCourseDto,
  ): Promise<CourseView> {
    return write(this.db, async (m) => {
      const course = await this.byId(m, id, true);
      this.policy.assertCanManageCourse(user, course);
      if (course.status === CourseStatus.ARCHIVED) fail(409, 'COURSE_ARCHIVED');
      if (dto.subjectId !== undefined && dto.subjectId !== course.subjectId) {
        if (await m.existsBy(CourseOffering, { courseId: id }))
          fail(409, 'COURSE_SUBJECT_LOCKED');
        const subject = await m.findOneBy(Subject, { id: dto.subjectId });
        if (!subject) fail(404, 'SUBJECT_NOT_FOUND');
        course.subject = subject;
      }
      m.merge<Course>(Course, course, dto);
      return courseView(await m.save(course));
    });
  }

  transition(
    user: AuthenticatedUser,
    id: string,
    target: CourseStatus.ACTIVE | CourseStatus.ARCHIVED | CourseStatus.DRAFT,
  ): Promise<CourseView> {
    return write(this.db, async (m) => {
      const course = await this.byId(m, id, true);
      this.policy.assertCanManageCourse(user, course);
      if (course.status === target) return courseView(course);
      if (!canTransition(courseTransitions, course.status, target))
        fail(409, 'INVALID_COURSE_STATUS_TRANSITION');
      if (target === CourseStatus.ARCHIVED) {
        const rows = await m.find(CourseOffering, {
          where: {
            courseId: id,
            status: In([
              CourseOfferingStatus.DRAFT,
              CourseOfferingStatus.ACTIVE,
            ]),
          },
          select: { id: true, status: true, title: true, code: true },
          order: { id: 'ASC' },
        });
        if (rows.length) {
          const blockingOfferings = rows.map((row) => ({
            id: row.id,
            courseId: id,
            title: row.title,
            code: row.code,
            status: row.status,
          }));
          throw new ConflictException({
            statusCode: 409,
            code: 'COURSE_HAS_OFFERINGS',
            message: 'course has offerings',
            blockingOfferings,
          });
        }
        course.archivedAt = new Date();
      } else if (target === CourseStatus.DRAFT) {
        course.archivedAt = null;
      }
      course.status = target;
      return courseView(await m.save(course));
    });
  }

  // Kept for callers that already resolved access via the shared helper.
  async requireManageCourse(
    m: EntityManager,
    user: AuthenticatedUser,
    id: string,
    lock = false,
  ) {
    return loadCourseForManage(m, user, this.policy, id, lock);
  }
}
