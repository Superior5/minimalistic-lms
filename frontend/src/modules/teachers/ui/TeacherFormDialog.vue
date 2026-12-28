<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import type { TeacherView } from '../api/teachersApi'
import type { TeacherFormPayload } from '../model/query'
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import { HkButton } from '@/shared/ui/button'
import { HkDialog } from '@/shared/ui/dialog'
import { HkFormField } from '@/shared/ui/form-field'
import { HkInput } from '@/shared/ui/input'
import { HkNote } from '@/shared/ui/note'

const props = defineProps<{
  mode: 'create' | 'edit'
  teacher?: TeacherView | null
  loading?: boolean
  saving?: boolean
  error?: string
}>()

const emit = defineEmits<{ submit: [payload: TeacherFormPayload] }>()
const open = defineModel<boolean>('open', { default: false })
const submitted = ref(false)
const fields = reactive({
  email: '',
  firstName: '',
  lastName: '',
  middleName: '',
  department: '',
  position: '',
})

const emailLocked = computed(
  () => props.mode === 'edit' && !!props.teacher?.roles.includes('ADMIN'),
)
const title = computed(() => (props.mode === 'create' ? 'Новый преподаватель' : 'Преподаватель'))

watch(
  [open, () => props.mode, () => props.teacher],
  ([isOpen, mode, teacher]) => {
    if (!isOpen) return
    if (mode === 'create') {
      submitted.value = false
      fields.email = ''
      fields.firstName = ''
      fields.lastName = ''
      fields.middleName = ''
      fields.department = ''
      fields.position = ''
    } else if (teacher) {
      submitted.value = false
      fields.email = teacher.email
      fields.firstName = teacher.firstName
      fields.lastName = teacher.lastName
      fields.middleName = teacher.middleName ?? ''
      fields.department = teacher.teacherProfile?.department ?? ''
      fields.position = teacher.teacherProfile?.position ?? ''
    }
  },
  { immediate: true },
)

const emailError = computed(() => {
  if (emailLocked.value) return ''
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
const departmentError = computed(() =>
  fields.department.trim().length > 255 ? 'Не более 255 символов' : '',
)
const positionError = computed(() =>
  fields.position.trim().length > 255 ? 'Не более 255 символов' : '',
)

function submit() {
  submitted.value = true
  if (
    emailError.value ||
    firstNameError.value ||
    lastNameError.value ||
    middleNameError.value ||
    departmentError.value ||
    positionError.value ||
    props.saving
  )
    return
  const payload: TeacherFormPayload = {
    firstName: fields.firstName.trim(),
    lastName: fields.lastName.trim(),
    middleName: fields.middleName.trim() || null,
    department: fields.department.trim() || null,
    position: fields.position.trim() || null,
  }
  if (!emailLocked.value) payload.email = fields.email.trim()
  emit('submit', payload)
}
</script>

<template>
  <HkDialog :pending="loading" v-model:open="open" :title="title">
    <template #loading><HikmaLoader label="Загружаем данные…" /></template>
    <form class="space-y-5" novalidate @submit.prevent="submit">
      <HkNote v-if="error" tone="danger" role="alert">
        <span class="hk-caption">{{ error }}</span>
      </HkNote>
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
        :hint="emailLocked ? 'Email администратора нельзя изменить.' : undefined"
        required
      >
        <HkInput
          v-model="fields.email"
          name="email"
          type="email"
          autocomplete="email"
          inputmode="email"
          maxlength="320"
          :disabled="emailLocked || saving"
          :invalid="!!emailError"
        />
      </HkFormField>
      <HkFormField label="Подразделение" :error="departmentError">
        <HkInput
          v-model="fields.department"
          name="department"
          maxlength="255"
          :invalid="!!departmentError"
        />
      </HkFormField>
      <HkFormField label="Должность" :error="positionError">
        <HkInput
          v-model="fields.position"
          name="position"
          maxlength="255"
          :invalid="!!positionError"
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
