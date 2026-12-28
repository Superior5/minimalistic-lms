<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import type { EnrollmentRequest, GroupView, StateView } from '../api/membershipsApi'
import {
  buildEnrollmentPayload,
  validateEnrollmentForm,
  type EnrollmentMode,
} from '../model/validation'
import { HkButton } from '@/shared/ui/button'
import { HkDialog } from '@/shared/ui/dialog'
import { HkFormField } from '@/shared/ui/form-field'
import { HkInput } from '@/shared/ui/input'
import { HkNote } from '@/shared/ui/note'

const props = defineProps<{
  group: GroupView | null
  state: StateView | null
  saving?: boolean
  error?: string
}>()

const emit = defineEmits<{ submit: [payload: EnrollmentRequest]; modeChange: [] }>()
const open = defineModel<boolean>('open', { default: false })
const submitted = ref(false)
const fields = reactive({
  mode: 'EXISTING' as EnrollmentMode,
  email: '',
  lastName: '',
  firstName: '',
  middleName: '',
  studentNumber: '',
})

const modeOptions = [
  { value: 'EXISTING', label: 'Уже есть аккаунт' },
  { value: 'CREATE_NEW', label: 'Создать аккаунт' },
] as const

watch(open, (isOpen) => {
  if (!isOpen) return
  submitted.value = false
  fields.mode = 'EXISTING'
  fields.email = ''
  fields.lastName = ''
  fields.firstName = ''
  fields.middleName = ''
  fields.studentNumber = ''
})

watch(
  () => fields.mode,
  () => {
    submitted.value = false
    emit('modeChange')
  },
)

const errors = computed(() => validateEnrollmentForm(fields))
const showErrors = computed(() => (submitted.value ? errors.value : {}))

function submit(event: SubmitEvent) {
  const form = event.currentTarget as HTMLFormElement
  submitted.value = true
  if (props.saving) return
  if (Object.keys(errors.value).length) {
    void nextTick(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
    return
  }
  emit('submit', buildEnrollmentPayload(fields))
}
</script>

<template>
  <HkDialog v-model:open="open" title="Зачислить студента">
    <form class="space-y-4" novalidate @submit.prevent="submit">
      <p v-if="group && state" class="hk-caption text-muted-ink">
        {{ group.code }} — {{ group.name }} · {{ state.academicYear.name }} ·
        {{ state.studyYear }} курс
      </p>
      <HkNote v-if="error" tone="danger" role="alert">
        <span class="hk-caption">{{ error }}</span>
      </HkNote>
      <fieldset>
        <legend class="sr-only">Аккаунт студента</legend>
        <div class="bg-subtle rounded-control grid grid-cols-2 gap-1 p-1">
          <label v-for="option in modeOptions" :key="option.value" class="relative">
            <input
              v-model="fields.mode"
              name="mode"
              class="peer sr-only"
              type="radio"
              :value="option.value"
              :disabled="saving"
            />
            <span
              class="hk-label rounded-control flex min-h-11 h-full cursor-pointer items-center justify-center px-2 py-1 text-center transition-colors duration-(--hk-time-base) peer-checked:bg-selected peer-checked:text-heading peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-(--hk-focus-ring)"
              >{{ option.label }}</span
            >
          </label>
        </div>
        <p class="hk-caption text-muted-ink mt-2" role="status">
          {{
            fields.mode === 'CREATE_NEW'
              ? 'После зачисления покажем временный пароль один раз.'
              : 'Укажите почту студента. Профиль и пароль сохранятся.'
          }}
        </p>
      </fieldset>
      <HkFormField label="Электронная почта" :error="showErrors.email" required>
        <HkInput
          v-model="fields.email"
          name="email"
          type="email"
          autocomplete="email"
          inputmode="email"
          maxlength="320"
          :disabled="saving"
          :invalid="!!showErrors.email"
        />
      </HkFormField>
      <div v-if="fields.mode === 'CREATE_NEW'" class="grid gap-4 sm:grid-cols-2">
        <HkFormField label="Фамилия" :error="showErrors.lastName" required>
          <HkInput
            v-model="fields.lastName"
            name="lastName"
            autocomplete="family-name"
            maxlength="100"
            :disabled="saving"
            :invalid="!!showErrors.lastName"
          />
        </HkFormField>
        <HkFormField label="Имя" :error="showErrors.firstName" required>
          <HkInput
            v-model="fields.firstName"
            name="firstName"
            autocomplete="given-name"
            maxlength="100"
            :disabled="saving"
            :invalid="!!showErrors.firstName"
          />
        </HkFormField>
      </div>
      <HkFormField
        v-if="fields.mode === 'CREATE_NEW'"
        label="Отчество"
        :error="showErrors.middleName"
      >
        <HkInput
          v-model="fields.middleName"
          name="middleName"
          autocomplete="additional-name"
          maxlength="100"
          :disabled="saving"
          :invalid="!!showErrors.middleName"
        />
      </HkFormField>
      <HkFormField
        v-if="fields.mode === 'CREATE_NEW'"
        label="Номер студента"
        :error="showErrors.studentNumber"
      >
        <HkInput
          v-model="fields.studentNumber"
          name="studentNumber"
          maxlength="100"
          :disabled="saving"
          :invalid="!!showErrors.studentNumber"
        />
      </HkFormField>
      <div class="sticky -bottom-6 bg-surface flex flex-wrap justify-end gap-3 py-3">
        <HkButton type="button" variant="ghost" :disabled="saving" @click="open = false">
          Отмена
        </HkButton>
        <HkButton type="submit" :loading="saving">{{
          fields.mode === 'CREATE_NEW' ? 'Создать и зачислить' : 'Зачислить'
        }}</HkButton>
      </div>
    </form>
  </HkDialog>
</template>
