<script setup lang="ts">
import { inject, defineAsyncComponent } from 'vue'
import { context, safeUrl, type Doc } from '../model/document'
import ArticleBlocks from './ArticleBlocks.vue'
import MediaItem from './MediaItem.vue'
const Listing = defineAsyncComponent(() => import('./CodeListing.vue'))
const MathText = defineAsyncComponent(() => import('./MathText.vue'))
defineProps<{ document: Doc }>()
const lesson = inject(context)!
const file = (id: string) => lesson.files.find((f) => f.id === id)
</script>
<template>
  <ArticleBlocks v-if="document.schemaVersion === 2" :blocks="document.blocks" />
  <div v-else-if="document.schemaVersion === 1" class="lesson-article hk-reading">
    <div v-for="b in document.blocks" :id="'el-' + b.id" :key="b.id">
      <h2 v-if="b.type === 'heading'" class="hk-section">{{ b.text }}</h2>
      <Listing
        v-else-if="['terminal', 'code', 'diff', 'output'].includes(b.type)"
        :files="[{ id: 'file-' + b.id, text: b.text, fileName: b.fileName, language: b.language }]"
      />
      <MathText v-else-if="b.type === 'formula'" display :latex="b.text" />
      <blockquote v-else-if="b.type === 'quote'">{{ b.text }}</blockquote>
      <p v-else class="whitespace-pre-wrap" :class="{ 'lesson-callout': b.type === 'callout' }">
        {{ b.type === 'list-item' ? '• ' : '' }}{{ b.text }}
      </p>
      <MediaItem
        v-if="b.fileVersionId && file(b.fileVersionId)"
        :file="file(b.fileVersionId)!"
        :read="lesson.read"
        :kind="b.type"
      />
      <a v-if="b.url && safeUrl(b.url)" :href="b.url">Открыть видео</a>
    </div>
  </div>
  <p v-else>Версия урока не поддерживается.</p>
  <p v-if="!document.blocks?.length" class="hk-body text-muted-ink">
    В этом уроке пока нет материалов.
  </p>
</template>
