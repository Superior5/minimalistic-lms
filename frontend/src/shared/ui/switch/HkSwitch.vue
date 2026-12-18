<script setup lang="ts">
defineOptions({ inheritAttrs: false })
defineProps<{ label: string; disabled?: boolean }>()
const checked = defineModel<boolean>({ default: false })
</script>
<template>
  <label class="hk-choice hk-ui"
    ><input v-bind="$attrs" type="checkbox" role="switch" v-model="checked" :disabled /><span
      aria-hidden="true"
      class="track"
    ></span
    >{{ label }}</label
  >
</template>
<style src="../choice.css"></style>
<style scoped>
.track {
  width: 2.5rem;
  height: 1.5rem;
  border-radius: 1rem;
}
.track::after {
  content: '';
  width: 1rem;
  height: 1rem;
  border-radius: var(--hk-radius-round);
  background: currentColor;
  transform: translateX(-0.5rem);
  transition: transform var(--hk-time-base) var(--hk-ease-out);
}
input:checked + .track::after {
  transform: translateX(0.5rem);
}
</style>
