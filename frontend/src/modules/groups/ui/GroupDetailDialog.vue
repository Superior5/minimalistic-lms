<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { Ellipsis } from 'lucide-vue-next'
import { HkIconButton } from '@/shared/ui/icon-button'
import { HkDropdownMenu } from '@/shared/ui/dropdown-menu'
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
import { HkLoadingRegion } from '@/shared/ui/loading-region'
import { HkNote } from '@/shared/ui/note'

const props = defineProps<{
  groupId: string | null
  academicYearId?: string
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
const states = computed(() =>
  [...(statesQuery.data.value ?? [])]
    .reverse()
    .sort(
      (a, b) =>
        Number(b.academicYear.status === 'ACTIVE') - Number(a.academicYear.status === 'ACTIVE'),
    ),
)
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
  <HkDialog :pending="groupLoading" v-model:open="open" title="Группа">
    <template #loading><HikmaLoader label="Загружаем группу…" /></template>
    <div v-if="groupError" class="space-y-4">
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
        <div v-if="group.description" class="grid gap-1 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-3">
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
            <h3 id="group-states-title" class="hk-section text-heading">Учебные годы</h3>
            <p class="hk-caption text-muted-ink mt-1">
              Для каждого года ведётся отдельный список студентов.
            </p>
          </div>
          <HkButton v-if="canManage" type="button" size="sm" @click="emit('addState', group)">
            Добавить годовой состав
          </HkButton>
        </div>

        <HkLoadingRegion :pending="statesLoading">
          <template #loading><HikmaLoader label="Загружаем годовые составы…" /></template>
          <div v-if="statesError" class="space-y-3">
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
              :class="{ 'bg-selected': state.academicYearId === academicYearId }"
              class="border-line rounded-control space-y-2 border p-3"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <p class="hk-table font-medium text-heading">{{ state.academicYear.name }}</p>
                <div class="flex flex-wrap items-center gap-2">
                  <HkBadge
                    :label="'Год: ' + yearStatusLabels[state.academicYear.status].toLowerCase()"
                    :tone="yearStatusTones[state.academicYear.status]"
                  />
                  <HkBadge
                    v-if="state.status !== 'ACTIVE'"
                    :label="stateStatusLabels[state.status]"
                    :tone="stateStatusTones[state.status]"
                  />
                  <HkDropdownMenu
                    v-if="canManage && state.status === 'ACTIVE'"
                    :items="[
                      {
                        id: 'archive',
                        label: 'Архивировать состав ' + state.academicYear.name,
                        danger: true,
                      },
                    ]"
                    @select="emit('archiveState', { group, state })"
                  >
                    <HkIconButton :label="'Действия для состава ' + state.academicYear.name"
                      ><Ellipsis
                    /></HkIconButton>
                  </HkDropdownMenu>
                </div>
              </div>
              <p class="hk-caption text-muted-ink">{{ state.studyYear }} курс</p>
              <div class="flex flex-wrap items-center gap-2">
                <RouterLink
                  class="text-link hk-label mr-auto underline underline-offset-4 py-2"
                  :to="{
                    name: 'space-teacher-memberships',
                    query: { group: group.id, state: state.id },
                  }"
                  >Открыть состав</RouterLink
                >
                <template v-if="canManage && state.status === 'ACTIVE'">
                  <HkButton
                    v-if="state.academicYear.status !== 'CLOSED'"
                    variant="secondary"
                    size="sm"
                    @click="emit('editState', { group, state })"
                    >Изменить курс</HkButton
                  >
                </template>
              </div>
            </li>
          </ul>
        </HkLoadingRegion>
      </section>
    </div>

    <template v-if="group" #actions>
      <HkButton type="button" variant="ghost" @click="open = false">Закрыть</HkButton>
      <template v-if="canManage">
        <HkButton type="button" variant="secondary" @click="emit('edit', group)">
          Редактировать
        </HkButton>
        <HkDropdownMenu
          :items="[{ id: 'archive', label: 'Архивировать всю группу', danger: true }]"
          @select="emit('archive', group)"
        >
          <HkIconButton label="Другие действия с группой"><Ellipsis /></HkIconButton>
        </HkDropdownMenu>
      </template>
    </template>
  </HkDialog>
</template>
