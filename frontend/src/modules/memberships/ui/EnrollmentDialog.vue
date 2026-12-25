<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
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
import { HkSelect } from '@/shared/ui/select'

const props = defineProps<{
  group: GroupView | null
  state: StateView | null
  saving?: boolean
  error?: string
}>()

const emit = defineEmits<{ submit: [payload: EnrollmentRequest] }>()
const open = defineModel<boolean>('open', { default: false })
const submitted = ref(false)
const fields = reactive({
  mode: 'CREATE_NEW' as EnrollmentMode,
  email: '',
  lastName: '',
  firstName: '',
  middleName: '',
  studentNumber: '',
})

const modeOptions = [
  { value: 'CREATE_NEW', label: 'Новый студент' },
  { value: 'EXISTING', label: 'Существующий аккаунт' },
]

watch(open, (isOpen) => {
  if (!isOpen) return
  submitted.value = false
  fields.mode = 'CREATE_NEW'
  fields.email = ''
  fields.lastName = ''
  fields.firstName = ''
  fields.middleName = ''
  fields.studentNumber = ''
})

function setMode(value: string | undefined) {
  fields.mode = value === 'EXISTING' ? 'EXISTING' : 'CREATE_NEW'
  submitted.value = false
}

const errors = computed(() => validateEnrollmentForm(fields))
const showErrors = computed(() => (submitted.value ? errors.value : {}))

function submit() {
  submitted.value = true
  if (Object.keys(errors.value).length || props.saving) return
  emit('submit', buildEnrollmentPayload(fields))
}
</script>

<template>
  <HkDialog v-model:open="open" title="Зачислить студента">
    <form class="space-y-5" novalidate @submit.prevent="submit">
      <p v-if="group && state" class="hk-caption text-muted-ink">
        {{ group.code }} — {{ group.name }} · {{ state.academicYear.name }} ·
        {{ state.studyYear }} курс
      </p>
      <HkNote v-if="error" tone="danger" role="alert">
        <span class="hk-caption">{{ error }}</span>
      </HkNote>
      <HkFormField
        label="Режим зачисления"
        hint="Режимы не подменяют друг друга автоматически."
        required
      >
        <HkSelect
          :model-value="fields.mode"
          :options="modeOptions"
          :disabled="saving"
          @update:model-value="setMode"
        />
      </HkFormField>
      <HkNote v-if="fields.mode === 'CREATE_NEW'" tone="note">
        <span class="hk-caption">
          Будет создан глобальный аккаунт студента с ролью и профилем, а временный пароль покажется
          один раз после зачисления.
        </span>
      </HkNote>
      <HkNote v-else tone="note">
        <span class="hk-caption">
          Нужен активный аккаунт с ролью студента и профилем. Его данные и пароль не изменяются и не
          сбрасываются.
        </span>
      </HkNote>
      <div v-if="fields.mode === 'CREATE_NEW'" class="grid gap-5 sm:grid-cols-2">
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
      <div class="flex flex-wrap justify-end gap-3 pt-2">
        <HkButton type="button" variant="ghost" :disabled="saving" @click="open = false">
          Отмена
        </HkButton>
        <HkButton type="submit" :loading="saving">Зачислить</HkButton>
      </div>
    </form>
  </HkDialog>
</template>
