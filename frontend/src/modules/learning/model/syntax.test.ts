import { describe, expect, it } from 'vitest'
import { highlight, highlightedLines, languageOf } from './syntax'

const text = `<script setup lang="ts">
import { ref } from 'vue'
const title: string = 'Урок'
</script>
<template>
  <h1>{{ title }}</h1>
</template>
<style scoped>
h1 { color: red }
</style>`
describe('syntax highlighting', () => {
  it('recognises pasted Vue, filenames and explicit language aliases', () => {
    expect(languageOf({ text })).toBe('vue')
    expect(languageOf({ text: '', fileName: 'Example.Vue' })).toBe('vue')
    expect(highlight({ text, language: 'Vue Template' })).toContain('hljs-keyword')
    expect(highlight({ text, language: 'unknown' })).toBeUndefined()
  })
  it('keeps script and CSS context and balances markup across lines', () => {
    const rows = highlightedLines({ text })!
    expect(rows).toHaveLength(10)
    expect(rows[1]).toContain('hljs-keyword')
    expect(rows[2]).toContain('hljs-string')
    expect(rows[5]).toContain('hljs-name')
    expect(rows[8]).toContain('hljs-attribute')
    for (const row of rows)
      expect(row.match(/<span /g)?.length).toBe(row.match(/<\/span>/g)?.length)
  })
  it('escapes arbitrary pasted tags and keeps large inputs literal', () => {
    expect(highlight({ text: '<template><img onerror="x"></template>' })).not.toContain('<img')
    expect(highlight({ text: 'x'.repeat(5000), language: 'js' })).toBeUndefined()
  })
})
