<script setup lang="ts">
import HikmaLogo from './HikmaLogo.vue'
defineProps<{ label: string; overlay?: boolean }>()
</script>
<template>
  <div
    role="status"
    class="flex items-center gap-3"
    :class="{
      'bg-surface text-heading border-line rounded-panel absolute inset-x-0 top-16 z-10 mx-auto w-fit max-w-full border px-4 py-2':
        overlay,
    }"
  >
    <HikmaLogo label="" class="hk-loader size-12 shrink-0" />
    {{ label }}
  </div>
</template>
