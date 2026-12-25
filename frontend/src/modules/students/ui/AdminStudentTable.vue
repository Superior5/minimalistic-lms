<script setup lang="ts">
import { Ellipsis } from 'lucide-vue-next'
import type { AdminStudent } from '../api/studentsApi'
import { studentFullName } from '../model/format'
import { HkBadge } from '@/shared/ui/badge'
import { HkDropdownMenu } from '@/shared/ui/dropdown-menu'
import { HkIconButton } from '@/shared/ui/icon-button'

const props = defineProps<{
  students: readonly AdminStudent[]
  currentUserId?: string
}>()

const emit = defineEmits<{
  details: [student: AdminStudent]
  edit: [student: AdminStudent]
  reset: [student: AdminStudent]
  status: [student: AdminStudent]
}>()

function actionsFor(student: AdminStudent) {
  return [
    { id: 'details', label: 'Подробнее' },
    { id: 'edit', label: 'Редактировать' },
    { id: 'reset', label: 'Сбросить пароль', separatorBefore: true },
    {
      id: 'status',
      label: student.isActive ? 'Заблокировать' : 'Активировать',
      danger: student.isActive,
      disabled: student.isActive && student.id === props.currentUserId,
    },
  ]
}

function selectAction(student: AdminStudent, id: string) {
  if (id === 'details') emit('details', student)
  else if (id === 'edit') emit('edit', student)
  else if (id === 'reset') emit('reset', student)
  else if (id === 'status') emit('status', student)
}
</script>

<template>
  <div class="overflow-x-auto">
    <table class="students-table hk-table w-full text-left">
      <caption class="sr-only">
        Студенты
      </caption>
      <thead class="text-muted-ink">
        <tr class="border-line border-b">
          <th scope="col" class="py-3 pr-4 font-medium">Студент</th>
          <th scope="col" class="py-3 pr-4 font-medium">Email</th>
          <th scope="col" class="py-3 pr-4 font-medium">Номер студента</th>
          <th scope="col" class="py-3 pr-4 font-medium">Статус</th>
          <th scope="col" class="w-14 py-3">
            <span class="sr-only">Действия</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="student in students"
          :key="student.id"
          class="border-line border-b align-top last:border-b-0"
        >
          <th scope="row" class="py-4 pr-4 font-medium text-heading">
            <button
              type="button"
              class="text-link text-left underline underline-offset-4"
              @click="emit('details', student)"
            >
              {{ studentFullName(student) }}
            </button>
          </th>
          <td data-label="Email" class="py-4 pr-4 break-all">
            {{ student.email }}
          </td>
          <td data-label="Номер студента" class="py-4 pr-4">
            {{ student.studentNumber || '—' }}
          </td>
          <td data-label="Статус" class="py-4 pr-4">
            <div class="flex flex-wrap gap-2">
              <HkBadge
                :label="student.isActive ? 'Активен' : 'Заблокирован'"
                :tone="student.isActive ? 'success' : 'danger'"
              />
              <HkBadge v-if="student.mustChangePassword" label="Временный пароль" tone="warning" />
            </div>
          </td>
          <td class="py-4 text-right">
            <HkDropdownMenu :items="actionsFor(student)" @select="selectAction(student, $event)">
              <HkIconButton :label="'Действия — ' + studentFullName(student)">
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
  .students-table thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(100%);
  }
  .students-table,
  .students-table tbody {
    display: block;
  }
  .students-table tr {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--hk-space-2) var(--hk-space-4);
    padding-block: var(--hk-space-4);
  }
  .students-table th,
  .students-table td {
    display: block;
    padding: 0;
  }
  .students-table th[scope='row'] {
    grid-column: 1/2;
  }
  .students-table td:last-child {
    grid-column: 2/3;
    grid-row: 1/2;
    text-align: right;
  }
  .students-table td[data-label]::before {
    content: attr(data-label) ': ';
    color: var(--hk-text-secondary);
    font: var(--hk-type-label);
  }
  .students-table td:nth-child(2),
  .students-table td:nth-child(3),
  .students-table td:nth-child(4) {
    grid-column: 1/3;
  }
}
</style>
