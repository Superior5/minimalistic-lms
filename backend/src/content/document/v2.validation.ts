import Ajv from 'ajv';
import { Equals, isUUID, ValidateBy } from 'class-validator';
import { children, type ElementV2 } from './elements';
import { v2Schemas } from './v2.schema';

function https(value: string) {
  if (!/^https:\/\/[^/?#]/i.test(value) || /[\s\\]/u.test(value)) return false;
  const parsed = URL.parse(value);
  return (
    !!parsed &&
    !parsed.username &&
    !parsed.password &&
    parsed.protocol === 'https:'
  );
}

const ajv = new Ajv({
  inlineRefs: false,
  discriminator: true,
  ownProperties: true,
});
ajv.addFormat('uuid', (value) => isUUID(value, '4'));
ajv.addFormat('uri', https);
const definitions = structuredClone(v2Schemas);
for (const name of ['LessonV2Block', 'LessonInline']) {
  definitions[name].type = 'object';
  definitions[name].discriminator = { propertyName: 'type' };
}
// Keep the OpenAPI references intact for export.
const validateShape = ajv.compile<{ schemaVersion: 2; blocks: ElementV2[] }>({
  definitions: JSON.parse(
    JSON.stringify(definitions).replaceAll(
      '#/components/schemas/',
      '#/definitions/',
    ),
  ) as typeof definitions,
  $ref: '#/definitions/LessonDocumentV2',
});

export const lessonBodyLimit = 2 * 1024 * 1024;

// Bound work before class transformation or validation can recurse on untrusted JSON.
export function bounded(value: unknown, depth = 0): boolean {
  if (depth > 40) return false;
  if (typeof value === 'string') return !/[\0\uD800-\uDFFF]/u.test(value);
  if (!value || typeof value !== 'object') return true;
  if (Array.isArray(value))
    return value.every((part: unknown) => bounded(part, depth + 1));
  return Object.entries(value).every(
    ([key, part]) =>
      key !== 'constructor' && key !== '__proto__' && bounded(part, depth + 1),
  );
}

export function documentIssue(value: unknown): string | undefined {
  if (!bounded(value)) return 'Invalid string or excessive JSON depth';
  if (!validateShape(value)) {
    const error = validateShape.errors?.[0];
    return (
      'Invalid lesson document ' +
      (error?.instancePath ?? '') +
      ' ' +
      (error?.message ?? '')
    );
  }
  if (Buffer.byteLength(JSON.stringify(value)) > lessonBodyLimit)
    return 'Document exceeds 2 MiB';
  const ids = new Map<string, string>();
  const references: { id: string; type?: string }[] = [];
  let runs = 0;
  function add(id: string, type: string) {
    if (ids.has(id.toLowerCase()) || ids.size >= 5000) return false;
    ids.set(id.toLowerCase(), type);
    return true;
  }
  function visit(node: ElementV2, depth: number): string | undefined {
    if (depth > 8) return 'Nesting exceeds 8 levels';
    if (!add(node.id, node.type ?? 'element'))
      return 'Duplicate ID or more than 5000 elements';
    if (node.rows?.some((row) => row.length !== node.rows![0].length))
      return 'Table rows must have equal width';
    if (node.files && node.files.length > 1) {
      const names = node.files.map((f) => f.fileName?.trim());
      if (names.some((n) => !n) || new Set(names).size !== names.length)
        return 'File tabs require distinct names';
    }
    if (node.highlights) {
      const count = node.text!.split(/\r\n|\r|\n/).length;
      if (node.highlights.some((r) => r.from > r.to || r.to > count))
        return 'Invalid highlighted line range';
    }
    if (node.exampleId) references.push({ id: node.exampleId, type: 'code' });
    for (const part of node.content ?? []) {
      if (++runs > 20000) return 'Too many inline elements';
      if (part.id && !add(part.id, part.type))
        return 'Duplicate inline ID or too many elements';
      if (part.footnoteId)
        references.push({ id: part.footnoteId, type: 'footnote' });
      if (part.href?.startsWith('#'))
        references.push({ id: part.href.slice(1) });
      else if (part.href && !https(part.href)) return 'Invalid link';
    }
    for (const child of children(node)) {
      const issue = visit(child, depth + 1);
      if (issue) return issue;
    }
  }
  for (const node of value.blocks) {
    const issue = visit(node, 1);
    if (issue) return issue;
  }
  for (const ref of references) {
    const type = ids.get(ref.id.toLowerCase());
    if (!type || (ref.type && type !== ref.type))
      return 'Missing or incompatible document reference';
  }
}

export class LessonDocumentV2 {
  @Equals(2)
  schemaVersion: 2;
  @ValidateBy({
    name: 'lessonBlocks',
    validator: {
      validate: (blocks: unknown) =>
        !documentIssue({ schemaVersion: 2, blocks }),
      defaultMessage: (args) =>
        documentIssue({ schemaVersion: 2, blocks: args?.value as unknown }) ??
        'Invalid lesson blocks',
    },
  })
  blocks: ElementV2[];
}

export function normalizeIds(blocks: ElementV2[]) {
  for (const node of blocks) {
    node.id = node.id.toLowerCase();
    if (node.exampleId) node.exampleId = node.exampleId.toLowerCase();
    if (node.fileVersionId)
      node.fileVersionId = node.fileVersionId.toLowerCase();
    for (const part of node.content ?? []) {
      if (part.id) part.id = part.id.toLowerCase();
      if (part.href?.startsWith('#')) part.href = part.href.toLowerCase();
      if (part.footnoteId) part.footnoteId = part.footnoteId.toLowerCase();
    }
    normalizeIds(children(node));
  }
}
