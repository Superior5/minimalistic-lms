import {
  CourseEnrollmentStatus,
  CourseOfferingStatus,
} from '../courses/courses.entity';
import type {
  CourseEnrollment,
  CourseOffering,
} from '../courses/courses.entity';
import type {
  NavigationSettings,
  ReleasedLesson,
  ReleasedSection,
} from './delivery.dto';
import type { SectionPublication } from './content.entity';
import { summarizeProgress, type PublishedLesson } from './progress.rules';

// Archive availability and schedule evaluation stop at the earlier completion.
export function accessWindow(
  enrollment: Pick<CourseEnrollment, 'status' | 'statusChangedAt'>,
  offering: Pick<
    CourseOffering,
    | 'status'
    | 'deliveryStartedAt'
    | 'deliveryEndedAt'
    | 'archiveUntil'
    | 'archiveEndsWithOffering'
  >,
  now: Date,
) {
  if (
    ![CourseEnrollmentStatus.ACTIVE, CourseEnrollmentStatus.COMPLETED].includes(
      enrollment.status,
    ) ||
    offering.status === CourseOfferingStatus.DRAFT ||
    !offering.deliveryStartedAt
  )
    return null;
  const ended = offering.status !== CourseOfferingStatus.ACTIVE;
  if (ended && (!offering.deliveryEndedAt || offering.archiveEndsWithOffering))
    return null;
  const readOnly =
    ended || enrollment.status === CourseEnrollmentStatus.COMPLETED;
  if (readOnly && offering.archiveUntil && now >= offering.archiveUntil)
    return null;
  let at = now;
  if (ended && offering.deliveryEndedAt && offering.deliveryEndedAt < at)
    at = offering.deliveryEndedAt;
  if (
    enrollment.status === CourseEnrollmentStatus.COMPLETED &&
    enrollment.statusChangedAt < at
  )
    at = enrollment.statusChangedAt;
  if (at < offering.deliveryStartedAt) return null;
  return { readOnly, at };
}

export function buildOutline(
  publications: SectionPublication[],
  settings: NavigationSettings,
  window: { readOnly: boolean; at: Date },
  completedLessons: Set<string>,
) {
  const progress = {
    completedLessons,
    completedAssignments: new Set<string>(),
  };
  const all: PublishedLesson[] = [];
  const sections: ReleasedSection[] = [];
  let previous: string | null = null;
  for (const publication of publications) {
    const revision = publication.revision;
    const selection =
      publication.releases &&
      new Map(publication.releases.map((r) => [r.lessonId, r.opensAt ?? null]));
    const lessons: ReleasedLesson[] = [];
    const current: PublishedLesson[] = [];
    for (const { id, title } of revision.lessons) {
      if (selection && !selection.has(id)) continue;
      const opensAt = selection?.get(id) ?? null;
      const completed = completedLessons.has(id);
      const requiresLessonId: string | null =
        settings.sequential && previous && !completedLessons.has(previous)
          ? previous
          : null;
      const locked =
        !!requiresLessonId ||
        (!!opensAt && Date.parse(opensAt) > window.at.getTime());
      lessons.push({ id, title, completed, locked, requiresLessonId, opensAt });
      // Assignments will be loaded from the offering's assignment service.
      current.push({ id, assignmentIds: [] });
      previous = id;
    }
    if (!lessons.length) continue;
    all.push(...current);
    sections.push({
      id: revision.sectionId,
      revisionId: revision.id,
      publicationId: publication.id,
      title: revision.title,
      description: revision.description,
      lessons,
      progress: summarizeProgress(current, progress),
    });
  }
  return {
    ...settings,
    readOnly: window.readOnly,
    sections,
    progress: summarizeProgress(all, progress),
  };
}
