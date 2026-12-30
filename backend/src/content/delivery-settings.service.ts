import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager, LessThanOrEqual } from 'typeorm';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { fail, write } from '../common/domain';
import {
  CourseAccessPolicy,
  loadCourseForManage,
  loadOfferingForManage,
  lockOpenPeriod,
} from '../courses/courses.access';
import { CourseStatus, CourseOfferingStatus } from '../courses/courses.entity';
import { CourseNavigationVersion } from './content.entity';
import type { NavigationSettings, ArchiveSettings } from './delivery.dto';

export async function navigationAt(
  m: EntityManager,
  courseId: string,
  at?: Date,
): Promise<NavigationSettings> {
  const version = await m.findOne(CourseNavigationVersion, {
    where: { courseId, ...(at ? { createdAt: LessThanOrEqual(at) } : {}) },
    order: { sequence: 'DESC' },
  });
  return {
    sequential: version?.sequential ?? true,
    numbering: version?.numbering ?? false,
  };
}

@Injectable()
export class DeliverySettingsService {
  constructor(
    private readonly db: DataSource,
    private readonly policy: CourseAccessPolicy,
  ) {}
  async navigation(
    user: AuthenticatedUser,
    courseId: string,
    dto?: NavigationSettings,
  ) {
    return write(this.db, async (m) => {
      const course = await loadCourseForManage(
        m,
        user,
        this.policy,
        courseId,
        !!dto,
      );
      const current = await navigationAt(m, courseId);
      if (!dto) return current;
      if (course.status === CourseStatus.ARCHIVED) fail(409, 'COURSE_ARCHIVED');
      if (
        current.numbering !== dto.numbering ||
        current.sequential !== dto.sequential
      ) {
        await m.insert(CourseNavigationVersion, {
          courseId,
          createdAt: new Date(),
          sequential: dto.sequential,
          numbering: dto.numbering,
        });
      }
      return dto;
    });
  }
  async archive(
    user: AuthenticatedUser,
    courseId: string,
    offeringId: string,
    dto?: ArchiveSettings,
  ) {
    return write(this.db, async (m) => {
      const { offering, course } = await loadOfferingForManage(
        m,
        user,
        this.policy,
        courseId,
        offeringId,
        !!dto,
      );
      if (dto) {
        await lockOpenPeriod(m, offering.academicTermId);
        if (course.status === CourseStatus.ARCHIVED)
          fail(409, 'COURSE_ARCHIVED');
        if (offering.status === CourseOfferingStatus.ARCHIVED)
          fail(409, 'COURSE_OFFERING_ARCHIVED');
        if (dto.archiveUntil && !Number.isFinite(Date.parse(dto.archiveUntil)))
          fail(400, 'INVALID_ARCHIVE_DATE');
        offering.archiveUntil = dto.archiveUntil
          ? new Date(dto.archiveUntil)
          : null;
        offering.archiveEndsWithOffering = dto.archiveEndsWithOffering;
        await m.save(offering);
      }
      return {
        archiveUntil: offering.archiveUntil?.toISOString() ?? null,
        archiveEndsWithOffering: offering.archiveEndsWithOffering,
      };
    });
  }
}
