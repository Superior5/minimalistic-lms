import { HttpException } from '@nestjs/common';
import { CourseAccessPolicy } from './courses.access';
import {
  AssessmentType,
  CourseEnrollmentStatus,
  CourseOfferingStatus,
  CourseStatus,
} from './courses.entity';
import {
  canTransition,
  courseTransitions,
  enrollmentTransitions,
  normalizeOptionalCode,
  normalizeOptionalText,
  offeringTransitions,
  EnrollmentSyncAction,
} from './courses.rules';
import { CreateCourseOfferingDto } from './courses.dto';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { RoleCode } from '../users/constants/role-code.enum';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { Course } from './courses.entity';
import { Group } from '../groups/groups.entity';

function user(roles: RoleCode[], id = 'teacher-1'): AuthenticatedUser {
  return {
    id,
    email: 'user@example.test',
    firstName: 'Test',
    lastName: 'User',
    middleName: null,
    isActive: true,
    mustChangePassword: false,
    roles,
  };
}
function failure(fn: () => void) {
  try {
    fn();
  } catch (error) {
    return error as HttpException;
  }
  throw new Error('Expected failure');
}

describe('Stage 4 rules', () => {
  it('normalizes optional codes and text', () => {
    expect(normalizeOptionalCode('  и\u0306-42 ')).toBe('Й-42');
    expect(normalizeOptionalCode('   ')).toBeNull();
    expect(normalizeOptionalCode(null)).toBeNull();
    expect(normalizeOptionalText('  text ')).toBe('text');
    expect(normalizeOptionalText('   ')).toBeNull();
  });

  it('enforces the accepted status transition graphs', () => {
    expect(
      canTransition(courseTransitions, CourseStatus.DRAFT, CourseStatus.ACTIVE),
    ).toBe(true);
    expect(
      canTransition(courseTransitions, CourseStatus.ACTIVE, CourseStatus.DRAFT),
    ).toBe(false);
    expect(
      canTransition(
        courseTransitions,
        CourseStatus.ARCHIVED,
        CourseStatus.DRAFT,
      ),
    ).toBe(true);

    expect(
      canTransition(
        offeringTransitions,
        CourseOfferingStatus.ACTIVE,
        CourseOfferingStatus.COMPLETED,
      ),
    ).toBe(true);
    expect(
      canTransition(
        offeringTransitions,
        CourseOfferingStatus.ACTIVE,
        CourseOfferingStatus.ARCHIVED,
      ),
    ).toBe(false);
    expect(
      canTransition(
        offeringTransitions,
        CourseOfferingStatus.COMPLETED,
        CourseOfferingStatus.ACTIVE,
      ),
    ).toBe(true);
    expect(
      canTransition(
        offeringTransitions,
        CourseOfferingStatus.ARCHIVED,
        CourseOfferingStatus.ACTIVE,
      ),
    ).toBe(false);

    expect(
      canTransition(
        enrollmentTransitions,
        CourseEnrollmentStatus.ACTIVE,
        CourseEnrollmentStatus.WITHDRAWN,
      ),
    ).toBe(true);
    expect(
      canTransition(
        enrollmentTransitions,
        CourseEnrollmentStatus.WITHDRAWN,
        CourseEnrollmentStatus.ACTIVE,
      ),
    ).toBe(true);
    expect(
      canTransition(
        enrollmentTransitions,
        CourseEnrollmentStatus.COMPLETED,
        CourseEnrollmentStatus.TRANSFERRED,
      ),
    ).toBe(false);
  });

  it('validates offering numeric fields and assessment type uniqueness', () => {
    const valid = plainToInstance(CreateCourseOfferingDto, {
      academicTermId: '11111111-1111-4111-8111-111111111111',
      academicHours: 72,
      credits: 2.5,
      assessmentTypes: [AssessmentType.EXAM, AssessmentType.COURSE_WORK],
    });
    expect(validateSync(valid)).toHaveLength(0);

    expect(
      validateSync(
        plainToInstance(CreateCourseOfferingDto, {
          academicTermId: '11111111-1111-4111-8111-111111111111',
          assessmentTypes: [AssessmentType.EXAM, AssessmentType.EXAM],
        }),
      ),
    ).not.toHaveLength(0);
    for (const input of [
      { academicHours: 0 },
      { academicHours: 5001 },
      { credits: 0 },
      { credits: 100.01 },
      { credits: 1.234 },
      { assessmentTypes: ['UNKNOWN'] },
    ])
      expect(
        validateSync(
          plainToInstance(CreateCourseOfferingDto, {
            academicTermId: '11111111-1111-4111-8111-111111111111',
            ...input,
          }),
        ),
      ).not.toHaveLength(0);
    expect(
      validateSync(
        plainToInstance(CreateCourseOfferingDto, {
          academicTermId: '11111111-1111-4111-8111-111111111111',
          academicHours: null,
          credits: null,
          assessmentTypes: [],
        }),
      ),
    ).toHaveLength(0);
    expect(EnrollmentSyncAction.NONE).toBe('NONE');
  });
});

describe('CourseAccessPolicy', () => {
  const policy = new CourseAccessPolicy();
  const course = Object.assign(new Course(), {
    id: 'course-1',
    ownerId: 'teacher-1',
  });
  const group = Object.assign(new Group(), {
    id: 'group-1',
    ownerTeacherId: 'teacher-1',
  });

  it('requires TEACHER to create a course even for ADMIN', () => {
    expect(
      failure(() =>
        policy.assertCanCreateCourse(user([RoleCode.ADMIN])),
      ).getResponse(),
    ).toMatchObject({ code: 'TEACHER_ROLE_REQUIRED' });
    expect(() =>
      policy.assertCanCreateCourse(user([RoleCode.ADMIN, RoleCode.TEACHER])),
    ).not.toThrow();
  });

  it('limits teachers to owned courses and groups while ADMIN overrides', () => {
    expect(() =>
      policy.assertCanManageCourse(user([RoleCode.TEACHER]), course),
    ).not.toThrow();
    expect(
      failure(() =>
        policy.assertCanManageCourse(
          user([RoleCode.TEACHER], 'teacher-2'),
          course,
        ),
      ).getResponse(),
    ).toMatchObject({ code: 'COURSE_NOT_FOUND' });
    expect(() =>
      policy.assertCanManageCourse(user([RoleCode.ADMIN], 'admin-1'), course),
    ).not.toThrow();

    expect(() =>
      policy.assertCanAssignGroup(user([RoleCode.TEACHER]), course, group),
    ).not.toThrow();
    expect(
      failure(() =>
        policy.assertCanAssignGroup(
          user([RoleCode.TEACHER], 'teacher-2'),
          { ...course, ownerId: 'teacher-2' },
          group,
        ),
      ).getResponse(),
    ).toMatchObject({ code: 'GROUP_NOT_FOUND' });
    expect(() =>
      policy.assertCanAssignGroup(
        user([RoleCode.ADMIN], 'admin-1'),
        course,
        group,
      ),
    ).not.toThrow();
  });
});
