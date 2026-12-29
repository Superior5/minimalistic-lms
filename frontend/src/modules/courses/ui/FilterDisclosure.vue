<script setup lang="ts">
import { ref, useId, watch } from 'vue'
import { SlidersHorizontal } from 'lucide-vue-next'
import { HkButton } from '@/shared/ui/button'

const props = defineProps<{ activeCount: number }>()
const controlsId = useId()
const open = ref(props.activeCount > 0)

watch(
  () => props.activeCount,
  (count) => {
    if (count > 0) open.value = true
  },
)
</script>

<template>
  <div class="space-y-3">
    <div class="md:hidden">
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
    <div :id="controlsId" :class="open ? 'block' : 'hidden md:block'">
      <slot />
    </div>
  </div>
</template>
