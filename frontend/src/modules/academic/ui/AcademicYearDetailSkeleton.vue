<script setup lang="ts">
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import { HkSkeleton } from '@/shared/ui/skeleton'
</script>

<template>
  <div class="bg-surface border-line rounded-panel space-y-6 border p-5" aria-busy="true">
    <div class="space-y-4">
      <HikmaLoader label="Загружаем учебный год…" />
      <div aria-hidden="true" class="space-y-2">
        <HkSkeleton width="45%" height="1.25rem" />
        <HkSkeleton width="60%" height="0.875rem" />
      </div>
    </div>
    <div aria-hidden="true" class="space-y-3">
      <HkSkeleton width="8rem" height="1rem" />
      <div
        v-for="row in 2"
        :key="row"
        class="border-line flex flex-wrap items-start justify-between gap-4 rounded-panel border p-4"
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
