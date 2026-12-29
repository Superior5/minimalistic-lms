<script setup lang="ts">
import { useMotionAllowed } from '@/shared/motion'
import { ref, useId, watch } from 'vue'
import { SlidersHorizontal } from 'lucide-vue-next'
import { HkButton } from '@/shared/ui/button'

const props = defineProps<{ activeCount: number; compact?: boolean }>()
const controlsId = useId()
const open = ref(props.activeCount > 0)

watch(
  () => props.activeCount,
  (count) => {
    if (count > 0) open.value = true
  },
)
const filterMotion = useMotionAllowed()
</script>

<template>
  <div>
    <div :class="compact ? '' : 'md:hidden'">
      <HkButton
        type="button"
        variant="secondary"
        size="sm"
        class="w-full sm:w-auto"
        :aria-expanded="open"
        :aria-controls="controlsId"
        @click="open = !open"
      >
        <template #leading><SlidersHorizontal /></template>
        Фильтры
        <span
          v-if="props.activeCount"
          class="bg-selected text-heading rounded-control hk-caption ml-1 px-1.5 font-medium"
        >
          {{ props.activeCount }}
        </span>
      </HkButton>
    </div>
    <div
      :id="controlsId"
      class="hk-collapse"
      :data-motion="filterMotion"
      :data-open="open"
      :data-responsive="!compact"
    >
      <div>
        <div :class="compact ? 'pt-3' : 'pt-3 md:pt-0'"><slot /></div>
      </div>
    </div>
  </div>
</template>
