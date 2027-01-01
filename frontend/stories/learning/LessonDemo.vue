<script setup lang="ts">
import { provide, ref } from 'vue'
import artwork from '../../src/shared/artwork/computation.svg?raw'
import LessonCopy from '../../src/modules/learning/ui/LessonCopy.vue'
import BlocksEditor from '../../src/modules/learning/ui/BlocksEditor.vue'
import LessonArticle from '../../src/modules/learning/ui/LessonArticle.vue'
import { context, targets, copy, make, type Block } from '../../src/modules/learning/model/document'
import '../../src/modules/learning/ui/learning.css'
import sample from '../../../docs/api/lesson-v2.example.json'
const props = defineProps<{ mode: 'edit' | 'empty' | 'read' | 'layout' | 'media' | 'vue' }>()
const blocks = ref<Block[]>(
  props.mode === 'empty' ? [make('paragraph')] : (copy(sample.blocks) as Block[]),
)
if (props.mode === 'layout')
  blocks.value.push(
    make('columns'),
    make('table'),
    make('formula'),
    make('checklist'),
    make('details'),
  )
if (props.mode === 'vue')
  blocks.value = [
    {
      id: 'component',
      type: 'code',
      files: [
        {
          id: 'example',
          fileName: 'Lesson.vue',
          lineNumbers: true,
          text: `<script setup lang="ts">
import { ref } from 'vue'
const title = ref('Первые шаги')
<\/script>

<template>
  <h1>{{ title }}</h1>
</template>

<style scoped>
h1 { font-weight: 600 }
</style>`,
        },
      ],
    },
  ]
const image = {
  id: 'diagram',
  fileId: 'cpu',
  name: 'Устройство процессора',
  version: 1,
  category: 'IMAGE' as const,
  createdAt: '2026-01-01T10:00:00Z',
  bytes: artwork.length,
  mediaType: 'image/svg+xml',
}
const recovered = ref(true)
const draft = {
  title: 'Архитектура',
  document: { schemaVersion: 2 as const, blocks: [make('paragraph')] },
}
if (props.mode === 'media')
  blocks.value = [
    {
      id: 'one',
      type: 'image',
      fileVersionId: image.id,
      alt: 'Схема вычислителя',
      caption: 'Рис. 1. Устройство процессора',
    },
  ]
function restore() {
  blocks.value = copy(draft.document.blocks)
  recovered.value = false
}
provide(context, {
  files: props.mode === 'media' ? [image] : [],
  read: async () => new Response(artwork, { headers: { 'Content-Type': image.mediaType } }),
  get targets() {
    return targets({ schemaVersion: 2, blocks: blocks.value })
  },
})
</script>
<template>
  <div class="learning">
    <div class="lesson-sheet">
      <h1 class="hk-title">
        {{
          mode === 'vue'
            ? 'Компонент Vue'
            : mode === 'media'
              ? 'Устройство компьютера'
              : 'Функции в JavaScript'
        }}
      </h1>
      <LessonCopy
        v-if="mode === 'media' && recovered"
        :draft
        :time="Date.UTC(2026, 0, 1, 10)"
        @discard="recovered = false"
        @restore="restore"
      />
      <LessonArticle
        v-if="mode === 'read' || mode === 'vue'"
        :document="{ schemaVersion: 2, blocks }"
      />
      <BlocksEditor v-else v-model="blocks" />
    </div>
  </div>
</template>
