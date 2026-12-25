<script setup lang="ts">
import { Ellipsis } from 'lucide-vue-next'
import type { MembershipView } from '../api/membershipsApi'
import { formatDateTime, studentFullName } from '../model/format'
import { membershipStatusLabels, membershipStatusTones } from '../model/status'
import { HkBadge } from '@/shared/ui/badge'
import { HkDropdownMenu } from '@/shared/ui/dropdown-menu'
import { HkIconButton } from '@/shared/ui/icon-button'

const props = defineProps<{
  memberships: readonly MembershipView[]
  canManage: boolean
}>()

const emit = defineEmits<{
  details: [membership: MembershipView]
  close: [membership: MembershipView]
  transfer: [membership: MembershipView]
  restore: [membership: MembershipView]
}>()

function actionsFor(membership: MembershipView) {
  if (membership.status === 'ACTIVE') {
    return [
      { id: 'details', label: 'Подробнее' },
      { id: 'transfer', label: 'Перевести', disabled: !props.canManage },
      { id: 'close', label: 'Закрыть период', danger: true, separatorBefore: true },
    ]
  }
  return [
    { id: 'details', label: 'Подробнее' },
    { id: 'restore', label: 'Восстановить', disabled: !props.canManage, separatorBefore: true },
  ]
}

function selectAction(membership: MembershipView, id: string) {
  if (id === 'details') emit('details', membership)
  else if (id === 'close') emit('close', membership)
  else if (id === 'transfer') emit('transfer', membership)
  else if (id === 'restore') emit('restore', membership)
}
</script>

<template>
  <div class="overflow-x-auto">
    <table class="memberships-table hk-table w-full text-left">
      <caption class="sr-only">
        Студенты годового состава
      </caption>
      <thead class="text-muted-ink">
        <tr class="border-line border-b">
          <th scope="col" class="py-3 pr-4 font-medium">Студент</th>
          <th scope="col" class="py-3 pr-4 font-medium">Email</th>
          <th scope="col" class="py-3 pr-4 font-medium">Статус периода</th>
          <th scope="col" class="py-3 pr-4 font-medium">Зачислен</th>
          <th scope="col" class="py-3 pr-4 font-medium">Выбыл</th>
          <th scope="col" class="w-14 py-3">
            <span class="sr-only">Действия</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="membership in memberships"
          :key="membership.membershipId"
          class="border-line border-b align-top last:border-b-0"
        >
          <th scope="row" class="py-4 pr-4 font-medium text-heading">
            <button
              type="button"
              class="text-link text-left underline underline-offset-4"
              @click="emit('details', membership)"
            >
              {{ studentFullName(membership.student) }}
            </button>
          </th>
          <td data-label="Email" class="py-4 pr-4 break-all">
            {{ membership.student.email }}
          </td>
          <td data-label="Статус периода" class="py-4 pr-4">
            <HkBadge
              :label="membershipStatusLabels[membership.status]"
              :tone="membershipStatusTones[membership.status]"
            />
          </td>
          <td data-label="Зачислен" class="py-4 pr-4">
            {{ formatDateTime(membership.joinedAt) }}
          </td>
          <td data-label="Выбыл" class="py-4 pr-4">
            {{ formatDateTime(membership.leftAt) }}
          </td>
          <td class="py-4 text-right">
            <HkDropdownMenu
              :items="actionsFor(membership)"
              @select="selectAction(membership, $event)"
            >
              <HkIconButton :label="'Действия — ' + studentFullName(membership.student)">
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
  .memberships-table thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(100%);
  }
  .memberships-table,
  .memberships-table tbody {
    display: block;
  }
  .memberships-table tr {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--hk-space-2) var(--hk-space-4);
    padding-block: var(--hk-space-4);
  }
  .memberships-table th,
  .memberships-table td {
    display: block;
    padding: 0;
  }
  .memberships-table th[scope='row'] {
    grid-column: 1/2;
  }
  .memberships-table td:last-child {
    grid-column: 2/3;
    grid-row: 1/2;
    text-align: right;
  }
  .memberships-table td[data-label]::before {
    content: attr(data-label) ': ';
    color: var(--hk-text-secondary);
    font: var(--hk-type-label);
  }
  .memberships-table td:nth-child(2),
  .memberships-table td:nth-child(3),
  .memberships-table td:nth-child(4),
  .memberships-table td:nth-child(5) {
    grid-column: 1/3;
  }
}
</style>
