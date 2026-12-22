<script setup lang="ts">
import { useAuth } from '@/modules/auth'
import { TeachersWorkspace } from '@/modules/teachers'
import { HkToastProvider } from '@/shared/ui/toast'

const { state } = useAuth()
</script>

<template>
  <HkToastProvider v-slot="{ notify }">
    <TeachersWorkspace :notify="notify" :current-user-id="state.user?.id" />
  </HkToastProvider>
</template>
