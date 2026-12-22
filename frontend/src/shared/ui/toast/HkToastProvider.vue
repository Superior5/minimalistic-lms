<script setup lang="ts">
import { computed, ref, watchPostEffect, shallowRef, nextTick } from 'vue'
import {
  ToastProvider,
  ToastRoot,
  ToastTitle,
  ToastClose,
  ToastViewport,
  ToastPortal,
} from 'reka-ui'
import { X } from 'lucide-vue-next'
import { HkIconButton } from '../icon-button'
import { usePortalTheme } from '../portal'
import { moveStack } from './moveStack'

interface Notice {
  id: number
  message: string
  leaving?: boolean
}
const { duration = 5000 } = defineProps<{ duration?: number }>()
const { anchor, theme } = usePortalTheme()
const dock = ref<HTMLElement>()
const measure = ref<HTMLElement>()
const queue = ref<Notice[]>([])
const candidates = computed(() => queue.value.slice(0, 4))
const visible = shallowRef<Notice[]>([])
let id = 0

function notify(message: string) {
  queue.value.push({ id: ++id, message })
}

// Only mount ToastRoot (and thus announce and start its timer) once it fits.
watchPostEffect((cleanup) => {
  const box = measure.value
  const host = dock.value
  const items = candidates.value
  if (!box || !host) return
  if (typeof ResizeObserver === 'undefined') {
    visible.value = items.slice(0, 4)
    return
  }
  const fit = () => {
    const top = box.getBoundingClientRect().top
    const count = Array.from(box.children).filter(
      (el) => el.getBoundingClientRect().bottom - top <= box.clientHeight + 0.5,
    ).length
    const next = items.slice(0, Math.max(1, count))
    if (visible.value.length === next.length && next.every((item, i) => visible.value[i] === item))
      return
    moveStack(host, () => {
      visible.value = next
    })
  }
  const observer = new ResizeObserver(fit)
  observer.observe(box)
  for (const row of box.children) observer.observe(row)
  cleanup(() => observer.disconnect())
  fit()
})

async function dismiss(item: Notice) {
  if (item.leaving) return
  item.leaving = true
  await nextTick()
  const node = dock.value?.querySelector('[data-notice="' + item.id + '"]')
  const fades =
    node
      ?.getAnimations?.()
      .filter((a) => a instanceof CSSTransition && a.transitionProperty === 'opacity') ?? []
  await Promise.allSettled(fades.map((a) => a.finished))
  queue.value = queue.value.filter((entry) => entry.id !== item.id)
}
</script>
<template>
  <span ref="anchor" hidden></span>
  <ToastProvider :duration label="Уведомление">
    <slot :notify />
    <ToastRoot
      v-for="item in visible"
      :key="item.id"
      :open="true"
      class="hk-flyout hk-notice hk-toast-frame hk-ui"
      :data-notice="item.id"
      :style="{ order: item.id }"
      :data-leaving="item.leaving"
      :inert="item.leaving"
      :data-theme="theme"
      type="background"
      @update:open="
        (value) => {
          if (!value) dismiss(item)
        }
      "
    >
      <ToastTitle>{{ item.message }}</ToastTitle>
      <ToastClose as-child
        ><HkIconButton label="Закрыть уведомление" size="sm"><X /></HkIconButton
      ></ToastClose>
    </ToastRoot>
    <ToastPortal>
      <div ref="dock" class="hk-dock">
        <div ref="measure" class="hk-measure" aria-hidden="true" inert>
          <div
            v-for="item in candidates"
            :key="item.id"
            class="hk-toast-frame hk-ui"
            :data-message="item.message"
          ></div>
        </div>
        <ToastViewport class="hk-viewport" label="Уведомления ({hotkey})" />
      </div>
    </ToastPortal>
  </ToastProvider>
</template>
<style>
.hk-dock {
  position: fixed;
  z-index: var(--hk-z-toast);
  inset: auto var(--hk-space-4) var(--hk-space-4) auto;
  width: min(23rem, calc(100vw - var(--hk-space-8)));
  pointer-events: none;
  --room: calc(100dvh - var(--hk-space-8));
  --close-size: var(--hk-control-sm);
}
@media (any-pointer: coarse) {
  .hk-dock {
    --close-size: var(--hk-hit-target);
  }
}
.hk-measure,
.hk-viewport {
  display: flex;
  flex-direction: column;
  gap: var(--hk-space-2);
  list-style: none;
}
.hk-viewport:not(:empty) {
  pointer-events: auto;
}
.hk-measure {
  position: absolute;
  inset: auto 0 0;
  height: var(--room);
  visibility: hidden;
  overflow: clip;
}
.hk-dock .hk-toast-frame {
  display: grid;
  grid-template-columns: minmax(0, 1fr) var(--close-size);
  align-items: center;
  gap: var(--hk-space-3);
  padding: var(--hk-space-2);
  padding-inline-start: var(--hk-space-4);
  border: var(--hk-hairline) solid var(--hk-border-subtle);
  overflow-wrap: anywhere;
  overflow: auto;
  max-height: var(--room);
  flex: none;
}
.hk-measure .hk-toast-frame::before {
  content: attr(data-message);
}
.hk-measure .hk-toast-frame::after {
  content: '';
  height: var(--close-size);
}
.hk-flyout.hk-notice {
  color: var(--hk-text-primary);
  background: var(--hk-bg-surface);
  border-radius: var(--hk-radius-panel);
  box-shadow: var(--hk-shadow-flyout);
  transition:
    opacity var(--hk-time-base) var(--hk-ease-out),
    transform var(--hk-time-base) var(--hk-ease-out);
  @starting-style {
    opacity: 0;
    transform: scale(0.98);
  }
}
.hk-notice[data-leaving] {
  opacity: 0;
  transform: scale(0.98);
  pointer-events: none;
}
@media (prefers-reduced-motion: reduce) {
  .hk-flyout.hk-notice {
    transition: none;
  }
}
</style>
