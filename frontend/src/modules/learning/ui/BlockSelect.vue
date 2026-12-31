<script setup lang="ts" generic="T extends string">
import { computed } from 'vue'
import { HkSelect } from '@/shared/ui/select'
import { HkFormField } from '@/shared/ui/form-field'
const props = defineProps<{
  label: string
  choices: Record<T, string>
  reset?: string
  modelValue?: T | undefined
}>()
const emit = defineEmits<{ 'update:modelValue': [T] }>()
const options = computed(() => [
  ...(props.reset ? [{ value: 'default', label: props.reset }] : []),
  ...Object.keys(props.choices).map((value) => ({ value, label: props.choices[value as T] })),
])
</script>
<template>
  <HkFormField :label
    ><HkSelect
      size="sm"
      :model-value="modelValue ?? 'default'"
      :options
      @update:model-value="
        emit('update:modelValue', ($event === 'default' ? undefined : $event) as T)
      "
  /></HkFormField>
</template>
