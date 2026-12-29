<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import type { SubjectView } from '../api/coursesApi'
import {
  subjectFormPayload,
  validateSubjectForm,
  type SubjectFormPayload,
} from '../model/validation'
import { HkButton } from '@/shared/ui/button'
import { HkDialog } from '@/shared/ui/dialog'
import { HkFormField } from '@/shared/ui/form-field'
import { HkInput } from '@/shared/ui/input'
import { HkNote } from '@/shared/ui/note'
import { HkTextarea } from '@/shared/ui/textarea'

const props = defineProps<{
  mode: 'create' | 'edit'
  subject?: SubjectView | null
  saving?: boolean
  error?: string
}>()

const emit = defineEmits<{
  submit: [payload: SubjectFormPayload]
}>()

const open = defineModel<boolean>('open', { default: false })
const submitted = ref(false)
const fields = reactive({
  name: '',
  code: '',
  description: '',
})

const title = computed(() =>
  props.mode === 'create' ? 'Новая дисциплина' : 'Редактировать дисциплину',
)

watch(
  [open, () => props.mode, () => props.subject],
  ([isOpen, mode, subject]) => {
    if (!isOpen) return
    submitted.value = false
    if (mode === 'create') {
      fields.name = ''
      fields.code = ''
      fields.description = ''
    } else if (subject) {
      fields.name = subject.name
      fields.code = subject.code ?? ''
      fields.description = subject.description ?? ''
    }
  },
  { immediate: true },
)

const errors = computed(() => validateSubjectForm(fields))
const showErrors = computed(() => (submitted.value ? errors.value : {}))

function submit(event: SubmitEvent) {
  const form = event.currentTarget as HTMLFormElement
  submitted.value = true
  if (props.saving) return
  if (Object.keys(errors.value).length) {
    void nextTick(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
    return
  }
  emit('submit', subjectFormPayload(fields))
}
</script>

<template>
  <HkDialog v-model:open="open" :title="title">
    <form id="subject-form" class="space-y-4" novalidate @submit.prevent="submit">
      <HkNote v-if="error" tone="danger" role="alert">
        <span class="hk-caption">{{ error }}</span>
      </HkNote>
      <HkFormField label="Название" :error="showErrors.name" required>
        <HkInput
          v-model="fields.name"
          name="name"
          maxlength="255"
          :disabled="saving"
          :invalid="!!showErrors.name"
        />
      </HkFormField>
      <HkFormField
        label="Код"
        :error="showErrors.code"
        hint="Необязательно. Код сохраняется заглавными буквами."
      >
        <HkInput
          v-model="fields.code"
          name="code"
          maxlength="50"
          placeholder="MATH"
          :disabled="saving"
          :invalid="!!showErrors.code"
        />
      </HkFormField>
      <HkFormField label="Описание" :error="showErrors.description">
        <HkTextarea
          v-model="fields.description"
          name="description"
          :rows="4"
          maxlength="5000"
          :disabled="saving"
          :invalid="!!showErrors.description"
        />
      </HkFormField>
    </form>
    <template #actions>
      <HkButton type="button" variant="ghost" :disabled="saving" @click="open = false">
        Отмена
      </HkButton>
      <HkButton type="submit" form="subject-form" :loading="saving">
        {{ mode === 'create' ? 'Создать дисциплину' : 'Сохранить изменения' }}
      </HkButton>
    </template>
  </HkDialog>
</template>
