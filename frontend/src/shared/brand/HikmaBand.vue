<script setup lang="ts">
import { computed, useId } from 'vue'
import type { Border } from './ornaments'
const props = defineProps<{ pattern: Border; vertical?: boolean }>()
const id = 'band-' + useId()
const length = computed(() => ({ braid: 24, diamonds: 32, vine: 48 })[props.pattern])
</script>
<template>
  <svg
    aria-hidden="true"
    :data-pattern="pattern"
    class="band text-brand pointer-events-none"
    :width="vertical ? 12 : '100%'"
    :height="vertical ? '100%' : 12"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <defs>
      <pattern
        :id="id"
        patternUnits="userSpaceOnUse"
        :width="vertical ? 12 : length"
        :height="vertical ? length : 12"
      >
        <g
          :transform="vertical ? 'translate(12 0) rotate(90)' : undefined"
          fill="none"
          stroke="currentColor"
        >
          <template v-if="pattern === 'braid'">
            <path d="M0 6 Q6 0 12 6 T24 6 M0 6 Q6 12 12 6 T24 6" />
            <path d="M10 4.33 Q12 6 14 7.67" stroke="var(--hk-bg-page)" stroke-width="3.3" />
            <path d="M10 4.33 Q12 6 14 7.67" />
          </template>
          <template v-else-if="pattern === 'diamonds'">
            <path d="M0 4 H8 L16 10 L24 4 H32 M0 8 H8 L16 2 L24 8 H32 M3 6 L5 4 L7 6 L5 8Z" />
            <circle cx="16" cy="6" r=".6" fill="currentColor" />
          </template>
          <template v-else>
            <path
              d="M0 6 Q12 1 24 6 T48 6 M8 4 Q13 4 17 10 Q12 11 8 4 M32 8 Q37 8 41 2 Q36 1 32 8"
            />
            <circle cx="21" cy="2.8" r=".7" fill="currentColor" />
            <circle cx="45" cy="9.2" r=".7" fill="currentColor" />
          </template>
        </g>
      </pattern>
    </defs>
    <rect width="100%" height="100%" :fill="'url(#' + id + ')'" />
  </svg>
</template>
<style scoped>
.band {
  display: block;
  opacity: 0.29;
}
[data-theme='night'] .band {
  opacity: 0.34;
}
@media (forced-colors: active) {
  .band {
    display: none;
  }
}
</style>
