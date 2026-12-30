import { randomUUID as uuid } from 'node:crypto';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { validationOptions } from '../../common/validation';
import { EditLessonDto } from '../content.dto';
import { anchor } from '../annotations/anchor.rules';
import { elements, type DocumentBody } from './elements';
import { documentIssue, normalizeIds } from './v2.validation';

const text = { type: 'text', text: 'Value' };
const paragraph = { id: uuid(), type: 'paragraph', content: [text] };
const cell = () => ({ id: uuid(), content: [text] });
const file = () => ({ id: uuid(), text: 'a\nb', fileName: 'main.ts' });
const doc = (...blocks: unknown[]) => ({ schemaVersion: 2, blocks });
const invalid = (...blocks: unknown[]) =>
  expect(documentIssue(doc(...blocks))).toBeDefined();

describe('lesson document v2', () => {
  it('dispatches DTO validation without coercing versions or losing fields', () => {
    const value = doc({
      ...paragraph,
      align: 'right',
      content: [
        {
          ...text,
          marks: ['bold', 'code'],
          color: 'blue',
          background: 'yellow',
          href: 'https://example.org',
        },
      ],
    });
    for (const [document, ok] of [
      [value, true],
      [{ ...value, schemaVersion: '2' }, false],
      [{ ...value, html: '' }, false],
      [doc({ ...paragraph, level: 2 }), false],
    ] as const) {
      const dto = plainToInstance(EditLessonDto, {
        document,
        expectedRevisionId: uuid(),
      });
      expect(validateSync(dto, validationOptions).length === 0).toBe(ok);
      if (ok) expect(dto.document).toEqual(value);
    }
  });
  it('supports all callout roles, structured lists and author checklist state', () => {
    const blocks = [
      'example',
      'definition',
      'rule',
      'important',
      'tip',
      'warning',
    ].map((kind) => ({ id: uuid(), type: 'callout', kind, blocks: [] }));
    const list = {
      type: 'list',
      id: uuid(),
      style: 'ordered',
      items: [
        {
          ...cell(),
          blocks: [
            {
              id: uuid(),
              type: 'checklist',
              items: [{ ...cell(), checked: false }],
            },
          ],
        },
      ],
    };
    expect(documentIssue(doc(...blocks, list))).toBeUndefined();
    invalid({ ...list, style: 'anything' });
    invalid({ id: uuid(), type: 'checklist', items: [cell()] });
  });
  it('rejects invalid URLs, styles, shape errors and broken typed references', () => {
    for (const item of [
      { ...text, marks: ['strike', 'strike'] },
      { ...text, color: 'url(x)' },
      { ...text, background: 'unknown' },
      { ...text, text: '\ud800' },
      ...[
        '#' + uuid(),
        'data:text/html,test',
        'javascript:alert(1)',
        'https://user@host.test',
        '//example.org',
      ].map((href) => ({ ...text, href })),
    ]) {
      invalid({ ...paragraph, content: [item] });
    }
    invalid(
      { id: uuid(), type: 'terminal', text: 'run', exampleId: paragraph.id },
      paragraph,
    );
    invalid({
      ...paragraph,
      content: [{ id: uuid(), type: 'footnote-ref', footnoteId: paragraph.id }],
    });
    invalid({ id: uuid(), type: 'table', rows: [[cell()], [cell(), cell()]] });
    invalid({
      id: uuid(),
      type: 'columns',
      columns: [{ id: uuid(), blocks: [] }],
    });
    invalid({ id: uuid(), type: 'heading', content: [], level: 7 });
    invalid({ id: uuid(), type: 'gallery', images: [paragraph] });
    invalid({ id: uuid(), type: 'embed', url: 'http://example.org' });
  });
  it('checks nested UUIDs, reference types and exact line bounds', () => {
    const code = {
      id: uuid(),
      type: 'code',
      files: [{ ...file(), startLine: 42, highlights: [{ from: 1, to: 2 }] }],
    };
    const output = {
      id: uuid(),
      type: 'output',
      text: 'ok',
      exampleId: code.id.toUpperCase(),
    };
    expect(documentIssue(doc(output, code))).toBeUndefined();
    normalizeIds([output, code]);
    expect(output.exampleId).toBe(code.id);
    invalid({ ...code, files: [file(), file()] });
    invalid({ ...code, files: [{ ...file(), id: code.id.toUpperCase() }] });
    for (const range of [
      { from: 2, to: 1 },
      { from: 1, to: 3 },
      { from: 0, to: 1 },
    ])
      invalid({ ...code, files: [{ ...file(), highlights: [range] }] });
    invalid({
      type: 'diff',
      id: uuid(),
      lines: [{ id: uuid(), kind: 'removed', text: 'a\nb' }],
    });
  });
  it('bounds recursive layouts and total elements', () => {
    let item: unknown = paragraph;
    const wrap = (child: unknown) => ({
      id: uuid(),
      type: 'details',
      title: 'More',
      blocks: [child],
    });
    for (let i = 1; i < 8; i++) item = wrap(item);
    expect(documentIssue(doc(item))).toBeUndefined();
    invalid(wrap(item));
    invalid({
      id: uuid(),
      type: 'table',
      rows: Array.from({ length: 200 }, () => Array.from({ length: 25 }, cell)),
    });
  });
  it('anchors UTF-16 ranges across formatting and treats inline math as one object', () => {
    const formula = { id: uuid(), type: 'formula' as const, latex: 'x' };
    const id = uuid();
    const body: DocumentBody = {
      schemaVersion: 2,
      blocks: [
        {
          id: uuid(),
          type: 'table',
          rows: [
            [
              {
                id,
                content: [
                  { type: 'text', text: '📚' },
                  formula,
                  { type: 'text', text: 'b' },
                ],
              },
            ],
          ],
        },
      ],
    };
    expect(documentIssue(body)).toBeUndefined();
    expect(elements(body).find((n) => n.id === id)?.text).toBe('📚\ufffcb');
    const target = { publicationId: uuid(), lessonId: uuid(), blockId: id };
    expect(anchor({ ...target, start: 0, end: 4 }, body).end).toBe(4);
    expect(() => anchor({ ...target, start: 1, end: 3 }, body)).toThrow();
    expect(() =>
      anchor({ ...target, blockId: formula.id, start: 0, end: 1 }, body),
    ).toThrow();
    expect(anchor({ ...target, blockId: formula.id }, body).start).toBeNull();
  });
});
