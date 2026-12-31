<script setup lang="ts">
import {
  DialogRoot,
  DialogTrigger,
  DialogPortal,
  DialogOverlay,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from 'reka-ui'
import { useBackLayer } from '@/shared/navigation'
import { X } from 'lucide-vue-next'
import { HkLoadingRegion } from '../loading-region'
import { HkIconButton } from '../icon-button'
import { usePortalTheme } from '../portal'
defineProps<{ title: string; description?: string; pending?: boolean }>()
const open = defineModel<boolean>('open', { default: false })
useBackLayer(
  () => open.value,
  () => {
    open.value = false
  },
)
const { anchor, theme } = usePortalTheme()
</script>
<template>
  <span ref="anchor" hidden></span>
  <DialogRoot v-model:open="open">
    <DialogTrigger as-child><slot name="trigger" /></DialogTrigger>
    <DialogPortal>
      <DialogOverlay class="veil hk-veil" />
      <DialogContent
        :data-theme="theme"
        class="hk-flyout modal hk-ui"
        v-bind="description ? {} : { 'aria-describedby': undefined }"
      >
        <header class="pr-12">
          <DialogTitle class="hk-section text-heading">{{ title }}</DialogTitle>
          <DialogDescription v-if="description" class="text-muted-ink mt-2">{{
            description
          }}</DialogDescription>
        </header>
        <HkLoadingRegion v-if="$slots.loading" :pending="!!pending" class="space-y-6">
          <template #loading>
            <div class="grid min-h-[min(16rem,35dvh)] place-items-center">
              <slot name="loading" />
            </div>
          </template>
          <slot />
          <footer v-if="$slots.actions" class="flex flex-wrap gap-3 justify-end">
            <slot name="actions" />
          </footer>
        </HkLoadingRegion>
        <template v-else>
          <slot />
          <footer v-if="$slots.actions" class="flex flex-wrap gap-3 justify-end">
            <slot name="actions" />
          </footer>
        </template>
        <DialogClose as-child
          ><HkIconButton class="close" label="Закрыть диалог"><X /></HkIconButton
        ></DialogClose>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
<style scoped>
.veil {
  position: fixed;
  inset: 0;
  z-index: var(--hk-z-dialog-veil);
  background: color-mix(in srgb, var(--hk-ref-inkstone) 45%, transparent);
}
.hk-flyout.modal {
  position: fixed;
  inset: 50% auto auto 50%;
  transform: translate(-50%, -50%);
  z-index: var(--hk-z-dialog);
  display: flex;
  flex-direction: column;
  gap: var(--hk-space-6);
  width: 30rem;
  max-height: calc(100dvh - var(--hk-space-8));
  overflow-y: auto;
  overscroll-behavior: contain;
  border-radius: var(--hk-radius-dialog);
  padding: var(--hk-space-6);
}
.modal > :deep(*) {
  flex-shrink: 0;
}
.hk-button.close {
  position: absolute;
  inset: var(--hk-space-4) var(--hk-space-4) auto auto;
}
</style>
