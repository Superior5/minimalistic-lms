<script setup lang="ts">
import { useMotionAllowed } from '@/shared/motion'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { Plus, RotateCcw, SlidersHorizontal } from 'lucide-vue-next'
import { useGroupsApi, type CreatedGroup, type GroupView, type StateView } from '../api/groupsApi'
import { groupErrorMessage } from '../model/errors'
import { groupListQuery, groupQuery, parseGroupQuery, type GroupListFilters } from '../model/query'
import { groupStatusLabels, groupStatuses } from '../model/status'
import type { GroupFormPayload, StateFormPayload } from '../model/validation'
import ConfirmDialog from './ConfirmDialog.vue'
import GroupDetailDialog from './GroupDetailDialog.vue'
import GroupFormDialog from './GroupFormDialog.vue'
import GroupListSkeleton from './GroupListSkeleton.vue'
import GroupTable from './GroupTable.vue'
import GroupYearFormDialog from './GroupYearFormDialog.vue'
import HikmaEmptyState from '@/shared/brand/HikmaEmptyState.vue'
import { HkButton } from '@/shared/ui/button'
import { HkFormField } from '@/shared/ui/form-field'
import { HkInput } from '@/shared/ui/input'
import { HkNote } from '@/shared/ui/note'
import { HkLoadingRegion } from '@/shared/ui/loading-region'
import { HkSelect } from '@/shared/ui/select'

const props = defineProps<{
  notify: (message: string) => void
}>()

const route = useRoute()
const router = useRouter()
const api = useGroupsApi()
const queryClient = useQueryClient()

const filters = computed(() => parseGroupQuery(route.query))
const searchInput = ref(filters.value.search)
const studyYearInput = ref(filters.value.studyYear?.toString() ?? '')
let searchTimer: ReturnType<typeof setTimeout> | undefined
let studyTimer: ReturnType<typeof setTimeout> | undefined

watch(
  () => filters.value.search,
  (value) => {
    if (value !== searchInput.value) searchInput.value = value
  },
)
watch(
  () => filters.value.studyYear,
  (value) => {
    const next = value?.toString() ?? ''
    if (next !== studyYearInput.value) studyYearInput.value = next
  },
)

function applyFilters(next: Partial<GroupListFilters>) {
  const merged = { ...filters.value, search: searchInput.value, ...next }
  void router.replace({ query: groupQuery(merged) })
}

function clearTimers() {
  if (searchTimer) clearTimeout(searchTimer)
  if (studyTimer) clearTimeout(studyTimer)
  searchTimer = undefined
  studyTimer = undefined
}

function parseStudyYear(value: string): number | undefined {
  const trimmed = value.trim()
  if (!/^\d+$/.test(trimmed)) return undefined
  const number = Number(trimmed)
  return number >= 1 && number <= 32767 ? number : undefined
}

watch(searchInput, (value) => {
  if (searchTimer) clearTimeout(searchTimer)
  if (value === filters.value.search) return
  searchTimer = setTimeout(() => {
    searchTimer = undefined
    if (value !== filters.value.search) applyFilters({ search: value, page: 1 })
  }, 300)
})

watch(studyYearInput, (value) => {
  const next = parseStudyYear(value)
  if (studyTimer) clearTimeout(studyTimer)
  if (next === filters.value.studyYear) return
  studyTimer = setTimeout(() => {
    studyTimer = undefined
    if (next !== filters.value.studyYear) applyFilters({ studyYear: next, page: 1 })
  }, 300)
})

onBeforeUnmount(clearTimers)

function submitSearch() {
  clearTimers()
  applyFilters({
    search: searchInput.value,
    studyYear: parseStudyYear(studyYearInput.value),
    page: 1,
  })
}

const statusOptions = groupStatuses.map((status) => ({
  value: status,
  label: groupStatusLabels[status],
}))

function setStatus(value: string | undefined) {
  const status = groupStatuses.find((item) => item === value) ?? 'ACTIVE'
  applyFilters({ status, page: 1 })
}

const yearsQuery = useQuery({
  queryKey: ['groups', 'academic-years'],
  queryFn: () => api.academicYears(),
})
const years = computed(() => yearsQuery.data.value ?? [])
const yearsLoading = computed(
  () => yearsQuery.isPending.value || (yearsQuery.isError.value && yearsQuery.isFetching.value),
)
const yearsError = computed(() =>
  yearsQuery.isError.value ? groupErrorMessage(yearsQuery.error.value) : '',
)
const yearFilterOptions = computed(() => [
  { value: 'all', label: 'Все учебные годы' },
  ...[...years.value]
    .sort((left, right) => right.startDate.localeCompare(left.startDate))
    .map((year) => ({ value: year.id, label: year.name })),
])

function setAcademicYear(value: string | undefined) {
  applyFilters({
    academicYearId: value && value !== 'all' ? value : undefined,
    page: 1,
  })
}

const hasFilters = computed(
  () =>
    !!filters.value.search.trim() ||
    filters.value.status !== 'ACTIVE' ||
    !!filters.value.academicYearId ||
    filters.value.studyYear !== undefined,
)

const extraCount = computed(
  () => Number(!!filters.value.academicYearId) + Number(filters.value.studyYear !== undefined),
)
const expanded = ref(extraCount.value > 0)

function resetFilters() {
  clearTimers()
  searchInput.value = ''
  studyYearInput.value = ''
  applyFilters({
    search: '',
    status: 'ACTIVE',
    academicYearId: undefined,
    studyYear: undefined,
    page: 1,
  })
}

const listQuery = useQuery({
  queryKey: computed(() => ['groups', 'list', groupListQuery(filters.value)]),
  queryFn: () => api.list(groupListQuery(filters.value)),
})
const { data, isPending, isError, isFetching, error, refetch } = listQuery
const groups = computed(() => data.value?.items ?? [])
const total = computed(() => data.value?.total ?? 0)
const totalPages = computed(() => data.value?.totalPages ?? 0)
const listError = computed(() => (isError.value ? groupErrorMessage(error.value) : ''))
const listLoading = computed(() => isPending.value || (isError.value && isFetching.value))
const pageLabel = computed(() =>
  total.value
    ? `Страница ${filters.value.page} из ${Math.max(1, totalPages.value)} · всего ${total.value}`
    : '',
)

watch(data, (page) => {
  if (page && page.page > Math.max(1, page.totalPages) && !page.items.length) {
    applyFilters({ page: Math.max(1, page.totalPages) })
  }
})

function changePage(page: number) {
  if (page < 1 || page > totalPages.value) return
  applyFilters({ page })
}

async function refreshGroups() {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['groups'] }),
    queryClient.invalidateQueries({ queryKey: ['memberships'] }),
    queryClient.invalidateQueries({ queryKey: ['students'] }),
  ])
}

const created = ref<CreatedGroup | null>(null)
const detailId = ref<string | null>(null)
watch(
  () => route.query.group,
  (group) => {
    if (typeof group === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(group)) {
      detailId.value = group
      void router.replace({ query: groupQuery(filters.value) })
    }
  },
  { immediate: true },
)
watch(filters, () => {
  created.value = null
})
const detailOpen = computed({
  get: () => !!detailId.value,
  set: (value: boolean) => {
    if (!value) detailId.value = null
  },
})

function openDetail(group: GroupView) {
  detailId.value = group.id
}

const returnDetailId = ref<string | null>(null)

async function maybeReturnToDetail() {
  const id = returnDetailId.value
  returnDetailId.value = null
  if (!id) return
  await nextTick()
  detailId.value = id
}

const groupFormOpen = ref(false)
const groupFormMode = ref<'create' | 'edit'>('create')
const editingGroup = ref<GroupView | null>(null)

const createGroupMutation = useMutation({
  mutationFn: (payload: GroupFormPayload) =>
    api.create({
      code: payload.code,
      name: payload.name,
      description: payload.description,
      admissionYear: payload.admissionYear,
      academicYearId: payload.academicYearId!,
      studyYear: payload.studyYear!,
    }),
})
const updateGroupMutation = useMutation({
  mutationFn: ({ id, payload }: { id: string; payload: GroupFormPayload }) =>
    api.update(id, {
      code: payload.code,
      name: payload.name,
      description: payload.description,
      admissionYear: payload.admissionYear,
    }),
})

const groupFormSaving = computed(
  () => createGroupMutation.isPending.value || updateGroupMutation.isPending.value,
)
const groupFormError = computed(() => {
  const error =
    groupFormMode.value === 'create'
      ? createGroupMutation.error.value
      : updateGroupMutation.error.value
  return error ? groupErrorMessage(error) : ''
})

function openCreateGroup() {
  detailId.value = null
  returnDetailId.value = null
  groupFormMode.value = 'create'
  editingGroup.value = null
  createGroupMutation.reset()
  updateGroupMutation.reset()
  groupFormOpen.value = true
}

function openEditGroup(group: GroupView, fromDetail = false) {
  detailId.value = null
  returnDetailId.value = fromDetail ? group.id : null
  groupFormMode.value = 'edit'
  editingGroup.value = group
  createGroupMutation.reset()
  updateGroupMutation.reset()
  groupFormOpen.value = true
}

async function submitGroupForm(payload: GroupFormPayload) {
  try {
    if (groupFormMode.value === 'create') {
      created.value = await createGroupMutation.mutateAsync(payload)
      groupFormOpen.value = false
      await refreshGroups()
      props.notify('Группа создана')
    } else if (editingGroup.value) {
      await updateGroupMutation.mutateAsync({ id: editingGroup.value.id, payload })
      groupFormOpen.value = false
      await refreshGroups()
      await maybeReturnToDetail()
      props.notify('Изменения сохранены')
    }
  } catch {
    // The mutation error is shown inside the form.
  }
}

const stateFormOpen = ref(false)
const stateFormMode = ref<'create' | 'edit'>('create')
const stateFormGroup = ref<GroupView | null>(null)
const editingState = ref<StateView | null>(null)
const stateFormGroupId = computed(() => stateFormGroup.value?.id ?? null)
const stateFormStatesQuery = useQuery({
  queryKey: computed(() => ['groups', 'states', stateFormGroupId.value]),
  queryFn: () => api.states(stateFormGroupId.value!),
  enabled: computed(
    () => stateFormOpen.value && stateFormMode.value === 'create' && !!stateFormGroupId.value,
  ),
})
const stateFormExistingStates = computed(() => stateFormStatesQuery.data.value ?? [])

const createStateMutation = useMutation({
  mutationFn: ({ groupId, payload }: { groupId: string; payload: StateFormPayload }) =>
    api.createState(groupId, {
      academicYearId: payload.academicYearId!,
      studyYear: payload.studyYear,
    }),
})
const updateStateMutation = useMutation({
  mutationFn: ({
    groupId,
    stateId,
    payload,
  }: {
    groupId: string
    stateId: string
    payload: StateFormPayload
  }) => api.updateState(groupId, stateId, { studyYear: payload.studyYear }),
})

const stateFormSaving = computed(
  () => createStateMutation.isPending.value || updateStateMutation.isPending.value,
)
const stateFormError = computed(() => {
  const error =
    stateFormMode.value === 'create'
      ? createStateMutation.error.value
      : updateStateMutation.error.value
  return error ? groupErrorMessage(error) : ''
})

function openAddState(group: GroupView, fromDetail = false) {
  detailId.value = null
  returnDetailId.value = fromDetail ? group.id : null
  stateFormMode.value = 'create'
  stateFormGroup.value = group
  editingState.value = null
  createStateMutation.reset()
  updateStateMutation.reset()
  stateFormOpen.value = true
}

function openEditState(payload: { group: GroupView; state: StateView }, fromDetail = false) {
  detailId.value = null
  returnDetailId.value = fromDetail ? payload.group.id : null
  stateFormMode.value = 'edit'
  stateFormGroup.value = payload.group
  editingState.value = payload.state
  createStateMutation.reset()
  updateStateMutation.reset()
  stateFormOpen.value = true
}

async function submitStateForm(payload: StateFormPayload) {
  const group = stateFormGroup.value
  if (!group) return
  try {
    if (stateFormMode.value === 'create') {
      await createStateMutation.mutateAsync({ groupId: group.id, payload })
      stateFormOpen.value = false
      await refreshGroups()
      await maybeReturnToDetail()
      props.notify('Годовой состав добавлен')
    } else if (editingState.value) {
      await updateStateMutation.mutateAsync({
        groupId: group.id,
        stateId: editingState.value.id,
        payload,
      })
      stateFormOpen.value = false
      await refreshGroups()
      await maybeReturnToDetail()
      props.notify('Курс изменён')
    }
  } catch {
    // The mutation error is shown inside the form.
  }
}

type ConfirmState =
  | { kind: 'archive-group'; group: GroupView }
  | { kind: 'archive-state'; group: GroupView; state: StateView }
const confirmState = ref<ConfirmState | null>(null)
const confirmOpen = computed({
  get: () => !!confirmState.value,
  set: (value: boolean) => {
    if (!value) confirmState.value = null
  },
})

const archiveGroupMutation = useMutation({
  mutationFn: (groupId: string) => api.archive(groupId),
})
const archiveStateMutation = useMutation({
  mutationFn: ({ groupId, stateId }: { groupId: string; stateId: string }) =>
    api.archiveState(groupId, stateId),
})
const confirmLoading = computed(
  () => archiveGroupMutation.isPending.value || archiveStateMutation.isPending.value,
)
const confirmError = computed(() => {
  const state = confirmState.value
  if (!state) return ''
  const error =
    state.kind === 'archive-group'
      ? archiveGroupMutation.error.value
      : archiveStateMutation.error.value
  return error ? groupErrorMessage(error) : ''
})
const confirmTitle = computed(() =>
  confirmState.value?.kind === 'archive-state'
    ? 'Архивировать годовой состав?'
    : 'Архивировать группу?',
)
const confirmDescription = computed(() => {
  const state = confirmState.value
  if (!state) return ''
  if (state.kind === 'archive-state') {
    return `Годовой состав «${state.state.academicYear.name} · ${state.state.studyYear} курс» группы ${state.group.code} станет архивным. История сохранится, восстановить состав нельзя. Если в составе есть открытые периоды, сначала закройте или переведите студентов.`
  }
  return `Группа ${state.group.code} — ${state.group.name} станет архивной. Годовые составы и история сохранятся; открытые периоды можно будет закрыть. Восстановить группу нельзя.`
})
const confirmLabel = computed(() => 'Архивировать')

function openArchiveGroup(group: GroupView, fromDetail = false) {
  detailId.value = null
  returnDetailId.value = fromDetail ? group.id : null
  archiveGroupMutation.reset()
  archiveStateMutation.reset()
  confirmState.value = { kind: 'archive-group', group }
}

function openArchiveState(payload: { group: GroupView; state: StateView }, fromDetail = false) {
  detailId.value = null
  returnDetailId.value = fromDetail ? payload.group.id : null
  archiveGroupMutation.reset()
  archiveStateMutation.reset()
  confirmState.value = { kind: 'archive-state', group: payload.group, state: payload.state }
}

async function confirmCurrent() {
  const state = confirmState.value
  if (!state) return
  try {
    if (state.kind === 'archive-group') {
      await archiveGroupMutation.mutateAsync(state.group.id)
      confirmState.value = null
      await refreshGroups()
      await maybeReturnToDetail()
      props.notify('Группа архивирована')
    } else {
      await archiveStateMutation.mutateAsync({
        groupId: state.group.id,
        stateId: state.state.id,
      })
      confirmState.value = null
      await refreshGroups()
      await maybeReturnToDetail()
      props.notify('Годовой состав архивирован')
    }
  } catch {
    // The mutation error is shown inside the confirm dialog.
  }
}
const filterMotion = useMotionAllowed()
</script>

<template>
  <div class="space-y-4 md:space-y-5">
    <header class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <nav aria-label="Навигационная цепочка" class="hk-caption text-muted-ink">
          <RouterLink
            :to="{ name: 'space-teacher' }"
            class="text-link underline underline-offset-4"
          >
            Преподавание
          </RouterLink>
          <span aria-hidden="true"> / </span>
          <span>Группы</span>
        </nav>
        <h1 class="hk-title text-heading mt-2">
          Группы<span v-if="total" class="hk-ui text-muted-ink ml-2 align-middle"
            >· {{ total }}</span
          >
        </h1>
      </div>
      <HkButton type="button" @click="openCreateGroup">
        <template #leading><Plus /></template>
        Добавить группу
      </HkButton>
    </header>

    <form role="search" @submit.prevent="submitSearch">
      <div
        class="grid gap-3 items-end md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.65fr)_auto]"
      >
        <HkFormField label="Поиск">
          <HkInput
            v-model="searchInput"
            name="search"
            type="search"
            placeholder="Код или название группы"
          /> </HkFormField
        ><HkFormField label="Статус группы">
          <HkSelect
            :model-value="filters.status"
            :options="statusOptions"
            @update:model-value="setStatus"
          />
        </HkFormField>
        <div class="flex flex-wrap gap-2">
          <HkButton
            variant="secondary"
            :aria-expanded="expanded"
            aria-controls="extra-filters"
            @click="expanded = !expanded"
            ><template #leading><SlidersHorizontal /></template>Фильтры{{
              extraCount ? ' · ' + extraCount : ''
            }}</HkButton
          >
          <HkButton v-if="hasFilters" variant="ghost" @click="resetFilters">
            <template #leading><RotateCcw /></template>Сбросить
          </HkButton>
        </div>
      </div>
      <div
        id="extra-filters"
        class="hk-collapse"
        :data-motion="filterMotion"
        :data-open="expanded"
        :inert="!expanded"
      >
        <div>
          <div class="pt-4">
            <div class="grid gap-3 sm:grid-cols-2 bg-subtle rounded-panel p-3">
              <HkFormField label="Учебный год">
                <HkSelect
                  :model-value="filters.academicYearId ?? 'all'"
                  :options="yearFilterOptions"
                  @update:model-value="setAcademicYear"
                /> </HkFormField
              ><HkFormField label="Курс">
                <HkInput
                  v-model="studyYearInput"
                  name="studyYear"
                  inputmode="numeric"
                  maxlength="5"
                  placeholder="Например, 2"
                />
              </HkFormField>
            </div>
          </div>
        </div>
      </div>
    </form>

    <HkNote v-if="created" tone="success" role="status">
      Группа {{ created.code }} создана.
      <RouterLink
        class="text-link underline underline-offset-4"
        :to="{
          name: 'space-teacher-memberships',
          query: { group: created.id, state: created.initialAcademicYear.id },
        }"
        >Перейти к зачислению студентов</RouterLink
      >
    </HkNote>
    <HkLoadingRegion :pending="listLoading">
      <template #loading><GroupListSkeleton /></template>
      <div v-if="isError" class="space-y-4">
        <HkNote tone="danger" role="alert" title="Не удалось загрузить группы">
          <span class="hk-caption">{{ listError }}</span>
        </HkNote>
        <HkButton type="button" variant="secondary" @click="refetch()">Повторить</HkButton>
      </div>
      <template v-else>
        <div v-if="!groups.length" class="space-y-4">
          <HikmaEmptyState subject="groups" title="Группы не найдены">
            {{
              hasFilters
                ? 'Измените запрос или сбросьте фильтры.'
                : 'Создайте первую учебную группу.'
            }}
          </HikmaEmptyState>
          <HkButton v-if="hasFilters" type="button" variant="secondary" @click="resetFilters">
            Сбросить фильтры
          </HkButton>
        </div>
        <div v-else :aria-busy="isFetching">
          <GroupTable
            :groups="groups"
            @details="openDetail"
            @edit="openEditGroup($event)"
            @archive="openArchiveGroup($event)"
          />
          <div
            v-if="totalPages > 1"
            class="border-line text-muted-ink mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4"
          >
            <p class="hk-caption">{{ pageLabel }}</p>
            <div class="flex flex-wrap gap-2">
              <HkButton
                type="button"
                variant="secondary"
                size="sm"
                :disabled="filters.page <= 1"
                @click="changePage(filters.page - 1)"
              >
                Назад
              </HkButton>
              <HkButton
                type="button"
                variant="secondary"
                size="sm"
                :disabled="filters.page >= Math.max(1, totalPages)"
                @click="changePage(filters.page + 1)"
              >
                Вперёд
              </HkButton>
            </div>
          </div>
        </div>
      </template>
    </HkLoadingRegion>
    <GroupDetailDialog
      v-model:open="detailOpen"
      :group-id="detailId"
      :academic-year-id="filters.academicYearId"
      @edit="openEditGroup($event, true)"
      @archive="openArchiveGroup($event, true)"
      @add-state="openAddState($event, true)"
      @edit-state="openEditState($event, true)"
      @archive-state="openArchiveState($event, true)"
    />

    <GroupFormDialog
      v-model:open="groupFormOpen"
      :mode="groupFormMode"
      :group="editingGroup"
      :years="years"
      :years-loading="yearsLoading"
      :years-error="yearsError"
      :saving="groupFormSaving"
      :error="groupFormError"
      @retry-years="yearsQuery.refetch()"
      @submit="submitGroupForm"
    />

    <GroupYearFormDialog
      v-model:open="stateFormOpen"
      :mode="stateFormMode"
      :group="stateFormGroup"
      :state="editingState"
      :years="years"
      :existing-states="stateFormExistingStates"
      :saving="stateFormSaving"
      :error="stateFormError"
      @submit="submitStateForm"
    />

    <ConfirmDialog
      v-model:open="confirmOpen"
      :title="confirmTitle"
      :description="confirmDescription"
      :confirm-label="confirmLabel"
      danger
      :loading="confirmLoading"
      :error="confirmError"
      @confirm="confirmCurrent"
    >
      <RouterLink
        v-if="confirmState?.kind === 'archive-state'"
        class="text-link block underline underline-offset-4 hk-label"
        :to="{
          name: 'space-teacher-memberships',
          query: { group: confirmState.group.id, state: confirmState.state.id },
        }"
        >Открыть состав</RouterLink
      >
    </ConfirmDialog>
  </div>
</template>
