<script setup lang="ts">
import { Ellipsis } from 'lucide-vue-next'
import type { GroupView } from '../api/groupsApi'
import { groupStatusLabels, groupStatusTones } from '../model/status'
import { HkBadge } from '@/shared/ui/badge'
import { HkDropdownMenu } from '@/shared/ui/dropdown-menu'
import { HkIconButton } from '@/shared/ui/icon-button'

defineProps<{
  groups: readonly GroupView[]
}>()

const emit = defineEmits<{
  details: [group: GroupView]
  edit: [group: GroupView]
  archive: [group: GroupView]
}>()

function actionsFor(group: GroupView) {
  return [
    { id: 'details', label: 'Подробнее' },
    { id: 'edit', label: 'Редактировать', disabled: group.status !== 'ACTIVE' },
    {
      id: 'archive',
      label: 'Архивировать',
      danger: true,
      separatorBefore: true,
      disabled: group.status !== 'ACTIVE',
    },
  ]
}

function selectAction(group: GroupView, id: string) {
  if (id === 'details') emit('details', group)
  else if (id === 'edit') emit('edit', group)
  else if (id === 'archive') emit('archive', group)
}
</script>

<template>
  <div class="overflow-x-auto">
    <table class="groups-table hk-table w-full text-left">
      <caption class="sr-only">
        Учебные группы
      </caption>
      <thead class="text-muted-ink">
        <tr class="border-line border-b">
          <th scope="col" class="py-3 pr-4 font-medium">Группа</th>
          <th scope="col" class="py-3 pr-4 font-medium">Код</th>
          <th scope="col" class="py-3 pr-4 font-medium">Год поступления</th>
          <th scope="col" class="py-3 pr-4 font-medium">Текущий годовой состав</th>
          <th scope="col" class="py-3 pr-4 font-medium">Статус</th>
          <th scope="col" class="w-14 py-3">
            <span class="sr-only">Действия</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="group in groups"
          :key="group.id"
          class="border-line border-b align-top last:border-b-0"
        >
          <th scope="row" class="py-4 pr-4 font-medium text-heading">
            <button
              type="button"
              class="text-link text-left underline underline-offset-4"
              @click="emit('details', group)"
            >
              {{ group.name }}
            </button>
          </th>
          <td data-label="Код" class="py-4 pr-4">
            <span class="hk-caption">{{ group.code }}</span>
          </td>
          <td data-label="Год поступления" class="py-4 pr-4">
            {{ group.admissionYear }}
          </td>
          <td data-label="Текущий годовой состав" class="py-4 pr-4">
            <template v-if="group.currentAcademicYear">
              <span class="block">
                {{ group.currentAcademicYear.studyYear }} курс ·
                {{ group.currentAcademicYear.academicYear.name }}
              </span>
              <HkBadge label="Текущий" tone="success" />
            </template>
            <span v-else class="text-muted-ink">—</span>
          </td>
          <td data-label="Статус" class="py-4 pr-4">
            <HkBadge
              :label="groupStatusLabels[group.status]"
              :tone="groupStatusTones[group.status]"
            />
          </td>
          <td class="py-4 text-right">
            <HkDropdownMenu :items="actionsFor(group)" @select="selectAction(group, $event)">
              <HkIconButton :label="'Действия — ' + group.name">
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
  .groups-table thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(100%);
  }
  .groups-table,
  .groups-table tbody {
    display: block;
  }
  .groups-table tr {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--hk-space-2) var(--hk-space-4);
    padding-block: var(--hk-space-4);
  }
  .groups-table th,
  .groups-table td {
    display: block;
    padding: 0;
  }
  .groups-table th[scope='row'] {
    grid-column: 1/2;
  }
  .groups-table td:last-child {
    grid-column: 2/3;
    grid-row: 1/2;
    text-align: right;
  }
  .groups-table td[data-label]::before {
    content: attr(data-label) ': ';
    color: var(--hk-text-secondary);
    font: var(--hk-type-label);
  }
  .groups-table td:nth-child(2),
  .groups-table td:nth-child(3),
  .groups-table td:nth-child(4),
  .groups-table td:nth-child(5) {
    grid-column: 1/3;
  }
}
</style>
