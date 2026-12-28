<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { Plus, RotateCcw } from 'lucide-vue-next'
import {
  useTeachersApi,
  type CreateTeacherDto,
  type TeacherView,
  type UpdateTeacherDto,
} from '../api/teachersApi'
import { teacherErrorMessage } from '../model/errors'
import {
  parseTeacherQuery,
  teacherQuery,
  TEACHERS_PAGE_SIZE,
  type TeacherFormPayload,
  type TeacherListFilters,
} from '../model/query'
import ConfirmDialog from './ConfirmDialog.vue'
import TeacherFormDialog from './TeacherFormDialog.vue'
import TeacherListSkeleton from './TeacherListSkeleton.vue'
import TeacherTable from './TeacherTable.vue'
import TemporaryPasswordDialog from './TemporaryPasswordDialog.vue'
import HikmaOrnament from '@/shared/brand/HikmaOrnament.vue'
import HikmaEmptyState from '@/shared/brand/HikmaEmptyState.vue'
import { HkButton } from '@/shared/ui/button'
import { HkFormField } from '@/shared/ui/form-field'
import { HkInput } from '@/shared/ui/input'
import { HkNote } from '@/shared/ui/note'
import { HkLoadingRegion } from '@/shared/ui/loading-region'
import { HkSelect } from '@/shared/ui/select'

const props = defineProps<{
  notify: (message: string) => void
  currentUserId?: string
}>()

const route = useRoute()
const router = useRouter()
const api = useTeachersApi()
const queryClient = useQueryClient()

const filters = computed(() => parseTeacherQuery(route.query))
const searchInput = ref(filters.value.search)
let searchTimer: ReturnType<typeof setTimeout> | undefined

watch(
  () => filters.value.search,
  (value) => {
    if (value !== searchInput.value) searchInput.value = value
  },
)

function applyFilters(next: Partial<TeacherListFilters>) {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = undefined
  const merged = { ...filters.value, ...next }
  void router.replace({ query: teacherQuery(merged) })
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

const statusValue = computed(() =>
  filters.value.isActive === true ? 'active' : filters.value.isActive === false ? 'blocked' : 'all',
)
const statusOptions = [
  { value: 'all', label: 'Все статусы' },
  { value: 'active', label: 'Активные' },
  { value: 'blocked', label: 'Заблокированные' },
]

function setStatus(value: string | undefined) {
  const isActive = value === 'active' ? true : value === 'blocked' ? false : undefined
  applyFilters({ isActive, page: 1 })
}

const hasFilters = computed(
  () => !!filters.value.search.trim() || filters.value.isActive !== undefined,
)

function resetFilters() {
  searchInput.value = ''
  applyFilters({ search: '', isActive: undefined, page: 1 })
}

const listQuery = useQuery({
  queryKey: computed(() => ['teachers', filters.value]),
  queryFn: () => {
    const search = filters.value.search.trim()
    return api.list({
      page: filters.value.page,
      limit: TEACHERS_PAGE_SIZE,
      ...(search ? { search } : {}),
      ...(filters.value.isActive !== undefined ? { isActive: filters.value.isActive } : {}),
    })
  },
})
const { data, isPending, isError, isFetching, error, refetch } = listQuery
const teachers = computed(() => data.value?.items ?? [])
const total = computed(() => data.value?.total ?? 0)
const totalPages = computed(() => data.value?.totalPages ?? 0)
const listError = computed(() => (isError.value ? teacherErrorMessage(error.value) : ''))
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

const formOpen = ref(false)
const formMode = ref<'create' | 'edit'>('create')
const editingId = ref<string | null>(null)

const editQuery = useQuery({
  queryKey: computed(() => ['teacher', editingId.value]),
  queryFn: () => api.get(editingId.value!),
  enabled: computed(() => formOpen.value && formMode.value === 'edit' && !!editingId.value),
})
const editingTeacher = computed(() =>
  formMode.value === 'edit' ? (editQuery.data.value ?? null) : null,
)
const editLoading = computed(
  () =>
    formMode.value === 'edit' &&
    !editQuery.data.value &&
    (editQuery.isPending.value || editQuery.isFetching.value),
)

const createMutation = useMutation({
  mutationFn: (payload: TeacherFormPayload) =>
    api.create({ ...payload, email: payload.email ?? '' } as CreateTeacherDto),
})
const updateMutation = useMutation({
  mutationFn: ({ id, payload }: { id: string; payload: TeacherFormPayload }) =>
    api.update(id, payload as UpdateTeacherDto),
})
const statusMutation = useMutation({
  mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => api.setStatus(id, isActive),
})
const resetMutation = useMutation({
  mutationFn: (id: string) => api.resetPassword(id),
})

const formSaving = computed(() => createMutation.isPending.value || updateMutation.isPending.value)
const formError = computed(() => {
  const error =
    formMode.value === 'create' ? createMutation.error.value : updateMutation.error.value
  return error ? teacherErrorMessage(error) : ''
})
const actionError = ref('')

async function refreshTeachers(id?: string) {
  await queryClient.invalidateQueries({ queryKey: ['teachers'] })
  if (id) await queryClient.invalidateQueries({ queryKey: ['teacher', id] })
}

const temporary = ref<{ teacher: TeacherView; password: string } | null>(null)
const temporaryOpen = computed({
  get: () => !!temporary.value,
  set: (value: boolean) => {
    if (!value) temporary.value = null
  },
})

function openCreate() {
  formMode.value = 'create'
  editingId.value = null
  createMutation.reset()
  updateMutation.reset()
  actionError.value = ''
  formOpen.value = true
}

function openEdit(teacher: TeacherView) {
  formMode.value = 'edit'
  editingId.value = teacher.id
  createMutation.reset()
  updateMutation.reset()
  actionError.value = ''
  formOpen.value = true
}

async function submitForm(payload: TeacherFormPayload) {
  try {
    if (formMode.value === 'create') {
      const result = await createMutation.mutateAsync(payload)
      formOpen.value = false
      await refreshTeachers()
      await nextTick()
      temporary.value = { teacher: result.user, password: result.temporaryPassword }
      props.notify('Преподаватель создан')
    } else if (editingId.value) {
      await updateMutation.mutateAsync({ id: editingId.value, payload })
      formOpen.value = false
      await refreshTeachers(editingId.value)
      props.notify('Изменения сохранены')
    }
  } catch {
    // The mutation error is shown inside the form.
  }
}

type ConfirmState = { kind: 'block' | 'reset'; teacher: TeacherView }
const confirmState = ref<ConfirmState | null>(null)
const confirmOpen = computed({
  get: () => !!confirmState.value,
  set: (value: boolean) => {
    if (!value) confirmState.value = null
  },
})
const confirmLoading = computed(
  () => statusMutation.isPending.value || resetMutation.isPending.value,
)
const confirmError = computed(() => {
  if (!confirmState.value) return ''
  const error =
    confirmState.value.kind === 'block' ? statusMutation.error.value : resetMutation.error.value
  return error ? teacherErrorMessage(error) : ''
})
const confirmTitle = computed(() =>
  confirmState.value?.kind === 'reset' ? 'Сбросить пароль?' : 'Заблокировать преподавателя?',
)
const confirmDescription = computed(() => {
  const state = confirmState.value
  if (!state) return ''
  const name = teacherName(state.teacher)
  return state.kind === 'reset'
    ? `Пароль преподавателя ${name} будет заменён временным, а все текущие сессии завершатся.`
    : `Преподаватель ${name} потеряет доступ к системе. Все текущие сессии будут отозваны.`
})
const confirmLabel = computed(() =>
  confirmState.value?.kind === 'reset' ? 'Сбросить пароль' : 'Заблокировать',
)

function teacherName(teacher: TeacherView) {
  return [teacher.lastName, teacher.firstName, teacher.middleName].filter(Boolean).join(' ')
}

function openConfirm(kind: ConfirmState['kind'], teacher: TeacherView) {
  actionError.value = ''
  statusMutation.reset()
  resetMutation.reset()
  confirmState.value = { kind, teacher }
}

async function handleStatus(teacher: TeacherView) {
  actionError.value = ''
  if (teacher.isActive) {
    openConfirm('block', teacher)
    return
  }
  try {
    await statusMutation.mutateAsync({ id: teacher.id, isActive: true })
    await refreshTeachers(teacher.id)
    props.notify('Преподаватель активирован')
  } catch (error) {
    actionError.value = teacherErrorMessage(error)
  }
}

async function confirmCurrent() {
  const state = confirmState.value
  if (!state) return
  if (state.kind === 'block') {
    try {
      await statusMutation.mutateAsync({ id: state.teacher.id, isActive: false })
      confirmState.value = null
      await refreshTeachers(state.teacher.id)
      props.notify('Преподаватель заблокирован')
    } catch {
      // The mutation error is shown inside the confirm dialog.
    }
  } else {
    try {
      const result = await resetMutation.mutateAsync(state.teacher.id)
      confirmState.value = null
      await refreshTeachers(state.teacher.id)
      await nextTick()
      temporary.value = { teacher: state.teacher, password: result.temporaryPassword }
      props.notify('Пароль сброшен')
    } catch {
      // The mutation error is shown inside the confirm dialog.
    }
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
          <span>Преподаватели</span>
        </nav>
        <h1 class="hk-display text-heading mt-3">Преподаватели</h1>
        <p class="hk-reading text-muted-ink mt-3 max-w-(--hk-reading-max)">
          Управление преподавателями, профилями и доступом.
        </p>
      </div>
      <HkButton type="button" @click="openCreate">
        <template #leading><Plus /></template>
        Добавить преподавателя
      </HkButton>
    </header>
    <HikmaOrnament />

    <form
      class="grid items-end gap-4 md:grid-cols-[minmax(0,1fr)_15rem_auto]"
      role="search"
      @submit.prevent="submitSearch"
    >
      <HkFormField label="Поиск">
        <HkInput
          v-model="searchInput"
          name="search"
          type="search"
          placeholder="Фамилия, имя или email"
        />
      </HkFormField>
      <HkFormField label="Статус">
        <HkSelect
          :model-value="statusValue"
          :options="statusOptions"
          @update:model-value="setStatus"
        />
      </HkFormField>
      <HkButton type="button" variant="ghost" :disabled="!hasFilters" @click="resetFilters">
        <template #leading><RotateCcw /></template>
        Сбросить
      </HkButton>
    </form>

    <HkNote v-if="actionError" tone="danger" role="alert">
      <span class="hk-caption">{{ actionError }}</span>
    </HkNote>

    <HkLoadingRegion :pending="listLoading">
      <template #loading><TeacherListSkeleton /></template>
      <div v-if="isError" class="space-y-4">
        <HkNote tone="danger" role="alert" title="Не удалось загрузить преподавателей">
          <span class="hk-caption">{{ listError }}</span>
        </HkNote>
        <HkButton type="button" variant="secondary" @click="refetch()">Повторить</HkButton>
      </div>
      <template v-else>
        <div v-if="!teachers.length" class="space-y-4">
          <HikmaEmptyState subject="teachers" title="Преподаватели не найдены">
            {{
              hasFilters
                ? 'Измените запрос или сбросьте фильтры.'
                : 'Добавьте первого преподавателя.'
            }}
          </HikmaEmptyState>
          <HkButton v-if="hasFilters" type="button" variant="secondary" @click="resetFilters">
            Сбросить фильтры
          </HkButton>
        </div>
        <div v-else :aria-busy="isFetching">
          <TeacherTable
            :teachers="teachers"
            :current-user-id="currentUserId"
            @edit="openEdit"
            @reset="openConfirm('reset', $event)"
            @status="handleStatus"
          />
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
    </HkLoadingRegion>
    <TeacherFormDialog
      v-model:open="formOpen"
      :mode="formMode"
      :teacher="editingTeacher"
      :loading="editLoading"
      :saving="formSaving"
      :error="formError"
      @submit="submitForm"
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
    />

    <TemporaryPasswordDialog
      v-model:open="temporaryOpen"
      :password="temporary?.password ?? ''"
      :teacher-name="temporary ? teacherName(temporary.teacher) : ''"
      :email="temporary?.teacher.email ?? ''"
    />
  </div>
</template>
