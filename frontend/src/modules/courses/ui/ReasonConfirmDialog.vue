<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { HkButton } from '@/shared/ui/button'
import { HkDialog } from '@/shared/ui/dialog'
import { HkFormField } from '@/shared/ui/form-field'
import { HkNote } from '@/shared/ui/note'
import { HkTextarea } from '@/shared/ui/textarea'

const props = defineProps<{
  title: string
  description: string
  confirmLabel: string
  danger?: boolean
  loading?: boolean
  error?: string
  reasonRequired?: boolean
  reasonLabel?: string
  reasonHint?: string
}>()

const emit = defineEmits<{ confirm: [reason: string] }>()
const open = defineModel<boolean>('open', { default: false })
const reasonValue = ref('')
const submitted = ref(false)

watch(open, (isOpen) => {
  if (!isOpen) return
  submitted.value = false
  reasonValue.value = ''
})

const reasonError = computed(() => {
  const value = reasonValue.value.trim()
  if (props.reasonRequired && submitted.value && !value) return 'Укажите причину'
  if (value.length > 500) return 'Не более 500 символов'
  return ''
})

function submit() {
  submitted.value = true
  if (reasonError.value || props.loading) return
  emit('confirm', reasonValue.value.trim())
}
</script>

<template>
  <HkDialog v-model:open="open" :title="title" :description="description">
    <form id="reason-confirm-form" class="space-y-4" novalidate @submit.prevent="submit">
      <HkNote v-if="error" tone="danger" role="alert">
        <span class="hk-caption">{{ error }}</span>
      </HkNote>
      <HkFormField
        :label="reasonLabel ?? 'Причина'"
        :error="reasonError"
        :hint="reasonHint"
        :required="reasonRequired"
      >
        <HkTextarea
          v-model="reasonValue"
          name="reason"
          :rows="3"
          maxlength="500"
          :disabled="loading"
          :invalid="!!reasonError"
        />
      </HkFormField>
    </form>
    <template #actions>
      <HkButton type="button" variant="ghost" :disabled="loading" @click="open = false">
        Отмена
      </HkButton>
      <HkButton
        type="submit"
        form="reason-confirm-form"
        :variant="danger ? 'danger' : 'primary'"
        :loading="loading"
      >
        {{ confirmLabel }}
      </HkButton>
    </template>
  </HkDialog>
</template>
