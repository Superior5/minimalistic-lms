<script setup lang="ts">
import { SubjectsWorkspace } from '@/modules/courses'
import { HkToastProvider } from '@/shared/ui/toast'
</script>

<template>
  <HkToastProvider v-slot="{ notify }">
    <SubjectsWorkspace :notify="notify" />
  </HkToastProvider>
</template>
