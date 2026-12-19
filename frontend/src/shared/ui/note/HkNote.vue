<script setup lang="ts">
import HikmaLogo from '@/shared/brand/HikmaLogo.vue'

type Tone = 'note' | 'info' | 'success' | 'warning' | 'danger'

const { tone = 'note', role = 'note' } = defineProps<{
  tone?: Tone
  title?: string
  role?: 'note' | 'status' | 'alert'
}>()

const tones: Record<Tone, string> = {
  note: 'bg-note text-ink',
  info: 'bg-info-bg text-info-ink',
  success: 'bg-success-bg text-success-ink',
  warning: 'bg-warning-bg text-warning-ink',
  danger: 'bg-danger-bg text-danger-ink',
}
</script>

<template>
  <div
    :role="role"
    class="hk-note rounded-panel border-line relative overflow-hidden border px-4 py-3 pr-16"
    :class="tones[tone]"
  >
    <HikmaLogo
      label=""
      class="hk-note-ornament pointer-events-none absolute top-1/2 right-3 h-auto w-10 -translate-y-1/2"
    />
    <p v-if="title" class="hk-label tracking-normal relative">{{ title }}</p>
    <div class="hk-body relative" :class="{ 'mt-1': title }">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.hk-note-ornament {
  opacity: 0.2;
  transition:
    transform var(--hk-time-base) var(--hk-ease-out),
    opacity var(--hk-time-base) var(--hk-ease-out);
}
.hk-note:hover .hk-note-ornament,
.hk-note:focus-within .hk-note-ornament {
  transform: rotate(-5deg) scale(1.05);
  opacity: 0.32;
}
@media (prefers-reduced-motion: reduce) {
  .hk-note-ornament {
    transition: none;
  }
  .hk-note:hover .hk-note-ornament,
  .hk-note:focus-within .hk-note-ornament {
    transform: none;
  }
}
</style>
