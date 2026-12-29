<script setup lang="ts">
import { useId } from 'vue'
import { ChevronDown } from 'lucide-vue-next'
import { useMotionAllowed } from '@/shared/motion'

defineProps<{ title: string; compact?: boolean }>()
const open = defineModel<boolean>('open', { default: false })
const id = useId()
const motion = useMotionAllowed()
</script>

<template>
  <div class="min-w-0" :data-motion="motion">
    <button
      :id="id"
      type="button"
      :aria-expanded="open"
      :aria-controls="id + '-panel'"
      class="hk-label rounded-control text-brand bg-subtle hover:bg-selected aria-expanded:bg-selected flex max-w-full cursor-pointer items-center gap-2 text-left wrap-anywhere"
      :class="compact ? 'min-h-9 w-fit px-2 py-1' : 'min-h-11 w-full px-3 py-2'"
      @click="open = !open"
    >
      <slot name="leading" />
      {{ title }}
      <ChevronDown class="ml-auto shrink-0" :size="18" aria-hidden="true" />
    </button>
    <div
      :id="id + '-panel'"
      role="region"
      :aria-labelledby="id"
      :inert="open ? undefined : true"
      class="hk-collapse"
      :data-open="open"
      :data-motion="motion"
    >
      <div><slot /></div>
    </div>
  </div>
</template>

<style scoped>
[data-motion='true'] > button {
  transition: background-color var(--hk-time-base) var(--hk-ease-out);
}
[data-motion='true'] > button > svg:last-child {
  transition: transform var(--hk-time-panel) var(--hk-ease-in-out);
}
button[aria-expanded='true'] > svg:last-child {
  transform: rotate(180deg);
}
</style>
