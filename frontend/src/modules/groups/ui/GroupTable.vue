<script setup lang="ts">
import { RouterLink } from 'vue-router'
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
    <table class="groups-table hk-table w-full table-fixed [overflow-wrap:anywhere] text-left">
      <caption class="sr-only">
        Учебные группы
      </caption>
      <thead class="text-muted-ink">
        <tr class="border-line border-b">
          <th scope="col" class="py-3 pr-4 font-medium w-[28%]">Группа</th>
          <th scope="col" class="py-3 pr-4 font-medium w-[20%]">Год поступления</th>
          <th scope="col" class="py-3 pr-4 font-medium w-[28%]">Текущий учебный год</th>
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
          class="border-line border-b align-middle last:border-b-0"
        >
          <th scope="row" class="py-3 pr-4 font-medium text-heading">
            <button
              type="button"
              class="text-link [overflow-wrap:anywhere] text-left underline underline-offset-4"
              @click="emit('details', group)"
            >
              {{ group.name }}
            </button>
            <span class="hk-caption text-muted-ink mt-1 block">{{ group.code }}</span>
          </th>
          <td data-label="Год поступления" class="py-3 pr-4">
            {{ group.admissionYear }}
          </td>
          <td data-label="Текущий учебный год" class="py-3 pr-4">
            <template v-if="group.currentAcademicYear">
              <span class="sm:block">
                {{ group.currentAcademicYear.studyYear }} курс ·
                {{ group.currentAcademicYear.academicYear.name }}
              </span>
              <RouterLink
                :to="{
                  name: 'space-teacher-memberships',
                  query: { group: group.id, state: group.currentAcademicYear.id },
                }"
                class="text-link block w-fit py-1 underline underline-offset-4"
                :aria-label="'Открыть состав ' + group.code"
                >Открыть состав</RouterLink
              >
            </template>
            <span v-else class="text-muted-ink">—</span>
          </td>
          <td data-label="Статус" class="py-3 pr-4">
            <HkBadge
              :label="groupStatusLabels[group.status]"
              :tone="groupStatusTones[group.status]"
            />
          </td>
          <td class="py-3 text-right">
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
  .groups-table td[data-label] {
    grid-column: 1/3;
  }
}
</style>
