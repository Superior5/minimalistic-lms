<script setup lang="ts">
import { HkButton } from '@/shared/ui/button'
import { computed, ref } from 'vue'
import hljs from 'highlight.js/lib/core'
import js from 'highlight.js/lib/languages/javascript'
import go from 'highlight.js/lib/languages/go'
import sql from 'highlight.js/lib/languages/sql'
import xml from 'highlight.js/lib/languages/xml'
import css from 'highlight.js/lib/languages/css'
import type { S } from '../api/content'
for (const [name, grammar] of Object.entries({ javascript: js, go, sql, xml, css }))
  hljs.registerLanguage(name, grammar)
hljs.registerAliases('vue', { languageName: 'xml' })
const props = defineProps<{ files: S['CodeFile'][]; diff?: S['DiffLine'][] }>()
const tab = ref(0),
  wrap = ref(false),
  folded = ref(false),
  host = ref<HTMLElement>(),
  message = ref('')
const file = computed(() => props.files[tab.value] ?? props.files[0]!)
const lines = computed(() => {
  const f = file.value
  const language = f.language?.toLowerCase()
  return f.text.split(/\r\n?|\n/).map((text, index) => {
    const highlighted = f.highlights?.some((r) => r.from <= index + 1 && r.to >= index + 1)
    // Only highlight.js generated markup may enter the code span. Unknown languages stay literal.
    const html =
      language && hljs.getLanguage(language) && text.length < 5000
        ? hljs.highlight(text, { language, ignoreIllegals: true }).value
        : undefined
    return { text, html, highlighted, diff: props.diff?.[index] }
  })
})
async function copyCode() {
  try {
    await navigator.clipboard.writeText(file.value.text)
    message.value = 'Скопировано'
  } catch {
    message.value = 'Выделите код и скопируйте вручную'
  }
}
async function full() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await host.value?.requestFullscreen()
  } catch {
    message.value = 'Полный экран недоступен'
  }
}
function selectTab(i: number) {
  tab.value = i
  folded.value = false
  message.value = ''
}
</script>
<template>
  <div ref="host" class="listing">
    <div class="tools">
      <HkButton
        variant="ghost"
        size="sm"
        v-for="(f, i) in files"
        :id="'el-' + f.id"
        :key="f.id"
        :aria-pressed="tab === i"
        @click="selectTab(i)"
      >
        {{ f.fileName || f.language || 'Код' }}
      </HkButton>
    </div>
    <div class="tools">
      <HkButton variant="ghost" size="sm" @click="copyCode">Копировать</HkButton
      ><HkButton variant="ghost" size="sm" :aria-pressed="wrap" @click="wrap = !wrap"
        >Перенос</HkButton
      ><HkButton variant="ghost" size="sm" @click="folded = !folded">{{
        folded ? 'Развернуть' : 'Свернуть'
      }}</HkButton
      ><HkButton variant="ghost" size="sm" @click="full">На весь экран</HkButton
      ><span role="status">{{ message }}</span>
    </div>
    <pre
      v-if="!folded"
      tabindex="0"
      :aria-label="file.fileName || 'Пример кода'"
      :class="{ wrap }"
    ><code><span v-for="(line,i) in lines" :id="line.diff?'el-'+line.diff.id:undefined" :key="i" class="code-line" :class="[line.diff?.kind,{highlighted:line.highlighted}]"><span v-if="file.lineNumbers" class="line-no" aria-hidden="true">{{(file.startLine??1)+i}}</span><span v-if="line.diff">{{line.diff.kind==='added'?'+ ':line.diff.kind==='removed'?'− ':'  '}}</span><span v-if="line.html" v-html="line.html"/><template v-else>{{line.text}}</template></span></code></pre>
  </div>
</template>
