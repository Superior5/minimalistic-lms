import type { S, FileInfo, ReadFile } from '../api/content'
import type { InjectionKey } from 'vue'
export type Block = S['LessonV2Block']
export type Kind = Block['type']
export type Inline = S['LessonInline']
export type Doc = S['DraftLesson']['document']
export type Draft = { title: string; document: Doc }
export const context: InjectionKey<{
  files: FileInfo[]
  openLibrary?: (target: Extract<Block, { fileVersionId: string }>) => void
  read: ReadFile
  targets: { id: string; label: string; type: string }[]
}> = Symbol('lesson')
export const names = {
  paragraph: 'Текст',
  heading: 'Заголовок',
  quote: 'Цитата',
  list: 'Список',
  checklist: 'Чек-лист',
  callout: 'Выноска',
  details: 'Раскрывающийся блок',
  columns: 'Колонки',
  table: 'Таблица',
  formula: 'Формула',
  footnote: 'Сноска',
  divider: 'Разделитель',
  code: 'Код',
  diff: 'Изменения кода',
  terminal: 'Терминал',
  output: 'Результат',
  image: 'Изображение',
  gallery: 'Галерея',
  audio: 'Аудио',
  video: 'Видео',
  pdf: 'PDF',
  file: 'Файл',
  embed: 'Внешнее видео',
} satisfies Record<Kind, string>
export const kinds = Object.keys(names) as Kind[]
export const roles = {
  example: 'Пример',
  definition: 'Определение',
  rule: 'Правило',
  important: 'Важно',
  tip: 'Совет',
  warning: 'Предупреждение',
}
export const alignments = {
  left: 'Слева',
  center: 'По центру',
  right: 'Справа',
  justify: 'По ширине',
}
export const palette = {
  gray: 'Серый',
  red: 'Красный',
  orange: 'Оранжевый',
  yellow: 'Жёлтый',
  green: 'Зелёный',
  teal: 'Бирюзовый',
  blue: 'Синий',
  purple: 'Фиолетовый',
  pink: 'Розовый',
}
export const uuid = () => crypto.randomUUID() as string
export const cell = () => ({ id: uuid(), content: [] as Inline[] })
export const column = () => ({ id: uuid(), blocks: [make('paragraph')] })
export const fileTab = (): S['CodeFile'] => ({ id: uuid(), text: '' })
export function accepts(type: Kind, file: FileInfo) {
  return (
    type === 'file' ||
    (type === 'pdf'
      ? file.mediaType === 'application/pdf'
      : file.category === (type === 'gallery' ? 'IMAGE' : type.toUpperCase()))
  )
}
export function make(type: Kind, files: FileInfo[] = []): Block {
  const id = uuid()
  switch (type) {
    case 'paragraph':
    case 'quote':
    case 'footnote':
      return { type, id, content: [] }
    case 'heading':
      return { type, id, content: [], level: 2 }
    case 'list':
      return { type, id, style: 'unordered', items: [cell()] }
    case 'checklist':
      return { type, id, items: [{ ...cell(), checked: false }] }
    case 'callout':
      return { type, id, kind: 'example', blocks: [make('paragraph')] }
    case 'details':
      return { type, id, title: 'Подробнее', blocks: [make('paragraph')] }
    case 'columns':
      return { type, id, columns: [column(), column()] }
    case 'table':
      return {
        type,
        id,
        headerRow: true,
        rows: [
          [cell(), cell()],
          [cell(), cell()],
        ],
      }
    case 'divider':
      return { type, id }
    case 'formula':
      return { type, id, latex: 'x^2' }
    case 'code':
      return { type, id, files: [fileTab()] }
    case 'terminal':
    case 'output':
      return { type, id, text: '' }
    case 'diff':
      return { type, id, lines: [{ id: uuid(), kind: 'context', text: '' }] }
    case 'embed':
      return { type, id, url: '' }
    case 'gallery':
      return {
        type,
        id,
        images: [
          {
            id: uuid(),
            type: 'image',
            fileVersionId: files.find((f) => accepts(type, f))?.id ?? '',
          },
        ],
      }
    default:
      return { type, id, fileVersionId: files.find((f) => accepts(type, f))?.id ?? '' }
  }
}
export function copy<T>(data: T): T {
  return JSON.parse(JSON.stringify(data))
}
export function duplicate(block: Block): Block {
  const ids = new Map<string, string>()
  JSON.stringify(block, (key, v) => {
    if (key === 'id') ids.set(v, uuid())
    return v
  })
  return JSON.parse(
    JSON.stringify(block, (key, v) => {
      if (['id', 'exampleId', 'footnoteId'].includes(key)) return ids.get(v) ?? v
      if (key === 'href' && v?.startsWith('#')) return '#' + (ids.get(v.slice(1)) ?? v.slice(1))
      return v
    }),
  )
}
export function safeUrl(url: string) {
  try {
    const u = new URL(url)
    return (
      /^https:\/\/[^/?#]/i.test(url) &&
      !/[\s\\]/u.test(url) &&
      !u.username &&
      !u.password &&
      u.protocol === 'https:'
    )
  } catch {
    return false
  }
}
export function targets(doc: Doc) {
  const result: { id: string; label: string; type: string }[] = []
  JSON.stringify(doc, (_, value) => {
    if (value?.id)
      result.push({
        id: value.id,
        type: value.type,
        label:
          result.length +
          1 +
          ' · ' +
          (value.title ||
            value.fileName ||
            value.content?.[0]?.text?.slice(0, 40) ||
            names[value.type as Kind] ||
            'Элемент'),
      })
    return value
  })
  return result
}
export function issue(body: S['EditLessonDto']) {
  if (!body.title?.trim() || body.title.length > 255)
    return 'Введите название урока до 255 символов.'
  if (new TextEncoder().encode(JSON.stringify(body)).length > 2097152)
    return 'Урок превышает 2 МиБ. Сократите содержимое.'
  const doc = body.document
  if (!doc || doc.schemaVersion !== 2) return
  const ids = new Map<string, string>(),
    refs: [string, string?][] = []
  let runs = 0
  function visit(value: unknown, level = 0, depth = 0, inline = false) {
    if (depth > 40) throw Error('Слишком глубокая структура урока.')
    if (Array.isArray(value)) {
      for (const child of value) visit(child, level, depth + 1, inline)
      return
    }
    if (!value || typeof value !== 'object') return
    const item = value as Record<string, unknown>
    if ('id' in item) {
      if (!inline && ++level > 8) throw Error('Допустимо не более восьми уровней вложенности.')
      const id = String(item.id).toLowerCase()
      if (ids.has(id) || ids.size >= 5000)
        throw Error('Повтор идентификатора или больше 5000 элементов.')
      ids.set(id, String(item.type))
    }
    if (item.exampleId) refs.push([String(item.exampleId), 'code'])
    if (item.footnoteId) refs.push([String(item.footnoteId), 'footnote'])
    if (typeof item.href === 'string' && item.href.startsWith('#')) refs.push([item.href.slice(1)])
    else if (item.href && !safeUrl(String(item.href))) throw Error('Проверьте ссылку HTTPS.')
    if ('fileVersionId' in item && !item.fileVersionId)
      throw Error('Выберите файл из библиотеки курса.')
    if (
      ('url' in item && !safeUrl(String(item.url))) ||
      (item.sourceUrl && !safeUrl(String(item.sourceUrl)))
    )
      throw Error('Укажите адрес HTTPS без логина и пароля.')
    if (item.latex === '' || item.title === '')
      throw Error('Заполните формулу или заголовок блока.')
    if (Array.isArray(item.content)) runs += item.content.length
    if (
      runs > 20000 ||
      (Array.isArray(item.content) && item.content.length > 1000) ||
      (Array.isArray(item.blocks) && item.blocks.length > 1000)
    )
      throw Error('Превышен лимит блоков или фрагментов текста.')
    if (Array.isArray(item.files) && item.files.length > 1) {
      const names = item.files.map((f) => f.fileName?.trim())
      if (names.some((n) => !n) || new Set(names).size !== names.length)
        throw Error('Укажите разные имена файлов в примере кода.')
    }
    if (
      Array.isArray(item.highlights) &&
      item.highlights.some(
        (r) => r.from < 1 || r.from > r.to || r.to > String(item.text).split(/\r\n?|\n/).length,
      )
    )
      throw Error('Проверьте номера выделенных строк.')
    for (const [k, v] of Object.entries(item)) visit(v, level, depth + 1, k === 'content')
  }
  try {
    visit(body)
  } catch (e) {
    return (e as Error).message
  }
  if (refs.some(([id, t]) => !ids.has(id.toLowerCase()) || (t && ids.get(id.toLowerCase()) !== t)))
    return 'Ссылка ведёт на отсутствующий элемент. Исправьте её или отмените удаление.'
}

// Only offer an explicit upgrade when every legacy field can be retained.
export function upgrade(doc: S['LessonDocument']): S['LessonDocumentV2'] | undefined {
  const blocks: Block[] = []
  for (const item of doc.blocks) {
    const { id, type, text, fileName, language, fileVersionId, url } = item
    const content: Inline[] = text ? [{ type: 'text', text }] : []
    if (
      (fileName && type !== 'code' && type !== 'diff') ||
      (language && !['code', 'diff', 'terminal'].includes(type)) ||
      (url && type !== 'embed') ||
      (fileVersionId && !['image', 'pdf', 'video', 'audio', 'file'].includes(type))
    )
      return
    switch (type) {
      case 'heading':
        blocks.push({ type, id, content, level: 2 })
        break
      case 'paragraph':
      case 'quote':
      case 'footnote':
        blocks.push({ type, id, content })
        break
      case 'list-item':
        blocks.push({ type: 'list', style: 'unordered', id, items: [{ id: uuid(), content }] })
        break
      case 'callout':
        blocks.push({
          type,
          id,
          kind: 'important',
          blocks: [{ id: uuid(), type: 'paragraph', content }],
        })
        break
      case 'formula':
        if (!text || text.length > 8192) return
        blocks.push({ type, id, latex: text })
        break
      case 'code':
        blocks.push({ type, id, files: [{ id: uuid(), text, language, fileName }] })
        break
      case 'output':
        blocks.push({ type, id, text })
        break
      case 'terminal':
        blocks.push({ type, id, text, language })
        break
      case 'diff':
        if (text.includes('\r')) return
        blocks.push({
          type,
          id,
          fileName,
          language,
          lines: text.split('\n').map((line) => ({ id: uuid(), kind: 'context', text: line })),
        })
        break
      case 'embed':
        if (!url || text.length > 2000) return
        blocks.push({ type, id, url, caption: text })
        break
      case 'audio':
      case 'video':
      case 'pdf':
      case 'image':
      case 'file':
        if (!fileVersionId || text.length > 2000) return
        blocks.push({ type, id, fileVersionId, caption: text })
        break
      default:
        return
    }
  }
  const document = { schemaVersion: 2 as const, blocks }
  if (!issue({ title: 'v2', expectedRevisionId: uuid(), document })) return document
}
