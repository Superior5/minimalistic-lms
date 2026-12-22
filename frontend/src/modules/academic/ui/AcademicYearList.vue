<script setup lang="ts">
import type { YearView } from '../api/academicApi'
import { formatDate } from '../model/dates'
import { yearStatusLabels, yearStatusTones } from '../model/status'
import { HkBadge } from '@/shared/ui/badge'
import { HkButton } from '@/shared/ui/button'

defineProps<{
  years: readonly YearView[]
  selectedId?: string | undefined
}>()

const emit = defineEmits<{ select: [year: YearView] }>()
</script>

<template>
  <ul class="space-y-3">
    <li
      v-for="year in years"
      :key="year.id"
      class="rounded-panel border p-4 transition-colors"
      :class="
        year.id === selectedId
          ? 'border-brand bg-selected'
          : 'border-line bg-surface hover:border-brand'
      "
    >
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-2">
            <h3 class="hk-table font-medium text-heading">{{ year.name }}</h3>
            <HkBadge :label="yearStatusLabels[year.status]" :tone="yearStatusTones[year.status]" />
          </div>
          <p class="hk-caption text-muted-ink mt-1">
            {{ formatDate(year.startDate) }} — {{ formatDate(year.endDate) }}
          </p>
        </div>
        <HkButton
          type="button"
          size="sm"
          :variant="year.id === selectedId ? 'primary' : 'secondary'"
          :aria-pressed="year.id === selectedId"
          :aria-current="year.id === selectedId ? 'true' : undefined"
          @click="emit('select', year)"
        >
          {{ year.id === selectedId ? 'Выбран' : 'Открыть' }}
        </HkButton>
      </div>
    </li>
  </ul>
</template>
