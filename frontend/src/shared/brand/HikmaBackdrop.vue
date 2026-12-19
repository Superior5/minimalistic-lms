<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { hasFinePointer } from '@/shared/config/motion'
import HikmaLogo from './HikmaLogo.vue'

const props = withDefaults(
  defineProps<{
    animated?: boolean
    quiet?: boolean
    layered?: boolean
  }>(),
  { animated: false, quiet: false, layered: false },
)

const root = ref<HTMLElement>()
const paused = ref(false)
let mounted = false
let frame: number | null = null
let removePointerListeners: (() => void) | null = null
let targetX = 0
let targetY = 0
let currentX = 0
let currentY = 0

function writePointer() {
  const element = root.value
  if (!element) return
  element.style.setProperty('--hk-pointer-x', currentX.toFixed(4))
  element.style.setProperty('--hk-pointer-y', currentY.toFixed(4))
}

function stopPointerLoop() {
  if (frame !== null) {
    cancelAnimationFrame(frame)
    frame = null
  }
}

function tick() {
  frame = null
  currentX += (targetX - currentX) * 0.1
  currentY += (targetY - currentY) * 0.1
  if (Math.abs(targetX - currentX) < 0.001) currentX = targetX
  if (Math.abs(targetY - currentY) < 0.001) currentY = targetY
  writePointer()
  if (currentX !== targetX || currentY !== targetY) frame = requestAnimationFrame(tick)
}

function schedulePointer() {
  if (frame === null) frame = requestAnimationFrame(tick)
}

function resetPointer() {
  targetX = 0
  targetY = 0
  schedulePointer()
}

function onPointerMove(event: PointerEvent) {
  if (!props.animated || paused.value) return
  const width = window.innerWidth || 1
  const height = window.innerHeight || 1
  targetX = Math.max(-1, Math.min(1, (event.clientX / width - 0.5) * 2))
  targetY = Math.max(-1, Math.min(1, (event.clientY / height - 0.5) * 2))
  schedulePointer()
}

function updatePointerListeners() {
  removePointerListeners?.()
  removePointerListeners = null
  if (!mounted) return
  if (!props.animated || !hasFinePointer()) {
    stopPointerLoop()
    targetX = 0
    targetY = 0
    currentX = 0
    currentY = 0
    writePointer()
    return
  }
  window.addEventListener('pointermove', onPointerMove, { passive: true })
  window.addEventListener('blur', resetPointer)
  document.documentElement.addEventListener('pointerleave', resetPointer)
  removePointerListeners = () => {
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('blur', resetPointer)
    document.documentElement.removeEventListener('pointerleave', resetPointer)
  }
}

function onVisibilityChange() {
  paused.value = document.hidden
}

onMounted(() => {
  mounted = true
  paused.value = document.hidden
  document.addEventListener('visibilitychange', onVisibilityChange)
  updatePointerListeners()
})

watch(() => props.animated, updatePointerListeners)

onBeforeUnmount(() => {
  mounted = false
  document.removeEventListener('visibilitychange', onVisibilityChange)
  removePointerListeners?.()
  removePointerListeners = null
  stopPointerLoop()
})
</script>

<template>
  <div
    ref="root"
    class="hk-backdrop"
    :class="{ 'is-animated': animated, 'is-quiet': quiet, 'is-paused': paused }"
    aria-hidden="true"
  >
    <div class="hk-backdrop-layer hk-backdrop-main">
      <div class="hk-backdrop-art">
        <HikmaLogo label="" class="h-auto w-full" />
      </div>
    </div>
    <div v-if="layered" class="hk-backdrop-layer hk-backdrop-secondary">
      <div class="hk-backdrop-art hk-backdrop-art-secondary">
        <HikmaLogo label="" class="h-auto w-full" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.hk-backdrop {
  --hk-pointer-x: 0;
  --hk-pointer-y: 0;
  --hk-pointer-scale: 0;
  --hk-sway-scale: 1;
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
}
.hk-backdrop.is-animated {
  --hk-pointer-scale: 1;
}
.hk-backdrop.is-animated.is-quiet {
  --hk-pointer-scale: 0.25;
  --hk-sway-scale: 0.25;
}
.hk-backdrop-layer {
  position: absolute;
  will-change: translate;
}
.hk-backdrop-main {
  right: clamp(-10rem, -8vw, -4rem);
  bottom: clamp(-12rem, -10vw, -6rem);
  width: clamp(18rem, 30vw, 32rem);
  translate: calc(var(--hk-pointer-x) * 14px * var(--hk-pointer-scale))
    calc(var(--hk-pointer-y) * 10px * var(--hk-pointer-scale));
}
.hk-backdrop-secondary {
  left: clamp(-4rem, -3vw, -1rem);
  top: 6rem;
  width: clamp(9rem, 14vw, 15rem);
  translate: calc(var(--hk-pointer-x) * -8px * var(--hk-pointer-scale))
    calc(var(--hk-pointer-y) * 6px * var(--hk-pointer-scale));
}
.hk-backdrop-art {
  --hk-backdrop-opacity: 0.08;
  width: 100%;
  opacity: var(--hk-backdrop-opacity);
  transform: rotate(-12deg);
  transform-origin: center;
}
.hk-backdrop-art-secondary {
  --hk-backdrop-opacity: 0.04;
  transform: rotate(18deg);
}
@media (max-width: 48rem) {
  .hk-backdrop-main {
    right: -6rem;
    bottom: -5rem;
    width: 16rem;
  }
  .hk-backdrop-secondary {
    display: none;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .hk-backdrop-art {
    animation: hk-backdrop-enter var(--hk-time-panel) var(--hk-ease-out) both;
  }
  .hk-backdrop-art-secondary {
    animation-name: hk-backdrop-enter-secondary;
  }
}
@keyframes hk-backdrop-enter {
  from {
    opacity: 0;
    transform: translateY(12px) rotate(-12deg);
  }
  to {
    opacity: var(--hk-backdrop-opacity);
    transform: translateY(0) rotate(-12deg);
  }
}
@keyframes hk-backdrop-enter-secondary {
  from {
    opacity: 0;
    transform: translateY(8px) rotate(18deg);
  }
  to {
    opacity: var(--hk-backdrop-opacity);
    transform: translateY(0) rotate(18deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .hk-backdrop-art {
    animation: none;
  }
}
.hk-backdrop :deep(.hk-leaf) {
  transform-box: fill-box;
  transform-origin: 50% 80%;
  translate: calc(var(--hk-pointer-x, 0) * var(--hk-leaf-shift, 3px) * var(--hk-pointer-scale, 0))
    calc(var(--hk-pointer-y, 0) * var(--hk-leaf-shift, 3px) * 0.75 * var(--hk-pointer-scale, 0));
  rotate: calc(var(--hk-pointer-x, 0) * var(--hk-leaf-rotate, 4deg) * var(--hk-pointer-scale, 0));
}
.hk-backdrop.is-animated :deep(.hk-leaf) {
  animation: hk-backdrop-sway var(--hk-ambient-duration, 18s) var(--hk-ease-in-out)
    var(--hk-ambient-delay, 0s) infinite;
}
.hk-backdrop.is-paused :deep(.hk-leaf) {
  animation-play-state: paused;
}
.hk-backdrop :deep(.hk-l0) {
  --hk-sway: 2.2deg;
  --hk-ambient-duration: 19s;
  --hk-ambient-delay: -5s;
  --hk-leaf-rotate: 4deg;
  --hk-leaf-shift: 3px;
}
.hk-backdrop :deep(.hk-l1) {
  --hk-sway: 2.6deg;
  --hk-ambient-duration: 22s;
  --hk-ambient-delay: -11s;
  --hk-leaf-rotate: 5deg;
  --hk-leaf-shift: 4px;
}
.hk-backdrop :deep(.hk-l2) {
  --hk-sway: 2deg;
  --hk-ambient-duration: 17s;
  --hk-ambient-delay: -8s;
  --hk-leaf-rotate: 4deg;
  --hk-leaf-shift: 3px;
}
.hk-backdrop :deep(.hk-l3) {
  --hk-sway: 2.8deg;
  --hk-ambient-duration: 24s;
  --hk-ambient-delay: -14s;
  --hk-leaf-rotate: 6deg;
  --hk-leaf-shift: 4px;
}
.hk-backdrop :deep(.hk-l4) {
  --hk-sway: 2.4deg;
  --hk-ambient-duration: 20s;
  --hk-ambient-delay: -2s;
  --hk-leaf-rotate: 5deg;
  --hk-leaf-shift: 3px;
}
.hk-backdrop :deep(.hk-l5) {
  --hk-sway: 2.1deg;
  --hk-ambient-duration: 23s;
  --hk-ambient-delay: -9s;
  --hk-leaf-rotate: 4deg;
  --hk-leaf-shift: 4px;
}
.hk-backdrop :deep(.hk-l6) {
  --hk-sway: 2.7deg;
  --hk-ambient-duration: 18s;
  --hk-ambient-delay: -6s;
  --hk-leaf-rotate: 5deg;
  --hk-leaf-shift: 3px;
}
@keyframes hk-backdrop-sway {
  0%,
  100% {
    transform: rotate(calc(var(--hk-sway, 2deg) * var(--hk-sway-scale, 1) * -1));
  }
  50% {
    transform: rotate(calc(var(--hk-sway, 2deg) * var(--hk-sway-scale, 1)));
  }
}
</style>
