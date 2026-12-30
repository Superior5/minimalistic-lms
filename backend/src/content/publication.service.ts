import { Injectable } from '@nestjs/common';
import { DataSource, In } from 'typeorm';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { fail, write } from '../common/domain';
import {
  CourseAccessPolicy,
  loadCourseForManage,
  lockOpenPeriod,
} from '../courses/courses.access';
import {
  CourseStatus,
  CourseOffering,
  CourseOfferingStatus,
} from '../courses/courses.entity';
import {
  CourseSection,
  CourseSectionRevision,
  SectionPublication,
} from './content.entity';
import { PublicationView, PublishSectionDto } from './content.dto';
import { outline } from './content.service';

function view(
  row: SectionPublication,
  revision: CourseSectionRevision,
): PublicationView {
  return {
    releases: row.releases,
    id: row.id,
    offeringId: row.offeringId,
    publisherId: row.publisherId,
    publishedAt: row.createdAt,
    authorId: revision.authorId,
    section: outline(revision),
  };
}

@Injectable()
export class PublicationService {
  constructor(
    private readonly db: DataSource,
    private readonly policy: CourseAccessPolicy,
  ) {}

  async history(user: AuthenticatedUser, courseId: string, sectionId: string) {
    const m = this.db.manager;
    await loadCourseForManage(m, user, this.policy, courseId);
    if (!(await m.existsBy(CourseSection, { id: sectionId, courseId })))
      fail(404, 'COURSE_SECTION_NOT_FOUND');
    const rows = await m.find(SectionPublication, {
      where: { revision: { sectionId } },
      relations: { revision: true },
      order: { sequence: 'DESC' },
    });
    return rows.map((row) => view(row, row.revision));
  }

  publish(
    user: AuthenticatedUser,
    courseId: string,
    sectionId: string,
    dto: PublishSectionDto,
  ) {
    return write(this.db, async (m) => {
      const course = await loadCourseForManage(
        m,
        user,
        this.policy,
        courseId,
        true,
      );
      if (course.status === CourseStatus.ARCHIVED) fail(409, 'COURSE_ARCHIVED');
      const revision = await m.findOneBy(CourseSectionRevision, {
        id: dto.revisionId,
        sectionId,
        section: { courseId },
      });
      if (!revision) fail(404, 'SECTION_REVISION_NOT_FOUND');
      const lessons = new Set(revision.lessons.map((l) => l.id));
      const releases =
        dto.releases?.map(({ lessonId, opensAt }) => {
          const id = lessonId.toLowerCase();
          if (!lessons.delete(id)) fail(400, 'INVALID_LESSON_RELEASE');
          if (!opensAt) return { lessonId: id };
          if (!Number.isFinite(Date.parse(opensAt)))
            fail(400, 'INVALID_OPENING_DATE');
          return { lessonId: id, opensAt: new Date(opensAt).toISOString() };
        }) ?? null;
      const offerings = await m.find(CourseOffering, {
        where: { courseId, id: In(dto.offeringIds) },
        order: { id: 'ASC' },
        lock: { mode: 'pessimistic_write' },
      });
      if (offerings.length !== dto.offeringIds.length)
        fail(404, 'COURSE_OFFERING_NOT_FOUND');
      for (const termId of [
        ...new Set(offerings.map((o) => o.academicTermId)),
      ].sort()) {
        await lockOpenPeriod(m, termId);
      }
      if (offerings.some((o) => o.status === CourseOfferingStatus.ARCHIVED))
        fail(409, 'COURSE_OFFERING_ARCHIVED');
      const createdAt = new Date();
      const rows = await m.save(
        SectionPublication,
        offerings.map((o) => ({
          offeringId: o.id,
          revisionId: revision.id,
          publisherId: user.id,
          releases,
          createdAt,
        })),
      );
      return rows.map((row) => view(row, revision));
    });
  }
}
