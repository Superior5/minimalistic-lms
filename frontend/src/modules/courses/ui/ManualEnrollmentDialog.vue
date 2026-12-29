<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { useCoursesApi } from '../api/coursesApi'
import { courseErrorMessage } from '../model/errors'
import { personFullName } from '../model/format'
import { HkButton } from '@/shared/ui/button'
import { HkDialog } from '@/shared/ui/dialog'
import { HkFormField } from '@/shared/ui/form-field'
import { HkInput } from '@/shared/ui/input'
import { HkNote } from '@/shared/ui/note'
import { HkSelect } from '@/shared/ui/select'
import { HkTextarea } from '@/shared/ui/textarea'

const props = defineProps<{
  mode: 'admin' | 'teacher'
  saving?: boolean
  error?: string
}>()

const emit = defineEmits<{ submit: [studentId: string, reason: string] }>()
const open = defineModel<boolean>('open', { default: false })
const api = useCoursesApi()
const submitted = ref(false)
const search = ref('')
const debouncedSearch = ref('')
let searchTimer: ReturnType<typeof setTimeout> | undefined
const fields = reactive({ studentId: '', reason: '' })

watch(open, (isOpen) => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = undefined
  if (!isOpen) return
  submitted.value = false
  search.value = ''
  debouncedSearch.value = ''
  fields.studentId = ''
  fields.reason = ''
})

watch(search, (value) => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    searchTimer = undefined
    const next = value.trim()
    if (next === debouncedSearch.value) return
    debouncedSearch.value = next
    fields.studentId = ''
  }, 300)
})

onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer)
})

const studentsQuery = useQuery({
  queryKey: computed(() => ['courses', 'student-options', props.mode, debouncedSearch.value]),
  queryFn: () => api.searchStudents(props.mode, debouncedSearch.value),
  enabled: computed(() => open.value),
})
const options = computed(() =>
  (studentsQuery.data.value ?? []).map((student) => ({
    value: student.id,
    label: `${personFullName(student)} · ${student.email}`,
  })),
)
const loading = computed(
  () =>
    studentsQuery.isPending.value ||
    (studentsQuery.isError.value && studentsQuery.isFetching.value),
)
const loadError = computed(() =>
  studentsQuery.isError.value ? courseErrorMessage(studentsQuery.error.value) : '',
)

const studentError = computed(() =>
  submitted.value && !fields.studentId ? 'Выберите студента' : '',
)
const reasonError = computed(() => {
  const value = fields.reason.trim()
  if (submitted.value && !value) return 'Укажите причину'
  if (value.length > 500) return 'Не более 500 символов'
  return ''
})

function submit(event: SubmitEvent) {
  const form = event.currentTarget as HTMLFormElement
  submitted.value = true
  if (props.saving) return
  if (studentError.value || reasonError.value) {
    if (!fields.studentId) {
      const target = form.querySelector<HTMLElement>('[aria-invalid="true"]')
      void nextTick(() => target?.focus())
    }
    return
  }
  emit('submit', fields.studentId, fields.reason.trim())
}
</script>

<template>
  <HkDialog v-model:open="open" title="Зачислить студента вручную">
    <form id="manual-enrollment-form" class="space-y-4" novalidate @submit.prevent="submit">
      <HkNote v-if="error" tone="danger" role="alert">
        <span class="hk-caption">{{ error }}</span>
      </HkNote>
      <p class="hk-caption text-muted-ink border-line border-l-2 pl-3">
        Ручное зачисление сразу активирует зачисление и закрепляет решение «включить вручную».
        Синхронизация не отменит его, пока ручное решение не будет очищено.
      </p>
      <HkFormField label="Поиск студента" hint="Фамилия, имя, email или номер студента.">
        <HkInput v-model="search" name="studentSearch" type="search" :disabled="saving" />
      </HkFormField>
      <HkNote v-if="loadError" tone="danger" role="alert">
        <div class="space-y-2">
          <span class="hk-caption">{{ loadError }}</span>
          <div>
            <HkButton type="button" variant="secondary" size="sm" @click="studentsQuery.refetch()">
              Повторить
            </HkButton>
          </div>
        </div>
      </HkNote>
      <HkFormField
        label="Студент"
        :error="studentError"
        :hint="
          loading
            ? 'Ищем студентов…'
            : !loadError && !options.length
              ? props.mode === 'teacher'
                ? 'Среди ваших студентов ничего не найдено.'
                : 'Активные студенты не найдены.'
              : 'Выберите студента из результатов поиска.'
        "
        required
      >
        <HkSelect
          v-model="fields.studentId"
          :options="options"
          :disabled="saving || loading || !options.length"
          :invalid="!!studentError"
          placeholder="Выберите студента"
        />
      </HkFormField>
      <HkFormField label="Причина" :error="reasonError" required>
        <HkTextarea
          v-model="fields.reason"
          name="reason"
          :rows="3"
          maxlength="500"
          :disabled="saving"
          :invalid="!!reasonError"
        />
      </HkFormField>
    </form>
    <template #actions>
      <HkButton type="button" variant="ghost" :disabled="saving" @click="open = false">
        Отмена
      </HkButton>
      <HkButton type="submit" form="manual-enrollment-form" :loading="saving"> Зачислить </HkButton>
    </template>
  </HkDialog>
</template>
