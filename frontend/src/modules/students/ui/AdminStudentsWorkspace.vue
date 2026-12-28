<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { Plus, RotateCcw } from 'lucide-vue-next'
import { useStudentsApi, type AdminStudent } from '../api/studentsApi'
import { studentErrorMessage } from '../model/errors'
import { studentFullName } from '../model/format'
import {
  adminStudentListQuery,
  adminStudentQuery,
  parseStudentQuery,
  STUDENTS_PAGE_SIZE,
  type StudentFormPayload,
  type StudentListFilters,
} from '../model/query'
import AdminStudentDetailDialog from './AdminStudentDetailDialog.vue'
import AdminStudentTable from './AdminStudentTable.vue'
import ConfirmDialog from './ConfirmDialog.vue'
import StudentFormDialog from './StudentFormDialog.vue'
import StudentListSkeleton from './StudentListSkeleton.vue'
import TemporaryPasswordDialog from './TemporaryPasswordDialog.vue'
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
const api = useStudentsApi()
const queryClient = useQueryClient()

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
  const merged = { ...filters.value, search: searchInput.value, ...next }
  void router.replace({ query: adminStudentQuery(merged) })
}

watch(searchInput, (value) => {
  if (searchTimer) clearTimeout(searchTimer)
  if (value === filters.value.search) return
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
  queryKey: computed(() => ['students', 'admin', 'list', adminStudentListQuery(filters.value)]),
  queryFn: () => api.adminList(adminStudentListQuery(filters.value, STUDENTS_PAGE_SIZE)),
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

watch(data, (page) => {
  if (page && page.page > Math.max(1, page.totalPages) && !page.items.length) {
    applyFilters({ page: Math.max(1, page.totalPages) })
  }
})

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

function openDetail(student: AdminStudent) {
  detailId.value = student.id
}

const formOpen = ref(false)
const formMode = ref<'create' | 'edit'>('create')
const editingId = ref<string | null>(null)
const editingStudent = ref<AdminStudent | null>(null)

const createMutation = useMutation({
  mutationFn: (payload: StudentFormPayload) => api.adminCreate(payload),
})
const updateMutation = useMutation({
  mutationFn: ({ id, payload }: { id: string; payload: StudentFormPayload }) =>
    api.adminUpdate(id, payload),
})
const statusMutation = useMutation({
  mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
    api.adminSetStatus(id, isActive),
})
const resetMutation = useMutation({ mutationFn: (id: string) => api.adminResetPassword(id) })

const formSaving = computed(() => createMutation.isPending.value || updateMutation.isPending.value)
const formError = computed(() => {
  const error =
    formMode.value === 'create' ? createMutation.error.value : updateMutation.error.value
  return error ? studentErrorMessage(error) : ''
})
const actionError = ref('')

async function refreshStudents() {
  await queryClient.invalidateQueries({ queryKey: ['students'] })
}

const temporary = ref<{ student: AdminStudent; password: string } | null>(null)
const temporaryOpen = computed({
  get: () => !!temporary.value,
  set: (value: boolean) => {
    if (!value) temporary.value = null
  },
})

function openCreate() {
  formMode.value = 'create'
  editingId.value = null
  editingStudent.value = null
  createMutation.reset()
  updateMutation.reset()
  actionError.value = ''
  formOpen.value = true
}

function openEdit(student: AdminStudent) {
  formMode.value = 'edit'
  editingId.value = student.id
  editingStudent.value = student
  createMutation.reset()
  updateMutation.reset()
  actionError.value = ''
  formOpen.value = true
}

async function submitForm(payload: StudentFormPayload) {
  try {
    if (formMode.value === 'create') {
      const result = await createMutation.mutateAsync(payload)
      formOpen.value = false
      await refreshStudents()
      await nextTick()
      temporary.value = { student: result.student, password: result.temporaryPassword }
      props.notify('Студент создан')
    } else if (editingId.value) {
      await updateMutation.mutateAsync({ id: editingId.value, payload })
      formOpen.value = false
      await refreshStudents()
      props.notify('Изменения сохранены')
    }
  } catch {
    // The mutation error is shown inside the form.
  }
}

type ConfirmState = { kind: 'block' | 'reset'; student: AdminStudent }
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
  return error ? studentErrorMessage(error) : ''
})
const confirmTitle = computed(() =>
  confirmState.value?.kind === 'reset' ? 'Сбросить пароль?' : 'Заблокировать студента?',
)
const confirmDescription = computed(() => {
  const state = confirmState.value
  if (!state) return ''
  const name = studentFullName(state.student)
  return state.kind === 'reset'
    ? `Пароль студента ${name} будет заменён временным, все сеансы во всех ролях завершатся.`
    : `Студент ${name} потеряет доступ к системе во всех ролях. Все текущие сессии будут отозваны. Записи в группах сохранятся.`
})
const confirmLabel = computed(() =>
  confirmState.value?.kind === 'reset' ? 'Сбросить пароль' : 'Заблокировать',
)

function openConfirm(kind: ConfirmState['kind'], student: AdminStudent) {
  actionError.value = ''
  statusMutation.reset()
  resetMutation.reset()
  confirmState.value = { kind, student }
}

async function editFromDetail(student: AdminStudent) {
  detailId.value = null
  await nextTick()
  openEdit(student)
}

async function resetFromDetail(student: AdminStudent) {
  detailId.value = null
  await nextTick()
  openConfirm('reset', student)
}

async function statusFromDetail(student: AdminStudent) {
  detailId.value = null
  await nextTick()
  await handleStatus(student)
}

async function handleStatus(student: AdminStudent) {
  actionError.value = ''
  if (student.isActive) {
    openConfirm('block', student)
    return
  }
  try {
    await statusMutation.mutateAsync({ id: student.id, isActive: true })
    await refreshStudents()
    props.notify('Студент активирован')
  } catch (error) {
    actionError.value = studentErrorMessage(error)
  }
}

async function confirmCurrent() {
  const state = confirmState.value
  if (!state) return
  if (state.kind === 'block') {
    try {
      await statusMutation.mutateAsync({ id: state.student.id, isActive: false })
      confirmState.value = null
      await refreshStudents()
      props.notify('Студент заблокирован')
    } catch {
      // The mutation error is shown inside the confirm dialog.
    }
  } else {
    try {
      const result = await resetMutation.mutateAsync(state.student.id)
      confirmState.value = null
      await refreshStudents()
      await nextTick()
      temporary.value = { student: state.student, password: result.temporaryPassword }
      props.notify('Пароль сброшен')
    } catch {
      // The mutation error is shown inside the confirm dialog.
    }
  }
}
</script>

<template>
  <div class="space-y-4 md:space-y-5">
    <header class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <nav aria-label="Навигационная цепочка" class="hk-caption text-muted-ink">
          <RouterLink :to="{ name: 'space-admin' }" class="text-link underline underline-offset-4">
            Администрирование
          </RouterLink>
          <span aria-hidden="true"> / </span>
          <span>Студенты</span>
        </nav>
        <h1 class="hk-title text-heading mt-2">
          Студенты<span v-if="total" class="hk-ui text-muted-ink ml-2 align-middle"
            >· {{ total }}</span
          >
        </h1>
      </div>
      <HkButton type="button" @click="openCreate">
        <template #leading><Plus /></template>
        Создать аккаунт студента
      </HkButton>
    </header>

    <form
      :class="
        hasFilters
          ? 'md:grid-cols-[minmax(0,1fr)_15rem_auto]'
          : 'md:grid-cols-[minmax(0,1fr)_15rem]'
      "
      class="grid items-end gap-3"
      role="search"
      @submit.prevent="submitSearch"
    >
      <HkFormField label="Поиск">
        <HkInput
          v-model="searchInput"
          name="search"
          type="search"
          placeholder="Фамилия, имя, почта или номер"
        />
      </HkFormField>
      <HkFormField label="Доступ">
        <HkSelect
          :model-value="statusValue"
          :options="statusOptions"
          @update:model-value="setStatus"
        />
      </HkFormField>
      <HkButton type="button" variant="ghost" v-if="hasFilters" @click="resetFilters">
        <template #leading><RotateCcw /></template>
        Сбросить
      </HkButton>
    </form>

    <HkNote v-if="actionError" tone="danger" role="alert">
      <span class="hk-caption">{{ actionError }}</span>
    </HkNote>

    <HkLoadingRegion :pending="listLoading">
      <template #loading><StudentListSkeleton /></template>
      <div v-if="isError" class="space-y-4">
        <HkNote tone="danger" role="alert" title="Не удалось загрузить студентов">
          <span class="hk-caption">{{ listError }}</span>
        </HkNote>
        <HkButton type="button" variant="secondary" @click="refetch()">Повторить</HkButton>
      </div>
      <template v-else>
        <div v-if="!students.length" class="space-y-4">
          <HikmaEmptyState subject="students" title="Студенты не найдены">
            {{
              hasFilters ? 'Измените запрос или сбросьте фильтры.' : 'Добавьте первого студента.'
            }}
          </HikmaEmptyState>
          <HkButton v-if="hasFilters" type="button" variant="secondary" @click="resetFilters">
            Сбросить фильтры
          </HkButton>
        </div>
        <div v-else :aria-busy="isFetching">
          <AdminStudentTable
            :students="students"
            :current-user-id="currentUserId"
            @details="openDetail"
            @edit="openEdit"
            @reset="openConfirm('reset', $event)"
            @status="handleStatus"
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
    <StudentFormDialog
      v-model:open="formOpen"
      :mode="formMode"
      :student="editingStudent"
      :saving="formSaving"
      :error="formError"
      @submit="submitForm"
    />

    <AdminStudentDetailDialog
      :current-user-id="currentUserId"
      v-model:open="detailOpen"
      :student-id="detailId"
      @edit="editFromDetail"
      @reset="resetFromDetail"
      @status="statusFromDetail"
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
      :student-name="temporary ? studentFullName(temporary.student) : ''"
      :email="temporary?.student.email ?? ''"
    />
  </div>
</template>
