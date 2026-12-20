<script setup lang="ts">
import { onMounted, ref, useId, watch } from 'vue'
import { artworkSvg, type ArtworkName } from '@/shared/artwork'
import { hasFinePointer } from '@/shared/config/motion'

const props = defineProps<{ animated: boolean; quiet: boolean }>()
const names: readonly ArtworkName[] = ['architecture', 'botanical-atlas', 'computation']
const name = names[Math.floor(Math.random() * names.length)]!
const svg = artworkSvg(name, useId())
// Extend the illustration's own paper and grain across the entire panel.
const tint = svg.match(/<rect [^>]*fill="(#[\da-f]+)"/i)?.[1]
const grain = svg.match(/<pattern id="([\w-]+-paper)"/)?.[1]
const scene = ref<HTMLElement>()
let entrance: Animation[] = []

function point(x: number, y: number) {
  const style = scene.value?.style
  if (!style) return
  style.setProperty('--x', String(x))
  style.setProperty('--y', String(y))
  // The birds and butterfly sit near the top right of their respective plates.
  style.setProperty('--near', String(Math.max(0, 1 - Math.hypot((x - 0.5) * 2, (y + 0.5) * 1.5))))
}

function move(event: PointerEvent) {
  if (event.pointerType !== 'mouse' || !scene.value || document.hidden) return
  const box = scene.value.getBoundingClientRect()
  const clamp = (n: number) => Math.max(-1, Math.min(1, n))
  point(
    clamp(((event.clientX - box.left) / box.width) * 2 - 1),
    clamp(((event.clientY - box.top) / box.height) * 2 - 1),
  )
}

function stop() {
  point(0, 0)
  for (const animation of entrance) animation.cancel()
  entrance = []
}

function play() {
  if (!props.animated || props.quiet || document.hidden) return
  stop()
  function gesture(part: string, transform: string) {
    const node = scene.value?.querySelector('[class$="-' + part + '"]')
    if (node?.animate)
      entrance.push(
        node.animate([{ transform }, { transform: 'none' }], {
          duration: 720,
          easing: 'cubic-bezier(.2,0,0,1)',
        }),
      )
  }
  if (name === 'architecture') {
    gesture('swifts', 'translate(-38px, 16px) rotate(7deg)')
    gesture('ball', 'translateY(14px)')
  } else if (name === 'botanical-atlas') {
    gesture('fly', 'translate(-27px, 18px) rotate(-12deg)')
    gesture('daisy', 'rotate(-5deg)')
  } else {
    gesture('gear', 'rotate(-54deg)')
    gesture('handle', 'rotate(14deg)')
  }
}

watch(
  () => props.animated && !props.quiet,
  (enabled, _, cleanup) => {
    if (!enabled) return
    if (hasFinePointer()) window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('blur', stop)
    document.documentElement.addEventListener('pointerleave', stop)
    document.addEventListener('visibilitychange', stop)
    cleanup(() => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('blur', stop)
      document.documentElement.removeEventListener('pointerleave', stop)
      document.removeEventListener('visibilitychange', stop)
      stop()
    })
  },
  { immediate: true },
)
onMounted(play)
</script>

<template>
  <div class="illustration" aria-hidden="true" :style="{ backgroundColor: tint }">
    <svg v-if="grain" class="grain" width="100%" height="100%" focusable="false">
      <rect width="100%" height="100%" :fill="'url(#' + grain + ')'" />
    </svg>
    <!-- Only the bundled, namespaced artwork can reach this sink. -->
    <div
      ref="scene"
      class="scene"
      :class="{ still: !animated }"
      @pointerup="$event.pointerType === 'touch' && play()"
      v-html="svg"
    ></div>
  </div>
</template>
<style scoped>
.illustration {
  grid-area: 1/1/3/2;
  position: relative;
  display: grid;
  place-items: center;
  min-width: 0;
  padding-block: 6rem;
}
.grain {
  opacity: 0.6;
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.scene {
  width: min(100%, 108vh);
  aspect-ratio: 8/5;
  position: relative;
  --x: 0;
  --y: 0;
}
.scene :deep(svg) {
  display: block;
  width: 100%;
  height: auto;
  pointer-events: none;
}
.scene :deep(svg *) {
  animation: none !important;
}
.scene :deep(svg > rect:first-of-type),
.scene :deep(svg > rect:last-of-type) {
  visibility: hidden;
}
.scene :deep([class$='-reaction']),
.scene :deep([clip-path$='-view)'] > *),
.scene :deep([class$='-wings']),
.scene :deep([class$='-card']) {
  transition: transform 420ms var(--hk-ease-out);
}
/* The cover's built-in reaction rules run only without reduced motion.
   Also allow the explicit switch to opt in on this page. */
.scene :deep([class$='-ball-reaction']) {
  transform: var(--hk-art-ball);
}
.scene :deep([class$='-swifts-reaction']) {
  transform: var(--hk-art-swifts);
}
.scene :deep([class$='-fly-reaction']) {
  transform: var(--hk-art-fly);
}
.scene :deep([class$='-daisy-reaction']) {
  transform: var(--hk-art-daisy);
}
.scene :deep([class$='-gear-reaction']) {
  transform: var(--hk-art-gear);
}
.scene :deep([class$='-handle-reaction']) {
  transform: var(--hk-art-handle);
}
.scene {
  --hk-art-ball: translate(calc(var(--x) * -9px), calc(var(--y) * 15px));
  --hk-art-swifts: translate(calc(var(--x) * 24px), calc(var(--y) * 13px - var(--near, 0) * 18px))
    rotate(calc(var(--x) * 5deg));
  --hk-art-fly: translate(calc(var(--x) * 33px), calc(var(--y) * 19px))
    rotate(calc(var(--x) * 11deg));
  --hk-art-daisy: rotate(calc(var(--x) * -5deg));
  --hk-art-gear: rotate(calc(var(--x) * 49deg));
  --hk-art-handle: rotate(calc(var(--y) * 11deg));
}
.scene :deep([class$='-wings']) {
  transform: scaleX(calc(1 - 0.21 * max(var(--x), -1 * var(--x)) - 0.18 * var(--near, 0)));
}
.scene :deep([class$='-card']) {
  transform: translateY(calc(var(--y) * 10px));
}
.scene :deep([clip-path$='-view)'] > circle) {
  transform: translate(calc(var(--x) * -14px), calc(var(--y) * -10px));
}
.scene :deep([clip-path$='-view)'] > path:nth-child(2)) {
  transform: translate(calc(var(--x) * -5px), calc(var(--y) * -4px));
}
.scene :deep([clip-path$='-view)'] > path:nth-child(n + 8)) {
  transform: translateX(calc(var(--x) * 7px));
}

.scene.still :deep(svg *) {
  transition: none !important;
}
@media (max-width: 53rem) {
  .illustration {
    padding: 0;
    border-block: 1px solid var(--hk-border-subtle);
  }
  .scene {
    width: min(100%, 27rem, 42svh);
  }
}
</style>
