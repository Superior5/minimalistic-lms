<script setup lang="ts">
import { computed } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { useStudentsApi, type AdminStudent } from '../api/studentsApi'
import { studentErrorMessage } from '../model/errors'
import { formatDateTime, studentFullName } from '../model/format'
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import { HkBadge } from '@/shared/ui/badge'
import { HkButton } from '@/shared/ui/button'
import { HkDialog } from '@/shared/ui/dialog'
import { HkNote } from '@/shared/ui/note'

const props = defineProps<{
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
  <HkDialog v-model:open="open" title="Студент">
    <HikmaLoader v-if="loading" label="Загружаем данные студента…" />
    <div v-else-if="errorText" class="space-y-4">
      <HkNote tone="danger" role="alert" title="Не удалось загрузить студента">
        <span class="hk-caption">{{ errorText }}</span>
      </HkNote>
      <HkButton type="button" variant="secondary" @click="studentQuery.refetch()">
        Повторить
      </HkButton>
    </div>
    <div v-else-if="student" class="space-y-5">
      <div>
        <p class="hk-section text-heading">{{ studentFullName(student) }}</p>
        <div class="mt-3 flex flex-wrap gap-2">
          <HkBadge
            :label="student.isActive ? 'Активен' : 'Заблокирован'"
            :tone="student.isActive ? 'success' : 'danger'"
          />
          <HkBadge v-if="student.mustChangePassword" label="Временный пароль" tone="warning" />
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
      <HkButton type="button" variant="ghost" @click="open = false">Закрыть</HkButton>
      <HkButton type="button" variant="secondary" @click="emit('edit', student)">
        Редактировать
      </HkButton>
      <HkButton type="button" variant="secondary" @click="emit('reset', student)">
        Сбросить пароль
      </HkButton>
      <HkButton
        type="button"
        :variant="student.isActive ? 'danger' : 'primary'"
        @click="emit('status', student)"
      >
        {{ student.isActive ? 'Заблокировать' : 'Активировать' }}
      </HkButton>
    </template>
  </HkDialog>
</template>
