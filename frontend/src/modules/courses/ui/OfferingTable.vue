<script setup lang="ts">
import { Ellipsis } from 'lucide-vue-next'
import type { OfferingView } from '../api/coursesApi'
import { formatCredits, formatDate } from '../model/format'
import type { OfferingActionDescriptor, OfferingActionId } from '../model/offeringActions'
import { assessmentTypeLabels, offeringStatusLabels, offeringStatusTones } from '../model/status'
import { HkBadge } from '@/shared/ui/badge'
import { HkDropdownMenu } from '@/shared/ui/dropdown-menu'
import { HkIconButton } from '@/shared/ui/icon-button'

const props = defineProps<{
  offerings: readonly OfferingView[]
  actionsFor: (offering: OfferingView) => readonly OfferingActionDescriptor[]
}>()

const emit = defineEmits<{
  select: [offering: OfferingView]
  edit: [offering: OfferingView]
  activate: [offering: OfferingView]
  complete: [offering: OfferingView]
  archive: [offering: OfferingView]
  reopen: [offering: OfferingView]
}>()

function selectAction(offering: OfferingView, id: string) {
  const action = id as OfferingActionId
  if (action === 'details') emit('select', offering)
  else if (action === 'edit') emit('edit', offering)
  else if (action === 'activate') emit('activate', offering)
  else if (action === 'complete') emit('complete', offering)
  else if (action === 'archive') emit('archive', offering)
  else if (action === 'reopen') emit('reopen', offering)
}

function workload(offering: OfferingView) {
  const parts: string[] = []
  if (offering.academicHours !== null) parts.push(`${offering.academicHours} ч.`)
  if (offering.credits !== null) parts.push(`${formatCredits(offering.credits)} кр.`)
  return parts.join(' · ') || (offering.assessmentTypes.length ? '' : '—')
}
</script>

<template>
  <div class="overflow-x-auto">
    <table class="offerings-table hk-table w-full table-fixed [overflow-wrap:anywhere] text-left">
      <caption class="sr-only">
        Потоки курса
      </caption>
      <thead class="text-muted-ink">
        <tr class="border-line border-b">
          <th scope="col" class="w-[30%] py-3 pr-4 font-medium">Поток</th>
          <th scope="col" class="w-[28%] py-3 pr-4 font-medium">Семестр</th>
          <th scope="col" class="w-[26%] py-3 pr-4 font-medium">Нагрузка</th>
          <th scope="col" class="py-3 pr-4 font-medium">Статус</th>
          <th scope="col" class="w-14 py-3">
            <span class="sr-only">Действия</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="offering in offerings"
          :key="offering.id"
          class="border-line border-b align-middle last:border-b-0"
        >
          <th scope="row" class="py-3 pr-4 font-medium text-heading">
            <button
              type="button"
              class="text-link [overflow-wrap:anywhere] text-left underline underline-offset-4"
              @click="emit('select', offering)"
            >
              {{ offering.title || offering.academicTerm.name }}
            </button>
            <span v-if="offering.code" class="hk-caption text-muted-ink mt-1 block font-normal">
              <span class="font-mono whitespace-nowrap">{{ offering.code }}</span>
            </span>
          </th>
          <td data-label="Семестр" class="py-3 pr-4">
            <span class="lg:block">
              <span class="max-lg:hidden">Семестр </span>{{ offering.academicTerm.number }} ·
              {{ offering.academicTerm.name }}
            </span>
            <span class="hk-caption text-muted-ink mt-1 block tabular-nums">
              {{ formatDate(offering.academicTerm.startDate) }} —
              {{ formatDate(offering.academicTerm.endDate) }}
            </span>
          </td>
          <td data-label="Нагрузка" class="py-3 pr-4">
            <span class="font-medium tabular-nums">{{ workload(offering) }}</span>
            <ul
              v-if="offering.assessmentTypes.length"
              class="hk-caption text-muted-ink mt-1 space-y-1"
            >
              <li v-for="type in offering.assessmentTypes" :key="type">
                {{ assessmentTypeLabels[type] }}
              </li>
            </ul>
          </td>
          <td data-label="Статус" class="py-3 pr-4">
            <HkBadge
              class="shrink-0 whitespace-nowrap"
              :label="offeringStatusLabels[offering.status]"
              :tone="offeringStatusTones[offering.status]"
            />
          </td>
          <td class="py-3 text-right">
            <HkDropdownMenu
              :items="props.actionsFor(offering)"
              @select="selectAction(offering, $event)"
            >
              <HkIconButton :label="'Действия — ' + (offering.title || offering.academicTerm.name)">
                <Ellipsis />
              </HkIconButton>
            </HkDropdownMenu>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
@media (max-width: 64rem) {
  .offerings-table thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(100%);
  }
  .offerings-table,
  .offerings-table tbody {
    display: block;
  }
  .offerings-table tr {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--hk-space-2) var(--hk-space-4);
    padding-block: var(--hk-space-4);
  }
  .offerings-table th,
  .offerings-table td {
    display: block;
    padding: 0;
  }
  .offerings-table th[scope='row'] {
    grid-column: 1/2;
  }
  .offerings-table td:last-child {
    grid-column: 2/3;
    grid-row: 1/2;
    text-align: right;
  }
  .offerings-table td[data-label]::before {
    content: attr(data-label) ': ';
    color: var(--hk-text-secondary);
    font: var(--hk-type-label);
  }
  .offerings-table td[data-label] {
    grid-column: 1/3;
  }
}
</style>
