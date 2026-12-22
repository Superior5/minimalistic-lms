<script setup lang="ts">
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import { HkSkeleton } from '@/shared/ui/skeleton'

withDefaults(defineProps<{ rows?: number }>(), { rows: 3 })
</script>

<template>
  <div class="academic-year-skeleton space-y-4" aria-busy="true">
    <HikmaLoader label="Загружаем учебные годы…" />
    <div aria-hidden="true" class="academic-year-skeleton-rows space-y-3">
      <div
        v-for="row in rows"
        :key="row"
        class="border-line flex flex-wrap items-center justify-between gap-4 rounded-panel border p-4"
      >
        <div class="min-w-0 flex-1 space-y-2">
          <HkSkeleton width="45%" height="1rem" />
          <HkSkeleton width="65%" height="0.8125rem" />
        </div>
        <HkSkeleton width="5.5rem" height="2rem" />
      </div>
    </div>
  </div>
</template>
