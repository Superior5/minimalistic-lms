<script setup lang="ts">
import { HkButton } from '@/shared/ui/button'
import { computed, ref, onScopeDispose } from 'vue'
import { HkIconButton } from '@/shared/ui/icon-button'
import {
  Copy,
  WrapText,
  ChevronUp,
  ChevronDown,
  Maximize2,
  Minimize2,
  Check,
} from 'lucide-vue-next'
import { highlightedLines, languageOf } from '../model/syntax'
import type { S } from '../api/content'
const fullscreen = ref(false)
function syncFullscreen() {
  fullscreen.value = document.fullscreenElement === host.value
}
const props = defineProps<{ files: S['CodeFile'][]; diff?: S['DiffLine'][] }>()
const tab = ref(0),
  wrap = ref(false),
  folded = ref(false),
  host = ref<HTMLElement>(),
  message = ref('')
const file = computed(() => props.files[tab.value] ?? props.files[0]!)
const lines = computed(() => {
  const f = file.value
  const syntax = highlightedLines(f)
  return f.text.split(/\r\n?|\n/).map((text, index) => {
    const highlighted = f.highlights?.some((r) => r.from <= index + 1 && r.to >= index + 1)
    const html = syntax?.[index]
    return { text, html, highlighted, diff: props.diff?.[index] }
  })
})
let feedback: ReturnType<typeof setTimeout> | undefined
onScopeDispose(() => clearTimeout(feedback))
async function copyCode() {
  clearTimeout(feedback)
  try {
    await navigator.clipboard.writeText(file.value.text)
    message.value = 'Скопировано'
    feedback = setTimeout(() => {
      message.value = ''
    }, 1800)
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
  clearTimeout(feedback)
  tab.value = i
  folded.value = false
  message.value = ''
}
</script>
<template>
  <div ref="host" class="listing" @fullscreenchange="syncFullscreen">
    <div class="listing-header">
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
          {{ f.fileName || f.language || (languageOf(f) === 'vue' ? 'Vue' : 'Код') }}
        </HkButton>
      </div>
      <div class="listing-actions" role="group" aria-label="Действия с кодом">
        <HkIconButton label="Копировать" title="Копировать" size="sm" @click="copyCode"
          ><Check v-if="message === 'Скопировано'" /><Copy v-else
        /></HkIconButton>
        <HkIconButton
          label="Перенос"
          title="Перенос строк"
          size="sm"
          :aria-pressed="wrap"
          @click="wrap = !wrap"
          ><WrapText
        /></HkIconButton>
        <HkIconButton
          :label="folded ? 'Развернуть' : 'Свернуть'"
          :title="folded ? 'Развернуть' : 'Свернуть'"
          size="sm"
          :aria-expanded="!folded"
          @click="folded = !folded"
          ><ChevronDown v-if="folded" /><ChevronUp v-else
        /></HkIconButton>
        <HkIconButton
          :label="fullscreen ? 'Выйти из полноэкранного режима' : 'На весь экран'"
          :title="fullscreen ? 'Выйти из полноэкранного режима' : 'На весь экран'"
          size="sm"
          @click="full"
          ><Minimize2 v-if="fullscreen" /><Maximize2 v-else
        /></HkIconButton>
      </div>
    </div>
    <span role="status" class="hk-caption" :class="{ 'sr-only': message === 'Скопировано' }">{{
      message
    }}</span>
    <pre
      v-if="!folded"
      tabindex="0"
      :aria-label="file.fileName || 'Пример кода'"
      :class="{ wrap }"
    ><code><span v-for="(line,i) in lines" :id="line.diff?'el-'+line.diff.id:undefined" :key="i" class="code-line" :class="[line.diff?.kind,{highlighted:line.highlighted}]"><span v-if="file.lineNumbers" class="line-no" aria-hidden="true">{{(file.startLine??1)+i}}</span><span v-if="line.diff">{{line.diff.kind==='added'?'+ ':line.diff.kind==='removed'?'− ':'  '}}</span><span v-if="line.html" v-html="line.html"/><template v-else>{{line.text}}</template></span></code></pre>
  </div>
</template>
