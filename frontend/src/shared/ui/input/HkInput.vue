<script setup lang="ts">
import { useControl, type Size } from '../control'
defineOptions({ inheritAttrs: false })
const { size = 'md', type = 'text' } = defineProps<{
  size?: Size
  invalid?: boolean
  type?: 'text' | 'password' | 'email' | 'search' | 'url' | 'tel'
}>()
const model = defineModel<string>()
const control = useControl()
</script>
<template>
  <input
    v-bind="control(invalid)"
    v-model="model"
    :type
    :data-size="size"
    class="hk-control hk-entry hk-ui"
  />
</template>
