<script setup lang="ts">
import { Check } from 'lucide-vue-next'
import type { YearView } from '../api/academicApi'
import { formatDate } from '../model/dates'
import { yearStatusLabels, yearStatusTones } from '../model/status'
import { HkBadge } from '@/shared/ui/badge'

defineProps<{ years: readonly YearView[]; selectedId?: string | undefined }>()
const emit = defineEmits<{ select: [year: YearView] }>()
</script>
<template>
  <ul class="divide-line divide-y">
    <li v-for="year in years" :key="year.id">
      <button
        type="button"
        class="block w-full cursor-pointer border-l-3 px-3 py-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-focus motion-reduce:transition-none"
        :class="
          year.id === selectedId
            ? 'bg-selected border-brand rounded-r-panel'
            : 'border-transparent hover:bg-subtle'
        "
        :aria-current="year.id === selectedId ? 'true' : undefined"
        @click="emit('select', year)"
      >
        <span class="flex flex-wrap items-center gap-2">
          <span class="hk-table text-heading font-medium wrap-anywhere">{{ year.name }}</span>
          <HkBadge :label="yearStatusLabels[year.status]" :tone="yearStatusTones[year.status]" />
          <Check
            v-if="year.id === selectedId"
            :size="17"
            class="text-brand ml-auto"
            aria-hidden="true"
          />
        </span>
        <span class="hk-caption text-muted-ink mt-1 block"
          >{{ formatDate(year.startDate) }} — {{ formatDate(year.endDate) }}</span
        >
      </button>
    </li>
  </ul>
</template>
