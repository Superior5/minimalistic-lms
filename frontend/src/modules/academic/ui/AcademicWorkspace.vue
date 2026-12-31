<script setup lang="ts">
import { returnTo } from '@/shared/navigation'
import { computed, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { Plus, ChevronDown } from 'lucide-vue-next'
import {
  useAcademicApi,
  type CreateAcademicYearDto,
  type TermView,
  type YearStatus,
  type YearView,
} from '../api/academicApi'
import { formatDate } from '../model/dates'
import { academicErrorMessage, blockingOfferings } from '../model/errors'
import {
  academicQuery,
  ACADEMIC_YEAR_PAGE_SIZE,
  parseAcademicQuery,
  type AcademicListFilters,
} from '../model/query'
import { yearStatusLabels, yearStatusTones } from '../model/status'
import type { TermFormPayload, YearFormPayload } from '../model/validation'
import AcademicStatusDialog from './AcademicStatusDialog.vue'
import AcademicTermFormDialog from './AcademicTermFormDialog.vue'
import AcademicTermList from './AcademicTermList.vue'
import AcademicTermsSkeleton from './AcademicTermsSkeleton.vue'
import AcademicYearDetailSkeleton from './AcademicYearDetailSkeleton.vue'
import AcademicYearFormDialog from './AcademicYearFormDialog.vue'
import AcademicYearTimeline from './AcademicYearTimeline.vue'
import AcademicYearList from './AcademicYearList.vue'
import AcademicYearListSkeleton from './AcademicYearListSkeleton.vue'
import HikmaOrnament from '@/shared/brand/HikmaOrnament.vue'
import HikmaEmptyState from '@/shared/brand/HikmaEmptyState.vue'
import { HkSkeleton } from '@/shared/ui/skeleton'
import { HkBadge } from '@/shared/ui/badge'
import { HkButton } from '@/shared/ui/button'
import { HkFormField } from '@/shared/ui/form-field'
import { HkNote } from '@/shared/ui/note'
import { HkLoadingRegion } from '@/shared/ui/loading-region'
import { HkSelect } from '@/shared/ui/select'

const props = defineProps<{
  notify: (message: string) => void
  canManage: boolean
  workspaceLabel: string
  workspaceRoute: string
}>()

const route = useRoute()
const router = useRouter()
const api = useAcademicApi()
const queryClient = useQueryClient()

const filters = computed(() => parseAcademicQuery(route.query))

function applyFilters(next: Partial<AcademicListFilters>) {
  const query = academicQuery({ ...filters.value, ...next })
  if (next.year) return router.push({ query })
  if ('year' in next) return returnTo(router, query)
  return router.replace({ query })
}

const statusValue = computed(() => filters.value.status ?? 'all')
const statusOptions = [
  { value: 'all', label: 'Все статусы' },
  { value: 'PLANNED', label: 'Запланированные' },
  { value: 'ACTIVE', label: 'Активные' },
  { value: 'CLOSED', label: 'Закрытые' },
]

function setStatus(value: string | undefined) {
  const status: YearStatus | undefined =
    value === 'PLANNED' || value === 'ACTIVE' || value === 'CLOSED' ? value : undefined
  applyFilters({ status, page: 1 })
}

const hasFilters = computed(() => filters.value.status !== undefined || filters.value.page > 1)

function resetFilters() {
  applyFilters({ status: undefined, page: 1 })
}

const expanded = ref(false)
const yearToggle = ref<HTMLButtonElement>()
function selectYear(year: YearView) {
  if (expanded.value) {
    expanded.value = false
    yearToggle.value?.focus()
  }
  applyFilters({ year: year.id })
}

function clearYear() {
  applyFilters({ year: undefined })
}

const listQuery = useQuery({
  queryKey: computed(() => [
    'academic',
    'years',
    filters.value.page,
    filters.value.status ?? 'all',
  ]),
  queryFn: () =>
    api.listYears({
      page: filters.value.page,
      limit: ACADEMIC_YEAR_PAGE_SIZE,
      ...(filters.value.status ? { status: filters.value.status } : {}),
    }),
})

const years = computed(() => listQuery.data.value?.items ?? [])
const total = computed(() => listQuery.data.value?.total ?? 0)
const totalPages = computed(() => listQuery.data.value?.totalPages ?? 0)
const listLoading = computed(
  () => listQuery.isPending.value || (listQuery.isError.value && listQuery.isFetching.value),
)
const listFetching = computed(() => listQuery.isFetching.value)
const listError = computed(() =>
  listQuery.isError.value ? academicErrorMessage(listQuery.error.value) : '',
)
const pageLabel = computed(() =>
  total.value
    ? `Страница ${filters.value.page} из ${Math.max(1, totalPages.value)} · всего ${total.value}`
    : '',
)
const listEmptyText = computed(() => {
  if (hasFilters.value) return 'Измените фильтр или сбросьте его.'
  return props.canManage
    ? 'Добавьте первый учебный год, чтобы планировать семестры.'
    : 'Учебные годы появятся после создания администратором.'
})

function changePage(page: number) {
  if (page < 1 || page > totalPages.value) return
  applyFilters({ page })
}

const activeQuery = useQuery({
  queryKey: ['academic', 'active-year'],
  queryFn: () => api.activeYear(),
})
const activeYear = computed(() => activeQuery.data.value ?? null)
const activeLoading = computed(
  () => activeQuery.isPending.value || (activeQuery.isError.value && activeQuery.isFetching.value),
)
const activeError = computed(() =>
  activeQuery.isError.value ? academicErrorMessage(activeQuery.error.value) : '',
)

const selectedYearId = computed(
  () => filters.value.year ?? activeYear.value?.id ?? years.value[0]?.id ?? null,
)
const listedYear = computed(() => {
  const id = selectedYearId.value
  if (!id) return null
  if (activeYear.value?.id === id) return activeYear.value
  return years.value.find((year) => year.id === id) ?? null
})
const selectedYearQuery = useQuery({
  queryKey: computed(() => ['academic', 'year', selectedYearId.value]),
  queryFn: () => api.getYear(selectedYearId.value!),
  enabled: computed(() => !!selectedYearId.value && !listedYear.value),
})
const fetchedYear = computed(() => {
  const data = selectedYearQuery.data.value
  return data && data.id === selectedYearId.value ? data : null
})
const selectedYear = computed(() => listedYear.value ?? fetchedYear.value)
const selectedYearError = computed(() =>
  selectedYearId.value && !selectedYear.value && selectedYearQuery.isError.value
    ? academicErrorMessage(selectedYearQuery.error.value)
    : '',
)
const yearLoading = computed(
  () =>
    (!selectedYearId.value && (listLoading.value || activeLoading.value)) ||
    (!!selectedYearId.value &&
      !selectedYear.value &&
      !selectedYearError.value &&
      (selectedYearQuery.isPending.value || selectedYearQuery.isFetching.value)),
)

const termsQuery = useQuery({
  queryKey: computed(() => ['academic', 'terms', selectedYearId.value]),
  queryFn: () => api.listTerms(selectedYearId.value!),
  enabled: computed(() => !!selectedYear.value),
})
const terms = computed(() => termsQuery.data.value ?? [])
const termsLoading = computed(
  () =>
    !!selectedYear.value &&
    (termsQuery.isPending.value || (termsQuery.isError.value && termsQuery.isFetching.value)),
)
const termsFetching = computed(() => termsQuery.isFetching.value)
const termsError = computed(() =>
  termsQuery.isError.value ? academicErrorMessage(termsQuery.error.value) : '',
)
const suggestedTermNumber = computed(
  () => terms.value.reduce((highest, term) => Math.max(highest, term.number), 0) + 1,
)

async function refreshCalendar() {
  await queryClient.invalidateQueries({ queryKey: ['academic'] })
}

const yearFormOpen = ref(false)
const yearFormMode = ref<'create' | 'edit'>('create')
const editingYear = ref<YearView | null>(null)
const createYearMutation = useMutation({
  mutationFn: (body: CreateAcademicYearDto) => api.createYear(body),
})
const updateYearMutation = useMutation({
  mutationFn: ({ id, payload }: { id: string; payload: YearFormPayload }) =>
    api.updateYear(id, payload),
})
const yearFormSaving = computed(
  () => createYearMutation.isPending.value || updateYearMutation.isPending.value,
)
const yearFormError = computed(() => {
  const error =
    yearFormMode.value === 'create'
      ? createYearMutation.error.value
      : updateYearMutation.error.value
  return error ? academicErrorMessage(error) : ''
})

function resetYearMutations() {
  createYearMutation.reset()
  updateYearMutation.reset()
}

function openCreateYear() {
  resetYearMutations()
  yearFormMode.value = 'create'
  editingYear.value = null
  yearFormOpen.value = true
}

function openEditYear(year: YearView) {
  resetYearMutations()
  yearFormMode.value = 'edit'
  editingYear.value = year
  yearFormOpen.value = true
}

async function submitYearForm(payload: YearFormPayload) {
  try {
    if (yearFormMode.value === 'create') {
      const created = await createYearMutation.mutateAsync({
        name: payload.name,
        startDate: payload.startDate ?? '',
        endDate: payload.endDate ?? '',
      })
      yearFormOpen.value = false
      await refreshCalendar()
      await router.replace({
        query: academicQuery({ page: 1, status: undefined, year: created.id }),
      })
      props.notify('Учебный год создан')
    } else if (editingYear.value) {
      const yearId = editingYear.value.id
      await updateYearMutation.mutateAsync({ id: yearId, payload })
      yearFormOpen.value = false
      await refreshCalendar()
      await router.replace({
        query: academicQuery({ ...filters.value, year: yearId }),
      })
      props.notify('Изменения сохранены')
    }
  } catch {
    // The mutation error is shown inside the form dialog.
  }
}

const termFormOpen = ref(false)
const termFormMode = ref<'create' | 'edit'>('create')
const editingTerm = ref<TermView | null>(null)
const createTermMutation = useMutation({
  mutationFn: ({ yearId, payload }: { yearId: string; payload: TermFormPayload }) =>
    api.createTerm(yearId, payload),
})
const updateTermMutation = useMutation({
  mutationFn: ({ id, payload }: { id: string; payload: TermFormPayload }) =>
    api.updateTerm(id, payload),
})
const termFormSaving = computed(
  () => createTermMutation.isPending.value || updateTermMutation.isPending.value,
)
const termFormError = computed(() => {
  const error =
    termFormMode.value === 'create'
      ? createTermMutation.error.value
      : updateTermMutation.error.value
  return error ? academicErrorMessage(error) : ''
})

function resetTermMutations() {
  createTermMutation.reset()
  updateTermMutation.reset()
}

function openCreateTerm() {
  if (!selectedYear.value) return
  resetTermMutations()
  termFormMode.value = 'create'
  editingTerm.value = null
  termFormOpen.value = true
}

function openEditTerm(term: TermView) {
  resetTermMutations()
  termFormMode.value = 'edit'
  editingTerm.value = term
  termFormOpen.value = true
}

async function submitTermForm(payload: TermFormPayload) {
  try {
    if (termFormMode.value === 'create') {
      if (!selectedYear.value) return
      await createTermMutation.mutateAsync({ yearId: selectedYear.value.id, payload })
      termFormOpen.value = false
      await refreshCalendar()
      props.notify('Семестр создан')
    } else if (editingTerm.value) {
      await updateTermMutation.mutateAsync({ id: editingTerm.value.id, payload })
      termFormOpen.value = false
      await refreshCalendar()
      props.notify('Изменения семестра сохранены')
    }
  } catch {
    // The mutation error is shown inside the form dialog.
  }
}

type StatusState =
  | { kind: 'activate-year'; year: YearView }
  | { kind: 'close-year'; year: YearView }
  | { kind: 'close-term'; term: TermView }
  | { kind: 'reopen-term'; term: TermView }

const statusState = ref<StatusState | null>(null)
const statusOpen = computed({
  get: () => !!statusState.value,
  set: (value: boolean) => {
    if (!value) statusState.value = null
  },
})
const activateYearMutation = useMutation({ mutationFn: (id: string) => api.activateYear(id) })
const closeYearMutation = useMutation({ mutationFn: (id: string) => api.closeYear(id) })
const closeTermMutation = useMutation({
  mutationFn: ({ id, reason }: { id: string; reason: string }) =>
    api.closeTerm(id, reason ? { reason } : {}),
})
const reopenTermMutation = useMutation({
  mutationFn: ({ id, reason }: { id: string; reason: string }) => api.reopenTerm(id, { reason }),
})

function resetStatusMutations() {
  activateYearMutation.reset()
  closeYearMutation.reset()
  closeTermMutation.reset()
  reopenTermMutation.reset()
}

function openStatus(next: StatusState) {
  resetStatusMutations()
  statusState.value = next
}

const statusErrorObject = computed(() => {
  const state = statusState.value
  if (!state) return null
  if (state.kind === 'activate-year') return activateYearMutation.error.value ?? null
  if (state.kind === 'close-year') return closeYearMutation.error.value ?? null
  if (state.kind === 'close-term') return closeTermMutation.error.value ?? null
  return reopenTermMutation.error.value ?? null
})
const statusLoading = computed(() => {
  const state = statusState.value
  if (!state) return false
  if (state.kind === 'activate-year') return activateYearMutation.isPending.value
  if (state.kind === 'close-year') return closeYearMutation.isPending.value
  if (state.kind === 'close-term') return closeTermMutation.isPending.value
  return reopenTermMutation.isPending.value
})
const statusError = computed(() =>
  statusErrorObject.value ? academicErrorMessage(statusErrorObject.value) : '',
)
const statusBlockers = computed(() => blockingOfferings(statusErrorObject.value))
const statusTitle = computed(() => {
  const state = statusState.value
  if (!state) return ''
  if (state.kind === 'activate-year') return 'Активировать учебный год?'
  if (state.kind === 'close-year') return 'Закрыть учебный год?'
  if (state.kind === 'close-term') return 'Закрыть семестр?'
  return 'Переоткрыть семестр?'
})
const statusDescription = computed(() => {
  const state = statusState.value
  if (!state) return ''
  if (state.kind === 'activate-year')
    return `Учебный год «${state.year.name}» станет активным. Предварительно текущий активный год должен быть закрыт.`
  if (state.kind === 'close-year')
    return `Учебный год «${state.year.name}» будет закрыт. Отменить закрытие нельзя. Год и семестры станут доступны только для просмотра. Перевод студентов выполняется отдельно.`
  if (state.kind === 'close-term')
    return `Семестр ${state.term.number} «${state.term.name}» будет закрыт для изменений. Это действие можно отменить только переоткрытием с указанием причины.`
  return `Семестр ${state.term.number} «${state.term.name}» снова откроется для изменений. Причина обязательна и сохранится в журнале.`
})
const statusConfirmLabel = computed(() => {
  const state = statusState.value
  if (!state) return ''
  if (state.kind === 'activate-year') return 'Активировать'
  if (state.kind === 'close-year') return 'Закрыть год'
  if (state.kind === 'close-term') return 'Закрыть семестр'
  return 'Переоткрыть'
})
const statusDanger = computed(
  () => statusState.value?.kind === 'close-year' || statusState.value?.kind === 'close-term',
)
const statusReason = computed(() => {
  const state = statusState.value
  if (state?.kind === 'close-term')
    return {
      required: false,
      label: 'Причина закрытия',
      hint: 'Необязательно. Если указать, причина сохранится в журнале изменений.',
    }
  if (state?.kind === 'reopen-term')
    return {
      required: true,
      label: 'Причина переоткрытия',
      hint: 'Причина обязательна и сохранится в журнале изменений.',
    }
  return null
})

async function confirmStatus(reason: string) {
  const state = statusState.value
  if (!state) return
  try {
    if (state.kind === 'activate-year') {
      const yearId = state.year.id
      await activateYearMutation.mutateAsync(yearId)
      statusState.value = null
      await refreshCalendar()
      await router.replace({
        query: academicQuery({ ...filters.value, year: yearId }),
      })
      props.notify('Учебный год активирован')
    } else if (state.kind === 'close-year') {
      const yearId = state.year.id
      await closeYearMutation.mutateAsync(yearId)
      statusState.value = null
      await refreshCalendar()
      await router.replace({
        query: academicQuery({ ...filters.value, year: yearId }),
      })
      props.notify('Учебный год закрыт')
    } else if (state.kind === 'close-term') {
      await closeTermMutation.mutateAsync({ id: state.term.id, reason })
      statusState.value = null
      await refreshCalendar()
      props.notify('Семестр закрыт')
    } else {
      await reopenTermMutation.mutateAsync({ id: state.term.id, reason })
      statusState.value = null
      await refreshCalendar()
      props.notify('Семестр переоткрыт')
    }
  } catch {
    // The mutation error is shown inside the confirmation dialog.
  }
}
</script>

<template>
  <div class="space-y-6">
    <header class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <nav aria-label="Навигационная цепочка" class="hk-caption text-muted-ink">
          <RouterLink :to="{ name: workspaceRoute }" class="text-link underline underline-offset-4">
            {{ workspaceLabel }}
          </RouterLink>
          <span aria-hidden="true"> / </span>
          <span>Календарь</span>
        </nav>
        <h1 class="hk-display text-heading mt-3">Календарь</h1>
      </div>
      <HkButton v-if="canManage" type="button" variant="secondary" @click="openCreateYear">
        <template #leading><Plus /></template>
        Добавить учебный год
      </HkButton>
    </header>
    <HikmaOrnament />

    <div class="grid items-start gap-6 xl:grid-cols-[minmax(0,35fr)_minmax(0,65fr)]">
      <section aria-labelledby="years-title" class="min-w-0">
        <button
          ref="yearToggle"
          type="button"
          class="border-line bg-surface rounded-control flex w-full items-center justify-between gap-2 border p-3 text-left xl:hidden focus-visible:outline-2 focus-visible:outline-focus"
          :aria-expanded="expanded"
          aria-controls="academic-years"
          @click="expanded = !expanded"
        >
          <span class="hk-label wrap-anywhere"
            >Учебные годы · {{ selectedYear?.name ?? 'Выбрать' }}</span
          >
          <ChevronDown :size="18" aria-hidden="true" :class="{ 'rotate-180': expanded }" />
        </button>
        <div id="academic-years" :class="expanded ? 'max-xl:mt-4' : 'max-xl:hidden'">
          <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 id="years-title" class="hk-section text-heading">Учебные годы</h2>
            <HkFormField label="Статус" class="min-w-0 [&>label]:sr-only">
              <HkSelect
                size="sm"
                :model-value="statusValue"
                :options="statusOptions"
                @update:model-value="setStatus"
              />
            </HkFormField>
            <HkButton v-if="hasFilters" size="sm" variant="ghost" @click="resetFilters"
              >Сбросить</HkButton
            >
          </div>
          <HkLoadingRegion :pending="listLoading">
            <template #loading><AcademicYearListSkeleton /></template>
            <div v-if="listError" class="space-y-4">
              <HkNote tone="danger" role="alert" title="Не удалось загрузить учебные годы">
                <span class="hk-caption">{{ listError }}</span>
              </HkNote>
              <HkButton type="button" variant="secondary" @click="listQuery.refetch()">
                Повторить
              </HkButton>
            </div>
            <template v-else>
              <div v-if="!years.length" class="space-y-4">
                <HikmaEmptyState subject="years" title="Учебные годы не найдены">{{
                  listEmptyText
                }}</HikmaEmptyState>
                <HkButton v-if="hasFilters" type="button" variant="secondary" @click="resetFilters">
                  Сбросить фильтры
                </HkButton>
              </div>
              <div v-else :aria-busy="listFetching">
                <AcademicYearList
                  :years="years"
                  :selected-id="selectedYearId ?? undefined"
                  @select="selectYear"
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
        </div>
      </section>

      <section aria-label="Учебный год" class="min-w-0 space-y-4">
        <HkLoadingRegion :pending="activeLoading">
          <template #loading>
            <div role="status" class="flex h-5 items-center">
              <span class="sr-only">Загружаем активный учебный год…</span>
              <HkSkeleton width="12rem" height="0.8125rem" />
            </div>
          </template>
          <div v-if="activeError" class="space-y-4">
            <HkNote tone="danger" role="alert" title="Не удалось загрузить активный учебный год">
              <span class="hk-caption">{{ activeError }}</span>
            </HkNote>
            <HkButton type="button" variant="secondary" @click="activeQuery.refetch()">
              Повторить
            </HkButton>
          </div>
          <div
            v-else-if="activeYear"
            class="hk-caption text-muted-ink flex flex-wrap items-center gap-2"
          >
            <span>Активный учебный год</span>
            <span
              v-if="activeYear.id === selectedYearId"
              class="text-heading font-medium wrap-anywhere"
              >{{ activeYear.name }}</span
            >
            <button
              v-else
              type="button"
              class="text-link cursor-pointer underline underline-offset-4 wrap-anywhere"
              @click="selectYear(activeYear)"
            >
              {{ activeYear.name }} →
            </button>
          </div>
          <HkNote v-else tone="note" title="Активный учебный год не выбран">
            <span class="hk-caption">
              {{
                canManage
                  ? 'Создайте учебный год и активируйте его, чтобы семестры считались текущими.'
                  : 'Администратор ещё не активировал учебный год.'
              }}
            </span>
          </HkNote>
        </HkLoadingRegion>
        <HkLoadingRegion :pending="yearLoading">
          <template #loading><AcademicYearDetailSkeleton /></template>
          <div
            v-if="selectedYearError"
            class="bg-surface border-line rounded-panel space-y-4 border p-5"
          >
            <HkNote tone="danger" role="alert" title="Не удалось загрузить учебный год">
              <span class="hk-caption">{{ selectedYearError }}</span>
            </HkNote>
            <div class="flex flex-wrap gap-2">
              <HkButton type="button" variant="secondary" @click="selectedYearQuery.refetch()">
                Повторить
              </HkButton>
              <HkButton type="button" variant="ghost" @click="clearYear">
                Выбрать другой год
              </HkButton>
            </div>
          </div>
          <div
            v-else-if="selectedYear"
            class="bg-surface border-line rounded-panel space-y-6 border p-5"
          >
            <header class="flex flex-wrap items-start justify-between gap-4">
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <h2 id="year-detail-title" class="hk-section text-heading wrap-anywhere">
                    {{ selectedYear.name }}
                  </h2>
                  <HkBadge
                    :label="yearStatusLabels[selectedYear.status]"
                    :tone="yearStatusTones[selectedYear.status]"
                  />
                </div>
                <p class="hk-caption text-muted-ink mt-1">
                  {{ formatDate(selectedYear.startDate) }} — {{ formatDate(selectedYear.endDate) }}
                </p>
              </div>
              <div
                v-if="canManage && selectedYear.status !== 'CLOSED'"
                class="flex flex-wrap gap-2"
              >
                <HkButton
                  v-if="selectedYear.status === 'PLANNED' || selectedYear.status === 'ACTIVE'"
                  type="button"
                  size="sm"
                  variant="secondary"
                  @click="openEditYear(selectedYear)"
                >
                  {{ selectedYear.status === 'ACTIVE' ? 'Переименовать' : 'Редактировать' }}
                </HkButton>
                <HkButton
                  v-if="
                    selectedYear.status === 'PLANNED' &&
                    !activeYear &&
                    !activeLoading &&
                    !activeError
                  "
                  type="button"
                  size="sm"
                  @click="openStatus({ kind: 'activate-year', year: selectedYear })"
                >
                  Активировать
                </HkButton>
                <HkButton
                  v-if="selectedYear.status === 'ACTIVE'"
                  type="button"
                  size="sm"
                  variant="danger"
                  @click="openStatus({ kind: 'close-year', year: selectedYear })"
                >
                  Закрыть год
                </HkButton>
              </div>
            </header>

            <HkNote v-if="selectedYear.status === 'CLOSED'" tone="note">
              Учебный год закрыт. Календарь доступен только для просмотра.
            </HkNote>

            <AcademicYearTimeline
              v-if="terms.length && !termsError"
              :year="selectedYear"
              :terms="terms"
            />
            <section aria-labelledby="terms-title" class="space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <h3 id="terms-title" class="hk-section text-heading">Семестры</h3>
                <HkButton
                  v-if="canManage && selectedYear.status !== 'CLOSED'"
                  type="button"
                  size="sm"
                  :variant="
                    selectedYear.status === 'PLANNED' && !activeYear ? 'secondary' : 'primary'
                  "
                  :disabled="termsLoading || !!termsError"
                  @click="openCreateTerm"
                >
                  <template #leading><Plus /></template>
                  Добавить семестр
                </HkButton>
              </div>

              <HkLoadingRegion :pending="termsLoading">
                <template #loading><AcademicTermsSkeleton /></template>
                <div v-if="termsError" class="space-y-4">
                  <HkNote tone="danger" role="alert" title="Не удалось загрузить семестры">
                    <span class="hk-caption">{{ termsError }}</span>
                  </HkNote>
                  <HkButton type="button" variant="secondary" @click="termsQuery.refetch()">
                    Повторить
                  </HkButton>
                </div>
                <div v-else-if="!terms.length" class="space-y-4">
                  <HikmaEmptyState subject="terms" title="Семестров пока нет">
                    {{
                      selectedYear.status === 'CLOSED'
                        ? 'В этом году нет семестров.'
                        : canManage
                          ? 'Добавьте семестр в пределах учебного года.'
                          : 'Администратор ещё не добавил семестры.'
                    }}
                  </HikmaEmptyState>
                </div>
                <div v-else :aria-busy="termsFetching">
                  <AcademicTermList
                    :terms="terms"
                    :can-manage="canManage"
                    :year-closed="selectedYear.status === 'CLOSED'"
                    @edit="openEditTerm"
                    @close="openStatus({ kind: 'close-term', term: $event })"
                    @reopen="openStatus({ kind: 'reopen-term', term: $event })"
                  />
                </div>
              </HkLoadingRegion>
            </section>
            <div
              v-if="canManage && selectedYear.status === 'PLANNED' && activeYear"
              class="border-line text-muted-ink hk-caption border-t pt-4"
            >
              Чтобы активировать {{ selectedYear.name }}, сначала закройте текущий учебный год.
              <button
                type="button"
                class="text-link mt-2 block cursor-pointer font-medium underline underline-offset-4 wrap-anywhere"
                @click="selectYear(activeYear)"
              >
                Перейти к {{ activeYear.name }} →
              </button>
            </div>
          </div>
          <div v-else class="bg-surface border-line rounded-panel border p-5">
            <HkNote tone="note" title="Учебный год не выбран">
              <span class="hk-caption">
                Выберите учебный год из списка, чтобы посмотреть семестры.
              </span>
            </HkNote>
          </div>
        </HkLoadingRegion>
      </section>
    </div>

    <AcademicYearFormDialog
      v-model:open="yearFormOpen"
      :mode="yearFormMode"
      :year="editingYear"
      :example="selectedYear"
      :saving="yearFormSaving"
      :error="yearFormError"
      @submit="submitYearForm"
    />

    <AcademicTermFormDialog
      v-if="selectedYear"
      v-model:open="termFormOpen"
      :mode="termFormMode"
      :term="editingTerm"
      :year="selectedYear"
      :terms="terms"
      :suggested-number="suggestedTermNumber"
      :saving="termFormSaving"
      :error="termFormError"
      @submit="submitTermForm"
    />

    <AcademicStatusDialog
      v-model:open="statusOpen"
      :title="statusTitle"
      :description="statusDescription"
      :confirm-label="statusConfirmLabel"
      :danger="statusDanger"
      :loading="statusLoading"
      :error="statusError"
      :blockers="statusBlockers"
      :reason="statusReason"
      @confirm="confirmStatus"
    />
  </div>
</template>
