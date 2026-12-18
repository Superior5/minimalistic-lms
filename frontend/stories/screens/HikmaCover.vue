<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, useId } from 'vue'
import architecture from './artwork/architecture.svg?raw'
import botanical from './artwork/botanical-atlas.svg?raw'
import computation from './artwork/computation.svg?raw'

const artwork = { architecture, 'botanical-atlas': botanical, computation }
const props = defineProps<{
  name: keyof typeof artwork
  mode: 'interactive' | 'ambient' | 'static'
  phase: number
}>()
const uid = useId()
const svg = computed(() =>
  artwork[props.name].replace(/hk(?:arc|bot|cpu)-/g, (prefix) => prefix + uid + '-'),
)
const host = ref<HTMLElement>()
const visible = ref(false)
let observer: IntersectionObserver
onMounted(() => {
  observer = new IntersectionObserver(([entry]) => {
    visible.value = !!entry?.isIntersecting
  })
  if (host.value) observer.observe(host.value)
})
onUnmounted(() => observer.disconnect())
</script>
<template>
  <!-- Only the three bundled illustrations can reach this sink. -->
  <span
    ref="host"
    class="hk-cover block aspect-[8/5] overflow-hidden rounded-panel"
    :data-mode="visible ? mode : 'static'"
    :style="{ '--hk-art-offset': -phase + 's' }"
    aria-hidden="true"
    v-html="svg"
  />
</template>
<style scoped>
.hk-cover :deep(svg) {
  display: block;
  width: 100%;
  height: auto;
}
.hk-cover:not([data-mode='ambient']) :deep(svg *) {
  animation: none !important;
}
@media (prefers-reduced-motion: no-preference) {
  button:is(:hover, :focus-visible) .hk-cover[data-mode='interactive'] {
    --hk-art-ball: translateY(-10px);
    --hk-art-swifts: translateX(10px);
    --hk-art-fly: translateY(-10px) rotate(6deg);
    --hk-art-daisy: rotate(-4deg);
    --hk-art-gear: rotate(16.36deg);
    --hk-art-handle: rotate(8deg);
  }
}
</style>
