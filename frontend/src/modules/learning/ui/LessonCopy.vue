<script setup lang="ts">
import { ref } from 'vue'
import { History } from 'lucide-vue-next'
import { HkAccordion } from '@/shared/ui/accordion'
import { HkButton } from '@/shared/ui/button'
import type { Draft } from '../model/document'
import LessonArticle from './LessonArticle.vue'

defineProps<{ draft: Draft; time: number; disabled?: boolean }>()
defineEmits<{ restore: []; discard: [] }>()
const loaded = ref(false)
</script>
<template>
  <HkAccordion
    class="lesson-copy"
    :title="'Локальная копия · ' + new Date(time).toLocaleString('ru') + ' · ' + draft.title"
    @update:open="loaded = true"
  >
    <template #leading><History aria-hidden="true" class="shrink-0" :size="18" /></template>
    <div class="copy-content">
      <div class="tools">
        <HkButton variant="secondary" size="sm" :disabled @click="$emit('restore')"
          >Восстановить копию</HkButton
        >
        <HkButton variant="ghost" size="sm" @click="$emit('discard')">Удалить копию</HkButton>
      </div>
      <LessonArticle v-if="loaded" :document="draft.document" />
    </div>
  </HkAccordion>
</template>
<style scoped>
.lesson-copy {
  margin-block: var(--hk-space-3);
}
.copy-content {
  padding: var(--hk-space-3);
  border-bottom: var(--rule);
}
.copy-content .tools {
  margin-bottom: var(--hk-space-3);
}
</style>
