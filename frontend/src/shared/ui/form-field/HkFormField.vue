<script setup lang="ts">
import { computed, provide, useId } from 'vue'
import { fieldKey } from '../control'
const props = defineProps<{
  label: string
  id?: string
  hint?: string
  error?: string
  required?: boolean
}>()
const uid = useId()
const target = computed(() => props.id || uid)
provide(
  fieldKey,
  computed(() => ({
    id: target.value,
    required: !!props.required,
    invalid: !!props.error,
    description: [props.hint && target.value + '-hint', props.error && target.value + '-error']
      .filter(Boolean)
      .join(' '),
  })),
)
</script>
<template>
  <div class="grid min-w-0 content-start gap-2">
    <label :for="target" class="hk-label tracking-normal"
      >{{ label }}<span v-if="required" aria-hidden="true" class="text-editorial"> *</span></label
    >
    <slot :id="target" />
    <p v-if="hint" :id="target + '-hint'" class="hk-caption text-muted-ink">{{ hint }}</p>
    <Transition name="feedback" @before-leave="(el) => el.setAttribute('aria-hidden', 'true')">
      <div v-if="error" class="feedback">
        <div class="overflow-hidden">
          <p :id="target + '-error'" role="alert" class="hk-caption text-danger-ink pt-2">
            {{ error }}
          </p>
        </div>
      </div>
    </Transition>
  </div>
</template>
<style scoped>
.feedback {
  display: grid;
  margin-top: calc(-1 * var(--hk-space-2));
  grid-template-rows: 1fr;
  transition:
    grid-template-rows var(--hk-time-base) var(--hk-ease-out),
    opacity var(--hk-time-fast) var(--hk-ease-out);
}
.feedback-enter-from,
.feedback-leave-to {
  grid-template-rows: 0fr;
  opacity: 0;
}
</style>
