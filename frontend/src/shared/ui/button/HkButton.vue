<script setup lang="ts">
import { LoaderCircle } from 'lucide-vue-next'
import type { Size, Variant } from '../control'
import '../control.css'
const {
  variant = 'primary',
  size = 'md',
  type = 'button',
} = defineProps<{
  variant?: Variant
  size?: Size
  type?: 'button' | 'submit' | 'reset'
  loading?: boolean
  disabled?: boolean
}>()
</script>
<template>
  <button
    :type="type"
    class="hk-control hk-label hk-button"
    :data-size="size"
    :data-variant="variant"
    :disabled="disabled || loading"
    :aria-busy="loading || undefined"
  >
    <span class="content" :class="{ 'opacity-0': loading }"
      ><span v-if="$slots.leading" aria-hidden="true"><slot name="leading" /></span><slot /><span
        v-if="$slots.trailing"
        aria-hidden="true"
        ><slot name="trailing" /></span
    ></span>
    <Transition name="hk-busy" type="transition">
      <LoaderCircle
        v-if="loading"
        class="spinner absolute motion-safe:animate-spin"
        aria-hidden="true"
      />
    </Transition>
  </button>
</template>
<style scoped>
.hk-busy-enter-from,
.hk-busy-leave-to {
  opacity: 0;
}
.content,
.spinner {
  transition: opacity var(--hk-time-fast) var(--hk-ease-out);
}
.hk-button,
.content {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--hk-space-2);
  min-width: 0;
  overflow-wrap: anywhere;
}
.hk-button {
  position: relative;
  cursor: pointer;
  padding: var(--hk-space-1) calc(var(--pad) + var(--hk-space-1));
  vertical-align: middle;
}
.hk-button :deep(svg) {
  width: 1.125rem;
  height: 1.125rem;
  flex: none;
}
.hk-button[aria-busy] {
  cursor: progress;
}
[data-variant='primary']:not(:disabled),
[data-variant='primary'][aria-busy] {
  background: var(--hk-action-primary);
  color: var(--hk-action-foreground);
}
[data-variant='primary']:enabled:hover {
  background: var(--hk-action-hover);
}
[data-variant='primary']:enabled:active {
  background: var(--hk-action-pressed);
}
[data-variant='secondary'] {
  border-color: var(--hk-border-control);
}
[data-variant='secondary']:enabled,
[data-variant='ghost']:enabled {
  color: var(--hk-action-primary);
}
:is([data-variant='secondary'], [data-variant='ghost']):enabled:hover {
  background: var(--hk-bg-subtle);
}
:is([data-variant='secondary'], [data-variant='ghost']):enabled:active {
  background: var(--hk-bg-selected);
}
[data-variant='danger']:enabled,
[data-variant='danger'][aria-busy] {
  background: var(--hk-danger-bg);
  color: var(--hk-danger-ink);
}
[data-variant='danger']:enabled:hover {
  border-color: currentColor;
}
[data-variant='danger']:enabled:active {
  background: var(--hk-danger-ink);
  color: var(--hk-danger-bg);
}
</style>
