<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useMotionAllowed } from '@/shared/motion'
import { parseDuration } from '@/shared/motion/duration'

const props = defineProps<{ pending: boolean }>()
const host = ref<HTMLElement>()
const motion = useMotionAllowed()
const showing = ref(props.pending)
// Count time spent waiting for the server towards the minimum, including the entrance.
const minimumMs = 360
let started = 0
let transition: Animation | undefined

function cancelTransition() {
  transition?.cancel()
  transition = undefined
}

function animate(frames: Keyframe[], token: 'fast' | 'base', fallback: number) {
  const element = host.value
  if (!element?.animate || !motion.value) return
  const css = getComputedStyle(element)
  const duration = parseDuration(css.getPropertyValue('--hk-time-' + token), fallback)
  if (duration <= 0) return
  cancelTransition()
  transition = element.animate(frames, {
    duration,
    easing: css.getPropertyValue('--hk-ease-out').trim() || 'ease-out',
  })
  return transition
}

onMounted(() => {
  if (!showing.value) return
  started = performance.now()
  animate([{ opacity: 0 }, { opacity: 1 }], 'base', 180)
})

watch(
  () => props.pending,
  (pending, _, cleanup) => {
    if (pending) {
      if (!showing.value) {
        started = performance.now()
        showing.value = true
      }
      return
    }

    const remaining = Math.max(0, minimumMs - (performance.now() - started))
    let exit: Animation | undefined
    let interrupted = false
    function reveal() {
      if (!interrupted && !props.pending) showing.value = false
    }
    function finish() {
      exit = animate([{ opacity: 1 }, { opacity: 0 }], 'fast', 120)
      if (exit) void exit.finished.then(reveal, reveal)
      else reveal()
    }
    const timer = setTimeout(finish, remaining)
    cleanup(() => {
      interrupted = true
      clearTimeout(timer)
      if (exit && transition === exit && exit.playState === 'running') exit.reverse()
    })
  },
)

// Measure the currently painted box before Vue replaces the slot. Neither branch
// stays in the focus order or contributes extra height after it is replaced.
watch(showing, async (loading) => {
  const element = host.value
  if (!element || !motion.value) return
  const previous = element.getBoundingClientRect().height
  cancelTransition()
  await nextTick()
  if (!host.value || loading !== showing.value) return
  const next = element.getBoundingClientRect().height
  animate(
    [
      { height: previous + 'px', opacity: 0, overflow: 'clip' },
      { height: next + 'px', opacity: 1, overflow: 'clip' },
    ],
    'base',
    180,
  )
})

watch(motion, (enabled) => {
  if (!enabled) cancelTransition()
})
onBeforeUnmount(cancelTransition)
</script>

<template>
  <div
    ref="host"
    class="hk-loading-region min-w-0 flow-root"
    :class="{ 'hk-static-load': !motion }"
    @focusin="cancelTransition"
  >
    <slot v-if="showing" name="loading" />
    <slot v-else />
  </div>
</template>

<style scoped>
.hk-static-load :deep(.hk-loader .hk-leaf),
.hk-static-load :deep([class~='motion-safe:animate-pulse']) {
  animation: none;
}
</style>
