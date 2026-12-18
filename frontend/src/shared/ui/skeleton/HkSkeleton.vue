<script setup lang="ts">
const {
  lines = 1,
  width = '100%',
  height = '1em',
} = defineProps<{ lines?: number; width?: string; height?: string }>()
</script>
<template>
  <div aria-hidden="true" class="grid gap-2 max-w-full" :style="{ width }">
    <div
      v-for="i in lines"
      :key="i"
      :style="{ height }"
      class="bg-line rounded-control motion-safe:animate-pulse"
    />
  </div>
</template>
