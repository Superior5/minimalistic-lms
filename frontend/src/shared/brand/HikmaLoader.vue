<script setup lang="ts">
import HikmaLogo from './HikmaLogo.vue'
defineProps<{ label: string }>()
</script>
<template>
  <div role="status" class="flex items-center gap-3">
    <HikmaLogo label="" class="hk-loader w-18" />
    {{ label }}
  </div>
</template>
