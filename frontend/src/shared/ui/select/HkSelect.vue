<script setup lang="ts">
import {
  SelectRoot,
  SelectTrigger,
  SelectValue,
  SelectItem,
  SelectContent,
  SelectViewport,
  SelectItemText,
  SelectItemIndicator,
  SelectPortal,
} from 'reka-ui'
import { ref } from 'vue'
import { Check, ChevronDown } from 'lucide-vue-next'
import { useControl, type Size } from '../control'
import { usePortalTheme } from '../portal'
defineOptions({ inheritAttrs: false })
const { size = 'md', placeholder = 'Выберите вариант' } = defineProps<{
  options: readonly { label: string; value: string; disabled?: boolean }[]
  placeholder?: string
  name?: string
  size?: Size
  disabled?: boolean
  invalid?: boolean
  required?: boolean
}>()
const keyboard = ref(false)
const hoverLabel = ref<string>()
function showFullLabel(event: PointerEvent) {
  const trigger = event.currentTarget as HTMLElement
  const value = trigger.querySelector<HTMLElement>('.hk-select-label')
  hoverLabel.value =
    value && value.scrollWidth > value.clientWidth ? (value.textContent ?? undefined) : undefined
}
const model = defineModel<string>()
const control = useControl()
const { anchor, theme } = usePortalTheme()
</script>
<template>
  <span ref="anchor" hidden></span>
  <SelectRoot
    v-slot="{ open }"
    v-model="model"
    :name
    :required="required || !!control().required"
    :disabled="disabled || !options.length"
  >
    <SelectTrigger
      @keydown.capture="keyboard = true"
      @pointerenter="showFullLabel"
      @pointerleave="hoverLabel = undefined"
      :title="open ? undefined : hoverLabel"
      @pointerdown.capture="keyboard = false"
      v-bind="{ ...control(invalid), required: undefined, disabled: disabled || !options.length }"
      :tabindex="open ? -1 : $attrs.tabindex"
      :data-size="size"
      class="hk-control hk-entry hk-ui trigger"
    >
      <SelectValue
        class="hk-select-label truncate"
        :placeholder="options.length ? placeholder : 'Нет вариантов'"
      /><ChevronDown aria-hidden="true" :size="18" class="shrink-0" />
    </SelectTrigger>
    <SelectPortal>
      <SelectContent
        position="popper"
        position-strategy="fixed"
        update-position-strategy="always"
        :side-offset="6"
        :collision-padding="12"
        :data-theme="theme"
        class="hk-flyout hk-list"
        :data-keyboard="keyboard"
        @keydown.capture="keyboard = true"
        @pointer-down-outside="keyboard = false"
        @close-auto-focus="
          (event) => {
            if (!keyboard) event.preventDefault()
          }
        "
        @pointermove.capture="keyboard = false"
        @pointerdown.capture="keyboard = false"
      >
        <SelectViewport>
          <SelectItem
            v-for="item in options"
            :key="item.value"
            :value="item.value"
            :disabled="item.disabled"
            class="hk-option hk-ui"
          >
            <SelectItemText>{{ item.label }}</SelectItemText
            ><SelectItemIndicator class="ml-auto shrink-0"
              ><Check aria-hidden="true" :size="18"
            /></SelectItemIndicator>
          </SelectItem>
        </SelectViewport>
      </SelectContent>
    </SelectPortal>
  </SelectRoot>
</template>
<style>
.hk-entry.trigger:focus:not(:focus-visible) {
  outline-color: transparent;
}
.hk-entry.trigger {
  outline-offset: calc(-1 * var(--hk-focus-width));
  display: flex;
  align-items: center;
  justify-content: space-between;
  text-align: left;
  gap: var(--hk-space-2);
  overflow-wrap: anywhere;
  cursor: pointer;
}
.hk-entry.trigger[data-placeholder]:enabled {
  color: var(--hk-text-secondary);
}
.hk-entry.trigger svg {
  transition: transform var(--hk-time-fast) var(--hk-ease-out);
}
.hk-entry.trigger[data-state='open'] svg {
  transform: rotate(180deg);
}
.hk-list .hk-option + .hk-option {
  position: relative;
  margin-top: var(--hk-space-1);
}
.hk-list .hk-option + .hk-option::before {
  content: '';
  position: absolute;
  inset-inline: var(--hk-space-2);
  top: calc(var(--hk-space-1) / -2);
  border-top: var(--hk-hairline) solid var(--hk-border-subtle);
}
.hk-list .hk-option {
  padding-inline: var(--hk-space-3);
}
.hk-list .hk-option[data-disabled] {
  background: transparent;
  color: var(--hk-text-secondary);
}
.hk-list .hk-option[data-state='checked']:not([data-disabled]) {
  color: var(--hk-brand-ink);
  background: var(--hk-bg-selected);
  font-weight: 500;
}
.hk-list[data-keyboard='false']
  .hk-option[data-highlighted]:hover:not([data-disabled], [data-state='checked']) {
  background: var(--hk-bg-subtle);
}
.hk-list[data-keyboard='false'] .hk-option {
  outline: none;
}
.hk-list[data-keyboard='true'] .hk-option[data-highlighted]:focus {
  outline: var(--hk-focus-width) solid var(--hk-focus-ring);
  outline-offset: calc(-1 * var(--hk-focus-width));
}
.hk-flyout.hk-list {
  width: var(--reka-select-trigger-width);
  max-height: min(20rem, var(--reka-select-content-available-height));
  display: flex;
  flex-direction: column;
}
</style>
