import type { LessonDocument } from '../lesson-document.dto';

interface Inline {
  type: 'text' | 'formula' | 'footnote-ref';
  text?: string;
  id?: string;
  href?: string;
  footnoteId?: string;
}

// Fields traversed after structural validation. The wire contract is in v2.schema.
export interface ElementV2 {
  id: string;
  type?: string;
  content?: Inline[];
  text?: string;
  blocks?: ElementV2[];
  items?: ElementV2[];
  columns?: ElementV2[];
  rows?: ElementV2[][];
  images?: ElementV2[];
  files?: ElementV2[];
  lines?: ElementV2[];
  highlights?: { from: number; to: number }[];
  fileName?: string;
  fileVersionId?: string;
  exampleId?: string;
  url?: string;
}

export type DocumentBody =
  LessonDocument | { schemaVersion: 2; blocks: ElementV2[] };

export interface LessonElement {
  id: string;
  type: string;
  text?: string;
  fileVersionId?: string;
  url?: string;
}

// A formula or footnote marker occupies one UTF-16 object replacement character.
export function inlineText(parts: Inline[]) {
  return parts
    .map((part) => (part.type === 'text' ? part.text : '\ufffc'))
    .join('');
}

export function children(node: ElementV2) {
  return (
    node.blocks ??
    node.items ??
    node.columns ??
    node.rows?.flat() ??
    node.images ??
    node.files ??
    node.lines ??
    []
  );
}

export function elements(document: DocumentBody): LessonElement[] {
  if (document.schemaVersion === 1) return document.blocks;
  const result: LessonElement[] = [];
  function visit(node: ElementV2) {
    result.push({
      id: node.id,
      type: node.type ?? 'element',
      text: node.content ? inlineText(node.content) : node.text,
      fileVersionId: node.fileVersionId,
      url: node.url,
    });
    for (const part of node.content ?? []) {
      if (part.id) result.push({ id: part.id, type: part.type });
    }
    for (const child of children(node)) visit(child);
  }
  document.blocks.forEach(visit);
  return result;
}
