import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { DataSource, EntityManager } from 'typeorm';
import type { AuthenticatedUser } from '../../auth/interfaces/authenticated-user.interface';
import { fail, write } from '../../common/domain';
import { pagination, result, PageQuery } from '../../common/page.dto';
import {
  CourseAccessPolicy,
  loadCourseForManage,
  loadOfferingForManage,
  lockOpenPeriod,
} from '../../courses/courses.access';
import {
  CourseStatus,
  CourseOfferingStatus,
} from '../../courses/courses.entity';
import { DeliveryService } from '../delivery.service';
import { FileStore } from './file-store';
import {
  CourseResource,
  LibraryFile,
  FileVersion,
  ResourcePublication,
} from './files.entity';
import { fileView } from './lesson-files';
import type { PublishResourceDto } from './files.dto';

@Injectable()
export class FilesService {
  constructor(
    private readonly db: DataSource,
    private readonly store: FileStore,
    private readonly policy: CourseAccessPolicy,
    private readonly delivery: DeliveryService,
  ) {}

  async upload(ownerId: string, req: Request, name: string, fileId?: string) {
    if (
      fileId &&
      !(await this.db.manager.existsBy(LibraryFile, { id: fileId, ownerId }))
    )
      fail(404, 'FILE_NOT_FOUND');
    return this.store.receive(req, name, (info) =>
      write(this.db, async (m) => {
        const file = fileId
          ? await m.findOne(LibraryFile, {
              where: { id: fileId, ownerId },
              lock: { mode: 'pessimistic_write' },
            })
          : await m.save(LibraryFile, { ownerId });
        if (!file) fail(404, 'FILE_NOT_FOUND');
        const latest = await m.findOne(FileVersion, {
          where: { fileId: file.id },
          order: { version: 'DESC' },
        });
        const version = m.create(FileVersion, {
          ...info,
          fileId: file.id,
          version: (latest?.version ?? 0) + 1,
        });
        await m.insert(FileVersion, version);
        return fileView(version);
      }),
    );
  }

  async personal(ownerId: string, q: PageQuery) {
    const [rows, total] = await this.db.manager.findAndCount(FileVersion, {
      where: { file: { ownerId } },
      order: { createdAt: 'DESC', id: 'DESC' },
      ...pagination(q),
    });
    return result(q, rows.map(fileView), total);
  }

  async ownVersion(ownerId: string, id: string) {
    return (
      (await this.db.manager.findOneBy(FileVersion, {
        id,
        file: { ownerId },
      })) ?? fail(404, 'FILE_NOT_FOUND')
    );
  }

  async course(user: AuthenticatedUser, courseId: string, q: PageQuery) {
    await loadCourseForManage(this.db.manager, user, this.policy, courseId);
    const [rows, total] = await this.db.manager.findAndCount(CourseResource, {
      where: { courseId },
      relations: { version: true },
      order: { createdAt: 'DESC', id: 'DESC' },
      ...pagination(q),
    });
    return result(
      q,
      rows.map((r) => fileView(r.version)),
      total,
    );
  }

  async courseVersion(
    user: AuthenticatedUser,
    courseId: string,
    versionId: string,
  ) {
    await loadCourseForManage(this.db.manager, user, this.policy, courseId);
    const link = await this.db.manager.findOne(CourseResource, {
      where: { courseId, versionId },
      relations: { version: true },
    });
    return link?.version ?? fail(404, 'COURSE_FILE_NOT_FOUND');
  }

  link(user: AuthenticatedUser, courseId: string, versionId: string) {
    return write(this.db, async (m) => {
      const course = await loadCourseForManage(
        m,
        user,
        this.policy,
        courseId,
        true,
      );
      if (course.status === CourseStatus.ARCHIVED) fail(409, 'COURSE_ARCHIVED');
      const version =
        (await m.findOneBy(FileVersion, {
          id: versionId,
          file: { ownerId: user.id },
        })) ?? fail(404, 'FILE_NOT_FOUND');
      if (!(await m.existsBy(CourseResource, { courseId, versionId })))
        await m.insert(CourseResource, { courseId, versionId });
      return fileView(version);
    });
  }

  publish(
    user: AuthenticatedUser,
    courseId: string,
    offeringId: string,
    dto: PublishResourceDto,
  ) {
    return write(this.db, async (m) => {
      const { course, offering } = await loadOfferingForManage(
        m,
        user,
        this.policy,
        courseId,
        offeringId,
        true,
      );
      await lockOpenPeriod(m, offering.academicTermId);
      if (course.status === CourseStatus.ARCHIVED) fail(409, 'COURSE_ARCHIVED');
      if (offering.status === CourseOfferingStatus.ARCHIVED)
        fail(409, 'COURSE_OFFERING_ARCHIVED');
      const resource =
        (await m.findOneBy(CourseResource, {
          courseId,
          versionId: dto.versionId,
        })) ?? fail(404, 'COURSE_FILE_NOT_FOUND');
      await m.insert(ResourcePublication, {
        resourceId: resource.id,
        offeringId,
        publisherId: user.id,
        visible: dto.visible,
        createdAt: new Date(),
      });
      return { versionId: resource.versionId, visible: dto.visible };
    });
  }

  private async published(
    m: EntityManager,
    courseId: string,
    offeringId: string,
    at?: Date,
    versionId?: string,
  ) {
    const query = m
      .createQueryBuilder(ResourcePublication, 'p')
      .innerJoinAndSelect('p.resource', 'r')
      .innerJoinAndSelect('r.version', 'v')
      .where('p.offeringId = :offeringId AND r.courseId = :courseId', {
        offeringId,
        courseId,
      })
      .distinctOn(['p.resourceId'])
      .orderBy('p.resourceId')
      .addOrderBy('p.sequence', 'DESC');
    if (at) query.andWhere('p.createdAt <= :at', { at });
    if (versionId) query.andWhere('r.versionId = :versionId', { versionId });
    const rows = await query.getMany();
    return rows.filter((r) => r.visible).map((r) => r.resource.version);
  }

  async offering(
    user: AuthenticatedUser,
    courseId: string,
    offeringId: string,
  ) {
    await loadOfferingForManage(
      this.db.manager,
      user,
      this.policy,
      courseId,
      offeringId,
    );
    return (await this.published(this.db.manager, courseId, offeringId)).map(
      fileView,
    );
  }

  studentLibrary(studentId: string, enrollmentId: string, versionId?: string) {
    return this.db.transaction('REPEATABLE READ', async (m) => {
      const { offering, window } = await this.delivery.access(
        m,
        studentId,
        enrollmentId,
      );
      return (
        await this.published(
          m,
          offering.courseId,
          offering.id,
          window.at,
          versionId,
        )
      ).map(fileView);
    });
  }

  async studentVersion(
    studentId: string,
    enrollmentId: string,
    versionId: string,
    lessonId?: string,
  ) {
    const files = lessonId
      ? (await this.delivery.lesson(studentId, enrollmentId, lessonId)).files
      : await this.studentLibrary(studentId, enrollmentId, versionId);
    return (
      files.find((v) => v.id === versionId.toLowerCase()) ??
      fail(404, 'FILE_NOT_FOUND')
    );
  }
}
