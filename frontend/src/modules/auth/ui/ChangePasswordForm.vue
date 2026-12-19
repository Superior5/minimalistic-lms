<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ApiError } from '@/shared/api'
import { HkButton } from '@/shared/ui/button'
import { HkFormField } from '@/shared/ui/form-field'
import { HkNote } from '@/shared/ui/note'
import { HkPasswordInput } from '@/shared/ui/password-input'
import { useAuth } from '../model/context'
import { authErrorMessage, isIgnorableAuthError } from '../model/errorText'

const router = useRouter()
const { state, changePassword, logout } = useAuth()
const currentPassword = ref('')
const newPassword = ref('')
const submitted = ref(false)
const submitting = ref(false)
const formError = ref('')
const fieldErrors = reactive({ currentPassword: '', newPassword: '' })

const currentError = computed(() => {
  if (submitted.value && !currentPassword.value) return 'Введите текущий пароль'
  return fieldErrors.currentPassword
})
const newError = computed(() => {
  if (submitted.value && !newPassword.value) return 'Введите новый пароль'
  if (submitted.value && (newPassword.value.length < 8 || newPassword.value.length > 200))
    return 'Пароль должен содержать от 8 до 200 символов'
  return fieldErrors.newPassword
})

watch(currentPassword, () => {
  fieldErrors.currentPassword = ''
  formError.value = ''
})
watch(newPassword, () => {
  fieldErrors.newPassword = ''
  formError.value = ''
})

async function submit() {
  submitted.value = true
  formError.value = ''
  fieldErrors.currentPassword = ''
  fieldErrors.newPassword = ''
  if (currentError.value || newError.value || submitting.value) return
  submitting.value = true
  try {
    await changePassword(currentPassword.value, newPassword.value)
    currentPassword.value = ''
    newPassword.value = ''
    await router.replace({ name: 'login' })
  } catch (error) {
    if (isIgnorableAuthError(error)) return
    if (error instanceof ApiError && error.field === 'currentPassword') {
      fieldErrors.currentPassword = authErrorMessage(error, 'change-password')
      return
    }
    if (error instanceof ApiError && error.field === 'newPassword') {
      fieldErrors.newPassword = authErrorMessage(error, 'change-password')
      return
    }
    formError.value = authErrorMessage(error, 'change-password')
  } finally {
    submitting.value = false
  }
}

async function cancel() {
  logout()
  await router.replace({ name: 'login' })
}
</script>

<template>
  <div class="space-y-5">
    <p v-if="state.user?.email" class="hk-caption text-muted-ink">
      Аккаунт: {{ state.user.email }}
    </p>
    <form class="space-y-5" novalidate @submit.prevent="submit">
      <HkNote v-if="formError" tone="danger" role="alert">
        <span class="hk-caption">{{ formError }}</span>
      </HkNote>
      <HkFormField label="Текущий пароль" :error="currentError" required>
        <HkPasswordInput
          v-model="currentPassword"
          name="currentPassword"
          autocomplete="current-password"
          :invalid="!!currentError"
        />
      </HkFormField>
      <HkFormField label="Новый пароль" hint="От 8 до 200 символов" :error="newError" required>
        <HkPasswordInput
          v-model="newPassword"
          name="newPassword"
          autocomplete="new-password"
          :invalid="!!newError"
        />
      </HkFormField>
      <div class="flex flex-wrap gap-3">
        <HkButton type="submit" :loading="submitting">Сменить пароль</HkButton>
        <HkButton type="button" variant="secondary" :disabled="submitting" @click="cancel">
          Отменить и выйти
        </HkButton>
      </div>
    </form>
  </div>
</template>
