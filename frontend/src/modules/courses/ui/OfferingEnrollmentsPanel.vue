<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { Ellipsis, Plus, RotateCcw } from 'lucide-vue-next'
import {
  useCoursesApi,
  type CourseView,
  type EnrollmentStatus,
  type EnrollmentView,
  type OfferingView,
} from '../api/coursesApi'
import { courseErrorMessage } from '../model/errors'
import { formatDateTime, personFullName } from '../model/format'
import { courseQuery, enrollmentListQuery, parseCourseQuery } from '../model/query'
import {
  enrollmentStatusLabels,
  enrollmentStatusTones,
  enrollmentStatuses,
  manualOverrideLabels,
} from '../model/status'
import EnrollmentListSkeleton from './EnrollmentListSkeleton.vue'
import EnrollmentStatusDialog from './EnrollmentStatusDialog.vue'
import FilterDisclosure from './FilterDisclosure.vue'
import ManualEnrollmentDialog from './ManualEnrollmentDialog.vue'
import ReasonConfirmDialog from './ReasonConfirmDialog.vue'
import HikmaEmptyState from '@/shared/brand/HikmaEmptyState.vue'
import { HkBadge } from '@/shared/ui/badge'
import { HkButton } from '@/shared/ui/button'
import { HkDropdownMenu } from '@/shared/ui/dropdown-menu'
import { HkFormField } from '@/shared/ui/form-field'
import { HkIconButton } from '@/shared/ui/icon-button'
import { HkInput } from '@/shared/ui/input'
import { HkNote } from '@/shared/ui/note'
import { HkLoadingRegion } from '@/shared/ui/loading-region'
import { HkSelect } from '@/shared/ui/select'

const props = defineProps<{
  course: CourseView
  studentGroups: ReadonlyMap<string, string>
  offering: OfferingView
  mode: 'admin' | 'teacher'
  periodOpen: boolean
  notify: (message: string) => void
}>()

const route = useRoute()
const router = useRouter()
const api = useCoursesApi()
const queryClient = useQueryClient()

const filters = computed(() => parseCourseQuery(route.query))

function applyRouteQuery(next: Partial<ReturnType<typeof parseCourseQuery>>) {
  void router.replace({ query: courseQuery({ ...filters.value, ...next }) })
}

const searchInput = ref(filters.value.enrollmentSearch)
let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(
  () => filters.value.enrollmentSearch,
  (value) => {
    if (value !== searchInput.value) searchInput.value = value
  },
)
watch(searchInput, (value) => {
  if (searchTimer) clearTimeout(searchTimer)
  if (value === filters.value.enrollmentSearch) return
  searchTimer = setTimeout(() => {
    searchTimer = undefined
    if (value !== filters.value.enrollmentSearch)
      applyRouteQuery({ enrollmentSearch: value, enrollmentPage: 1 })
  }, 300)
})
onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer)
})

function submitSearch() {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = undefined
  applyRouteQuery({ enrollmentSearch: searchInput.value, enrollmentPage: 1 })
}

const statusOptions = computed(() => [
  { value: 'all', label: 'Все статусы' },
  ...enrollmentStatuses.map((status) => ({
    value: status,
    label: enrollmentStatusLabels[status],
  })),
])
function setStatus(value: string | undefined) {
  const status = enrollmentStatuses.find((item) => item === value)
  applyRouteQuery({ enrollmentStatus: status, enrollmentPage: 1 })
}

const hasFilters = computed(
  () => !!filters.value.enrollmentSearch.trim() || filters.value.enrollmentStatus !== undefined,
)
const activeFilterCount = computed(
  () =>
    (filters.value.enrollmentSearch.trim() ? 1 : 0) +
    (filters.value.enrollmentStatus !== undefined ? 1 : 0),
)

function resetFilters() {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = undefined
  searchInput.value = ''
  applyRouteQuery({
    enrollmentSearch: '',
    enrollmentStatus: undefined,
    enrollmentPage: 1,
  })
}

const mutable = computed(
  () =>
    props.periodOpen && props.course.status !== 'ARCHIVED' && props.offering.status !== 'ARCHIVED',
)
const canCreate = computed(
  () =>
    props.periodOpen &&
    props.course.status !== 'ARCHIVED' &&
    (props.offering.status === 'DRAFT' || props.offering.status === 'ACTIVE'),
)

const listQuery = useQuery({
  queryKey: computed(() => [
    'courses',
    'enrollments',
    props.course.id,
    props.offering.id,
    enrollmentListQuery(filters.value),
  ]),
  queryFn: () =>
    api.enrollments(props.course.id, props.offering.id, enrollmentListQuery(filters.value)),
})
const { data, isPending, isError, isFetching, error, refetch } = listQuery
const enrollments = computed(() => data.value?.items ?? [])
const total = computed(() => data.value?.total ?? 0)
const totalPages = computed(() => data.value?.totalPages ?? 0)
const listError = computed(() => (isError.value ? courseErrorMessage(error.value) : ''))
const listLoading = computed(() => isPending.value || (isError.value && isFetching.value))
const pageLabel = computed(() =>
  total.value
    ? `Страница ${filters.value.enrollmentPage} из ${Math.max(1, totalPages.value)} · всего ${total.value}`
    : '',
)

watch(data, (page) => {
  if (page && page.page > Math.max(1, page.totalPages) && !page.items.length) {
    applyRouteQuery({ enrollmentPage: Math.max(1, page.totalPages) })
  }
})

function changePage(page: number) {
  if (page < 1 || page > totalPages.value) return
  applyRouteQuery({ enrollmentPage: page })
}

async function refreshEnrollments() {
  await queryClient.invalidateQueries({ queryKey: ['courses'] })
}

function overrideLabel(override: EnrollmentView['manualOverride']): string {
  if (override === 'INCLUDE') return manualOverrideLabels.INCLUDE
  if (override === 'EXCLUDE') return manualOverrideLabels.EXCLUDE
  return ''
}
function hasOverride(enrollment: EnrollmentView): boolean {
  return enrollment.manualOverride === 'INCLUDE' || enrollment.manualOverride === 'EXCLUDE'
}
function overrideTone(override: EnrollmentView['manualOverride']) {
  return override === 'INCLUDE' ? 'info' : 'warning'
}

function actionsFor(enrollment: EnrollmentView) {
  return [
    { id: 'status', label: 'Изменить статус' },
    {
      id: 'clear',
      label: 'Учитывать состав группы',
      disabled: !hasOverride(enrollment),
      separatorBefore: true,
    },
  ]
}
function selectAction(enrollment: EnrollmentView, id: string) {
  if (id === 'status') openStatus(enrollment)
  else if (id === 'clear') openClear(enrollment)
}

const manualOpen = ref(false)
const manualMutation = useMutation({
  mutationFn: ({ studentId, reason }: { studentId: string; reason: string }) =>
    api.createManualEnrollment(props.course.id, props.offering.id, { studentId, reason }),
})
const manualError = computed(() =>
  manualMutation.error.value ? courseErrorMessage(manualMutation.error.value) : '',
)
function openManual() {
  manualMutation.reset()
  manualOpen.value = true
}
async function submitManual(studentId: string, reason: string) {
  try {
    await manualMutation.mutateAsync({ studentId, reason })
    manualOpen.value = false
    await refreshEnrollments()
    props.notify('Студент зачислен')
  } catch {
    // The mutation error is shown inside the dialog.
  }
}

const statusState = ref<EnrollmentView | null>(null)
const statusOpen = computed({
  get: () => !!statusState.value,
  set: (value: boolean) => {
    if (!value) statusState.value = null
  },
})
const statusMutation = useMutation({
  mutationFn: ({
    enrollment,
    status,
    reason,
  }: {
    enrollment: EnrollmentView
    status: EnrollmentStatus
    reason: string
  }) =>
    api.changeEnrollmentStatus(props.course.id, props.offering.id, enrollment.id, {
      status,
      reason,
    }),
})
const statusError = computed(() =>
  statusMutation.error.value ? courseErrorMessage(statusMutation.error.value) : '',
)
function openStatus(enrollment: EnrollmentView) {
  statusMutation.reset()
  statusState.value = enrollment
}
async function submitStatus(status: EnrollmentStatus, reason: string) {
  const enrollment = statusState.value
  if (!enrollment) return
  try {
    await statusMutation.mutateAsync({ enrollment, status, reason })
    statusState.value = null
    await refreshEnrollments()
    props.notify('Статус зачисления изменён')
  } catch {
    // The mutation error is shown inside the dialog.
  }
}

const clearState = ref<EnrollmentView | null>(null)
const clearOpen = computed({
  get: () => !!clearState.value,
  set: (value: boolean) => {
    if (!value) clearState.value = null
  },
})
const clearMutation = useMutation({
  mutationFn: ({ enrollment, reason }: { enrollment: EnrollmentView; reason: string }) =>
    api.clearEnrollmentOverride(props.course.id, props.offering.id, enrollment.id, reason),
})
const clearError = computed(() =>
  clearMutation.error.value ? courseErrorMessage(clearMutation.error.value) : '',
)
function openClear(enrollment: EnrollmentView) {
  clearMutation.reset()
  clearState.value = enrollment
}
async function confirmClear(reason: string) {
  const enrollment = clearState.value
  if (!enrollment) return
  try {
    await clearMutation.mutateAsync({ enrollment, reason })
    clearState.value = null
    await refreshEnrollments()
    props.notify('Теперь учитывается состав группы')
  } catch {
    // The mutation error is shown inside the dialog.
  }
}

const readOnlyNote = computed(() => {
  if (!mutable.value)
    return 'Период закрыт или поток недоступен для изменений: зачисления доступны только для просмотра.'
  if (!canCreate.value)
    return 'Ручное зачисление доступно для черновика или активного потока; статусы и индивидуальные правила можно изменять.'
  return ''
})
</script>

<template>
  <section class="space-y-4">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h3 class="hk-section text-heading">Студенты потока</h3>
        <p class="hk-caption text-muted-ink">
          В списке также видны выбывшие и завершившие обучение.
        </p>
      </div>
      <HkButton v-if="canCreate" type="button" @click="openManual">
        <template #leading><Plus /></template>
        Зачислить студента
      </HkButton>
    </div>

    <HkNote v-if="readOnlyNote" tone="note">{{ readOnlyNote }}</HkNote>

    <FilterDisclosure :active-count="activeFilterCount">
      <form
        class="grid items-end gap-4 md:grid-cols-[minmax(0,1fr)_13rem_auto]"
        role="search"
        @submit.prevent="submitSearch"
      >
        <HkFormField label="Поиск">
          <HkInput
            v-model="searchInput"
            name="enrollmentSearch"
            type="search"
            placeholder="Фамилия, имя или email студента"
          />
        </HkFormField>
        <HkFormField label="Статус зачисления">
          <HkSelect
            :model-value="filters.enrollmentStatus ?? 'all'"
            :options="statusOptions"
            @update:model-value="setStatus"
          />
        </HkFormField>
        <HkButton v-if="hasFilters" type="button" variant="ghost" @click="resetFilters">
          <template #leading><RotateCcw /></template>
          Сбросить
        </HkButton>
      </form>
    </FilterDisclosure>

    <HkLoadingRegion :pending="listLoading">
      <template #loading><EnrollmentListSkeleton /></template>
      <div v-if="isError" class="space-y-4">
        <HkNote tone="danger" role="alert" title="Не удалось загрузить зачисления">
          <span class="hk-caption">{{ listError }}</span>
        </HkNote>
        <HkButton type="button" variant="secondary" @click="refetch()">Повторить</HkButton>
      </div>
      <template v-else>
        <div v-if="!enrollments.length" class="space-y-4">
          <HikmaEmptyState subject="enrollments" title="Студенты ещё не зачислены">
            {{
              hasFilters
                ? 'Измените запрос или сбросьте фильтры.'
                : canCreate
                  ? 'Добавьте группу или зачислите студента вручную.'
                  : 'Зачисления появятся после назначения групп или ручного добавления.'
            }}
          </HikmaEmptyState>
          <HkButton v-if="hasFilters" type="button" variant="secondary" @click="resetFilters">
            Сбросить фильтры
          </HkButton>
        </div>
        <div v-else :aria-busy="isFetching">
          <div class="overflow-x-auto">
            <table
              class="enrollments-table hk-table w-full table-fixed [overflow-wrap:anywhere] text-left"
            >
              <caption class="sr-only">
                Зачисления на поток
              </caption>
              <thead class="text-muted-ink">
                <tr class="border-line border-b">
                  <th scope="col" class="w-[38%] py-3 pr-4 font-medium">Студент</th>
                  <th scope="col" class="w-[18%] py-3 pr-4 font-medium">Статус</th>
                  <th scope="col" class="w-[22%] py-3 pr-4 font-medium">Индивидуальное правило</th>
                  <th scope="col" class="py-3 pr-4 font-medium">Обновлён</th>
                  <th scope="col" class="w-14 py-3">
                    <span class="sr-only">Действия</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="enrollment in enrollments"
                  :key="enrollment.id"
                  class="border-line border-b align-middle last:border-b-0"
                >
                  <th scope="row" class="py-3 pr-4 font-medium text-heading">
                    <span class="block [overflow-wrap:anywhere]">
                      {{ personFullName(enrollment.student) }}
                    </span>
                    <span class="hk-caption text-muted-ink mt-1 block font-normal">
                      <span v-if="studentGroups.get(enrollment.student.id)" class="font-mono"
                        >{{ studentGroups.get(enrollment.student.id) }} · </span
                      >{{ enrollment.student.email }}
                    </span>
                  </th>
                  <td data-label="Статус" class="py-3 pr-4">
                    <HkBadge
                      class="shrink-0 whitespace-nowrap"
                      :label="enrollmentStatusLabels[enrollment.status]"
                      :tone="enrollmentStatusTones[enrollment.status]"
                    />
                  </td>
                  <td data-label="Индивидуальное правило" class="py-3 pr-4">
                    <HkBadge
                      v-if="hasOverride(enrollment)"
                      class="shrink-0 whitespace-nowrap"
                      :label="overrideLabel(enrollment.manualOverride)"
                      :tone="overrideTone(enrollment.manualOverride)"
                    />
                    <span v-else class="text-muted-ink">—</span>
                  </td>
                  <td data-label="Обновлён" class="py-3 pr-4 tabular-nums">
                    {{ formatDateTime(enrollment.statusChangedAt) }}
                  </td>
                  <td class="py-3 text-right">
                    <HkDropdownMenu
                      v-if="mutable"
                      :items="actionsFor(enrollment)"
                      @select="selectAction(enrollment, $event)"
                    >
                      <HkIconButton
                        :label="'Действия с зачислением — ' + personFullName(enrollment.student)"
                      >
                        <Ellipsis />
                      </HkIconButton>
                    </HkDropdownMenu>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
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
                :disabled="filters.enrollmentPage <= 1"
                @click="changePage(filters.enrollmentPage - 1)"
              >
                Назад
              </HkButton>
              <HkButton
                type="button"
                variant="secondary"
                size="sm"
                :disabled="filters.enrollmentPage >= Math.max(1, totalPages)"
                @click="changePage(filters.enrollmentPage + 1)"
              >
                Вперёд
              </HkButton>
            </div>
          </div>
        </div>
      </template>
    </HkLoadingRegion>

    <ManualEnrollmentDialog
      v-model:open="manualOpen"
      :mode="props.mode"
      :saving="manualMutation.isPending.value"
      :error="manualError"
      @submit="submitManual"
    />

    <EnrollmentStatusDialog
      v-model:open="statusOpen"
      :enrollment="statusState"
      :offering-active="props.offering.status === 'ACTIVE'"
      :saving="statusMutation.isPending.value"
      :error="statusError"
      @submit="submitStatus"
    />

    <ReasonConfirmDialog
      v-model:open="clearOpen"
      title="Учитывать состав группы?"
      :description="`Для студента ${clearState ? personFullName(clearState.student) : ''} снова будет учитываться состав групп. Проверьте вкладку «Изменения», чтобы обновить список.`"
      confirm-label="Учитывать состав группы"
      reason-label="Причина"
      :reason-required="true"
      reason-hint="Причина обязательна и сохранится в истории решений."
      :loading="clearMutation.isPending.value"
      :error="clearError"
      @confirm="confirmClear"
    />
  </section>
</template>

<style scoped>
@media (max-width: 64rem) {
  .enrollments-table thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(100%);
  }
  .enrollments-table,
  .enrollments-table tbody {
    display: block;
  }
  .enrollments-table tr {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--hk-space-2) var(--hk-space-4);
    padding-block: var(--hk-space-4);
  }
  .enrollments-table th,
  .enrollments-table td {
    display: block;
    padding: 0;
  }
  .enrollments-table th[scope='row'] {
    grid-column: 1/2;
  }
  .enrollments-table td:last-child {
    grid-column: 2/3;
    grid-row: 1/2;
    text-align: right;
  }
  .enrollments-table td[data-label]::before {
    content: attr(data-label) ': ';
    color: var(--hk-text-secondary);
    font: var(--hk-type-label);
  }
  .enrollments-table td[data-label] {
    grid-column: 1/3;
  }
}
</style>
