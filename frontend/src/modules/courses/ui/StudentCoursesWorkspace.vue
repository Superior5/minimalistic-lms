<script setup lang="ts">
import { computed, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useQuery } from '@tanstack/vue-query'
import { RotateCcw } from 'lucide-vue-next'
import { useCoursesApi } from '../api/coursesApi'
import { courseErrorMessage } from '../model/errors'
import { formatCredits, formatDate, formatDateTime } from '../model/format'
import {
  studyPeriods,
  parseStudentCourseQuery,
  studentCourseListQuery,
  studentCourseQuery,
  type StudentCourseListFilters,
} from '../model/query'
import {
  assessmentTypeLabel,
  studentCourseStatusLabels,
  studentCourseStatusTones,
  studentCourseStatuses,
} from '../model/status'
import QuickFilters from './QuickFilters.vue'
import CourseCover from './CourseCover.vue'
import FilterDisclosure from './FilterDisclosure.vue'
import StudentCoursesSkeleton from './StudentCoursesSkeleton.vue'
import HikmaEmptyState from '@/shared/brand/HikmaEmptyState.vue'
import HikmaOrnament from '@/shared/brand/HikmaOrnament.vue'
import { HkBadge } from '@/shared/ui/badge'
import { HkButton } from '@/shared/ui/button'
import { HkFormField } from '@/shared/ui/form-field'
import { HkNote } from '@/shared/ui/note'
import { HkLoadingRegion } from '@/shared/ui/loading-region'
import { HkSelect } from '@/shared/ui/select'

const route = useRoute()
const router = useRouter()
const api = useCoursesApi()

const filters = computed(() => parseStudentCourseQuery(route.query))

function applyFilters(next: Partial<StudentCourseListFilters>) {
  void router.replace({ query: studentCourseQuery({ ...filters.value, ...next }) })
}

const periodOptions = [
  { value: 'all', label: 'Все курсы' },
  { value: 'current', label: 'Сейчас изучаю' },
  { value: 'upcoming', label: 'Предстоящие' },
  { value: 'archive', label: 'Архив' },
]
function setPeriod(value: string) {
  applyFilters({ period: studyPeriods.find((p) => p === value), page: 1, status: undefined })
}
const statusValue = computed(() => filters.value.status ?? 'all')
const statusOptions = computed(() => [
  { value: 'all', label: 'Все статусы' },
  ...studentCourseStatuses.map((status) => ({
    value: status,
    label: studentCourseStatusLabels[status],
  })),
])

function setStatus(value: string | undefined) {
  const status = studentCourseStatuses.find((item) => item === value)
  applyFilters({ status, page: 1 })
}

const hasFilters = computed(() => !!filters.value.period || filters.value.status !== undefined)
const activeFilterCount = computed(() => (filters.value.status !== undefined ? 1 : 0))

function resetFilters() {
  applyFilters({ status: undefined, period: undefined, page: 1 })
}

const listQuery = useQuery({
  queryKey: computed(() => ['courses', 'student-list', studentCourseListQuery(filters.value)]),
  queryFn: () => api.listStudentCourses(studentCourseListQuery(filters.value)),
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

const statusLabel = (status: keyof typeof studentCourseStatusLabels) =>
  studentCourseStatusLabels[status]
const statusTone = (status: keyof typeof studentCourseStatusTones) =>
  studentCourseStatusTones[status]
</script>

<template>
  <div class="space-y-6">
    <header>
      <nav aria-label="Навигационная цепочка" class="hk-caption text-muted-ink">
        <RouterLink :to="{ name: 'space-student' }" class="text-link underline underline-offset-4">
          Обучение
        </RouterLink>
        <span aria-hidden="true"> / </span>
        <span>Мои курсы</span>
      </nav>
      <h1 class="hk-display text-heading mt-3">Мои курсы</h1>
      <p class="hk-reading text-muted-ink mt-3 max-w-(--hk-reading-max)">
        Раздел зависит от дат семестра и состояния потока. Метка на карточке показывает ваш статус
        зачисления.
      </p>
    </header>
    <HikmaOrnament />

    <QuickFilters
      label="Период обучения"
      :value="filters.period ?? 'all'"
      :options="periodOptions"
      @change="setPeriod"
    />
    <FilterDisclosure :active-count="activeFilterCount">
      <form class="flex flex-wrap items-end gap-4" role="search" @submit.prevent>
        <HkFormField label="Статус зачисления" class="min-w-56">
          <HkSelect
            :model-value="statusValue"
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
      <template #loading><StudentCoursesSkeleton /></template>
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
                ? 'Измените фильтр или сбросьте его.'
                : 'Здесь появятся курсы, на которые вас зачислят.'
            }}
          </HikmaEmptyState>
          <HkButton v-if="hasFilters" type="button" variant="secondary" @click="resetFilters">
            Сбросить фильтр
          </HkButton>
        </div>
        <div v-else :aria-busy="isFetching" class="space-y-4">
          <div class="grid gap-4">
            <article
              v-for="item in courses"
              :key="item.enrollmentId"
              class="student-course bg-surface border-line rounded-panel grid gap-4 border p-4 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-5 sm:p-5"
            >
              <div class="mx-auto w-full max-w-56 min-w-0 sm:mx-0 sm:max-w-none">
                <CourseCover
                  :cover-id="item.course.coverId"
                  :color="item.course.color"
                  :title="item.course.title"
                />
              </div>
              <div class="min-w-0 space-y-3">
                <div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                  <h2 class="hk-section text-heading min-w-0 [overflow-wrap:anywhere]">
                    {{ item.course.title }}
                  </h2>
                  <HkBadge
                    class="shrink-0 whitespace-nowrap"
                    :label="statusLabel(item.status)"
                    :tone="statusTone(item.status)"
                  />
                </div>
                <p
                  v-if="item.subject.name !== item.course.title || item.subject.code"
                  class="hk-caption text-muted-ink"
                >
                  <template v-if="item.subject.name !== item.course.title">
                    {{ item.subject.name
                    }}<template v-if="item.subject.code"
                      ><span aria-hidden="true"> · </span></template
                    >
                  </template>
                  <span v-if="item.subject.code" class="font-mono whitespace-nowrap">{{
                    item.subject.code
                  }}</span>
                </p>
                <p class="hk-body text-heading">
                  {{ item.offeringTitle || item.course.title
                  }}<template v-if="item.offeringCode"
                    ><span aria-hidden="true"> · </span
                    ><span class="font-mono text-muted-ink whitespace-nowrap">{{
                      item.offeringCode
                    }}</span></template
                  >
                </p>
                <p class="hk-caption text-muted-ink tabular-nums">
                  Семестр {{ item.academicTerm.number }} · {{ item.academicTerm.name }} ·
                  {{ formatDate(item.academicTerm.startDate) }} —
                  {{ formatDate(item.academicTerm.endDate) }}
                </p>
                <dl class="hk-caption text-muted-ink flex flex-wrap gap-x-5 gap-y-1 tabular-nums">
                  <div v-if="item.academicHours !== null" class="flex gap-1">
                    <dt>Часов:</dt>
                    <dd>{{ item.academicHours }}</dd>
                  </div>
                  <div v-if="item.credits !== null" class="flex gap-1">
                    <dt>Кредитов:</dt>
                    <dd>{{ formatCredits(item.credits) }}</dd>
                  </div>
                </dl>
                <div v-if="item.assessmentTypes.length" class="flex flex-wrap gap-2">
                  <HkBadge
                    v-for="type in item.assessmentTypes"
                    :key="type"
                    class="shrink-0 whitespace-nowrap"
                    :label="assessmentTypeLabel(type)"
                    tone="neutral"
                  />
                </div>
                <p class="hk-caption text-muted-ink tabular-nums">
                  Статус зачисления изменён {{ formatDateTime(item.statusChangedAt) }}
                </p>
                <slot name="materials" :item="item" />
              </div>
            </article>
          </div>
          <div
            v-if="totalPages > 1"
            class="border-line text-muted-ink flex flex-wrap items-center justify-between gap-3 border-t pt-4"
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
</template>
