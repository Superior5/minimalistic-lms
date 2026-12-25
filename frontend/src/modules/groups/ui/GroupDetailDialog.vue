<script setup lang="ts">
import { computed } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { useGroupsApi, type GroupView, type StateView } from '../api/groupsApi'
import { groupErrorMessage } from '../model/errors'
import {
  groupStatusLabels,
  groupStatusTones,
  stateStatusLabels,
  stateStatusTones,
  yearStatusLabels,
  yearStatusTones,
} from '../model/status'
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import { HkBadge } from '@/shared/ui/badge'
import { HkButton } from '@/shared/ui/button'
import { HkDialog } from '@/shared/ui/dialog'
import { HkNote } from '@/shared/ui/note'

const props = defineProps<{
  groupId: string | null
}>()

const emit = defineEmits<{
  edit: [group: GroupView]
  archive: [group: GroupView]
  addState: [group: GroupView]
  editState: [payload: { group: GroupView; state: StateView }]
  archiveState: [payload: { group: GroupView; state: StateView }]
}>()

const open = defineModel<boolean>('open', { default: false })
const api = useGroupsApi()

const groupQuery = useQuery({
  queryKey: computed(() => ['groups', 'detail', props.groupId]),
  queryFn: () => api.get(props.groupId!),
  enabled: computed(() => open.value && !!props.groupId),
})
const group = computed(() => groupQuery.data.value ?? null)
const groupLoading = computed(
  () =>
    !!props.groupId && !group.value && (groupQuery.isPending.value || groupQuery.isFetching.value),
)
const groupError = computed(() =>
  groupQuery.isError.value ? groupErrorMessage(groupQuery.error.value) : '',
)

const statesQuery = useQuery({
  queryKey: computed(() => ['groups', 'states', props.groupId]),
  queryFn: () => api.states(props.groupId!),
  enabled: computed(() => open.value && !!props.groupId),
})
const states = computed(() => statesQuery.data.value ?? [])
const statesLoading = computed(
  () => statesQuery.isPending.value || (statesQuery.isError.value && statesQuery.isFetching.value),
)
const statesError = computed(() =>
  statesQuery.isError.value ? groupErrorMessage(statesQuery.error.value) : '',
)
const statesFetching = computed(() => statesQuery.isFetching.value)
const canManage = computed(() => group.value?.status === 'ACTIVE')
</script>

<template>
  <HkDialog v-model:open="open" title="Группа">
    <HikmaLoader v-if="groupLoading" label="Загружаем группу…" />
    <div v-else-if="groupError" class="space-y-4">
      <HkNote tone="danger" role="alert" title="Не удалось загрузить группу">
        <span class="hk-caption">{{ groupError }}</span>
      </HkNote>
      <HkButton type="button" variant="secondary" @click="groupQuery.refetch()">
        Повторить
      </HkButton>
    </div>
    <div v-else-if="group" class="space-y-5">
      <div>
        <p class="hk-section text-heading">{{ group.name }}</p>
        <div class="mt-3 flex flex-wrap items-center gap-2">
          <HkBadge
            :label="groupStatusLabels[group.status]"
            :tone="groupStatusTones[group.status]"
          />
          <span class="hk-caption text-muted-ink">{{ group.code }}</span>
        </div>
      </div>
      <dl class="space-y-3">
        <div class="grid gap-1 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-3">
          <dt class="hk-caption text-muted-ink">Код</dt>
          <dd class="hk-table">{{ group.code }}</dd>
        </div>
        <div class="grid gap-1 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-3">
          <dt class="hk-caption text-muted-ink">Год поступления</dt>
          <dd class="hk-table">{{ group.admissionYear }}</dd>
        </div>
        <div class="grid gap-1 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-3">
          <dt class="hk-caption text-muted-ink">Описание</dt>
          <dd class="hk-table whitespace-pre-line">{{ group.description || '—' }}</dd>
        </div>
      </dl>

      <HkNote v-if="!canManage" tone="note">
        <span class="hk-caption">
          Группа архивная: история и годовые составы доступны только для чтения.
        </span>
      </HkNote>

      <section class="border-line space-y-4 border-t pt-4" aria-labelledby="group-states-title">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 id="group-states-title" class="hk-section text-heading">Годовые составы</h3>
            <p class="hk-caption text-muted-ink mt-1">
              История группы по учебным годам. Новый состав не переводит студентов.
            </p>
          </div>
          <HkButton v-if="canManage" type="button" size="sm" @click="emit('addState', group)">
            Добавить годовой состав
          </HkButton>
        </div>

        <HikmaLoader v-if="statesLoading" label="Загружаем годовые составы…" />
        <div v-else-if="statesError" class="space-y-3">
          <HkNote tone="danger" role="alert">
            <span class="hk-caption">{{ statesError }}</span>
          </HkNote>
          <HkButton type="button" variant="secondary" size="sm" @click="statesQuery.refetch()">
            Повторить
          </HkButton>
        </div>
        <p v-else-if="!states.length" class="hk-caption text-muted-ink">
          У группы пока нет годовых составов.
        </p>
        <ul v-else class="space-y-3" :aria-busy="statesFetching">
          <li
            v-for="state in states"
            :key="state.id"
            class="border-line rounded-control space-y-3 border p-3"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="hk-table font-medium text-heading">{{ state.academicYear.name }}</p>
              <div class="flex flex-wrap gap-2">
                <HkBadge
                  :label="'Год: ' + yearStatusLabels[state.academicYear.status].toLowerCase()"
                  :tone="yearStatusTones[state.academicYear.status]"
                />
                <HkBadge
                  :label="stateStatusLabels[state.status]"
                  :tone="stateStatusTones[state.status]"
                />
              </div>
            </div>
            <p class="hk-caption text-muted-ink">{{ state.studyYear }} курс</p>
            <div v-if="canManage && state.status === 'ACTIVE'" class="flex flex-wrap gap-2">
              <HkButton
                type="button"
                variant="secondary"
                size="sm"
                @click="emit('editState', { group, state })"
              >
                Изменить курс
              </HkButton>
              <HkButton
                type="button"
                variant="danger"
                size="sm"
                @click="emit('archiveState', { group, state })"
              >
                Архивировать
              </HkButton>
            </div>
          </li>
        </ul>
      </section>
    </div>

    <template v-if="group" #actions>
      <HkButton type="button" variant="ghost" @click="open = false">Закрыть</HkButton>
      <template v-if="canManage">
        <HkButton type="button" variant="secondary" @click="emit('edit', group)">
          Редактировать
        </HkButton>
        <HkButton type="button" variant="danger" @click="emit('archive', group)">
          Архивировать
        </HkButton>
      </template>
    </template>
  </HkDialog>
</template>
