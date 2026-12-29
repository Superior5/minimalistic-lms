<script setup lang="ts">
import { HkButton } from '@/shared/ui/button'
defineProps<{
  label: string
  value: string
  options: readonly { value: string; label: string }[]
}>()
defineEmits<{ change: [value: string] }>()
</script>
<template>
  <div role="group" :aria-label="label" class="flex flex-wrap gap-1">
    <HkButton
      v-for="item in options"
      :key="item.value"
      type="button"
      size="sm"
      :variant="value === item.value ? 'primary' : 'ghost'"
      :aria-pressed="value === item.value"
      @click="$emit('change', item.value)"
      >{{ item.label }}</HkButton
    >
  </div>
</template>
