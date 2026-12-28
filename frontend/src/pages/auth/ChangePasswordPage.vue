<script setup lang="ts">
import { AuthLayout, ChangePasswordForm, useAuth } from '@/modules/auth'
import { HkLoadingRegion } from '@/shared/ui/loading-region'
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'

const { state } = useAuth()
</script>

<template>
  <AuthLayout
    title="Смена пароля"
    description="Смените временный пароль, чтобы продолжить работу. После смены потребуется войти заново."
    note-title="После смены пароля"
    note="Текущая сессия завершится — войдите с новым паролем."
  >
    <HkLoadingRegion :pending="state.status === 'checking'">
      <template #loading><HikmaLoader label="Проверяем сессию…" /></template>

      <ChangePasswordForm v-if="state.status === 'password-change-required'" />
      <p v-else role="status" class="hk-body text-muted-ink">Перенаправление…</p>
    </HkLoadingRegion>
  </AuthLayout>
</template>
