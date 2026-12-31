import { Schema, type MarkSpec, type Node } from 'prosemirror-model'
import type { Inline } from './document'
import type { S } from '../api/content'
export const marks = {
  bold: 'Жирный',
  italic: 'Курсив',
  underline: 'Подчёркнутый',
  strike: 'Зачёркнутый',
  code: 'Код',
}
const tags = { bold: 'strong', italic: 'em', underline: 'u', strike: 's', code: 'code' }
const specs: Record<string, MarkSpec> = {}
for (const [name, tag] of Object.entries(tags)) specs[name] = { toDOM: () => [tag, 0] }
for (const name of ['color', 'background', 'href'])
  specs[name] = {
    attrs: { value: {} },
    toDOM: (m) => ['span', { ['data-' + name]: m.attrs.value }, 0],
  }
export const schema = new Schema({
  nodes: {
    doc: { content: 'inline*' },
    text: { group: 'inline' },
    token: {
      group: 'inline',
      inline: true,
      atom: true,
      marks: '',
      attrs: { part: {} },
      toDOM: (node) => ['span', { class: 'lesson-token' }, node.attrs.part.latex ?? '⁎'],
    },
  },
  marks: specs,
})
export function decode(content: Inline[]) {
  return schema.node(
    'doc',
    null,
    content.flatMap((part) => {
      if (part.type !== 'text') return [schema.node('token', { part })]
      const styles = (part.marks ?? []).map((name) => schema.mark(name))
      for (const key of ['color', 'background', 'href'] as const)
        if (part[key]) styles.push(schema.mark(key, { value: part[key] }))
      return part.text ? [schema.text(part.text, styles)] : []
    }),
  )
}
export function encode(doc: Node) {
  const result: Inline[] = []
  doc.forEach((node) => {
    if (!node.isText) {
      result.push(node.attrs.part)
      return
    }
    const run: S['LessonText'] = { type: 'text', text: node.text ?? '' }
    for (const mark of node.marks) {
      const key = mark.type.name
      if (key === 'href' || key === 'color' || key === 'background') run[key] = mark.attrs.value
      else (run.marks ??= []).push(key as keyof typeof marks)
    }
    result.push(run)
  })
  return result
}
