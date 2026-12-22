<script setup lang="ts">
import {
  TooltipProvider,
  TooltipRoot,
  TooltipTrigger,
  TooltipPortal,
  TooltipContent,
} from 'reka-ui'
import { usePortalTheme } from '../portal'
defineProps<{ text: string }>()
const { anchor, theme } = usePortalTheme()
</script>
<template>
  <span ref="anchor" hidden></span>
  <TooltipProvider :delay-duration="350"
    ><TooltipRoot
      ><TooltipTrigger as-child><slot /></TooltipTrigger>
      <TooltipPortal
        ><TooltipContent
          class="hk-flyout tip hk-caption"
          position-strategy="fixed"
          update-position-strategy="always"
          :data-theme="theme"
          :side-offset="8"
          :collision-padding="12"
          >{{ text }}</TooltipContent
        ></TooltipPortal
      >
    </TooltipRoot></TooltipProvider
  >
</template>
<style>
.hk-flyout.tip {
  max-width: min(18rem, calc(100vw - var(--hk-space-6)));
  padding-inline: var(--hk-space-3);
  border-radius: var(--hk-radius-control);
}
</style>
