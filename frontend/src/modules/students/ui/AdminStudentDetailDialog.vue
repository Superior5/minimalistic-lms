<script setup lang="ts">
import { computed } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { useStudentsApi, type AdminStudent } from '../api/studentsApi'
import { studentErrorMessage } from '../model/errors'
import { formatDateTime, studentFullName } from '../model/format'
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import { HkDropdownMenu } from '@/shared/ui/dropdown-menu'
import { HkBadge } from '@/shared/ui/badge'
import { HkButton } from '@/shared/ui/button'
import { HkDialog } from '@/shared/ui/dialog'
import { HkNote } from '@/shared/ui/note'

const props = defineProps<{
  currentUserId?: string
  studentId: string | null
}>()

const emit = defineEmits<{
  edit: [student: AdminStudent]
  reset: [student: AdminStudent]
  status: [student: AdminStudent]
}>()

const open = defineModel<boolean>('open', { default: false })
const api = useStudentsApi()

const studentQuery = useQuery({
  queryKey: computed(() => ['students', 'admin', 'detail', props.studentId]),
  queryFn: () => api.adminGet(props.studentId!),
  enabled: computed(() => open.value && !!props.studentId),
})
const student = computed(() => studentQuery.data.value ?? null)
const loading = computed(
  () =>
    !!props.studentId &&
    !student.value &&
    (studentQuery.isPending.value || studentQuery.isFetching.value),
)
const errorText = computed(() =>
  studentQuery.isError.value ? studentErrorMessage(studentQuery.error.value) : '',
)
</script>

<template>
  <HkDialog
    :pending="loading"
    v-model:open="open"
    :title="student ? studentFullName(student) : 'Студент'"
  >
    <template #loading><HikmaLoader label="Загружаем данные студента…" /></template>
    <div v-if="errorText" class="space-y-4">
      <HkNote tone="danger" role="alert" title="Не удалось загрузить студента">
        <span class="hk-caption">{{ errorText }}</span>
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
          <HkBadge v-if="student.mustChangePassword" label="Нужна смена пароля" tone="warning" />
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
        <div class="grid gap-1 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-3">
          <dt class="hk-caption text-muted-ink">Последний вход</dt>
          <dd class="hk-table">{{ formatDateTime(student.lastLoginAt) }}</dd>
        </div>
        <div class="grid gap-1 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-3">
          <dt class="hk-caption text-muted-ink">Создан</dt>
          <dd class="hk-table">{{ formatDateTime(student.createdAt) }}</dd>
        </div>
        <div class="grid gap-1 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-3">
          <dt class="hk-caption text-muted-ink">Обновлён</dt>
          <dd class="hk-table">{{ formatDateTime(student.updatedAt) }}</dd>
        </div>
      </dl>
    </div>
    <template v-if="student" #actions>
      <HkDropdownMenu
        :items="[
          { id: 'reset', label: 'Сбросить пароль' },
          {
            id: 'status',
            label: student.isActive ? 'Заблокировать' : 'Активировать',
            danger: student.isActive,
            disabled: student.isActive && student.id === props.currentUserId,
            separatorBefore: true,
          },
        ]"
        @select="$event === 'reset' ? emit('reset', student) : emit('status', student)"
      >
        <HkButton variant="secondary">Управление доступом</HkButton>
      </HkDropdownMenu>
      <HkButton @click="emit('edit', student)">Редактировать</HkButton>
    </template>
  </HkDialog>
</template>
