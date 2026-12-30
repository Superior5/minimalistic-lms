import type { SchemaObject, ReferenceObject } from '@nestjs/swagger';

// OpenAPI 3.0 and Ajv use the same closed object definitions.
type Schema = SchemaObject | ReferenceObject;
type Fields = Record<string, Schema>;
const ref = (name: string): ReferenceObject => ({
  $ref: '#/components/schemas/' + name,
});
function object(required: Fields, optional: Fields = {}): SchemaObject {
  return {
    type: 'object',
    additionalProperties: false,
    required: Object.keys(required),
    properties: { ...required, ...optional },
  };
}
const list = (items: Schema, maxItems: number, minItems = 0): SchemaObject => ({
  type: 'array',
  items,
  minItems,
  maxItems,
});
const choice = (...values: string[]): SchemaObject => ({
  type: 'string',
  enum: values,
});
const string = (maxLength: number, minLength = 0): SchemaObject => ({
  type: 'string',
  minLength,
  maxLength,
});
const integer = (minimum: number, maximum: number): SchemaObject => ({
  type: 'integer',
  minimum,
  maximum,
});
const bool = { type: 'boolean' };
const id = { type: 'string', format: 'uuid', description: 'UUID v4' };
const text = string(60000);
const label = string(255, 1);
const url = {
  ...string(2048, 1),
  format: 'uri',
  description: 'Absolute HTTPS URL without credentials.',
};
const align = choice('left', 'center', 'right', 'justify');
const color = choice(
  'gray',
  'red',
  'orange',
  'yellow',
  'green',
  'teal',
  'blue',
  'purple',
  'pink',
);
const language = { ...string(64, 1), pattern: '^[a-zA-Z0-9_+#.-]+$' };
const content = list(ref('LessonInline'), 1000);
const blocks = list(ref('LessonV2Block'), 1000);
const line = integer(1, 1000000);
const codeOptions = {
  language,
  lineNumbers: bool,
  startLine: line,
  highlights: list(ref('LineHighlight'), 256),
};
const imageOptions = {
  caption: string(2000),
  width: integer(1, 8192),
  height: integer(1, 8192),
  align,
};
const media = { fileVersionId: id };
function block(type: string, fields: Fields, options: Fields = {}) {
  return object({ id, type: choice(type), ...fields }, options);
}

const variants = {
  ParagraphBlock: block('paragraph', { content }, { align }),
  HeadingBlock: block('heading', { level: integer(1, 6), content }, { align }),
  QuoteBlock: block(
    'quote',
    { content },
    { author: label, source: string(2048, 1), sourceUrl: url, align },
  ),
  CalloutBlock: block(
    'callout',
    {
      kind: choice(
        'example',
        'definition',
        'rule',
        'important',
        'tip',
        'warning',
      ),
      blocks,
    },
    { title: label },
  ),
  ListBlock: block('list', {
    style: choice('ordered', 'unordered'),
    items: list(ref('ListItemV2'), 500, 1),
  }),
  ChecklistBlock: block('checklist', {
    items: list(ref('ChecklistItem'), 500, 1),
  }),
  TableBlock: block(
    'table',
    { rows: list(list(ref('TableCell'), 32, 1), 200, 1) },
    { headerRow: bool, headerColumn: bool, caption: string(2000) },
  ),
  FormulaBlock: block('formula', { latex: string(8192, 1) }, { align }),
  DividerBlock: block('divider', {}),
  DetailsBlock: block('details', { title: label, blocks }, { expanded: bool }),
  FootnoteBlock: block('footnote', { content }),
  ColumnsBlock: block('columns', { columns: list(ref('LessonColumn'), 4, 2) }),
  GalleryBlock: block(
    'gallery',
    { images: list(ref('ImageBlock'), 50, 1) },
    { caption: string(2000) },
  ),
  ImageBlock: block('image', media, { ...imageOptions, alt: string(1000) }),
  AttachmentBlock: block('file', media, { caption: string(2000) }),
  PdfBlock: block('pdf', media, { caption: string(2000) }),
  AudioBlock: block('audio', media, { caption: string(2000) }),
  VideoBlock: block('video', media, imageOptions),
  EmbedBlock: block('embed', { url }, imageOptions),
  CodeBlock: block(
    'code',
    { files: list(ref('CodeFile'), 32, 1) },
    { title: label },
  ),
  DiffBlock: block(
    'diff',
    { lines: list(ref('DiffLine'), 5000, 1) },
    { language, fileName: label, lineNumbers: bool, exampleId: id },
  ),
  TerminalBlock: block('terminal', { text }, { language, exampleId: id }),
  OutputBlock: block('output', { text }, { exampleId: id }),
};
export const v2Schemas: Record<string, SchemaObject> = {
  LessonDocumentV2: object({
    schemaVersion: { type: 'integer', enum: [2] },
    blocks,
  }),
  LessonV2Block: { oneOf: Object.keys(variants).map(ref) },
  ...variants,
  LessonInline: {
    oneOf: [ref('LessonText'), ref('InlineFormula'), ref('FootnoteRef')],
  },
  LessonText: object(
    { type: choice('text'), text },
    {
      marks: {
        ...list(choice('bold', 'italic', 'underline', 'strike', 'code'), 5),
        uniqueItems: true,
      },
      color,
      background: color,
      href: {
        ...string(2048, 1),
        description: 'HTTPS URL or # followed by a target UUID.',
      },
    },
  ),
  InlineFormula: object({
    type: choice('formula'),
    id,
    latex: string(8192, 1),
  }),
  FootnoteRef: object({ type: choice('footnote-ref'), id, footnoteId: id }),
  ListItemV2: object({ id, content }, { blocks }),
  ChecklistItem: object({ id, content, checked: bool }, { blocks }),
  LessonColumn: object({ id, blocks }),
  TableCell: object({ id, content }, { align }),
  CodeFile: object(
    { id, text },
    { ...codeOptions, fileName: { ...label, pattern: '^[^\\r\\n]+$' } },
  ),
  LineHighlight: object({ from: line, to: line }),
  DiffLine: object({
    id,
    kind: choice('context', 'added', 'removed'),
    text: { ...text, pattern: '^[^\\r\\n]*$' },
  }),
};
export const documentSchema = {
  oneOf: [ref('LessonDocument'), ref('LessonDocumentV2')],
};
