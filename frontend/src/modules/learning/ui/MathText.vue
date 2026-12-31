<script setup lang="ts">
import { render } from 'katex'
import 'katex/dist/katex.min.css'
import { ref, watchEffect } from 'vue'
const props = defineProps<{ latex: string; display?: boolean }>()
const host = ref<HTMLElement>()
watchEffect(() => {
  if (host.value)
    render(props.latex, host.value, {
      displayMode: props.display,
      trust: false,
      throwOnError: false,
      maxExpand: 500,
      maxSize: 20,
    })
})
</script>
<template><span ref="host" class="math-text" /></template>
