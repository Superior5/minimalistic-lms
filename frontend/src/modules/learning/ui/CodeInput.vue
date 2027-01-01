<script setup lang="ts">
import { computed } from 'vue'
import { HkTextarea } from '@/shared/ui/textarea'
import { highlight } from '../model/syntax'
const props = defineProps<{ language?: string | undefined; fileName?: string | undefined }>()
const text = defineModel<string>({ required: true })
const html = computed(() =>
  highlight({ text: text.value, language: props.language ?? '', fileName: props.fileName ?? '' }),
)
</script>
<template>
  <div class="syntax-field">
    <pre v-if="html" class="syntax-layer" aria-hidden="true" v-html="html"></pre>
    <HkTextarea
      v-model="text"
      :rows="6"
      spellcheck="false"
      autocapitalize="off"
      autocomplete="off"
      aria-label="Код"
    />
  </div>
</template>
<style scoped>
.syntax-field {
  position: relative;
  background: var(--hk-listing-bg);
  border-radius: var(--hk-radius-control);
  overflow: visible;
}
.syntax-field :deep(textarea),
.syntax-field .syntax-layer {
  padding: var(--hk-space-3);
  font: var(--hk-type-code);
  letter-spacing: normal;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  tab-size: 4;
}
.syntax-field .syntax-layer {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  user-select: none;
  margin: 0;
  border: var(--hk-hairline) solid transparent;
  background: transparent;
}
@media (forced-colors: none) {
  .syntax-layer + :deep(textarea.hk-entry) {
    position: relative;
    color: transparent;
    caret-color: var(--hk-code-text);
    background: transparent;
    transition: none;
  }
  .syntax-layer + :deep(textarea)::selection {
    background: var(--hk-code-selection);
    color: var(--hk-code-text);
  }
}
@media (forced-colors: active) {
  .syntax-layer {
    display: none;
  }
}
</style>
