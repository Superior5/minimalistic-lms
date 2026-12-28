<script setup lang="ts">
import { computed } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { useMembershipsApi, type MembershipDetail } from '../api/membershipsApi'
import { membershipErrorMessage } from '../model/errors'
import { formatDateTime, studentFullName } from '../model/format'
import { membershipStatusLabels, membershipStatusTones } from '../model/status'
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import { HkBadge } from '@/shared/ui/badge'
import { HkButton } from '@/shared/ui/button'
import { HkDialog } from '@/shared/ui/dialog'
import { HkNote } from '@/shared/ui/note'

const props = defineProps<{
  sourceLabel: string
  groupId: string | null
  stateId: string | null
  membershipId: string | null
  canManage: boolean
}>()

const emit = defineEmits<{
  closeMembership: [detail: MembershipDetail]
  transfer: [detail: MembershipDetail]
  restore: [detail: MembershipDetail]
}>()

const open = defineModel<boolean>('open', { default: false })
const api = useMembershipsApi()

const detailQuery = useQuery({
  queryKey: computed(() => [
    'memberships',
    'detail',
    props.groupId,
    props.stateId,
    props.membershipId,
  ]),
  queryFn: () =>
    api.detail({
      groupId: props.groupId!,
      groupYearId: props.stateId!,
      membershipId: props.membershipId!,
    }),
  enabled: computed(() => open.value && !!props.groupId && !!props.stateId && !!props.membershipId),
})
const detail = computed(() => detailQuery.data.value ?? null)
const loading = computed(
  () =>
    !!props.membershipId &&
    !detail.value &&
    (detailQuery.isPending.value || detailQuery.isFetching.value),
)
const errorText = computed(() =>
  detailQuery.isError.value ? membershipErrorMessage(detailQuery.error.value) : '',
)
</script>

<template>
  <HkDialog :pending="loading" v-model:open="open" title="Период обучения">
    <template #loading><HikmaLoader label="Загружаем период обучения…" /></template>
    <div v-if="errorText" class="space-y-4">
      <HkNote tone="danger" role="alert" title="Не удалось загрузить период">
        <span class="hk-caption">{{ errorText }}</span>
      </HkNote>
      <HkButton type="button" variant="secondary" @click="detailQuery.refetch()">
        Повторить
      </HkButton>
    </div>
    <div v-else-if="detail" class="space-y-5">
      <div>
        <p class="hk-caption text-muted-ink mb-2">{{ sourceLabel }}</p>
        <p class="hk-section text-heading">{{ studentFullName(detail.student) }}</p>
        <div class="mt-3 flex flex-wrap gap-2">
          <HkBadge
            :label="detail.student.isActive ? 'Аккаунт активен' : 'Аккаунт заблокирован'"
            :tone="detail.student.isActive ? 'success' : 'danger'"
          />
          <HkBadge
            :label="membershipStatusLabels[detail.status]"
            :tone="membershipStatusTones[detail.status]"
          />
        </div>
      </div>
      <dl class="space-y-3">
        <div class="grid gap-1 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-3">
          <dt class="hk-caption text-muted-ink">Email</dt>
          <dd class="hk-table break-all">{{ detail.student.email }}</dd>
        </div>
        <div class="grid gap-1 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-3">
          <dt class="hk-caption text-muted-ink">Номер студента</dt>
          <dd class="hk-table">{{ detail.student.studentNumber || '—' }}</dd>
        </div>
        <div class="grid gap-1 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-3">
          <dt class="hk-caption text-muted-ink">Зачислен</dt>
          <dd class="hk-table">{{ formatDateTime(detail.joinedAt) }}</dd>
        </div>
        <div class="grid gap-1 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-3">
          <dt class="hk-caption text-muted-ink">Выбыл</dt>
          <dd class="hk-table">{{ formatDateTime(detail.leftAt) }}</dd>
        </div>
      </dl>
      <HkNote v-if="!canManage" tone="note">
        <span class="hk-caption">
          Группа, годовой состав или учебный год закрыты: перевод и восстановление недоступны.
          Закрыть активный период по-прежнему можно.
        </span>
      </HkNote>
    </div>
    <template v-if="detail" #actions>
      <template v-if="detail.status === 'ACTIVE'">
        <HkButton
          type="button"
          variant="secondary"
          :disabled="!canManage"
          @click="emit('transfer', detail)"
        >
          Перевести в другую группу
        </HkButton>
        <HkButton type="button" variant="danger" @click="emit('closeMembership', detail)">
          Завершить обучение в группе
        </HkButton>
      </template>
      <HkButton v-else type="button" :disabled="!canManage" @click="emit('restore', detail)">
        Восстановить
      </HkButton>
    </template>
  </HkDialog>
</template>
