<script setup lang="ts">
import type { TermView } from '../api/academicApi'
import { formatDate, formatDateTime } from '../model/dates'
import { HkBadge } from '@/shared/ui/badge'
import { HkButton } from '@/shared/ui/button'

defineProps<{
  terms: readonly TermView[]
  canManage: boolean
  yearClosed: boolean
}>()

const emit = defineEmits<{
  edit: [term: TermView]
  close: [term: TermView]
  reopen: [term: TermView]
}>()
</script>

<template>
  <ul class="space-y-3">
    <li v-for="term in terms" :key="term.id" class="border-line rounded-panel border p-4">
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-2">
          <span class="hk-label text-muted-ink tracking-normal">Семестр {{ term.number }}</span>
          <HkBadge v-if="term.isCurrent" label="Текущий семестр" tone="success" />
          <HkBadge v-if="term.closedAt" label="Закрыт" tone="warning" />
        </div>
        <h4 class="hk-table text-heading mt-1 font-medium">{{ term.name }}</h4>
        <p class="hk-caption text-muted-ink mt-1">
          {{ formatDate(term.startDate) }} — {{ formatDate(term.endDate) }}
        </p>
        <p v-if="term.closedAt" class="hk-caption text-muted-ink mt-1">
          Закрыт {{ formatDateTime(term.closedAt) }}
        </p>
      </div>
      <div v-if="canManage && !yearClosed" class="mt-3 flex flex-wrap gap-2">
        <template v-if="!term.closedAt">
          <HkButton type="button" size="sm" variant="secondary" @click="emit('edit', term)">
            Редактировать
          </HkButton>
          <HkButton type="button" size="sm" variant="secondary" @click="emit('close', term)">
            Закрыть семестр
          </HkButton>
        </template>
        <HkButton v-else type="button" size="sm" variant="secondary" @click="emit('reopen', term)">
          Переоткрыть
        </HkButton>
      </div>
    </li>
  </ul>
</template>
