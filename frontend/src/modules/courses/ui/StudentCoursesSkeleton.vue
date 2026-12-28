<script setup lang="ts">
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import { HkSkeleton } from '@/shared/ui/skeleton'

withDefaults(defineProps<{ cards?: number }>(), { cards: 3 })
</script>

<template>
  <div class="relative" aria-busy="true">
    <HikmaLoader overlay label="Загружаем ваши курсы…" />
    <div aria-hidden="true" class="grid gap-4">
      <div
        v-for="card in cards"
        :key="card"
        class="bg-surface border-line rounded-panel grid gap-5 border p-5 sm:grid-cols-[11rem_minmax(0,1fr)]"
      >
        <HkSkeleton class="aspect-[8/5] w-full" height="auto" />
        <div class="space-y-3">
          <HkSkeleton width="46%" height="1rem" />
          <HkSkeleton width="32%" height="0.8125rem" />
          <HkSkeleton width="64%" height="0.875rem" />
          <HkSkeleton width="52%" height="0.8125rem" />
          <div class="flex gap-2">
            <HkSkeleton width="5rem" height="1.75rem" />
            <HkSkeleton width="4rem" height="1.75rem" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
