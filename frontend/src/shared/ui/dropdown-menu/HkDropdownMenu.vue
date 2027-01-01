<script setup lang="ts">
import {
  DropdownMenuRoot,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuPortal,
} from 'reka-ui'
import type { Component } from 'vue'
import { usePortalTheme } from '../portal'
defineProps<{
  items: readonly {
    id: string
    label: string
    icon?: Component
    disabled?: boolean
    danger?: boolean
    separatorBefore?: boolean
  }[]
}>()
const emit = defineEmits<{ select: [id: string] }>()
const { anchor, theme } = usePortalTheme()
</script>
<template>
  <span ref="anchor" hidden></span>
  <DropdownMenuRoot :modal="false"
    ><DropdownMenuTrigger as-child><slot /></DropdownMenuTrigger>
    <DropdownMenuPortal
      ><DropdownMenuContent
        align="end"
        position-strategy="fixed"
        update-position-strategy="always"
        :side-offset="6"
        :collision-padding="12"
        class="hk-flyout menu hk-ui"
        :data-theme="theme"
      >
        <template v-for="item in items" :key="item.id">
          <DropdownMenuSeparator v-if="item.separatorBefore" class="bg-line h-px my-2" />
          <DropdownMenuItem
            class="hk-option"
            :class="{ danger: item.danger }"
            :disabled="item.disabled"
            @select="emit('select', item.id)"
            ><component
              v-if="item.icon"
              :is="item.icon"
              :size="16"
              aria-hidden="true"
              class="shrink-0"
            />{{ item.label }}</DropdownMenuItem
          >
        </template>
      </DropdownMenuContent></DropdownMenuPortal
    >
  </DropdownMenuRoot>
</template>
<style>
.hk-flyout.menu {
  width: 15rem;
  max-height: var(--reka-dropdown-menu-content-available-height);
  overflow-y: auto;
}
.hk-flyout.menu .hk-option + .hk-option {
  margin-top: var(--hk-space-1);
}
.hk-option.danger:not([data-disabled]) {
  color: var(--hk-danger-ink);
}
.hk-option.danger[data-highlighted] {
  background: var(--hk-danger-bg);
}
</style>
