<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useQuery } from '@tanstack/vue-query'
import { RotateCcw } from 'lucide-vue-next'
import { useStudentsApi, type TeacherStudent } from '../api/studentsApi'
import { studentErrorMessage } from '../model/errors'
import {
  parseStudentQuery,
  STUDENTS_PAGE_SIZE,
  teacherStudentListQuery,
  teacherStudentQuery,
  type StudentListFilters,
} from '../model/query'
import { membershipStatusLabels, membershipStatuses } from '../model/status'
import StudentListSkeleton from './StudentListSkeleton.vue'
import TeacherStudentDetailDialog from './TeacherStudentDetailDialog.vue'
import TeacherStudentTable from './TeacherStudentTable.vue'
import HikmaOrnament from '@/shared/brand/HikmaOrnament.vue'
import HikmaEmptyState from '@/shared/brand/HikmaEmptyState.vue'
import { HkButton } from '@/shared/ui/button'
import { HkFormField } from '@/shared/ui/form-field'
import { HkInput } from '@/shared/ui/input'
import { HkNote } from '@/shared/ui/note'
import { HkSelect } from '@/shared/ui/select'

const route = useRoute()
const router = useRouter()
const api = useStudentsApi()

const filters = computed(() => parseStudentQuery(route.query))
const searchInput = ref(filters.value.search)
let searchTimer: ReturnType<typeof setTimeout> | undefined

watch(
  () => filters.value.search,
  (value) => {
    if (value !== searchInput.value) searchInput.value = value
  },
)

function applyFilters(next: Partial<StudentListFilters>) {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = undefined
  const merged = { ...filters.value, ...next }
  void router.replace({ query: teacherStudentQuery(merged) })
}

watch(searchInput, (value) => {
  if (value === filters.value.search) return
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    if (value !== filters.value.search) applyFilters({ search: value, page: 1 })
  }, 300)
})

onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer)
})

function submitSearch() {
  applyFilters({ search: searchInput.value, page: 1 })
}

const groupsQuery = useQuery({
  queryKey: ['students', 'teacher', 'group-options'],
  queryFn: async () => {
    const groups = await api.ownedGroups()
    return Promise.all(
      groups.map(async (group) => ({ group, states: await api.groupYears(group.id) })),
    )
  },
})
const groupEntries = computed(() => groupsQuery.data.value ?? [])
const groupChoices = computed(() =>
  groupEntries.value.map(({ group }) => ({
    value: group.id,
    label: `${group.code} — ${group.name}`,
  })),
)
const yearChoices = computed(() => {
  const years = new Map<string, string>()
  for (const { states } of groupEntries.value) {
    for (const state of states) years.set(state.academicYear.id, state.academicYear.name)
  }
  return [...years.entries()]
    .map(([value, label]) => ({ value, label }))
    .sort((left, right) => right.label.localeCompare(left.label, 'ru'))
})

const groupSelectOptions = computed(() => [
  { value: 'all', label: 'Все группы' },
  ...groupChoices.value,
])
const yearSelectOptions = computed(() => [
  { value: 'all', label: 'Все учебные годы' },
  ...yearChoices.value,
])
const accountStatusOptions = [
  { value: 'all', label: 'Все статусы' },
  { value: 'active', label: 'Активные' },
  { value: 'blocked', label: 'Заблокированные' },
]
const membershipStatusOptions = membershipStatuses.map((status) => ({
  value: status,
  label: membershipStatusLabels[status],
}))

const statusValue = computed(() =>
  filters.value.isActive === true ? 'active' : filters.value.isActive === false ? 'blocked' : 'all',
)

function setStatus(value: string | undefined) {
  const isActive = value === 'active' ? true : value === 'blocked' ? false : undefined
  applyFilters({ isActive, page: 1 })
}
function setGroup(value: string | undefined) {
  applyFilters({
    groupId: value && value !== 'all' ? value : undefined,
    page: 1,
  })
}
function setYear(value: string | undefined) {
  applyFilters({
    academicYearId: value && value !== 'all' ? value : undefined,
    page: 1,
  })
}
function setMembershipStatus(value: string | undefined) {
  const membershipStatus = membershipStatuses.find((item) => item === value) ?? 'ACTIVE'
  applyFilters({ membershipStatus, page: 1 })
}

const hasFilters = computed(
  () =>
    !!filters.value.search.trim() ||
    filters.value.isActive !== undefined ||
    !!filters.value.groupId ||
    !!filters.value.academicYearId ||
    filters.value.membershipStatus !== 'ACTIVE',
)

function resetFilters() {
  searchInput.value = ''
  applyFilters({
    search: '',
    isActive: undefined,
    groupId: undefined,
    academicYearId: undefined,
    membershipStatus: 'ACTIVE',
    page: 1,
  })
}

const listQuery = useQuery({
  queryKey: computed(() => ['students', 'teacher', 'list', teacherStudentListQuery(filters.value)]),
  queryFn: () => api.teacherList(teacherStudentListQuery(filters.value, STUDENTS_PAGE_SIZE)),
})
const { data, isPending, isError, isFetching, error, refetch } = listQuery
const students = computed(() => data.value?.items ?? [])
const total = computed(() => data.value?.total ?? 0)
const totalPages = computed(() => data.value?.totalPages ?? 0)
const listError = computed(() => (isError.value ? studentErrorMessage(error.value) : ''))
const listLoading = computed(() => isPending.value || (isError.value && isFetching.value))
const pageLabel = computed(() =>
  total.value
    ? `Страница ${filters.value.page} из ${Math.max(1, totalPages.value)} · всего ${total.value}`
    : '',
)

function changePage(page: number) {
  if (page < 1 || page > totalPages.value) return
  applyFilters({ page })
}

const detailId = ref<string | null>(null)
const detailOpen = computed({
  get: () => !!detailId.value,
  set: (value: boolean) => {
    if (!value) detailId.value = null
  },
})

function openDetail(student: TeacherStudent) {
  detailId.value = student.id
}
</script>

<template>
  <div class="space-y-6">
    <header>
      <nav aria-label="Навигационная цепочка" class="hk-caption text-muted-ink">
        <RouterLink :to="{ name: 'space-teacher' }" class="text-link underline underline-offset-4">
          Преподавание
        </RouterLink>
        <span aria-hidden="true"> / </span>
        <span>Студенты</span>
      </nav>
      <h1 class="hk-display text-heading mt-3">Студенты</h1>
      <p class="hk-reading text-muted-ink mt-3 max-w-(--hk-reading-max)">
        Студенты ваших учебных групп и история их обучения.
      </p>
    </header>
    <HikmaOrnament />

    <form class="space-y-4" role="search" @submit.prevent="submitSearch">
      <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <HkFormField label="Поиск">
          <HkInput
            v-model="searchInput"
            name="search"
            type="search"
            placeholder="ФИО, email или номер студента"
          />
        </HkFormField>
        <HkFormField label="Статус аккаунта">
          <HkSelect
            :model-value="statusValue"
            :options="accountStatusOptions"
            @update:model-value="setStatus"
          />
        </HkFormField>
        <HkFormField label="Группа">
          <HkSelect
            :model-value="filters.groupId ?? 'all'"
            :options="groupSelectOptions"
            @update:model-value="setGroup"
          />
        </HkFormField>
        <HkFormField label="Учебный год">
          <HkSelect
            :model-value="filters.academicYearId ?? 'all'"
            :options="yearSelectOptions"
            @update:model-value="setYear"
          />
        </HkFormField>
        <HkFormField label="Статус периода">
          <HkSelect
            :model-value="filters.membershipStatus"
            :options="membershipStatusOptions"
            @update:model-value="setMembershipStatus"
          />
        </HkFormField>
      </div>
      <div class="flex justify-end">
        <HkButton type="button" variant="ghost" :disabled="!hasFilters" @click="resetFilters">
          <template #leading><RotateCcw /></template>
          Сбросить
        </HkButton>
      </div>
    </form>

    <StudentListSkeleton v-if="listLoading" />
    <div v-else-if="isError" class="space-y-4">
      <HkNote tone="danger" role="alert" title="Не удалось загрузить студентов">
        <span class="hk-caption">{{ listError }}</span>
      </HkNote>
      <HkButton type="button" variant="secondary" @click="refetch()">Повторить</HkButton>
    </div>
    <template v-else>
      <div v-if="!students.length" class="space-y-4">
        <HikmaEmptyState subject="students" title="Студенты не найдены">
          {{
            hasFilters
              ? 'Измените запрос или сбросьте фильтры.'
              : 'Студентов в ваших учебных группах пока нет.'
          }}
        </HikmaEmptyState>
        <HkButton v-if="hasFilters" type="button" variant="secondary" @click="resetFilters">
          Сбросить фильтры
        </HkButton>
      </div>
      <div v-else :aria-busy="isFetching">
        <TeacherStudentTable :students="students" @details="openDetail" />
        <div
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

    <TeacherStudentDetailDialog
      v-model:open="detailOpen"
      :student-id="detailId"
      :group-choices="groupChoices"
      :year-choices="yearChoices"
    />
  </div>
</template>
