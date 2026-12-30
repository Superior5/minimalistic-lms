import { randomUUID } from 'node:crypto';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { validationOptions } from '../common/validation';
import { EditLessonDto, PublishSectionDto } from './content.dto';

describe('lesson draft validation', () => {
  const expectedRevisionId = randomUUID();
  const id = randomUUID();
  const block = { id, type: 'code', text: '  x = "📚"\n' };
  function errors(blocks: unknown[]) {
    return validateSync(
      plainToInstance(EditLessonDto, {
        expectedRevisionId,
        document: { schemaVersion: 1, blocks },
      }),
      validationOptions,
    );
  }
  it('accepts empty drafts and preserves Unicode and indentation', () => {
    expect(errors([])).toHaveLength(0);
    expect(errors([block])).toHaveLength(0);
  });
  it('checks block identity independently of UUID case', () => {
    expect(
      errors([block, { ...block, id: id.toUpperCase() }]),
    ).not.toHaveLength(0);
  });
  it('rejects invalid PostgreSQL JSONB strings and nested arrays', () => {
    for (const input of [
      [block],
      { ...block, text: '\0' },
      { ...block, text: '\ud800' },
      { ...block, fileName: '\ud800' },
    ]) {
      expect(errors([input])).not.toHaveLength(0);
    }
  });
  it('requires an explicit, bounded set of target offerings', () => {
    for (const offeringIds of [
      [],
      [id, id],
      Array.from({ length: 101 }, () => randomUUID()),
    ]) {
      expect(
        validateSync(
          plainToInstance(PublishSectionDto, {
            offeringIds,
            revisionId: expectedRevisionId,
          }),
          validationOptions,
        ),
      ).not.toHaveLength(0);
    }
  });
});
