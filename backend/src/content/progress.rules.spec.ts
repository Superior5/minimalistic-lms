import { lessonCompletion, summarizeProgress } from './progress.rules';

const reading = { id: 'intro', assignmentIds: [] };
const practice = { id: 'practice', assignmentIds: ['a', 'b'] };
const progress = {
  completedLessons: new Set<string>(),
  completedAssignments: new Set(['a', 'unrelated']),
};

describe('lesson progress', () => {
  it('requires the footer action even for a reading-only final lesson', () => {
    expect(lessonCompletion(reading, progress, 'REACH_END')).toBe(
      'IN_PROGRESS',
    );
    expect(lessonCompletion(reading, progress, 'CONTINUE_FROM_END')).toBe(
      'COMPLETE',
    );
  });

  it('requires every linked assignment and the footer action', () => {
    expect(lessonCompletion(practice, progress, 'CONTINUE_FROM_END')).toBe(
      'ASSIGNMENTS_PENDING',
    );
    const done = { ...progress, completedAssignments: new Set(['a', 'b']) };
    expect(lessonCompletion(practice, done, 'REACH_END')).toBe('IN_PROGRESS');
    expect(lessonCompletion(practice, done, 'CONTINUE_FROM_END')).toBe(
      'COMPLETE',
    );
  });

  it('preserves completion on repeated navigation and content updates', () => {
    const done = { ...progress, completedLessons: new Set([practice.id]) };
    expect(
      lessonCompletion(
        { ...practice, assignmentIds: ['new'] },
        done,
        'CONTINUE_FROM_END',
      ),
    ).toBe('ALREADY_COMPLETED');
  });

  it('counts lesson and assignment completion separately within the outline', () => {
    expect(summarizeProgress([reading, practice], progress)).toEqual({
      lessons: { completed: 0, total: 2, percent: 0 },
      assignments: { completed: 1, total: 2, percent: 50 },
    });
    expect(
      summarizeProgress([reading], progress).assignments.percent,
    ).toBeNull();
    expect(summarizeProgress([], progress).lessons.percent).toBeNull();
  });
});
