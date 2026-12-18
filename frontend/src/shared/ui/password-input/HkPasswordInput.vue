<script setup lang="ts">
import { ref } from 'vue'
import { Eye } from 'lucide-vue-next'
import { HkInput } from '../input'
import { HkIconButton } from '../icon-button'
import type { Size } from '../control'
defineOptions({ inheritAttrs: false })
defineProps<{ size?: Size; disabled?: boolean; invalid?: boolean }>()
const model = defineModel<string>()
const visible = ref(false)
</script>
<template>
  <div class="relative">
    <HkInput
      v-bind="$attrs"
      v-model="model"
      :type="visible ? 'text' : 'password'"
      :disabled
      :size
      :invalid
      class="password"
    />
    <HkIconButton
      class="toggle"
      :size
      :disabled
      :label="visible ? 'Скрыть пароль' : 'Показать пароль'"
      @mousedown.prevent
      @click="visible = !visible"
    >
      <Eye aria-hidden="true">
        <path class="slash" :class="{ drawn: visible }" d="M3 3L21 21" pathLength="1" />
      </Eye>
    </HkIconButton>
  </div>
</template>
<style scoped>
.password {
  padding-inline-end: calc(var(--height) + var(--hk-space-2));
}
button.hk-button.toggle[data-variant] {
  position: absolute;
  inset-block-start: 0;
  inset-inline-end: 0;
  isolation: isolate;
  border: 0;
  background: transparent;
  color: var(--hk-text-secondary);
}
.toggle::before {
  content: '';
  position: absolute;
  z-index: -1;
  inset: var(--hk-space-1);
  border-radius: calc(var(--hk-radius-control) - var(--hk-space-1));
  transition: background-color var(--hk-time-base) var(--hk-ease-out);
}
.toggle:enabled:hover::before {
  background: var(--hk-bg-subtle);
}
.toggle:enabled:active::before {
  background: var(--hk-bg-selected);
}
.slash {
  stroke-dasharray: 1 1.2;
  stroke-dashoffset: 1.1;
  transition: stroke-dashoffset var(--hk-time-panel) var(--hk-ease-in-out);
}
.slash.drawn {
  stroke-dashoffset: 0;
}
.toggle {
  outline-offset: calc(-1 * var(--hk-focus-gap));
}
</style>
