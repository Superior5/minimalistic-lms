import {
  CourseEnrollmentStatus as Enrollment,
  CourseOfferingStatus as Offering,
} from '../courses/courses.entity';
import { CourseSectionRevision, SectionPublication } from './content.entity';
import { accessWindow, buildOutline } from './delivery.rules';

const start = new Date('2026-01-01T00:00:00Z');
const end = new Date('2026-02-01T00:00:00Z');
const now = new Date('2026-03-01T00:00:00Z');
const active = { status: Enrollment.ACTIVE, statusChangedAt: start };
const live = {
  status: Offering.ACTIVE,
  deliveryStartedAt: start,
  deliveryEndedAt: null,
  archiveEndsWithOffering: false,
  archiveUntil: null,
};
const closed = { ...live, status: Offering.ARCHIVED, deliveryEndedAt: end };

describe('delivery access', () => {
  it('excludes draft archives and ended memberships without material access', () => {
    for (const status of [Enrollment.TRANSFERRED, Enrollment.WITHDRAWN]) {
      expect(accessWindow({ ...active, status }, live, now)).toBeNull();
    }
    expect(
      accessWindow(active, { ...closed, deliveryStartedAt: null }, now),
    ).toBeNull();
    expect(
      accessWindow(active, { ...live, status: Offering.DRAFT }, now),
    ).toBeNull();
  });
  it('freezes at the earlier end, including active enrollments in a finished offering', () => {
    expect(accessWindow(active, closed, now)).toEqual({
      readOnly: true,
      at: end,
    });
    expect(
      accessWindow({ ...active, status: Enrollment.COMPLETED }, closed, now),
    ).toEqual({ readOnly: true, at: start });
    expect(
      accessWindow(active, { ...closed, archiveUntil: now }, now),
    ).toBeNull();
    expect(
      accessWindow(active, { ...closed, archiveEndsWithOffering: true }, now),
    ).toBeNull();
    expect(accessWindow(active, { ...live, archiveUntil: start }, now)).toEqual(
      { readOnly: false, at: now },
    );
  });
});

function section(id: string, releases: SectionPublication['releases'] = null) {
  const revision = Object.assign(new CourseSectionRevision(), {
    sectionId: id,
    lessons: [{ id, title: id }],
  });
  return Object.assign(new SectionPublication(), { revision, releases });
}
describe('published order', () => {
  const publications = [
    section('a'),
    section('hidden', []),
    section('b', [{ lessonId: 'b', opensAt: end.toISOString() }]),
  ];
  const view = (sequential: boolean, at: Date, done: string[]) =>
    buildOutline(
      publications,
      { numbering: false, sequential },
      { at, readOnly: false },
      new Set(done),
    );
  it('checks both conditions across sections, skipping withdrawn lessons', () => {
    const result = view(true, start, ['hidden']);
    expect(result.progress.lessons).toEqual({
      completed: 0,
      total: 2,
      percent: 0,
    });
    expect(result.sections[1].lessons[0]).toMatchObject({
      requiresLessonId: 'a',
      locked: true,
    });
    expect(view(true, start, ['a']).sections[1].lessons[0].locked).toBe(true);
    expect(view(true, end, []).sections[1].lessons[0].locked).toBe(true);
    expect(view(true, end, ['a']).sections[1].lessons[0].locked).toBe(false);
  });
  it('honors opening time alone in free navigation, including the exact instant', () => {
    expect(view(false, start, []).sections[1].lessons[0].locked).toBe(true);
    expect(view(false, end, []).sections[1].lessons[0].locked).toBe(false);
  });
});
