<script setup lang="ts">
import { provide, ref } from 'vue'
import BlocksEditor from '../../src/modules/learning/ui/BlocksEditor.vue'
import LessonArticle from '../../src/modules/learning/ui/LessonArticle.vue'
import { context, targets, copy, make, type Block } from '../../src/modules/learning/model/document'
import '../../src/modules/learning/ui/learning.css'
import sample from '../../../docs/api/lesson-v2.example.json'
const props = defineProps<{ mode: 'edit' | 'empty' | 'read' | 'layout' }>()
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
provide(context, {
  files: [],
  read: async () => {
    throw Error()
  },
  get targets() {
    return targets({ schemaVersion: 2, blocks: blocks.value })
  },
})
</script>
<template>
  <div class="learning">
    <div class="lesson-sheet">
      <h1 class="hk-title">Функции в JavaScript</h1>
      <LessonArticle v-if="mode === 'read'" :document="{ schemaVersion: 2, blocks }" />
      <BlocksEditor v-else v-model="blocks" />
    </div>
  </div>
</template>
