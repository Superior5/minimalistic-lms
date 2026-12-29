<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useControl, type Size } from '../control'
import { useMotionAllowed } from '@/shared/motion'
const motion = useMotionAllowed()
defineOptions({ inheritAttrs: false })
const { size = 'md', rows = 4 } = defineProps<{ size?: Size; invalid?: boolean; rows?: number }>()
const model = defineModel<string>()
const control = useControl()
const field = ref<HTMLTextAreaElement>()
let observer: ResizeObserver | undefined

function fit() {
  const el = field.value
  if (!el?.offsetWidth) return
  // Measure at the native row minimum without interrupting an in-flight height transition.
  const mirror = document.createElement('textarea')
  mirror.className = el.className
  mirror.dataset.size = size
  mirror.rows = rows
  mirror.inert = true
  mirror.style.cssText =
    'position:fixed;inset:0 auto auto 0;visibility:hidden;transition:none;overflow:hidden'
  mirror.style.width = getComputedStyle(el).width
  mirror.value = el.value + '\n'
  el.after(mirror)
  const height = mirror.scrollHeight + mirror.offsetHeight - mirror.clientHeight
  mirror.remove()
  el.style.height = height + 'px'
}

onMounted(() => {
  fit()
  void document.fonts?.ready.then(fit)
  if (!window.ResizeObserver) return
  let width = 0
  observer = new ResizeObserver(([entry]) => {
    if (!entry || entry.contentRect.width === width) return
    width = entry.contentRect.width
    fit()
  })
  if (field.value) observer.observe(field.value)
})
watch([model, () => rows, () => size], fit, { flush: 'post' })
onBeforeUnmount(() => observer?.disconnect())
</script>
<template>
  <textarea
    ref="field"
    v-bind="control(invalid)"
    v-model="model"
    :data-motion="motion"
    :rows
    :data-size="size"
    class="hk-control hk-entry hk-ui resize-none overflow-y-hidden py-2"
  />
</template>
<style scoped>
textarea.hk-entry[data-motion='true'] {
  transition-property: outline-color, background-color, border-color, color, height;
}
</style>
