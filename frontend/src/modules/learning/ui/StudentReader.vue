<script setup lang="ts">
import { provide } from 'vue'
import type { ContentApi, S } from '../api/content'
import { context } from '../model/document'
import LessonArticle from './LessonArticle.vue'
const props = defineProps<{ lesson: S['StudentLesson']; api: ContentApi }>()
provide(context, {
  get files() {
    return props.lesson.files
  },
  read: props.api.reader('lesson', props.lesson.id),
  targets: [],
})
</script>
<template>
  <article>
    <h1 class="hk-title">{{ lesson.title }}</h1>
    <p v-if="lesson.readOnly">Архив · только чтение</p>
    <LessonArticle :document="lesson.document" />
  </article>
</template>
