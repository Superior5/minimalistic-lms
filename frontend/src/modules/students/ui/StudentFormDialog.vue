<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import type { AdminStudent } from '../api/studentsApi'
import type { StudentFormPayload } from '../model/query'
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import { HkButton } from '@/shared/ui/button'
import { HkDialog } from '@/shared/ui/dialog'
import { HkFormField } from '@/shared/ui/form-field'
import { HkInput } from '@/shared/ui/input'
import { HkNote } from '@/shared/ui/note'

const props = defineProps<{
  mode: 'create' | 'edit'
  student?: AdminStudent | null
  loading?: boolean
  saving?: boolean
  error?: string
}>()

const emit = defineEmits<{ submit: [payload: StudentFormPayload] }>()
const open = defineModel<boolean>('open', { default: false })
const submitted = ref(false)
const fields = reactive({
  email: '',
  firstName: '',
  lastName: '',
  middleName: '',
  studentNumber: '',
})

const title = computed(() => (props.mode === 'create' ? 'Новый студент' : 'Редактировать студента'))

watch(
  [open, () => props.mode, () => props.student],
  ([isOpen, mode, student]) => {
    if (!isOpen) return
    submitted.value = false
    if (mode === 'create') {
      fields.email = ''
      fields.firstName = ''
      fields.lastName = ''
      fields.middleName = ''
      fields.studentNumber = ''
    } else if (student) {
      fields.email = student.email
      fields.firstName = student.firstName
      fields.lastName = student.lastName
      fields.middleName = student.middleName ?? ''
      fields.studentNumber = student.studentNumber ?? ''
    }
  },
  { immediate: true },
)

const emailError = computed(() => {
  const value = fields.email.trim()
  if (submitted.value && !value) return 'Введите электронную почту'
  if (submitted.value && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
    return 'Введите корректный email'
  if (value.length > 320) return 'Не более 320 символов'
  return ''
})
const firstNameError = computed(() => {
  const value = fields.firstName.trim()
  if (submitted.value && !value) return 'Введите имя'
  if (value.length > 100) return 'Не более 100 символов'
  return ''
})
const lastNameError = computed(() => {
  const value = fields.lastName.trim()
  if (submitted.value && !value) return 'Введите фамилию'
  if (value.length > 100) return 'Не более 100 символов'
  return ''
})
const middleNameError = computed(() =>
  fields.middleName.trim().length > 100 ? 'Не более 100 символов' : '',
)
const studentNumberError = computed(() =>
  fields.studentNumber.trim().length > 100 ? 'Не более 100 символов' : '',
)

function submit(event: SubmitEvent) {
  const form = event.currentTarget as HTMLFormElement
  submitted.value = true
  if (
    emailError.value ||
    firstNameError.value ||
    lastNameError.value ||
    middleNameError.value ||
    studentNumberError.value ||
    props.saving
  ) {
    void nextTick(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
    return
  }
  emit('submit', {
    email: fields.email.trim(),
    firstName: fields.firstName.trim(),
    lastName: fields.lastName.trim(),
    middleName: fields.middleName.trim() || null,
    studentNumber: fields.studentNumber.trim() || null,
  })
}
</script>

<template>
  <HkDialog :pending="loading" v-model:open="open" :title="title">
    <template #loading><HikmaLoader label="Загружаем данные…" /></template>
    <form class="space-y-5" novalidate @submit.prevent="submit">
      <HkNote v-if="error" tone="danger" role="alert">
        <span class="hk-caption">{{ error }}</span>
      </HkNote>
      <p v-if="mode === 'create'" class="hk-caption text-muted-ink">
        Создайте аккаунт без группы. Зачислить студента в группу сможет преподаватель.
      </p>
      <div class="grid gap-5 sm:grid-cols-2">
        <HkFormField label="Фамилия" :error="lastNameError" required>
          <HkInput
            v-model="fields.lastName"
            name="lastName"
            autocomplete="family-name"
            maxlength="100"
            :invalid="!!lastNameError"
          />
        </HkFormField>
        <HkFormField label="Имя" :error="firstNameError" required>
          <HkInput
            v-model="fields.firstName"
            name="firstName"
            autocomplete="given-name"
            maxlength="100"
            :invalid="!!firstNameError"
          />
        </HkFormField>
      </div>
      <HkFormField label="Отчество" :error="middleNameError">
        <HkInput
          v-model="fields.middleName"
          name="middleName"
          autocomplete="additional-name"
          maxlength="100"
          :invalid="!!middleNameError"
        />
      </HkFormField>
      <HkFormField
        label="Электронная почта"
        :error="emailError"
        :hint="
          mode === 'edit' ? 'При изменении email текущие сессии студента завершатся.' : undefined
        "
        required
      >
        <HkInput
          v-model="fields.email"
          name="email"
          type="email"
          autocomplete="email"
          inputmode="email"
          maxlength="320"
          :disabled="saving"
          :invalid="!!emailError"
        />
      </HkFormField>
      <HkFormField label="Номер студента" :error="studentNumberError">
        <HkInput
          v-model="fields.studentNumber"
          name="studentNumber"
          maxlength="100"
          :invalid="!!studentNumberError"
        />
      </HkFormField>
      <div class="flex flex-wrap justify-end gap-3 pt-2">
        <HkButton type="button" variant="ghost" :disabled="saving" @click="open = false">
          Отмена
        </HkButton>
        <HkButton type="submit" :loading="saving">
          {{ mode === 'create' ? 'Создать' : 'Сохранить' }}
        </HkButton>
      </div>
    </form>
  </HkDialog>
</template>
