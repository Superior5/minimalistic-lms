<script setup lang="ts">
import { GroupsWorkspace } from '@/modules/groups'
import { HkToastProvider } from '@/shared/ui/toast'
</script>

<template>
  <HkToastProvider v-slot="{ notify }">
    <GroupsWorkspace :notify="notify" />
  </HkToastProvider>
</template>
