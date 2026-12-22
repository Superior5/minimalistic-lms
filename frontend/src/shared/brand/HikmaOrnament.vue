<script setup lang="ts">
import { computed, inject, watch, ref, onUnmounted } from 'vue'
import { hasFinePointer } from '@/shared/config/motion'
import { ornamentKey, type Flower } from './ornaments'
import { progress, useBloom } from './bloom'

const props = defineProps<{
  joint?: boolean
  flower?: Flower
  still?: boolean
  preview?: boolean
  speed?: number
  replay?: number
}>()
const appearance = inject(ornamentKey, { flower: 'rosette' as const, motion: false })
const enabled = computed(() => appearance.motion && !props.still)
const {
  time,
  displayed: kind,
  running,
  replay,
} = useBloom(
  () => props.flower ?? appearance.flower,
  () => enabled.value,
  props.preview || props.still ? undefined : props.joint ? 'header' : 'page',
  () => props.speed ?? 1,
)

watch(() => props.replay, replay)

// Rotate each petal about its own attachment in SVG coordinates.
const breeze = ref(0)
let windFrame = 0
function settle() {
  cancelAnimationFrame(windFrame)
  breeze.value = 0
  windFrame = 0
}
function flutter() {
  if (
    !enabled.value ||
    running.value ||
    windFrame ||
    !hasFinePointer() ||
    window.matchMedia('(forced-colors: active)').matches
  )
    return
  const start = performance.now()
  function tick(now: number) {
    const t = Math.max(0, now - start) / 820
    if (t >= 1) {
      settle()
      return
    }
    breeze.value = Math.sin(2 * Math.PI * t) * Math.sin(Math.PI * t) * (1 - t * 0.55)
    windFrame = requestAnimationFrame(tick)
  }
  windFrame = requestAnimationFrame(tick)
}
watch([enabled, running, kind], settle)
onUnmounted(settle)

function phase(start: number, span: number) {
  return progress(time.value, start, span)
}
function ink(start: number, span: number) {
  return {
    pathLength: 1,
    'stroke-dasharray': '1 1',
    'stroke-dashoffset': 1 - phase(start, span),
    opacity: phase(start, 140),
  }
}
function opening(start: number, span: number) {
  return (
    phase(start, span) +
    0.045 * (phase(start + span * 0.65, span * 0.35) - phase(start + span, 240))
  )
}
function petal(n: number) {
  const start = 100 + (n % 2) * 165 + Math.floor(n / 2) * 45
  const p = opening(start, 750)
  const width = 1 + 4 * p
  return {
    opacity: phase(start, 310),
    d: `M0 -3 Q${-width} ${-4 - 3 * p} 0 ${-4 - 8 * p} Q${width} ${-4 - 3 * p} 0 -3Z`,
  }
}
const outer = computed(() => opening(160, 850))
const inner = computed(() => opening(350, 800))
const tip = computed(() => opening(610, 700))
</script>
<template>
  <span
    aria-hidden="true"
    class="ornament text-brand pointer-events-none"
    :class="{ rule: !joint }"
  >
    <svg
      :width="joint ? 34 : 118"
      height="34"
      :viewBox="joint ? '-17 -17 34 34' : '-59 -17 118 34'"
      fill="none"
      stroke="currentColor"
      stroke-width="1.15"
      stroke-linecap="round"
      stroke-linejoin="round"
      :class="{ live: enabled && !running }"
      @pointerenter="flutter"
    >
      <template v-if="!joint">
        <g
          v-for="direction in [1, -1]"
          :key="direction"
          :transform="'scale(' + direction + ' 1)'"
          stroke-width="1"
        >
          <template v-if="kind === 'rosette'">
            <path v-bind="ink(570, 680)" d="M15 0 H51" />
            <path v-bind="ink(670, 690)" d="M15 0 C22 -9 36 -5 39 0 C36 5 22 9 15 0" />
          </template>
          <template v-else-if="kind === 'palmette'">
            <path v-bind="ink(560, 730)" d="M15 4 Q34 -2 51 0" />
            <path v-bind="ink(640, 690)" d="M15 4 Q24 -8 39 0 Q28 6 21 2" />
          </template>
          <template v-else>
            <path v-bind="ink(460, 790)" d="M3 5 Q15 10 34 0 Q40 -3 51 0" />
            <path v-bind="ink(740, 310)" d="M19 6 Q26 3 26 -4" />
            <path v-bind="ink(920, 400)" d="M26 -3 Q20 -7 26 -11 Q30 -7 26 -3" />
            <path v-bind="ink(980, 460)" d="M33 1 Q32 -6 41 -7 Q40 -1 33 1" />
            <path v-bind="ink(1060, 410)" d="M35 0 Q42 0 45 6 Q39 7 35 0" />
          </template>
          <circle
            :cx="kind === 'bud' ? 52 : 55"
            cy="0"
            :r="1.45 * phase(1250, 350)"
            stroke="none"
            class="fill-leaf"
          />
        </g>
      </template>
      <g :data-flower="kind" :data-blooming="running || undefined">
        <template v-if="kind === 'rosette'">
          <path
            v-for="n in 8"
            :key="n"
            :transform="`rotate(${n * 45}) rotate(${(n % 2 ? 7 : -7) * breeze} 0 -3)`"
            v-bind="petal(n - 1)"
          />
          <circle
            :r="phase(0, 200) * (1.2 + 1.2 * phase(900, 480))"
            class="fill-leaf"
            stroke="none"
          />
        </template>
        <template v-else-if="kind === 'palmette'">
          <circle cy="12" :r="1.4 * phase(0, 200)" class="fill-leaf" stroke="none" />
          <g
            v-for="direction in [1, -1]"
            :key="direction"
            :transform="'scale(' + direction + ' 1)'"
          >
            <path
              v-bind="ink(160, 720)"
              :transform="`rotate(${-8 * breeze} -1 9)`"
              :d="`M-1 9 Q${-3 - 7 * outer} 10 ${-3 - 11 * outer} ${-1 + 3 * outer} Q${-2 - 8 * outer} 2 ${-2 - 6 * outer} 3`"
            />
            <path
              v-bind="ink(350, 650)"
              :transform="`rotate(${-4 * breeze} 0 9)`"
              :d="`M0 9 Q${-3 - 8 * inner} 5 ${-2 - 8 * inner} ${-2 - 4 * inner} Q${-1 - 4 * inner} -5 -3 0`"
            />
            <path
              v-bind="ink(500, 660)"
              :d="`M0 9 C${-3 * tip} 3 ${-7 * tip} -2 0 ${-3 - 9 * tip}`"
            />
          </g>
          <path
            :opacity="phase(860, 540)"
            :d="`M0 ${4 - 10 * tip} Q${-3 * tip} 0 0 4 Q${3 * tip} 0 0 ${4 - 10 * tip}`"
            class="fill-leaf"
            stroke="none"
          />
        </template>
        <template v-else>
          <path v-bind="ink(0, 680)" d="M0 11 Q-2 2 0 -6" />
          <g
            v-for="(direction, i) in [1, -1]"
            :key="direction"
            :transform="'scale(' + direction + ' 1)'"
          >
            <path
              v-bind="ink(250 + i * 120, 620)"
              :transform="
                'rotate(' +
                ((1 - opening(250 + i * 120, 680)) * 43 + (i ? 5 : -7) * breeze) +
                ' 0 7)'
              "
              d="M0 7 Q-9 6 -11 -3 Q-3 -2 0 7"
            />
            <path v-bind="ink(500 + i * 100, 470)" d="M0 1 Q-6 0 -7 -6" />
            <circle
              cx="-7"
              cy="-7"
              :r="phase(920 + i * 90, 280)"
              :opacity="phase(920 + i * 90, 200)"
              fill="currentColor"
            />
          </g>
          <path
            :opacity="phase(610, 370)"
            :transform="`rotate(${6 * breeze} 0 -3)`"
            :d="`M0 -3 Q${-5 * tip} -8 0 ${-5 - 8 * tip} Q${5 * tip} -8 0 -3Z`"
            class="fill-leaf"
            stroke="none"
          />
        </template>
      </g>
    </svg>
  </span>
</template>
<style scoped>
.ornament {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--hk-space-2);
}
.rule::before,
.rule::after {
  content: '';
  flex: 1;
  border-top: var(--hk-hairline) solid var(--hk-border-subtle);
}
@media (hover: hover) and (pointer: fine) and (forced-colors: none) {
  .live {
    pointer-events: auto;
  }
}
</style>
