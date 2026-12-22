import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { RoleCode } from '../users/constants/role-code.enum';
import { fail } from '../common/domain';
import { AcademicYearStatus } from '../academic/academic.entity';
import { AcademicTerm } from '../academic/academic.entity';
import { lockedYear } from '../academic/locked-year';
import { Group } from '../groups/groups.entity';
import { Course, CourseOffering } from './courses.entity';

@Injectable()
export class CourseAccessPolicy {
  hasRole(user: AuthenticatedUser, role: RoleCode): boolean {
    return user.roles.includes(role);
  }

  isAdmin(user: AuthenticatedUser): boolean {
    return this.hasRole(user, RoleCode.ADMIN);
  }

  assertCanCreateCourse(user: AuthenticatedUser): void {
    if (!this.hasRole(user, RoleCode.TEACHER))
      fail(403, 'TEACHER_ROLE_REQUIRED');
  }

  assertCanManageCourse(user: AuthenticatedUser, course: Course): void {
    if (this.isAdmin(user)) return;
    if (this.hasRole(user, RoleCode.TEACHER) && course.ownerId === user.id)
      return;
    fail(404, 'COURSE_NOT_FOUND');
  }

  assertCanAssignGroup(
    user: AuthenticatedUser,
    course: Course,
    group: Group,
  ): void {
    if (this.isAdmin(user)) return;
    if (
      this.hasRole(user, RoleCode.TEACHER) &&
      course.ownerId === user.id &&
      group.ownerTeacherId === user.id
    )
      return;
    fail(404, 'GROUP_NOT_FOUND');
  }
}

export async function loadCourseForManage(
  m: EntityManager,
  user: AuthenticatedUser,
  policy: CourseAccessPolicy,
  id: string,
  lock = false,
): Promise<Course> {
  const course = await m.findOne(Course, {
    where: { id },
    lock: lock ? { mode: 'pessimistic_write' } : undefined,
  });
  if (!course) fail(404, 'COURSE_NOT_FOUND');
  policy.assertCanManageCourse(user, course);
  return course;
}

export async function loadOfferingForManage(
  m: EntityManager,
  user: AuthenticatedUser,
  policy: CourseAccessPolicy,
  courseId: string,
  offeringId: string,
  lock = false,
): Promise<{ course: Course; offering: CourseOffering }> {
  const course = await loadCourseForManage(m, user, policy, courseId, lock);
  const offering = await m.findOne(CourseOffering, {
    where: { id: offeringId, courseId },
    lock: lock ? { mode: 'pessimistic_write' } : undefined,
  });
  if (!offering) fail(404, 'COURSE_OFFERING_NOT_FOUND');
  return { course, offering };
}

export async function lockOpenPeriod(
  m: EntityManager,
  termId: string,
): Promise<{ term: AcademicTerm; yearId: string }> {
  const ref =
    (await m.findOneBy(AcademicTerm, { id: termId })) ??
    fail(404, 'ACADEMIC_TERM_NOT_FOUND');
  const year = await lockedYear(m, ref.academicYearId, 'pessimistic_read');
  const term = await m.findOne(AcademicTerm, {
    where: { id: termId },
    lock: { mode: 'pessimistic_read' },
  });
  if (!term) fail(404, 'ACADEMIC_TERM_NOT_FOUND');
  if (year.status === AcademicYearStatus.CLOSED)
    fail(409, 'ACADEMIC_YEAR_CLOSED');
  if (term.closedAt) fail(409, 'ACADEMIC_TERM_CLOSED');
  return { term, yearId: year.id };
}
