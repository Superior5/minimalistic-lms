import { describe, it, expect } from 'vitest'
import {
  upgrade,
  duplicate,
  issue,
  kinds,
  make,
  targets,
  uuid,
  safeUrl,
  type Block,
} from './document'
import { decode, encode } from './rich'
import { embedUrl } from './media'

import type { S } from '../api/content'
const validate = (blocks: Block[]) =>
  issue({ title: 'Урок', expectedRevisionId: uuid(), document: { schemaVersion: 2, blocks } })
describe('lesson document', () => {
  it('preserves forward links and example references', () => {
    const code = make('code')
    const doc: S['LessonDocumentV2'] = {
      schemaVersion: 2,
      blocks: [
        make('heading'),
        {
          type: 'callout',
          id: uuid(),
          kind: 'example',
          blocks: [
            {
              type: 'paragraph',
              id: uuid(),
              content: [{ type: 'text', text: 'Сложение', href: '#' + code.id }],
            },
            code,
            { type: 'output', id: uuid(), exampleId: code.id, text: '5' },
          ],
        },
      ],
    }
    expect(validate(doc.blocks)).toBeUndefined()
    const block = doc.blocks[1]!
    if (block.type !== 'callout') throw Error()
    const paragraph = block.blocks[0]!
    if (paragraph.type !== 'paragraph') throw Error()
    expect(encode(decode(paragraph.content))).toEqual(paragraph.content)
    const clone = duplicate(block)
    expect(validate([block, clone])).toBeUndefined()
    expect(validate([clone])).toBeUndefined()
    expect(JSON.stringify(clone)).not.toContain(block.id)
  })
  it('builds every v2 block and keeps media pins when copying', () => {
    const files = (['IMAGE', 'DOCUMENT', 'VIDEO', 'AUDIO'] as const).map(
      (category) =>
        ({
          category,
          id: uuid(),
          mediaType: category === 'DOCUMENT' ? 'application/pdf' : '',
        }) as S['FileView'],
    )
    const blocks = kinds.map((k) => make(k, files))
    expect(blocks).toHaveLength(23)
    for (const b of blocks) if (b.type === 'embed') b.url = 'https://example.test/video'
    expect(validate(blocks)).toBeUndefined()
    expect(validate(blocks.map(duplicate))).toBeUndefined()
    expect(duplicate(blocks.find((b) => b.type === 'gallery')!)).toMatchObject({
      images: [{ fileVersionId: files[0]!.id }],
    })
    expect(targets({ schemaVersion: 2, blocks }).length).toBeGreaterThan(23)
  })
  it('rejects duplicate IDs, broken typed references and excess depth', () => {
    const a = make('paragraph')
    expect(validate([a, a])).toBeTruthy()
    expect(validate([a, { type: 'output', text: '', id: uuid(), exampleId: a.id }])).toBeTruthy()
    let node = a
    for (let i = 0; i < 8; i++)
      node = { type: 'details', id: uuid(), title: 'Подробнее', blocks: [node] }
    expect(validate([node])).toMatch(/восьми/)
  })
  it('checks UTF-8 bytes for the complete PATCH', () => {
    expect(validate([{ type: 'output', id: uuid(), text: 'Я'.repeat(1048576) }])).toContain('2 МиБ')
  })
  it('rejects unsafe URLs and limits embedded frames to known providers', () => {
    for (const bad of [
      'javascript:alert(0)',
      'http://example.test',
      'https://user@site.test',
      'https://x.test/ a',
    ])
      expect(safeUrl(bad)).toBe(false)
    expect(embedUrl('https://youtube.com.evil.test/watch?v=abcdefghijk')).toBeUndefined()
    expect(embedUrl('https://youtu.be/abcdefghijk')).toBe(
      'https://www.youtube-nocookie.com/embed/abcdefghijk',
    )
  })
  it('preserves inline objects and literal source across ProseMirror edits', () => {
    const parts: S['LessonInline'][] = [
      {
        type: 'text',
        text: '<img>🪴',
        marks: ['bold', 'code'],
        color: 'red',
        background: 'yellow',
      },
      { type: 'formula', id: uuid(), latex: 'x^2' },
      { type: 'footnote-ref', id: uuid(), footnoteId: uuid() },
    ]
    expect(encode(decode(parts))).toEqual(parts)
  })
})
it('converts legacy code without changing its block identity or dropping fields', () => {
  const id = uuid()
  const code = {
    id,
    type: 'code' as const,
    fileName: 'main.js',
    language: 'javascript',
    text: 'return 1',
  }
  expect(upgrade({ schemaVersion: 1, blocks: [code] })).toMatchObject({
    schemaVersion: 2,
    blocks: [
      {
        id,
        type: 'code',
        files: [{ fileName: 'main.js', language: 'javascript', text: 'return 1' }],
      },
    ],
  })
  expect(upgrade({ schemaVersion: 1, blocks: [{ ...code, type: 'paragraph' }] })).toBeUndefined()
})
