<script setup lang="ts">
import { MembershipsWorkspace } from '@/modules/memberships'
import { HkToastProvider } from '@/shared/ui/toast'
</script>

<template>
  <HkToastProvider v-slot="{ notify }">
    <MembershipsWorkspace :notify="notify" />
  </HkToastProvider>
</template>
