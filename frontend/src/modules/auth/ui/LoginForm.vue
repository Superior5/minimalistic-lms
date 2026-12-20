<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowRight } from 'lucide-vue-next'
import { useRouter } from 'vue-router'
import { HkButton } from '@/shared/ui/button'
import { HkFormField } from '@/shared/ui/form-field'
import { HkInput } from '@/shared/ui/input'
import { HkNote } from '@/shared/ui/note'
import { HkPasswordInput } from '@/shared/ui/password-input'
import { useAuth } from '../model/context'
import { authErrorMessage, isIgnorableAuthError } from '../model/errorText'

const router = useRouter()
const { state, login } = useAuth()
const email = ref('')
const password = ref('')
const submitted = ref(false)
const submitting = ref(false)
const formError = ref('')

const emailError = computed(() =>
  submitted.value && !email.value.trim() ? 'Введите электронную почту' : '',
)
const passwordError = computed(() => (submitted.value && !password.value ? 'Введите пароль' : ''))

async function submit() {
  submitted.value = true
  formError.value = ''
  if (emailError.value || passwordError.value || submitting.value) return
  submitting.value = true
  try {
    await login(email.value.trim(), password.value)
    password.value = ''
    if (state.status === 'password-change-required') {
      await router.replace({ name: 'change-password' })
    } else if (state.status === 'authenticated') {
      await router.replace({ name: 'home' })
    }
  } catch (error) {
    if (!isIgnorableAuthError(error)) formError.value = authErrorMessage(error, 'login')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <form class="grid gap-5 lg:gap-6" novalidate @submit.prevent="submit">
    <HkNote v-if="formError" tone="danger" role="alert">
      <span class="hk-caption">{{ formError }}</span>
    </HkNote>
    <HkFormField label="Электронная почта" :error="emailError" required>
      <HkInput
        size="lg"
        v-model="email"
        name="email"
        type="email"
        autocomplete="username"
        inputmode="email"
        maxlength="320"
        placeholder="name@example.com"
        :invalid="!!emailError"
        @input="formError = ''"
      />
    </HkFormField>
    <HkFormField label="Пароль" :error="passwordError" required>
      <HkPasswordInput
        size="lg"
        v-model="password"
        name="password"
        autocomplete="current-password"
        :invalid="!!passwordError"
        @input="formError = ''"
      />
    </HkFormField>
    <HkButton type="submit" size="lg" class="mt-1 w-full text-base" :loading="submitting"
      >Войти<template #trailing><ArrowRight /></template
    ></HkButton>
  </form>
</template>
