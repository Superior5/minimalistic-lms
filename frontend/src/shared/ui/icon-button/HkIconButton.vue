<script setup lang="ts">
import { HkButton } from '../button'
import type { Size, Variant } from '../control'
const { variant = 'ghost' } = defineProps<{
  label: string
  variant?: Variant
  size?: Size
  loading?: boolean
  disabled?: boolean
}>()
</script>
<template>
  <HkButton class="square" :aria-label="label" :variant :size :loading :disabled
    ><span aria-hidden="true"><slot /></span
  ></HkButton>
</template>
<style scoped>
.hk-button.square {
  width: var(--height);
  padding: 0;
}
</style>
