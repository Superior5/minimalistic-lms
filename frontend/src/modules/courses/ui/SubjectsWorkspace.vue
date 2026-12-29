<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { Plus, RotateCcw } from 'lucide-vue-next'
import {
  useCoursesApi,
  type CreateSubjectDto,
  type SubjectView,
  type UpdateSubjectDto,
} from '../api/coursesApi'
import { courseErrorMessage } from '../model/errors'
import {
  parseSubjectQuery,
  subjectListQuery,
  subjectQuery,
  type SubjectListFilters,
} from '../model/query'
import type { SubjectFormPayload } from '../model/validation'
import FilterDisclosure from './FilterDisclosure.vue'
import SubjectFormDialog from './SubjectFormDialog.vue'
import SubjectListSkeleton from './SubjectListSkeleton.vue'
import SubjectTable from './SubjectTable.vue'
import HikmaEmptyState from '@/shared/brand/HikmaEmptyState.vue'
import HikmaOrnament from '@/shared/brand/HikmaOrnament.vue'
import { HkButton } from '@/shared/ui/button'
import { HkFormField } from '@/shared/ui/form-field'
import { HkInput } from '@/shared/ui/input'
import { HkNote } from '@/shared/ui/note'
import { HkLoadingRegion } from '@/shared/ui/loading-region'

const props = defineProps<{
  notify: (message: string) => void
}>()

const route = useRoute()
const router = useRouter()
const api = useCoursesApi()
const queryClient = useQueryClient()

const filters = computed(() => parseSubjectQuery(route.query))
const searchInput = ref(filters.value.search)
let searchTimer: ReturnType<typeof setTimeout> | undefined

watch(
  () => filters.value.search,
  (value) => {
    if (value !== searchInput.value) searchInput.value = value
  },
)

function applyFilters(next: Partial<SubjectListFilters>) {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = undefined
  const merged = { ...filters.value, search: searchInput.value, ...next }
  void router.replace({ query: subjectQuery(merged) })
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

const hasFilters = computed(() => !!filters.value.search.trim())
const activeFilterCount = computed(() => (filters.value.search.trim() ? 1 : 0))

function resetFilters() {
  searchInput.value = ''
  applyFilters({ search: '', page: 1 })
}

const listQuery = useQuery({
  queryKey: computed(() => ['courses', 'subjects', 'list', subjectListQuery(filters.value)]),
  queryFn: () => api.listSubjects(subjectListQuery(filters.value)),
})
const { data, isPending, isError, isFetching, error, refetch } = listQuery
const subjects = computed(() => data.value?.items ?? [])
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

const formOpen = ref(false)
const formMode = ref<'create' | 'edit'>('create')
const editingSubject = ref<SubjectView | null>(null)

const createMutation = useMutation({
  mutationFn: (payload: SubjectFormPayload) => api.createSubject(payload as CreateSubjectDto),
})
const updateMutation = useMutation({
  mutationFn: ({ id, payload }: { id: string; payload: SubjectFormPayload }) =>
    api.updateSubject(id, payload as UpdateSubjectDto),
})

const formSaving = computed(() => createMutation.isPending.value || updateMutation.isPending.value)
const formError = computed(() => {
  const error =
    formMode.value === 'create' ? createMutation.error.value : updateMutation.error.value
  return error ? courseErrorMessage(error) : ''
})

function resetMutations() {
  createMutation.reset()
  updateMutation.reset()
}

function openCreate() {
  resetMutations()
  formMode.value = 'create'
  editingSubject.value = null
  formOpen.value = true
}

function openEdit(subject: SubjectView) {
  resetMutations()
  formMode.value = 'edit'
  editingSubject.value = subject
  formOpen.value = true
}

async function refreshSubjects() {
  await queryClient.invalidateQueries({ queryKey: ['courses'] })
}

async function submitForm(payload: SubjectFormPayload) {
  try {
    if (formMode.value === 'create') {
      await createMutation.mutateAsync(payload)
      formOpen.value = false
      await refreshSubjects()
      props.notify('Дисциплина создана')
    } else if (editingSubject.value) {
      await updateMutation.mutateAsync({ id: editingSubject.value.id, payload })
      formOpen.value = false
      await refreshSubjects()
      props.notify('Изменения дисциплины сохранены')
    }
  } catch {
    // The mutation error is shown inside the form dialog.
  }
}
</script>

<template>
  <div class="space-y-6">
    <header class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <nav aria-label="Навигационная цепочка" class="hk-caption text-muted-ink">
          <RouterLink :to="{ name: 'space-admin' }" class="text-link underline underline-offset-4">
            Администрирование
          </RouterLink>
          <span aria-hidden="true"> / </span>
          <span>Дисциплины</span>
        </nav>
        <h1 class="hk-display text-heading mt-3">Дисциплины</h1>
        <p class="hk-reading text-muted-ink mt-3 max-w-(--hk-reading-max)">
          Глобальный каталог учебных дисциплин.
        </p>
      </div>
      <HkButton type="button" @click="openCreate">
        <template #leading><Plus /></template>
        Добавить дисциплину
      </HkButton>
    </header>
    <HikmaOrnament />

    <FilterDisclosure :active-count="activeFilterCount">
      <form
        class="grid items-end gap-4 md:grid-cols-[minmax(0,1fr)_auto]"
        role="search"
        @submit.prevent="submitSearch"
      >
        <HkFormField label="Поиск">
          <HkInput
            v-model="searchInput"
            name="search"
            type="search"
            placeholder="Название или код дисциплины"
          />
        </HkFormField>
        <HkButton v-if="hasFilters" type="button" variant="ghost" @click="resetFilters">
          <template #leading><RotateCcw /></template>
          Сбросить
        </HkButton>
      </form>
    </FilterDisclosure>

    <HkLoadingRegion :pending="listLoading">
      <template #loading><SubjectListSkeleton /></template>
      <div v-if="isError" class="space-y-4">
        <HkNote tone="danger" role="alert" title="Не удалось загрузить дисциплины">
          <span class="hk-caption">{{ listError }}</span>
        </HkNote>
        <HkButton type="button" variant="secondary" @click="refetch()">Повторить</HkButton>
      </div>
      <template v-else>
        <div v-if="!subjects.length" class="space-y-4">
          <HikmaEmptyState subject="subjects" title="Дисциплины не найдены">
            {{
              hasFilters
                ? 'Измените запрос или сбросьте фильтры.'
                : 'Добавьте первую дисциплину, чтобы преподаватели могли создавать курсы.'
            }}
          </HikmaEmptyState>
          <HkButton v-if="hasFilters" type="button" variant="secondary" @click="resetFilters">
            Сбросить фильтры
          </HkButton>
        </div>
        <div v-else :aria-busy="isFetching">
          <SubjectTable :subjects="subjects" @edit="openEdit" />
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

    <SubjectFormDialog
      v-model:open="formOpen"
      :mode="formMode"
      :subject="editingSubject"
      :saving="formSaving"
      :error="formError"
      @submit="submitForm"
    />
  </div>
</template>
