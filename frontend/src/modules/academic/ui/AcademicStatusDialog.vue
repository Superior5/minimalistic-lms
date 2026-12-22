<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { BlockingOffering } from '../model/errors'
import { offeringStatusLabel } from '../model/status'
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
  blockers?: readonly BlockingOffering[]
  reason?: { required: boolean; label: string; hint?: string } | null
}>()

const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ confirm: [reason: string] }>()
const reasonValue = ref('')
const submitted = ref(false)

watch(open, (isOpen) => {
  if (!isOpen) return
  submitted.value = false
  reasonValue.value = ''
})

const reasonError = computed(() => {
  if (!props.reason) return ''
  const value = reasonValue.value.trim()
  if (submitted.value && props.reason.required && !value) return 'Укажите причину'
  if (value.length > 500) return 'Не более 500 символов'
  return ''
})

function submit() {
  submitted.value = true
  if (reasonError.value || props.loading) return
  emit('confirm', props.reason ? reasonValue.value.trim() : '')
}
</script>

<template>
  <HkDialog v-model:open="open" :title="title" :description="description">
    <div class="space-y-4">
      <HkNote v-if="error" tone="danger" role="alert">
        <span class="hk-caption">{{ error }}</span>
      </HkNote>
      <HkNote
        v-if="blockers?.length"
        tone="warning"
        role="alert"
        title="Мешают открытые предложения курсов"
      >
        <ul class="hk-caption mt-2 list-disc space-y-1 pl-5">
          <li v-for="offering in blockers" :key="offering.id">
            {{ offering.title }}<template v-if="offering.code"> ({{ offering.code }})</template> —
            {{ offeringStatusLabel(offering.status) }}
          </li>
        </ul>
      </HkNote>
      <HkFormField
        v-if="reason"
        :label="reason.label"
        :error="reasonError"
        :hint="reason.hint"
        :required="reason.required"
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
    </div>
    <template #actions>
      <HkButton type="button" variant="ghost" :disabled="loading" @click="open = false">
        Отмена
      </HkButton>
      <HkButton
        type="button"
        :variant="danger ? 'danger' : 'primary'"
        :loading="loading"
        @click="submit"
      >
        {{ confirmLabel }}
      </HkButton>
    </template>
  </HkDialog>
</template>
