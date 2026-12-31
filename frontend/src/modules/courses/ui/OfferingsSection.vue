<script setup lang="ts">
import { returnTo } from '@/shared/navigation'
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { Plus, RotateCcw } from 'lucide-vue-next'
import {
  useCoursesApi,
  type CourseView,
  type CreateCourseOfferingDto,
  type OfferingView,
  type TermView,
  type UpdateCourseOfferingDto,
  type YearView,
} from '../api/coursesApi'
import { courseErrorMessage } from '../model/errors'
import { offeringActions } from '../model/offeringActions'
import { courseQuery, offeringListQuery, parseCourseQuery } from '../model/query'
import { offeringStatusLabels, offeringStatuses } from '../model/status'
import type { OfferingFormPayload } from '../model/validation'
import ConfirmDialog from './ConfirmDialog.vue'
import FilterDisclosure from './FilterDisclosure.vue'
import OfferingDetailPanel from './OfferingDetailPanel.vue'
import OfferingFormDialog from './OfferingFormDialog.vue'
import OfferingListSkeleton from './OfferingListSkeleton.vue'
import OfferingPanels from './OfferingPanels.vue'
import OfferingTable from './OfferingTable.vue'
import HikmaEmptyState from '@/shared/brand/HikmaEmptyState.vue'
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import { HkButton } from '@/shared/ui/button'
import { HkFormField } from '@/shared/ui/form-field'
import { HkNote } from '@/shared/ui/note'
import { HkLoadingRegion } from '@/shared/ui/loading-region'
import { HkSelect } from '@/shared/ui/select'

interface OfferingTermEntry {
  value: string
  label: string
  term: TermView
  year: YearView
}

const props = defineProps<{
  course: CourseView
  mode: 'admin' | 'teacher'
  canAssignGroups: boolean
  notify: (message: string) => void
}>()

const route = useRoute()
const router = useRouter()
const api = useCoursesApi()
const queryClient = useQueryClient()

const filters = computed(() => parseCourseQuery(route.query))

function applyRouteQuery(next: Partial<ReturnType<typeof parseCourseQuery>>) {
  const query = courseQuery({ ...filters.value, ...next })
  if (next.offeringId) return router.push({ query })
  if ('offeringId' in next) return returnTo(router, query)
  return router.replace({ query })
}

const calendarQuery = useQuery({
  queryKey: ['courses', 'calendar'],
  queryFn: async () => {
    const years = await api.academicYears()
    return Promise.all(
      years.map(async (year) => ({ year, terms: await api.academicTerms(year.id) })),
    )
  },
})
const calendarLoading = computed(
  () =>
    calendarQuery.isPending.value ||
    (calendarQuery.isError.value && calendarQuery.isFetching.value),
)
const calendarError = computed(() =>
  calendarQuery.isError.value ? courseErrorMessage(calendarQuery.error.value) : '',
)
const allTerms = computed<OfferingTermEntry[]>(() =>
  (calendarQuery.data.value ?? [])
    .flatMap(({ year, terms }) =>
      terms.map((term) => ({
        value: term.id,
        label: term.name?.includes(year.name)
          ? `Семестр ${term.number} · ${term.name}`
          : `${year.name} · Семестр ${term.number}${term.name ? ' · ' + term.name : ''}`,
        term,
        year,
      })),
    )
    .sort(
      (left, right) =>
        right.year.startDate.localeCompare(left.year.startDate) ||
        left.term.number - right.term.number,
    ),
)
const openTerms = computed(() =>
  allTerms.value
    .filter((entry) => entry.year.status !== 'CLOSED' && !entry.term.closedAt)
    .map((entry) => ({ value: entry.value, label: entry.label })),
)
const termIndex = computed(() => new Map(allTerms.value.map((entry) => [entry.value, entry])))

function periodOpen(offering: OfferingView): boolean {
  const entry = termIndex.value.get(offering.academicTermId)
  if (entry) return entry.year.status !== 'CLOSED' && !entry.term.closedAt
  return !offering.academicTerm.closedAt
}

function actionsFor(offering: OfferingView) {
  return offeringActions(offering, {
    courseActive: props.course.status === 'ACTIVE',
    periodOpen: periodOpen(offering),
  })
}

const statusOptions = computed(() => [
  { value: 'all', label: 'Все статусы' },
  ...offeringStatuses.map((status) => ({
    value: status,
    label: offeringStatusLabels[status],
  })),
])
const termFilterOptions = computed(() => {
  const options = [
    { value: 'all', label: 'Все семестры' },
    ...allTerms.value.map((entry) => ({ value: entry.value, label: entry.label })),
  ]
  const current = filters.value.offeringTermId
  if (current && !allTerms.value.some((entry) => entry.value === current))
    options.push({ value: current, label: 'Выбранный семестр' })
  return options
})

function setOfferingStatus(value: string | undefined) {
  const status = offeringStatuses.find((item) => item === value)
  applyRouteQuery({ offeringStatus: status, offeringPage: 1 })
}

function setOfferingTerm(value: string | undefined) {
  applyRouteQuery({
    offeringTermId: value && value !== 'all' ? value : undefined,
    offeringPage: 1,
  })
}

const hasOfferingFilters = computed(
  () => filters.value.offeringStatus !== undefined || filters.value.offeringTermId !== undefined,
)

function resetOfferingFilters() {
  applyRouteQuery({
    offeringStatus: undefined,
    offeringTermId: undefined,
    offeringPage: 1,
  })
}

const listQuery = useQuery({
  queryKey: computed(() => [
    'courses',
    'offerings',
    props.course.id,
    offeringListQuery(filters.value),
  ]),
  queryFn: () => api.listOfferings(props.course.id, offeringListQuery(filters.value)),
})
const { data, isPending, isError, isFetching, error, refetch } = listQuery
const offerings = computed(() => data.value?.items ?? [])
const total = computed(() => data.value?.total ?? 0)
const totalPages = computed(() => data.value?.totalPages ?? 0)
const listError = computed(() => (isError.value ? courseErrorMessage(error.value) : ''))
const listLoading = computed(() => isPending.value || (isError.value && isFetching.value))
const pageLabel = computed(() =>
  total.value
    ? `Страница ${filters.value.offeringPage} из ${Math.max(1, totalPages.value)} · всего ${total.value}`
    : '',
)

watch(data, (page) => {
  if (page && page.page > Math.max(1, page.totalPages) && !page.items.length) {
    applyRouteQuery({ offeringPage: Math.max(1, page.totalPages) })
  }
})

function changeOfferingPage(page: number) {
  if (page < 1 || page > totalPages.value) return
  applyRouteQuery({ offeringPage: page })
}

const selectedId = computed(() => filters.value.offeringId ?? null)
const listedOffering = computed(() => {
  const id = selectedId.value
  return id ? (offerings.value.find((offering) => offering.id === id) ?? null) : null
})
const detailQuery = useQuery({
  queryKey: computed(() => ['courses', 'offering', props.course.id, selectedId.value]),
  queryFn: () => api.getOffering(props.course.id, selectedId.value!),
  enabled: computed(() => !!selectedId.value && !listedOffering.value && !listLoading.value),
})
const fetchedOffering = computed(() => {
  const value = detailQuery.data.value
  return value && value.id === selectedId.value ? value : null
})
const selectedOffering = computed(() => listedOffering.value ?? fetchedOffering.value)
const detailError = computed(() =>
  selectedId.value && !selectedOffering.value && detailQuery.isError.value
    ? courseErrorMessage(detailQuery.error.value)
    : '',
)
const detailLoading = computed(
  () =>
    !!selectedId.value &&
    !selectedOffering.value &&
    !detailError.value &&
    (listLoading.value || detailQuery.isPending.value || detailQuery.isFetching.value),
)

const sectionRoot = ref<HTMLElement | null>(null)
const activeOfferingFilterCount = computed(
  () => (filters.value.offeringStatus ? 1 : 0) + (filters.value.offeringTermId ? 1 : 0),
)

async function selectOffering(offering: OfferingView) {
  await applyRouteQuery({
    offeringId: offering.id,
    panel: 'enrollments',
    enrollmentSearch: '',
    enrollmentPage: 1,
    enrollmentStatus: undefined,
  })
  await nextTick()
  sectionRoot.value?.scrollIntoView({ block: 'start' })
}

function closeOffering() {
  applyRouteQuery({ offeringId: undefined })
}

const formOpen = ref(false)
const formMode = ref<'create' | 'edit'>('create')
const editingOffering = ref<OfferingView | null>(null)

const createMutation = useMutation({
  mutationFn: (payload: OfferingFormPayload) =>
    api.createOffering(props.course.id, payload as CreateCourseOfferingDto),
})
const updateMutation = useMutation({
  mutationFn: ({ id, payload }: { id: string; payload: OfferingFormPayload }) =>
    api.updateOffering(props.course.id, id, payload as UpdateCourseOfferingDto),
})
const formSaving = computed(() => createMutation.isPending.value || updateMutation.isPending.value)
const formError = computed(() => {
  const failure =
    formMode.value === 'create' ? createMutation.error.value : updateMutation.error.value
  return failure ? courseErrorMessage(failure) : ''
})

function resetOfferingMutations() {
  createMutation.reset()
  updateMutation.reset()
}

function openCreateOffering() {
  resetOfferingMutations()
  formMode.value = 'create'
  editingOffering.value = null
  formOpen.value = true
}

function openEditOffering(offering: OfferingView) {
  resetOfferingMutations()
  formMode.value = 'edit'
  editingOffering.value = offering
  formOpen.value = true
}

async function refreshOfferings() {
  await queryClient.invalidateQueries({ queryKey: ['courses'] })
}

async function submitOfferingForm(payload: OfferingFormPayload) {
  try {
    if (formMode.value === 'create') {
      const created = await createMutation.mutateAsync(payload)
      formOpen.value = false
      await refreshOfferings()
      applyRouteQuery({
        offeringId: created.id,
        offeringPage: 1,
        offeringStatus: undefined,
        offeringTermId: undefined,
      })
      props.notify('Поток создан')
    } else if (editingOffering.value) {
      await updateMutation.mutateAsync({ id: editingOffering.value.id, payload })
      formOpen.value = false
      await refreshOfferings()
      props.notify('Изменения потока сохранены')
    }
  } catch {
    // The mutation error is shown inside the form dialog.
  }
}

type OfferingStatusAction = 'activate' | 'complete' | 'archive' | 'reopen'
interface OfferingStatusState {
  offering: OfferingView
  action: OfferingStatusAction
}
const statusState = ref<OfferingStatusState | null>(null)
const statusOpen = computed({
  get: () => !!statusState.value,
  set: (value: boolean) => {
    if (!value) statusState.value = null
  },
})
const statusMutation = useMutation({
  mutationFn: ({ offering, action }: OfferingStatusState) => {
    if (action === 'activate') return api.activateOffering(props.course.id, offering.id)
    if (action === 'complete') return api.completeOffering(props.course.id, offering.id)
    if (action === 'archive') return api.archiveOffering(props.course.id, offering.id)
    return api.reopenOffering(props.course.id, offering.id)
  },
})
const statusLoading = computed(() => statusMutation.isPending.value)
const statusError = computed(() =>
  statusMutation.error.value ? courseErrorMessage(statusMutation.error.value) : '',
)
const statusTitle = computed(() => {
  if (statusState.value?.action === 'activate') return 'Открыть поток?'
  if (statusState.value?.action === 'complete') return 'Завершить поток?'
  if (statusState.value?.action === 'archive') return 'Архивировать поток?'
  if (statusState.value?.action === 'reopen') return 'Возобновить поток?'
  return ''
})
const statusDescription = computed(() => {
  const state = statusState.value
  if (!state) return ''
  const label = state.offering.title || 'Поток курса'
  if (state.action === 'activate')
    return `Поток «${label}» станет активным. Для активации курс должен быть активным, а семестр — открытым.`
  if (state.action === 'complete')
    return `Поток «${label}» будет завершён. Статусы студентов не изменятся автоматически. Пока семестр открыт, поток можно возобновить.`
  if (state.action === 'archive')
    return `Поток «${label}» станет доступен только для чтения. Архивирование необратимо.`
  return `Поток «${label}» снова станет активным. Курс должен быть активным, а семестр — открытым.`
})
const statusConfirmLabel = computed(() => {
  if (statusState.value?.action === 'activate') return 'Открыть поток'
  if (statusState.value?.action === 'complete') return 'Завершить'
  if (statusState.value?.action === 'archive') return 'Архивировать'
  if (statusState.value?.action === 'reopen') return 'Возобновить'
  return ''
})
const statusDanger = computed(() => statusState.value?.action === 'archive')

function openOfferingStatus(action: OfferingStatusAction, offering: OfferingView) {
  statusMutation.reset()
  statusState.value = { offering, action }
}

async function confirmOfferingStatus() {
  const state = statusState.value
  if (!state) return
  try {
    await statusMutation.mutateAsync(state)
    statusState.value = null
    await refreshOfferings()
    if (state.action === 'activate') props.notify('Поток открыт')
    else if (state.action === 'complete') props.notify('Поток завершён')
    else if (state.action === 'archive') props.notify('Поток архивирован')
    else props.notify('Поток возобновлён')
  } catch {
    // The mutation error is shown inside the confirmation dialog.
  }
}
</script>

<template>
  <section
    ref="sectionRoot"
    :aria-label="selectedId ? 'Выбранный поток' : 'Потоки курса'"
    class="scroll-mt-24 min-w-0 space-y-4"
  >
    <template v-if="!selectedId">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <h2 id="offerings-title" class="hk-section text-heading">Потоки</h2>
        <HkButton
          v-if="props.course.status !== 'ARCHIVED'"
          type="button"
          @click="openCreateOffering"
        >
          <template #leading><Plus /></template>
          Создать поток
        </HkButton>
      </div>
      <HkNote v-if="props.course.status === 'ARCHIVED'" tone="note">
        Курс в архиве: новые потоки недоступны.
      </HkNote>

      <HkNote
        v-if="data && !total && !hasOfferingFilters && course.status !== 'ARCHIVED'"
        title="Подготовьте курс к занятиям"
      >
        <ol class="hk-body list-decimal pl-5">
          <li>Создайте поток на нужный семестр.</li>
          <li>
            {{
              canAssignGroups
                ? 'Добавьте группу или зачислите студентов по одному.'
                : 'Зачислите студентов по одному.'
            }}
          </li>
          <li>
            Проверьте список{{ course.status === 'DRAFT' ? ', активируйте курс' : '' }} и откройте
            поток.
          </li>
        </ol></HkNote
      >
      <FilterDisclosure
        v-if="total || hasOfferingFilters"
        :compact="total <= 5"
        :active-count="activeOfferingFilterCount"
      >
        <form
          class="grid items-end gap-4 md:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_auto]"
          role="search"
          @submit.prevent
        >
          <HkFormField label="Статус потока">
            <HkSelect
              :model-value="filters.offeringStatus ?? 'all'"
              :options="statusOptions"
              @update:model-value="setOfferingStatus"
            />
          </HkFormField>
          <HkFormField label="Семестр">
            <HkSelect
              :model-value="filters.offeringTermId ?? 'all'"
              :options="termFilterOptions"
              @update:model-value="setOfferingTerm"
            />
          </HkFormField>
          <HkButton
            v-if="hasOfferingFilters"
            type="button"
            variant="ghost"
            @click="resetOfferingFilters"
          >
            <template #leading><RotateCcw /></template>
            Сбросить
          </HkButton>
        </form>
      </FilterDisclosure>

      <HkNote v-if="calendarError" tone="danger" role="alert">
        <div class="space-y-2">
          <span class="hk-caption">{{ calendarError }}</span>
          <div>
            <HkButton type="button" variant="secondary" size="sm" @click="calendarQuery.refetch()">
              Повторить
            </HkButton>
          </div>
        </div>
      </HkNote>

      <HkLoadingRegion :pending="listLoading">
        <template #loading><OfferingListSkeleton /></template>
        <div v-if="isError" class="space-y-4">
          <HkNote tone="danger" role="alert" title="Не удалось загрузить потоки">
            <span class="hk-caption">{{ listError }}</span>
          </HkNote>
          <HkButton type="button" variant="secondary" @click="refetch()">Повторить</HkButton>
        </div>
        <template v-else>
          <div v-if="!offerings.length" class="space-y-4">
            <HikmaEmptyState
              v-if="hasOfferingFilters || course.status === 'ARCHIVED'"
              subject="offerings"
              title="Потоки не найдены"
            >
              {{
                hasOfferingFilters
                  ? 'Измените фильтры или сбросьте их.'
                  : 'У курса пока нет потоков.'
              }}
            </HikmaEmptyState>
            <HkButton
              v-if="hasOfferingFilters"
              type="button"
              variant="secondary"
              @click="resetOfferingFilters"
            >
              Сбросить фильтры
            </HkButton>
          </div>
          <div v-else :aria-busy="isFetching">
            <OfferingTable
              :offerings="offerings"
              :actions-for="actionsFor"
              @select="selectOffering"
              @edit="openEditOffering"
              @activate="openOfferingStatus('activate', $event)"
              @complete="openOfferingStatus('complete', $event)"
              @archive="openOfferingStatus('archive', $event)"
              @reopen="openOfferingStatus('reopen', $event)"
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
                  :disabled="filters.offeringPage <= 1"
                  @click="changeOfferingPage(filters.offeringPage - 1)"
                >
                  Назад
                </HkButton>
                <HkButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  :disabled="filters.offeringPage >= Math.max(1, totalPages)"
                  @click="changeOfferingPage(filters.offeringPage + 1)"
                >
                  Вперёд
                </HkButton>
              </div>
            </div>
          </div>
        </template>
      </HkLoadingRegion>
    </template>

    <template v-else>
      <template v-if="selectedOffering">
        <OfferingDetailPanel
          :course="props.course"
          :offering="selectedOffering"
          :period-open="periodOpen(selectedOffering)"
          @edit="openEditOffering"
          @activate="openOfferingStatus('activate', $event)"
          @complete="openOfferingStatus('complete', $event)"
          @archive="openOfferingStatus('archive', $event)"
          @reopen="openOfferingStatus('reopen', $event)"
        />
        <OfferingPanels
          :course="props.course"
          :offering="selectedOffering"
          :mode="props.mode"
          :can-assign-groups="props.canAssignGroups"
          :period-open="periodOpen(selectedOffering)"
          :notify="props.notify"
        />
      </template>
      <div v-else-if="detailError" class="space-y-4">
        <HkButton type="button" variant="ghost" size="sm" @click="closeOffering">
          К потокам
        </HkButton>
        <HkNote tone="danger" role="alert" title="Не удалось загрузить поток">
          <span class="hk-caption">{{ detailError }}</span>
        </HkNote>
        <div class="flex flex-wrap gap-2">
          <HkButton type="button" variant="secondary" @click="detailQuery.refetch()">
            Повторить
          </HkButton>
          <HkButton type="button" variant="ghost" @click="closeOffering"> К потокам </HkButton>
        </div>
      </div>
      <div
        v-else-if="detailLoading"
        class="border-line bg-surface rounded-panel grid min-h-48 place-items-center border p-6"
      >
        <HikmaLoader label="Загружаем поток…" />
      </div>
    </template>

    <OfferingFormDialog
      v-model:open="formOpen"
      :mode="formMode"
      :offering="editingOffering"
      :terms="openTerms"
      :terms-loading="calendarLoading"
      :terms-error="calendarError"
      :saving="formSaving"
      :error="formError"
      @submit="submitOfferingForm"
      @retry-terms="calendarQuery.refetch()"
    />

    <ConfirmDialog
      v-model:open="statusOpen"
      :title="statusTitle"
      :description="statusDescription"
      :confirm-label="statusConfirmLabel"
      :danger="statusDanger"
      :loading="statusLoading"
      :error="statusError"
      @confirm="confirmOfferingStatus"
    />
  </section>
</template>
