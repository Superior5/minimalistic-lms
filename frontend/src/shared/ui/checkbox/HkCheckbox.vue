<script setup lang="ts">
import { Check, Minus } from 'lucide-vue-next'
defineOptions({ inheritAttrs: false })
defineProps<{ label: string; disabled?: boolean }>()
const indeterminate = defineModel<boolean>('indeterminate', { default: false })
function update(event: Event) {
  indeterminate.value = false
  checked.value = (event.target as HTMLInputElement).checked
}
const checked = defineModel<boolean>({ default: false })
</script>
<template>
  <label class="hk-choice hk-ui"
    ><input v-bind="$attrs" type="checkbox" :checked :indeterminate :disabled @change="update" />
    <span class="box" aria-hidden="true"
      ><Minus :class="{ shown: indeterminate }" /><Check
        :class="{ shown: checked && !indeterminate }" /></span
    >{{ label }}</label
  >
</template>
<style src="../choice.css"></style>
<style scoped>
.box {
  width: 1.25rem;
  height: 1.25rem;
  border-radius: var(--hk-radius-sm);
}
.box svg {
  width: 1rem;
  height: 1rem;
  stroke-width: 2.5;
  grid-area: 1 / 1;
  opacity: 0;
  transform: scale(0.8);
  transition:
    opacity var(--hk-time-fast) var(--hk-ease-out),
    transform var(--hk-time-base) var(--hk-ease-out);
}
.box svg.shown {
  opacity: 1;
  transform: scale(1);
}
</style>
