<script setup lang="ts">
import { Ellipsis, Pencil } from 'lucide-vue-next'
import type { TermView } from '../api/academicApi'
import { formatDate, formatDateTime } from '../model/dates'
import { HkBadge } from '@/shared/ui/badge'
import { HkDropdownMenu } from '@/shared/ui/dropdown-menu'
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
  <ul class="border-line divide-line divide-y border-t">
    <li
      v-for="term in terms"
      :key="term.id"
      class="flex flex-wrap items-center justify-between gap-3 py-4"
    >
      <div class="min-w-0 flex-[1_1_14rem] wrap-anywhere">
        <div class="flex flex-wrap items-center gap-2">
          <span class="hk-label text-editorial">Семестр {{ term.number }}</span>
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
      <div v-if="canManage && !yearClosed" class="flex flex-wrap gap-2">
        <template v-if="!term.closedAt">
          <HkButton type="button" size="sm" variant="ghost" @click="emit('edit', term)">
            <template #leading><Pencil /></template>
            Редактировать
          </HkButton>
          <HkDropdownMenu
            :items="[{ id: 'close', label: 'Закрыть семестр' }]"
            @select="emit('close', term)"
          >
            <HkButton size="sm" variant="ghost" :aria-label="'Действия с семестром ' + term.number"
              ><Ellipsis aria-hidden="true" :size="20"
            /></HkButton>
          </HkDropdownMenu>
        </template>
        <HkButton v-else type="button" size="sm" variant="secondary" @click="emit('reopen', term)">
          Переоткрыть
        </HkButton>
      </div>
    </li>
  </ul>
</template>
