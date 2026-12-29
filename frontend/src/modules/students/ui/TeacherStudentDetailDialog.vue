<script setup lang="ts">
import { useMotionAllowed } from '@/shared/motion'
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useQuery } from '@tanstack/vue-query'
import { useStudentsApi } from '../api/studentsApi'
import { studentErrorMessage } from '../model/errors'
import { formatDateTime, studentFullName } from '../model/format'
import { studentHistoryQuery, type StudentHistoryFilters } from '../model/query'
import { membershipStatusLabels, membershipStatusTones, membershipStatuses } from '../model/status'
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import { HkBadge } from '@/shared/ui/badge'
import { HkButton } from '@/shared/ui/button'
import { HkDialog } from '@/shared/ui/dialog'
import { HkFormField } from '@/shared/ui/form-field'
import { HkNote } from '@/shared/ui/note'
import { HkLoadingRegion } from '@/shared/ui/loading-region'
import { HkSelect } from '@/shared/ui/select'

const props = defineProps<{
  studentId: string | null
  groupChoices: readonly { value: string; label: string }[]
  yearChoices: readonly { value: string; label: string }[]
}>()

const open = defineModel<boolean>('open', { default: false })
const api = useStudentsApi()

const studentQuery = useQuery({
  queryKey: computed(() => ['students', 'teacher', 'detail', props.studentId]),
  queryFn: () => api.teacherGet(props.studentId!),
  enabled: computed(() => open.value && !!props.studentId),
})
const student = computed(() => studentQuery.data.value ?? null)
const studentLoading = computed(
  () =>
    !!props.studentId &&
    !student.value &&
    (studentQuery.isPending.value || studentQuery.isFetching.value),
)
const studentError = computed(() =>
  studentQuery.isError.value ? studentErrorMessage(studentQuery.error.value) : '',
)

const showFilters = ref(false)
const historyPage = ref(1)
const historyGroup = ref('all')
const historyYear = ref('all')
const historyStatus = ref('all')

watch(
  [open, () => props.studentId],
  ([isOpen]) => {
    if (!isOpen) return
    showFilters.value = false
    historyPage.value = 1
    historyGroup.value = 'all'
    historyYear.value = 'all'
    historyStatus.value = 'all'
  },
  { immediate: true },
)

const historyGroupOptions = computed(() => [
  { value: 'all', label: 'Все группы' },
  ...props.groupChoices,
])
const historyYearOptions = computed(() => [
  { value: 'all', label: 'Все учебные годы' },
  ...props.yearChoices,
])
const historyStatusOptions = [
  { value: 'all', label: 'Все статусы' },
  ...membershipStatuses.map((status) => ({ value: status, label: membershipStatusLabels[status] })),
]

const historyFilters = computed<StudentHistoryFilters>(() => ({
  page: historyPage.value,
  groupId: historyGroup.value === 'all' ? undefined : historyGroup.value,
  academicYearId: historyYear.value === 'all' ? undefined : historyYear.value,
  status:
    historyStatus.value === 'all'
      ? undefined
      : membershipStatuses.find((status) => status === historyStatus.value),
}))
const historyHasFilters = computed(
  () =>
    historyGroup.value !== 'all' || historyYear.value !== 'all' || historyStatus.value !== 'all',
)

const historyQuery = useQuery({
  queryKey: computed(() => [
    'students',
    'teacher',
    'history',
    props.studentId,
    historyFilters.value,
  ]),
  queryFn: () => api.teacherHistory(props.studentId!, studentHistoryQuery(historyFilters.value)),
  enabled: computed(() => open.value && !!props.studentId),
})
const records = computed(() => historyQuery.data.value?.items ?? [])
const historyTotalPages = computed(() => historyQuery.data.value?.totalPages ?? 0)
const historyTotal = computed(() => historyQuery.data.value?.total ?? 0)
const historyLoading = computed(
  () =>
    historyQuery.isPending.value || (historyQuery.isError.value && historyQuery.isFetching.value),
)
const historyFetching = computed(() => historyQuery.isFetching.value)
const historyError = computed(() =>
  historyQuery.isError.value ? studentErrorMessage(historyQuery.error.value) : '',
)
const historyPageLabel = computed(() =>
  historyTotal.value
    ? `Страница ${historyPage.value} из ${Math.max(1, historyTotalPages.value)} · всего ${historyTotal.value}`
    : '',
)

function setHistoryGroup(value: string | undefined) {
  historyGroup.value = value ?? 'all'
  historyPage.value = 1
}
function setHistoryYear(value: string | undefined) {
  historyYear.value = value ?? 'all'
  historyPage.value = 1
}
function setHistoryStatus(value: string | undefined) {
  historyStatus.value = value ?? 'all'
  historyPage.value = 1
}
function resetHistoryFilters() {
  historyGroup.value = 'all'
  historyYear.value = 'all'
  historyStatus.value = 'all'
  historyPage.value = 1
}
function changeHistoryPage(page: number) {
  if (page < 1 || page > historyTotalPages.value) return
  historyPage.value = page
}
function yearLabel(id: string) {
  return props.yearChoices.find((item) => item.value === id)?.label ?? 'Учебный год'
}
const filterMotion = useMotionAllowed()
</script>

<template>
  <HkDialog
    :pending="studentLoading"
    v-model:open="open"
    :title="student ? studentFullName(student) : 'Студент'"
  >
    <template #loading><HikmaLoader label="Загружаем данные студента…" /></template>
    <div v-if="studentError" class="space-y-4">
      <HkNote tone="danger" role="alert" title="Не удалось загрузить студента">
        <span class="hk-caption">{{ studentError }}</span>
      </HkNote>
      <HkButton type="button" variant="secondary" @click="studentQuery.refetch()">
        Повторить
      </HkButton>
    </div>
    <div v-else-if="student" class="space-y-5">
      <div>
        <div class="flex flex-wrap gap-2">
          <HkBadge
            :label="student.isActive ? 'Активен' : 'Заблокирован'"
            :tone="student.isActive ? 'success' : 'danger'"
          />
        </div>
      </div>
      <dl class="space-y-3">
        <div class="grid gap-1 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-3">
          <dt class="hk-caption text-muted-ink">Email</dt>
          <dd class="hk-table break-all">{{ student.email }}</dd>
        </div>
        <div class="grid gap-1 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-3">
          <dt class="hk-caption text-muted-ink">Номер студента</dt>
          <dd class="hk-table">{{ student.studentNumber || '—' }}</dd>
        </div>
      </dl>

      <section class="border-line space-y-4 border-t pt-4" aria-labelledby="student-history-title">
        <div>
          <h3 id="student-history-title" class="hk-section text-heading">История обучения</h3>
          <p class="hk-caption text-muted-ink mt-1">
            Показаны только периоды в ваших учебных группах.
          </p>
        </div>

        <HkButton
          size="sm"
          variant="secondary"
          :aria-expanded="showFilters"
          aria-controls="history-filters"
          @click="showFilters = !showFilters"
          >Фильтры истории{{ historyHasFilters ? ' · применены' : '' }}</HkButton
        >
        <div
          id="history-filters"
          class="hk-collapse"
          :data-motion="filterMotion"
          :data-open="showFilters"
          :inert="!showFilters"
        >
          <div>
            <div class="grid gap-3 sm:grid-cols-2">
              <HkFormField label="Группа">
                <HkSelect
                  :model-value="historyGroup"
                  :options="historyGroupOptions"
                  @update:model-value="setHistoryGroup"
                />
              </HkFormField>
              <HkFormField label="Учебный год">
                <HkSelect
                  :model-value="historyYear"
                  :options="historyYearOptions"
                  @update:model-value="setHistoryYear"
                />
              </HkFormField>
              <HkFormField label="Статус обучения">
                <HkSelect
                  :model-value="historyStatus"
                  :options="historyStatusOptions"
                  @update:model-value="setHistoryStatus"
                />
              </HkFormField>
              <div class="flex items-end">
                <HkButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  :disabled="!historyHasFilters"
                  @click="resetHistoryFilters"
                >
                  Сбросить фильтры
                </HkButton>
              </div>
            </div>
          </div>
        </div>

        <HkLoadingRegion :pending="historyLoading">
          <template #loading><HikmaLoader label="Загружаем историю обучения…" /></template>
          <div v-if="historyError" class="space-y-3">
            <HkNote tone="danger" role="alert">
              <span class="hk-caption">{{ historyError }}</span>
            </HkNote>
            <HkButton type="button" variant="secondary" size="sm" @click="historyQuery.refetch()">
              Повторить
            </HkButton>
          </div>
          <p v-else-if="!records.length" class="hk-caption text-muted-ink">
            {{
              historyHasFilters
                ? 'По выбранным фильтрам периодов не найдено.'
                : 'Записей об обучении в ваших группах пока нет.'
            }}
          </p>
          <div v-else class="space-y-3" :aria-busy="historyFetching">
            <ul class="space-y-3">
              <li
                v-for="record in records"
                :key="record.id"
                class="border-line space-y-2 border-l-2 pl-4 pb-3"
              >
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <RouterLink
                    class="hk-table text-link underline underline-offset-4 font-medium"
                    :to="{
                      name: 'space-teacher-memberships',
                      query: {
                        group: record.groupId,
                        state: record.groupAcademicYearId,
                        status: record.status,
                      },
                    }"
                  >
                    Группа {{ record.groupCode }} · {{ record.studyYear }} курс
                  </RouterLink>
                  <HkBadge
                    :label="membershipStatusLabels[record.status]"
                    :tone="membershipStatusTones[record.status]"
                  />
                </div>
                <p class="hk-caption text-muted-ink">{{ yearLabel(record.academicYearId) }}</p>
                <dl class="hk-caption grid grid-cols-2 gap-2">
                  <div>
                    <dt class="text-muted-ink">Зачислен</dt>
                    <dd>{{ formatDateTime(record.joinedAt) }}</dd>
                  </div>
                  <div v-if="record.leftAt">
                    <dt class="text-muted-ink">Выбыл</dt>
                    <dd>{{ record.leftAt ? formatDateTime(record.leftAt) : '—' }}</dd>
                  </div>
                </dl>
              </li>
            </ul>
            <div
              v-if="historyTotalPages > 1"
              class="border-line flex flex-wrap items-center justify-between gap-3 border-t pt-3"
            >
              <p class="hk-caption">{{ historyPageLabel }}</p>
              <div class="flex flex-wrap gap-2">
                <HkButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  :disabled="historyPage <= 1"
                  @click="changeHistoryPage(historyPage - 1)"
                >
                  Назад
                </HkButton>
                <HkButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  :disabled="historyPage >= Math.max(1, historyTotalPages)"
                  @click="changeHistoryPage(historyPage + 1)"
                >
                  Вперёд
                </HkButton>
              </div>
            </div>
          </div>
        </HkLoadingRegion>
      </section>
    </div>
    <template #actions>
      <HkButton type="button" variant="ghost" @click="open = false">Закрыть</HkButton>
    </template>
  </HkDialog>
</template>
