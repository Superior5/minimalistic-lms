import { anchor } from './anchor.rules';
import type { LessonDocument } from '../lesson-document.dto';

const base = {
  lessonId: 'lesson',
  publicationId: 'publication',
  blockId: 'block',
};
const doc: LessonDocument = {
  schemaVersion: 1,
  blocks: [{ id: 'block', type: 'code', text: 'a📚b' }],
};
describe('annotation anchors', () => {
  it('distinguishes a whole block from a selection starting at zero', () => {
    expect(anchor(base, doc)).toMatchObject({ start: null, end: null });
    expect(anchor({ ...base, start: 0, end: 4 }, doc)).toMatchObject({
      start: 0,
      end: 4,
    });
    expect(anchor({ ...base, start: 1, end: 3 }, doc)).toMatchObject({
      start: 1,
      end: 3,
    });
  });
  it('rejects split Unicode pairs, partial or reversed offsets and missing blocks', () => {
    for (const fields of [
      { start: 2, end: 3 },
      { start: 1, end: 2 },
      { start: 1 },
      { end: 3 },
      { start: 3, end: 1 },
      { start: 0, end: 5 },
      { blockId: 'other' },
    ]) {
      expect(() => anchor({ ...base, ...fields }, doc)).toThrow();
    }
  });
  it('allows only whole media targets', () => {
    const media: LessonDocument = {
      schemaVersion: 1,
      blocks: [
        {
          id: 'block',
          type: 'embed',
          text: 'clip',
          url: 'https://example.org',
        },
      ],
    };
    expect(anchor(base, media).start).toBeNull();
    expect(() => anchor({ ...base, start: 0, end: 2 }, media)).toThrow();
  });
});
