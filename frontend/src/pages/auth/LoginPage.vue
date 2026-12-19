<script setup lang="ts">
import { ref } from 'vue'
import { AuthLayout, LoginForm, useAuth } from '@/modules/auth'
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import { prefersReducedMotion } from '@/shared/config/motion'
import { HkButton } from '@/shared/ui/button'
import { HkNote } from '@/shared/ui/note'
import { HkSwitch } from '@/shared/ui/switch'

const { state, retry, logout } = useAuth()
const motionEnabled = ref(!prefersReducedMotion())
const formFocused = ref(false)

function onFocusOut(event: FocusEvent) {
  const next = event.relatedTarget
  const host = event.currentTarget as HTMLElement
  if (!(next instanceof Node) || !host.contains(next)) formFocused.value = false
}
</script>

<template>
  <AuthLayout
    title="Вход"
    description="Войдите, чтобы продолжить работу в Хикме."
    note-title="Временный пароль"
    note="Если вы вошли с временным паролем, Хикма попросит задать новый."
    :animated="motionEnabled"
    :quiet="formFocused"
    layered
  >
    <template #header-actions>
      <HkSwitch v-model="motionEnabled" label="Движение фона" />
    </template>

    <div @focusin="formFocused = true" @focusout="onFocusOut">
      <HkNote v-if="state.notice === 'password-changed'" tone="success" role="status" class="mb-5">
        Пароль изменён. Войдите с новым паролем.
      </HkNote>
      <HkNote v-else-if="state.notice === 'session-expired'" tone="info" role="status" class="mb-5">
        Сессия истекла. Войдите снова.
      </HkNote>

      <div v-if="state.status === 'unconfigured'" role="status" class="space-y-3">
        <h2 class="hk-section text-heading">API не настроен</h2>
        <p class="hk-body text-muted-ink">
          Приложение запущено без адреса API. Обратитесь к администратору или укажите
          <code class="hk-code rounded-control px-1">VITE_API_BASE_URL</code> перед сборкой.
        </p>
      </div>
      <div v-else-if="state.status === 'offline'" role="alert" class="space-y-4">
        <h2 class="hk-section text-heading">Нет связи с сервером</h2>
        <p class="hk-body text-muted-ink">
          Не удалось проверить сохранённую сессию. Проверьте подключение и повторите попытку.
        </p>
        <div class="flex flex-wrap gap-3">
          <HkButton type="button" @click="retry">Повторить</HkButton>
          <HkButton type="button" variant="secondary" @click="logout()">Выйти</HkButton>
        </div>
      </div>
      <HikmaLoader v-else-if="state.status === 'checking'" label="Проверяем сессию…" />
      <LoginForm v-else-if="state.status === 'anonymous'" />
      <p v-else role="status" class="hk-body text-muted-ink">Перенаправление…</p>
    </div>
  </AuthLayout>
</template>
