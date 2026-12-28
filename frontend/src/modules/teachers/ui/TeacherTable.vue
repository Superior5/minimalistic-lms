<script setup lang="ts">
import { Ellipsis } from 'lucide-vue-next'
import type { TeacherView } from '../api/teachersApi'
import { HkBadge } from '@/shared/ui/badge'
import { HkDropdownMenu } from '@/shared/ui/dropdown-menu'
import { HkIconButton } from '@/shared/ui/icon-button'

const props = defineProps<{
  teachers: readonly TeacherView[]
  currentUserId?: string
}>()

const emit = defineEmits<{
  edit: [teacher: TeacherView]
  reset: [teacher: TeacherView]
  status: [teacher: TeacherView]
}>()

function fullName(teacher: TeacherView) {
  return [teacher.lastName, teacher.firstName, teacher.middleName].filter(Boolean).join(' ')
}

function actionsFor(teacher: TeacherView) {
  const protectedAdmin = teacher.roles.includes('ADMIN')
  return [
    { id: 'edit', label: 'Редактировать' },
    { id: 'reset', label: 'Сбросить пароль', disabled: protectedAdmin, separatorBefore: true },
    {
      id: 'status',
      label: teacher.isActive ? 'Заблокировать' : 'Активировать',
      danger: teacher.isActive,
      disabled: teacher.isActive && teacher.id === props.currentUserId,
    },
  ]
}

function selectAction(teacher: TeacherView, id: string) {
  if (id === 'edit') emit('edit', teacher)
  else if (id === 'reset') emit('reset', teacher)
  else if (id === 'status') emit('status', teacher)
}
</script>

<template>
  <div class="overflow-x-auto">
    <table class="teachers-table hk-table w-full table-fixed [overflow-wrap:anywhere] text-left">
      <caption class="sr-only">
        Преподаватели
      </caption>
      <thead class="text-muted-ink">
        <tr class="border-line border-b">
          <th scope="col" class="py-3 pr-4 font-medium">Преподаватель</th>
          <th scope="col" class="py-3 pr-4 font-medium">Email</th>
          <th scope="col" class="py-3 pr-4 font-medium">Подразделение и должность</th>
          <th scope="col" class="py-3 pr-4 font-medium">Статус</th>
          <th scope="col" class="w-14 py-3">
            <span class="sr-only">Действия</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="teacher in teachers"
          :key="teacher.id"
          class="border-line border-b align-top last:border-b-0"
        >
          <th scope="row" class="py-4 pr-4 font-medium text-heading">
            {{ fullName(teacher) }}
          </th>
          <td data-label="Email" class="py-4 pr-4 break-all">
            {{ teacher.email }}
          </td>
          <td data-label="Подразделение и должность" class="py-4 pr-4">
            <template v-if="teacher.teacherProfile?.department || teacher.teacherProfile?.position">
              <span v-if="teacher.teacherProfile.department" class="block">
                {{ teacher.teacherProfile.department }}
              </span>
              <span v-if="teacher.teacherProfile.position" class="hk-caption text-muted-ink block">
                {{ teacher.teacherProfile.position }}
              </span>
            </template>
            <span v-else class="text-muted-ink">—</span>
          </td>
          <td data-label="Статус" class="py-4 pr-4">
            <div class="flex flex-wrap gap-2">
              <HkBadge
                :label="teacher.isActive ? 'Активен' : 'Заблокирован'"
                :tone="teacher.isActive ? 'success' : 'danger'"
              />
              <HkBadge v-if="teacher.mustChangePassword" label="Временный пароль" tone="warning" />
            </div>
          </td>
          <td class="py-4 text-right">
            <HkDropdownMenu :items="actionsFor(teacher)" @select="selectAction(teacher, $event)">
              <HkIconButton :label="'Действия — ' + fullName(teacher)">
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
  .teachers-table thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(100%);
  }
  .teachers-table,
  .teachers-table tbody {
    display: block;
  }
  .teachers-table tr {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--hk-space-2) var(--hk-space-4);
    padding-block: var(--hk-space-4);
  }
  .teachers-table th,
  .teachers-table td {
    display: block;
    padding: 0;
  }
  .teachers-table th[scope='row'] {
    grid-column: 1/2;
  }
  .teachers-table td:last-child {
    grid-column: 2/3;
    grid-row: 1/2;
    text-align: right;
  }
  .teachers-table td[data-label]::before {
    content: attr(data-label) ': ';
    color: var(--hk-text-secondary);
    font: var(--hk-type-label);
  }
  .teachers-table td:nth-child(2),
  .teachers-table td:nth-child(3),
  .teachers-table td:nth-child(4) {
    grid-column: 1/3;
  }
}
</style>
