<script setup lang="ts">
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import { HkSkeleton } from '@/shared/ui/skeleton'

withDefaults(defineProps<{ rows?: number }>(), { rows: 2 })
</script>

<template>
  <div class="relative" aria-busy="true">
    <HikmaLoader overlay label="Загружаем семестры…" />
    <div aria-hidden="true" class="space-y-3">
      <div
        v-for="row in rows"
        :key="row"
        class="border-line flex flex-wrap items-start justify-between gap-4 border-t py-4"
      >
        <div class="min-w-0 flex-1 space-y-2">
          <HkSkeleton width="30%" height="0.75rem" />
          <HkSkeleton width="55%" height="1rem" />
          <HkSkeleton width="45%" height="0.8125rem" />
        </div>
        <HkSkeleton width="6.5rem" height="2rem" />
      </div>
    </div>
  </div>
</template>
