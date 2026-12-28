<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import type { CourseView, SubjectView } from '../api/coursesApi'
import { courseColorOptions, courseCoverOptions } from '../model/courseArtwork'
import { courseFormPayload, validateCourseForm, type CourseFormPayload } from '../model/validation'
import CourseCover from './CourseCover.vue'
import { HkButton } from '@/shared/ui/button'
import { HkDialog } from '@/shared/ui/dialog'
import { HkFormField } from '@/shared/ui/form-field'
import { HkInput } from '@/shared/ui/input'
import { HkNote } from '@/shared/ui/note'
import { HkSelect } from '@/shared/ui/select'
import { HkTextarea } from '@/shared/ui/textarea'

const props = defineProps<{
  mode: 'create' | 'edit'
  course?: CourseView | null
  subjects: readonly SubjectView[]
  subjectsLoading?: boolean
  subjectsError?: string
  saving?: boolean
  error?: string
}>()

const emit = defineEmits<{
  submit: [payload: CourseFormPayload]
  retrySubjects: []
}>()

const open = defineModel<boolean>('open', { default: false })
const submitted = ref(false)
const fields = reactive({
  subjectId: '',
  title: '',
  description: '',
  coverId: '',
  color: '',
})

const title = computed(() => (props.mode === 'create' ? 'Новый курс' : 'Редактировать курс'))

watch(
  [open, () => props.mode, () => props.course],
  ([isOpen, mode, course]) => {
    if (!isOpen) return
    submitted.value = false
    if (mode === 'create') {
      fields.subjectId = ''
      fields.title = ''
      fields.description = ''
      fields.coverId = ''
      fields.color = ''
    } else if (course) {
      fields.subjectId = course.subjectId
      fields.title = course.title
      fields.description = course.description ?? ''
      fields.coverId = course.coverId ?? ''
      fields.color = course.color ?? ''
    }
  },
  { immediate: true },
)

const subjectOptions = computed(() =>
  [...props.subjects]
    .sort((left, right) => left.name.localeCompare(right.name, 'ru'))
    .map((subject) => ({
      value: subject.id,
      label: subject.code ? `${subject.name} (${subject.code})` : subject.name,
    })),
)

const coverModel = computed<string>({
  get: () => fields.coverId.trim() || 'none',
  set: (value) => {
    fields.coverId = value === 'none' ? '' : value
  },
})
const colorModel = computed<string>({
  get: () => fields.color.trim() || 'none',
  set: (value) => {
    fields.color = value === 'none' ? '' : value
  },
})

const coverOptions = computed(() => {
  const options = [
    { value: 'none', label: 'Без обложки' },
    ...courseCoverOptions.map((option) => ({ value: option.id, label: option.label })),
  ]
  const current = fields.coverId.trim()
  if (current && !courseCoverOptions.some((option) => option.id === current))
    options.push({ value: current, label: current })
  return options
})

const colorOptions = computed(() => {
  const options = [
    { value: 'none', label: 'Без цвета' },
    ...courseColorOptions.map((option) => ({ value: option.id, label: option.label })),
  ]
  const current = fields.color.trim()
  if (current && !courseColorOptions.some((option) => option.id === current))
    options.push({ value: current, label: current })
  return options
})

const errors = computed(() => validateCourseForm(fields))
const showErrors = computed(() => (submitted.value ? errors.value : {}))
const previewTitle = computed(() => fields.title.trim() || 'Новый курс')

function submit(event: SubmitEvent) {
  const form = event.currentTarget as HTMLFormElement
  submitted.value = true
  if (props.saving) return
  if (Object.keys(errors.value).length) {
    void nextTick(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
    return
  }
  emit('submit', courseFormPayload(fields))
}
</script>

<template>
  <HkDialog v-model:open="open" :title="title">
    <form id="course-form" class="space-y-4" novalidate @submit.prevent="submit">
      <HkNote v-if="error" tone="danger" role="alert">
        <span class="hk-caption">{{ error }}</span>
      </HkNote>
      <HkFormField label="Название курса" :error="showErrors.title" required>
        <HkInput
          v-model="fields.title"
          name="title"
          maxlength="255"
          :disabled="saving"
          :invalid="!!showErrors.title"
        />
      </HkFormField>

      <HkNote v-if="subjectsError" tone="danger" role="alert">
        <div class="space-y-2">
          <span class="hk-caption">{{ subjectsError }}</span>
          <div>
            <HkButton type="button" variant="secondary" size="sm" @click="emit('retrySubjects')">
              Повторить
            </HkButton>
          </div>
        </div>
      </HkNote>
      <HkFormField
        label="Предмет"
        :error="showErrors.subjectId"
        :hint="
          subjectsLoading
            ? 'Загружаем предметы…'
            : !subjectsError && !subjects.length
              ? 'Предметы ещё не созданы администратором.'
              : mode === 'edit'
                ? 'Предмет можно изменить только до создания первого офферинга.'
                : undefined
        "
        required
      >
        <HkSelect
          v-model="fields.subjectId"
          :options="subjectOptions"
          :disabled="saving || subjectsLoading || !subjects.length"
          :invalid="!!showErrors.subjectId"
          placeholder="Выберите предмет"
        />
      </HkFormField>

      <HkFormField label="Описание" :error="showErrors.description">
        <HkTextarea
          v-model="fields.description"
          name="description"
          :rows="3"
          maxlength="5000"
          :disabled="saving"
          :invalid="!!showErrors.description"
        />
      </HkFormField>

      <h3 class="hk-label text-heading border-line border-t pt-4">Оформление</h3>
      <div class="grid gap-5 sm:grid-cols-[11rem_minmax(0,1fr)]">
        <div class="space-y-2">
          <span class="hk-label text-heading">Предпросмотр</span>
          <CourseCover
            :cover-id="fields.coverId || null"
            :color="fields.color || null"
            :title="previewTitle"
          />
        </div>
        <div class="space-y-4">
          <HkFormField label="Обложка" :error="showErrors.coverId">
            <HkSelect
              v-model="coverModel"
              :options="coverOptions"
              :disabled="saving"
              :invalid="!!showErrors.coverId"
            />
          </HkFormField>
          <HkFormField label="Цвет" :error="showErrors.color">
            <HkSelect
              v-model="colorModel"
              :options="colorOptions"
              :disabled="saving"
              :invalid="!!showErrors.color"
            />
          </HkFormField>
        </div>
      </div>
    </form>
    <template #actions>
      <HkButton type="button" variant="ghost" :disabled="saving" @click="open = false">
        Отмена
      </HkButton>
      <HkButton type="submit" form="course-form" :loading="saving">
        {{ mode === 'create' ? 'Создать курс' : 'Сохранить изменения' }}
      </HkButton>
    </template>
  </HkDialog>
</template>
