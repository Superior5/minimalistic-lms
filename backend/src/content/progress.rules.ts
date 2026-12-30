// Inputs are scoped to one enrollment and the published outline. Assignment
// completion comes from the assignment workflow, never from client counters.
export interface PublishedLesson {
  id: string;
  assignmentIds: readonly string[];
}

interface Progress {
  completedLessons: ReadonlySet<string>;
  completedAssignments: ReadonlySet<string>;
}

export function lessonCompletion(
  lesson: PublishedLesson,
  progress: Progress,
  action: 'REACH_END' | 'CONTINUE_FROM_END',
) {
  if (progress.completedLessons.has(lesson.id)) return 'ALREADY_COMPLETED';
  if (action !== 'CONTINUE_FROM_END') return 'IN_PROGRESS';
  if (
    lesson.assignmentIds.some((id) => !progress.completedAssignments.has(id))
  ) {
    return 'ASSIGNMENTS_PENDING';
  }
  return 'COMPLETE';
}

function tally(ids: Set<string>, completed: ReadonlySet<string>) {
  let count = 0;
  for (const id of ids) {
    if (completed.has(id)) count++;
  }
  return {
    completed: count,
    total: ids.size,
    percent: ids.size ? Math.floor((100 * count) / ids.size) : null,
  };
}

export function summarizeProgress(
  lessons: readonly PublishedLesson[],
  progress: Progress,
) {
  return {
    lessons: tally(
      new Set(lessons.map((lesson) => lesson.id)),
      progress.completedLessons,
    ),
    assignments: tally(
      new Set(lessons.flatMap((lesson) => lesson.assignmentIds)),
      progress.completedAssignments,
    ),
  };
}
