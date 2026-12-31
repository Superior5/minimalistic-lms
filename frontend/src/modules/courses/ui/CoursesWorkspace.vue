<script setup lang="ts">
import { returnTo } from '@/shared/navigation'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { Plus, RotateCcw } from 'lucide-vue-next'
import {
  useCoursesApi,
  type CourseView,
  type CreateCourseDto,
  type UpdateCourseDto,
} from '../api/coursesApi'
import { courseErrorMessage } from '../model/errors'
import {
  courseListQuery,
  courseQuery,
  parseCourseQuery,
  type CourseListFilters,
} from '../model/query'
import { courseStatuses } from '../model/status'
import type { CourseFormPayload } from '../model/validation'
import ConfirmDialog from './ConfirmDialog.vue'
import CourseDetailPanel from './CourseDetailPanel.vue'
import CourseFormDialog from './CourseFormDialog.vue'
import CourseListSkeleton from './CourseListSkeleton.vue'
import QuickFilters from './QuickFilters.vue'
import CourseTable from './CourseTable.vue'
import FilterDisclosure from './FilterDisclosure.vue'
import OfferingsSection from './OfferingsSection.vue'
import HikmaEmptyState from '@/shared/brand/HikmaEmptyState.vue'
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import HikmaOrnament from '@/shared/brand/HikmaOrnament.vue'
import { HkButton } from '@/shared/ui/button'
import { HkFormField } from '@/shared/ui/form-field'
import { HkInput } from '@/shared/ui/input'
import { HkNote } from '@/shared/ui/note'
import { HkLoadingRegion } from '@/shared/ui/loading-region'
import { HkSelect } from '@/shared/ui/select'

const props = defineProps<{
  notify: (message: string) => void
  mode: 'admin' | 'teacher'
  canCreateCourse: boolean
  canAssignGroups: boolean
}>()

const route = useRoute()
const router = useRouter()
const api = useCoursesApi()
const queryClient = useQueryClient()

const workspaceLabel = computed(() =>
  props.mode === 'admin' ? 'Администрирование' : 'Преподавание',
)
const workspaceRoute = computed(() => (props.mode === 'admin' ? 'space-admin' : 'space-teacher'))

const filters = computed(() => parseCourseQuery(route.query))
const searchInput = ref(filters.value.search)
let searchTimer: ReturnType<typeof setTimeout> | undefined

watch(
  () => filters.value.search,
  (value) => {
    if (value !== searchInput.value) searchInput.value = value
  },
)

function applyFilters(next: Partial<CourseListFilters>) {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = undefined
  const merged = { ...filters.value, search: searchInput.value, ...next }
  const query = courseQuery(merged)
  if (next.courseId) return router.push({ query })
  if ('courseId' in next) return returnTo(router, query)
  return router.replace({ query })
}

watch(searchInput, (value) => {
  if (searchTimer) clearTimeout(searchTimer)
  if (value === filters.value.search) return
  searchTimer = setTimeout(() => {
    searchTimer = undefined
    if (value !== filters.value.search) applyFilters({ search: value, page: 1 })
  }, 300)
})

onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer)
})

function submitSearch() {
  applyFilters({ search: searchInput.value, page: 1 })
}

const statusValue = computed(() => filters.value.status ?? 'all')
const statusOptions = [
  { value: 'all', label: 'Все курсы' },
  { value: 'ACTIVE', label: 'Активные' },
  { value: 'DRAFT', label: 'Черновики' },
  { value: 'ARCHIVED', label: 'Архив' },
]
function setStatus(value: string | undefined) {
  const status = courseStatuses.find((item) => item === value)
  applyFilters({ status, page: 1 })
}

const subjectsLookupQuery = useQuery({
  queryKey: ['courses', 'subjects', 'lookup'],
  queryFn: () => api.lookupSubjects(),
})
const subjects = computed(() => subjectsLookupQuery.data.value ?? [])
const subjectsLoading = computed(
  () =>
    subjectsLookupQuery.isPending.value ||
    (subjectsLookupQuery.isError.value && subjectsLookupQuery.isFetching.value),
)
const subjectsError = computed(() =>
  subjectsLookupQuery.isError.value ? courseErrorMessage(subjectsLookupQuery.error.value) : '',
)

const subjectFilterOptions = computed(() => {
  const options = [
    { value: 'all', label: 'Все дисциплины' },
    ...[...subjects.value]
      .sort((left, right) => left.name.localeCompare(right.name, 'ru'))
      .map((subject) => ({
        value: subject.id,
        label: subject.code ? `${subject.name} (${subject.code})` : subject.name,
      })),
  ]
  const current = filters.value.subjectId
  if (current && !subjects.value.some((subject) => subject.id === current))
    options.push({ value: current, label: 'Выбранная дисциплина' })
  return options
})

function setSubject(value: string | undefined) {
  applyFilters({
    subjectId: value && value !== 'all' ? value : undefined,
    page: 1,
  })
}

const hasFilters = computed(
  () =>
    !!filters.value.search.trim() ||
    filters.value.status !== undefined ||
    !!filters.value.subjectId,
)
const activeFilterCount = computed(
  () =>
    (filters.value.search.trim() ? 1 : 0) +
    (filters.value.status !== undefined ? 1 : 0) +
    (filters.value.subjectId !== undefined ? 1 : 0),
)

function resetFilters() {
  searchInput.value = ''
  applyFilters({
    search: '',
    status: undefined,
    subjectId: undefined,
    page: 1,
  })
}

const listQuery = useQuery({
  queryKey: computed(() => ['courses', 'list', courseListQuery(filters.value)]),
  queryFn: () => api.listCourses(courseListQuery(filters.value)),
})
const { data, isPending, isError, isFetching, error, refetch } = listQuery
const courses = computed(() => data.value?.items ?? [])
const total = computed(() => data.value?.total ?? 0)
const totalPages = computed(() => data.value?.totalPages ?? 0)
const listError = computed(() => (isError.value ? courseErrorMessage(error.value) : ''))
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

const selectedId = computed(() => filters.value.courseId ?? null)
const detailAnchor = ref<HTMLElement | null>(null)
const listedCourse = computed(() => {
  const id = selectedId.value
  return id ? (courses.value.find((course) => course.id === id) ?? null) : null
})

const detailQuery = useQuery({
  queryKey: computed(() => ['courses', 'detail', selectedId.value]),
  queryFn: () => api.getCourse(selectedId.value!),
  enabled: computed(() => !!selectedId.value && !listedCourse.value && !listLoading.value),
})
const fetchedCourse = computed(() => {
  const value = detailQuery.data.value
  return value && value.id === selectedId.value ? value : null
})
const selectedCourse = computed(() => listedCourse.value ?? fetchedCourse.value)
const detailError = computed(() =>
  selectedId.value && !selectedCourse.value && detailQuery.isError.value
    ? courseErrorMessage(detailQuery.error.value)
    : '',
)
const detailLoading = computed(
  () =>
    !!selectedId.value &&
    !selectedCourse.value &&
    !detailError.value &&
    (listLoading.value || detailQuery.isPending.value || detailQuery.isFetching.value),
)

async function selectCourse(course: CourseView, offeringId?: string) {
  await applyFilters({
    courseId: course.id,
    offeringId,
    panel: 'enrollments',
    enrollmentSearch: '',
    enrollmentPage: 1,
    enrollmentStatus: undefined,
    offeringPage: 1,
    offeringStatus: undefined,
    offeringTermId: undefined,
  })
  await nextTick()
  detailAnchor.value?.scrollIntoView({ block: 'start' })
}

function closeCourse() {
  applyFilters({
    courseId: undefined,
    offeringId: undefined,
    panel: 'enrollments',
    enrollmentSearch: '',
    enrollmentPage: 1,
    enrollmentStatus: undefined,
    offeringPage: 1,
    offeringStatus: undefined,
    offeringTermId: undefined,
  })
}

const formOpen = ref(false)
const formMode = ref<'create' | 'edit'>('create')
const editingCourse = ref<CourseView | null>(null)

const createMutation = useMutation({
  mutationFn: (payload: CourseFormPayload) => api.createCourse(payload as CreateCourseDto),
})
const updateMutation = useMutation({
  mutationFn: ({ id, payload }: { id: string; payload: CourseFormPayload }) =>
    api.updateCourse(id, payload as UpdateCourseDto),
})

const formSaving = computed(() => createMutation.isPending.value || updateMutation.isPending.value)
const formError = computed(() => {
  const error =
    formMode.value === 'create' ? createMutation.error.value : updateMutation.error.value
  return error ? courseErrorMessage(error) : ''
})

function resetFormMutations() {
  createMutation.reset()
  updateMutation.reset()
}

function openCreate() {
  resetFormMutations()
  formMode.value = 'create'
  editingCourse.value = null
  formOpen.value = true
}

function openEdit(course: CourseView) {
  resetFormMutations()
  formMode.value = 'edit'
  editingCourse.value = course
  formOpen.value = true
}

async function refreshCourses() {
  await queryClient.invalidateQueries({ queryKey: ['courses'] })
}

async function submitForm(payload: CourseFormPayload) {
  try {
    if (formMode.value === 'create') {
      const created = await createMutation.mutateAsync(payload)
      formOpen.value = false
      await refreshCourses()
      await router.push({
        query: courseQuery({
          page: 1,
          search: '',
          status: undefined,
          subjectId: undefined,
          courseId: created.id,
          offeringId: undefined,
          offeringPage: 1,
          offeringStatus: undefined,
          offeringTermId: undefined,
          panel: 'enrollments',
          enrollmentSearch: '',
          enrollmentStatus: undefined,
          enrollmentPage: 1,
        }),
      })
      props.notify('Курс создан')
    } else if (editingCourse.value) {
      await updateMutation.mutateAsync({ id: editingCourse.value.id, payload })
      formOpen.value = false
      await refreshCourses()
      props.notify('Изменения курса сохранены')
    }
  } catch {
    // The mutation error is shown inside the form dialog.
  }
}

type StatusAction = 'activate' | 'archive' | 'restore'
interface StatusState {
  course: CourseView
  action: StatusAction
}

const statusState = ref<StatusState | null>(null)
const statusOpen = computed({
  get: () => !!statusState.value,
  set: (value: boolean) => {
    if (!value) statusState.value = null
  },
})

const statusMutation = useMutation({
  mutationFn: ({ course, action }: StatusState) => {
    if (action === 'activate') return api.activateCourse(course.id)
    if (action === 'archive') return api.archiveCourse(course.id)
    return api.restoreCourse(course.id)
  },
})

const statusLoading = computed(() => statusMutation.isPending.value)
const statusError = computed(() =>
  statusMutation.error.value ? courseErrorMessage(statusMutation.error.value) : '',
)
const statusTitle = computed(() => {
  if (statusState.value?.action === 'activate') return 'Активировать курс?'
  if (statusState.value?.action === 'archive') return 'Архивировать курс?'
  if (statusState.value?.action === 'restore') return 'Восстановить курс?'
  return ''
})
const statusDescription = computed(() => {
  const state = statusState.value
  if (!state) return ''
  if (state.action === 'activate')
    return `Курс «${state.course.title}» станет активным. Его можно будет использовать для потоков.`
  if (state.action === 'archive')
    return `Курс «${state.course.title}» станет доступен только для чтения. Архивация невозможна, пока у курса есть черновые или активные потоки.`
  return `Курс «${state.course.title}» вернётся в черновик и снова станет доступен для редактирования.`
})
const statusConfirmLabel = computed(() => {
  if (statusState.value?.action === 'activate') return 'Активировать'
  if (statusState.value?.action === 'archive') return 'Архивировать'
  if (statusState.value?.action === 'restore') return 'Восстановить'
  return ''
})
const statusDanger = computed(() => statusState.value?.action === 'archive')

function openStatus(action: StatusAction, course: CourseView) {
  statusMutation.reset()
  statusState.value = { course, action }
}

async function confirmStatus() {
  const state = statusState.value
  if (!state) return
  try {
    await statusMutation.mutateAsync(state)
    statusState.value = null
    await refreshCourses()
    if (state.action === 'activate') props.notify('Курс активирован')
    else if (state.action === 'archive') props.notify('Курс архивирован')
    else props.notify('Курс восстановлен')
  } catch {
    // The mutation error is shown inside the confirmation dialog.
  }
}
</script>

<template>
  <div class="space-y-6">
    <header v-if="!selectedId" class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <nav aria-label="Навигационная цепочка" class="hk-caption text-muted-ink">
          <RouterLink :to="{ name: workspaceRoute }" class="text-link underline underline-offset-4">
            {{ workspaceLabel }}
          </RouterLink>
          <span aria-hidden="true"> / </span>
          <span>Курсы</span>
        </nav>
        <h1 class="hk-display text-heading mt-3">Курсы</h1>
        <p class="hk-reading text-muted-ink mt-3 max-w-(--hk-reading-max)">
          {{
            mode === 'admin'
              ? 'Все учебные курсы преподавателей.'
              : 'Один курс можно проводить каждый семестр. Для каждого набора студентов создайте поток.'
          }}
        </p>
      </div>
      <HkButton v-if="canCreateCourse" type="button" @click="openCreate">
        <template #leading><Plus /></template>
        Добавить курс
      </HkButton>
    </header>
    <h1 v-else class="sr-only">Курсы</h1>
    <HikmaOrnament v-if="!selectedId" />

    <HkNote v-if="!selectedId && mode === 'admin' && !canCreateCourse" tone="note">
      Создавать курсы может только пользователь с ролью преподавателя. Вы можете просматривать и
      изменять существующие курсы.
    </HkNote>

    <QuickFilters
      v-if="!selectedId"
      label="Статус курса"
      :value="statusValue"
      :options="statusOptions"
      @change="setStatus"
    />
    <FilterDisclosure v-if="!selectedId" :active-count="activeFilterCount">
      <form
        class="grid items-end gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,15rem)_auto]"
        role="search"
        @submit.prevent="submitSearch"
      >
        <HkFormField label="Поиск">
          <HkInput
            v-model="searchInput"
            name="search"
            type="search"
            placeholder="Название курса или дисциплины"
          />
        </HkFormField>
        <HkFormField label="Дисциплина">
          <HkSelect
            :model-value="filters.subjectId ?? 'all'"
            :options="subjectFilterOptions"
            @update:model-value="setSubject"
          />
        </HkFormField>
        <HkButton v-if="hasFilters" type="button" variant="ghost" @click="resetFilters">
          <template #leading><RotateCcw /></template>
          Сбросить
        </HkButton>
      </form>
    </FilterDisclosure>

    <section v-if="!selectedId" aria-label="Список курсов" class="min-w-0">
      <HkLoadingRegion :pending="listLoading">
        <template #loading><CourseListSkeleton /></template>
        <div v-if="isError" class="space-y-4">
          <HkNote tone="danger" role="alert" title="Не удалось загрузить курсы">
            <span class="hk-caption">{{ listError }}</span>
          </HkNote>
          <HkButton type="button" variant="secondary" @click="refetch()">Повторить</HkButton>
        </div>
        <template v-else>
          <div v-if="!courses.length" class="space-y-4">
            <HikmaEmptyState subject="courses" title="Курсы не найдены">
              {{
                hasFilters
                  ? 'Измените запрос или сбросьте фильтры.'
                  : canCreateCourse
                    ? 'Добавьте первый курс, чтобы планировать его потоки.'
                    : 'Курсы появятся после создания преподавателем.'
              }}
            </HikmaEmptyState>
            <HkButton v-if="hasFilters" type="button" variant="secondary" @click="resetFilters">
              Сбросить фильтры
            </HkButton>
          </div>
          <div v-else :aria-busy="isFetching">
            <CourseTable
              :courses="courses"
              :admin="mode === 'admin'"
              :selected-id="selectedId ?? undefined"
              @select="selectCourse"
              @edit="openEdit"
              @activate="openStatus('activate', $event)"
              @archive="openStatus('archive', $event)"
              @restore="openStatus('restore', $event)"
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
    </section>

    <div v-else ref="detailAnchor" class="scroll-mt-24 min-w-0 space-y-5">
      <template v-if="selectedCourse">
        <nav
          v-if="filters.offeringId"
          aria-label="Навигационная цепочка"
          class="hk-caption flex flex-wrap gap-x-2 gap-y-1 text-muted-ink"
        >
          <button type="button" class="text-link underline underline-offset-4" @click="closeCourse">
            Курсы
          </button>
          /
          <button
            type="button"
            class="text-link text-left underline underline-offset-4 [overflow-wrap:anywhere]"
            @click="
              applyFilters({
                offeringId: undefined,
                panel: 'enrollments',
                enrollmentSearch: '',
                enrollmentStatus: undefined,
                enrollmentPage: 1,
              })
            "
          >
            {{ selectedCourse.title }}
          </button>
          / Поток
        </nav>
        <CourseDetailPanel
          v-else
          :course="selectedCourse"
          @close="closeCourse"
          @edit="openEdit"
          @activate="openStatus('activate', $event)"
          @archive="openStatus('archive', $event)"
          @restore="openStatus('restore', $event)"
        />
        <slot name="materials" :course="selectedCourse" />
        <OfferingsSection
          :course="selectedCourse"
          :mode="props.mode"
          :can-assign-groups="props.canAssignGroups"
          :notify="props.notify"
        />
      </template>
      <aside v-else-if="detailError" class="min-w-0 space-y-4">
        <HkButton type="button" variant="ghost" size="sm" @click="closeCourse"> К списку </HkButton>
        <HkNote tone="danger" role="alert" title="Не удалось загрузить курс">
          <span class="hk-caption">{{ detailError }}</span>
        </HkNote>
        <div class="flex flex-wrap gap-2">
          <HkButton type="button" variant="secondary" @click="detailQuery.refetch()">
            Повторить
          </HkButton>
          <HkButton type="button" variant="ghost" @click="closeCourse">К списку</HkButton>
        </div>
      </aside>
      <div
        v-else-if="detailLoading"
        class="border-line bg-surface rounded-panel grid min-h-56 place-items-center border p-6"
      >
        <HikmaLoader label="Загружаем курс…" />
      </div>
    </div>

    <CourseFormDialog
      v-model:open="formOpen"
      :mode="formMode"
      :course="editingCourse"
      :subjects="subjects"
      :subjects-loading="subjectsLoading"
      :subjects-error="subjectsError"
      :saving="formSaving"
      :error="formError"
      @submit="submitForm"
      @retry-subjects="subjectsLookupQuery.refetch()"
    />

    <ConfirmDialog
      v-model:open="statusOpen"
      :title="statusTitle"
      :description="statusDescription"
      :confirm-label="statusConfirmLabel"
      :danger="statusDanger"
      :loading="statusLoading"
      :error="statusError"
      @confirm="confirmStatus"
    />
  </div>
</template>
