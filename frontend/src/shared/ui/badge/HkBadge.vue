<script setup lang="ts">
const { tone = 'neutral' } = defineProps<{
  label: string
  tone?: 'neutral' | 'success' | 'info' | 'warning' | 'danger'
}>()
const styles = {
  neutral: 'bg-subtle text-ink',
  success: 'bg-success-bg text-success-ink',
  info: 'bg-info-bg text-info-ink',
  warning: 'bg-warning-bg text-warning-ink',
  danger: 'bg-danger-bg text-danger-ink',
}
</script>
<template>
  <span
    class="hk-caption inline-block max-w-full wrap-anywhere rounded-control px-2 py-1 font-medium"
    :class="styles[tone]"
    >{{ label }}</span
  >
</template>
<style scoped>
span {
  transition:
    background-color var(--hk-time-base) var(--hk-ease-out),
    color var(--hk-time-base) var(--hk-ease-out);
}
</style>
