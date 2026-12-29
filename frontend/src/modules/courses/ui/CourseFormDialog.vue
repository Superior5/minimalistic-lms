<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { Check } from 'lucide-vue-next'
import type { CourseView, SubjectView } from '../api/coursesApi'
import {
  courseColorOptions,
  courseColorValue,
  courseCoverOptions,
  courseCoverPresetId,
} from '../model/courseArtwork'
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
      fields.coverId = courseCoverOptions[0]?.id ?? ''
      fields.color = ''
    } else if (course) {
      fields.subjectId = course.subjectId
      fields.title = course.title
      fields.description = course.description ?? ''
      fields.coverId = courseCoverPresetId(course.coverId)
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

const colorChoices = computed(() => {
  const choices = [
    { id: '', label: 'По умолчанию', value: courseColorValue(null) },
    ...courseColorOptions,
  ]
  const current = fields.color.trim()
  if (current && !courseColorOptions.some((option) => option.id === current))
    choices.push({ id: current, label: current, value: courseColorValue(current) })
  return choices
})

const errors = computed(() => validateCourseForm(fields))
const showErrors = computed(() => (submitted.value ? errors.value : {}))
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
        label="Дисциплина"
        :error="showErrors.subjectId"
        :hint="
          subjectsLoading
            ? 'Загружаем дисциплины…'
            : !subjectsError && !subjects.length
              ? 'Дисциплины ещё не созданы администратором.'
              : mode === 'edit'
                ? 'Дисциплину можно изменить только до создания первого потока.'
                : 'Дисциплина определяет, что вы преподаёте. Курс — ваша программа по этой дисциплине.'
        "
        required
      >
        <HkSelect
          v-model="fields.subjectId"
          :options="subjectOptions"
          :disabled="saving || subjectsLoading || !subjects.length"
          :invalid="!!showErrors.subjectId"
          placeholder="Выберите дисциплину"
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

      <div class="border-line space-y-4 border-t pt-4">
        <h3 class="hk-label text-heading">Оформление</h3>

        <fieldset class="space-y-2">
          <legend class="hk-label text-heading">Обложка</legend>
          <div class="grid grid-cols-3 gap-2 sm:gap-3">
            <label v-for="option in courseCoverOptions" :key="option.id" class="cover-option">
              <input
                v-model="fields.coverId"
                class="option-input"
                type="radio"
                name="coverId"
                :value="option.id"
                :disabled="saving"
              />
              <span class="cover-card">
                <CourseCover
                  :cover-id="option.id"
                  :color="fields.color || null"
                  :title="option.label"
                />
                <span class="hk-caption text-heading mt-1.5 block leading-tight font-medium">
                  {{ option.label }}
                </span>
                <span v-if="fields.coverId === option.id" class="cover-check" aria-hidden="true">
                  <Check />
                </span>
              </span>
            </label>
          </div>
          <p v-if="showErrors.coverId" role="alert" class="hk-caption text-danger-ink">
            {{ showErrors.coverId }}
          </p>
        </fieldset>

        <fieldset class="space-y-2">
          <legend class="hk-label text-heading">Цвет</legend>
          <div class="flex flex-wrap gap-2">
            <label v-for="option in colorChoices" :key="option.id" class="color-option">
              <input
                v-model="fields.color"
                class="option-input"
                type="radio"
                name="color"
                :value="option.id"
                :disabled="saving"
              />
              <span class="color-chip">
                <span
                  class="swatch"
                  :style="{ backgroundColor: option.value }"
                  aria-hidden="true"
                ></span>
                {{ option.label }}
              </span>
            </label>
          </div>
          <p v-if="showErrors.color" role="alert" class="hk-caption text-danger-ink">
            {{ showErrors.color }}
          </p>
        </fieldset>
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

<style scoped>
.cover-option,
.color-option {
  position: relative;
  cursor: pointer;
}
.option-input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: pointer;
}
.option-input:disabled {
  cursor: not-allowed;
}
.cover-card {
  display: block;
  position: relative;
  border: 1px solid var(--hk-border-subtle);
  border-radius: var(--hk-radius-control);
  background: var(--hk-bg-surface);
  padding: var(--hk-space-1);
  transition:
    border-color var(--hk-time-fast) var(--hk-ease-out),
    background-color var(--hk-time-fast) var(--hk-ease-out);
}
.cover-option:hover .cover-card {
  border-color: var(--hk-border-control);
}
.cover-option input:checked + .cover-card {
  border-color: var(--hk-action-primary);
  background: var(--hk-bg-selected);
}
.cover-option input:focus-visible + .cover-card,
.color-option input:focus-visible + .color-chip {
  outline: var(--hk-focus-width) solid var(--hk-focus-ring);
  outline-offset: var(--hk-focus-gap);
}
.cover-option:has(input:disabled),
.color-option:has(input:disabled) {
  cursor: not-allowed;
}
.cover-option:has(input:disabled) .cover-card,
.color-option:has(input:disabled) .color-chip {
  opacity: 0.6;
}
.cover-check {
  position: absolute;
  top: 0.5rem;
  right: 0.5rem;
  display: grid;
  place-items: center;
  width: 1.25rem;
  height: 1.25rem;
  border-radius: 999px;
  background: var(--hk-action-primary);
  color: var(--hk-action-foreground);
}
.cover-check svg {
  width: 0.75rem;
  height: 0.75rem;
  stroke-width: 3;
}
.color-chip {
  display: inline-flex;
  align-items: center;
  gap: var(--hk-space-2);
  min-height: 2.25rem;
  border: 1px solid var(--hk-border-subtle);
  border-radius: var(--hk-radius-control);
  background: var(--hk-bg-surface);
  padding: 0 var(--hk-space-3);
  color: var(--hk-text-primary);
  font: var(--hk-type-label);
  transition:
    border-color var(--hk-time-fast) var(--hk-ease-out),
    background-color var(--hk-time-fast) var(--hk-ease-out);
}
.color-option:hover .color-chip {
  border-color: var(--hk-border-control);
}
.color-option input:checked + .color-chip {
  border-color: var(--hk-action-primary);
  background: var(--hk-bg-selected);
  color: var(--hk-text-heading);
}
.swatch {
  flex: none;
  width: 0.875rem;
  height: 0.875rem;
  border-radius: 999px;
  border: 1px solid var(--hk-border-subtle);
}
@media (pointer: coarse) {
  .color-chip {
    min-height: var(--hk-hit-target);
  }
}
@media (forced-colors: active) {
  .cover-option input:checked + .cover-card,
  .color-option input:checked + .color-chip {
    outline: 2px solid Highlight;
  }
}
</style>
