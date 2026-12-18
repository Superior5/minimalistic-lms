<script setup lang="ts">
import { useControl, type Size } from '../control'
defineOptions({ inheritAttrs: false })
const { size = 'md', rows = 4 } = defineProps<{ size?: Size; invalid?: boolean; rows?: number }>()
const model = defineModel<string>()
const control = useControl()
</script>
<template>
  <textarea
    v-bind="control(invalid)"
    v-model="model"
    :rows
    :data-size="size"
    class="hk-control hk-entry hk-ui resize-y py-2"
  />
</template>
