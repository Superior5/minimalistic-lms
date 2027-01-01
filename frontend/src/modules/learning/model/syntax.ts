import hljs from 'highlight.js/lib/core'
import js from 'highlight.js/lib/languages/javascript'
import typescript from 'highlight.js/lib/languages/typescript'
import go from 'highlight.js/lib/languages/go'
import sql from 'highlight.js/lib/languages/sql'
import xml from 'highlight.js/lib/languages/xml'
import css from 'highlight.js/lib/languages/css'
import type { S } from '../api/content'

for (const [name, grammar] of Object.entries({ javascript: js, typescript, go, sql, xml, css }))
  hljs.registerLanguage(name, grammar)
hljs.registerLanguage('vue', (core) => {
  const grammar = xml(core)
  // Vue SFC scripts can contain TypeScript, including in <script setup>.
  for (const mode of grammar.contains) {
    if (typeof mode !== 'string' && mode.starts?.subLanguage === 'javascript')
      mode.starts.subLanguage = 'typescript'
  }
  return {
    ...grammar,
    name: 'Vue',
    aliases: ['vue-template', 'view-template', 'vuejs', 'vue.js', 'vue-html'],
  }
})
type Source = Pick<S['CodeFile'], 'language' | 'fileName' | 'text'>
export function languageOf(file: Source) {
  const explicit = file.language?.trim().toLowerCase().replace(/\s+/g, '-')
  if (explicit) return hljs.getLanguage(explicit) ? explicit : undefined
  const extension = file.fileName
    ?.trim()
    .toLowerCase()
    .match(/\.([\w]+)$/)?.[1]
  if (extension && hljs.getLanguage(extension)) return extension
  if (/<(?:template|script|style)(?:\s|>)/i.test(file.text)) return 'vue'
  return undefined
}

export function highlight(file: Source) {
  const language = languageOf(file)
  if (
    !language ||
    file.text.length > 120000 ||
    file.text.split(/\r?\n/).some((line) => line.length >= 5000)
  )
    return
  return hljs.highlight(file.text, { language, ignoreIllegals: true }).value
}

// Only split the escaped output of highlight.js. Balance its spans at line
// boundaries to keep numbering, diff markers and highlighted lines independent.
export function highlightedLines(file: Source) {
  const stack: string[] = []
  return highlight(file)
    ?.split(/\r\n?|\n/)
    .map((line) => {
      const prefix = stack.join('')
      for (const [tag] of line.matchAll(/<span class="[^"]*">|<\/span>/g)) {
        if (tag === '</span>') stack.pop()
        else stack.push(tag)
      }
      return prefix + line + '</span>'.repeat(stack.length)
    })
}
