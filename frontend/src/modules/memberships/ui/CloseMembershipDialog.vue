<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { CloseStatus } from '../api/membershipsApi'
import { closeStatusLabels, closeStatuses } from '../model/status'
import { validateCloseStatus } from '../model/validation'
import { HkButton } from '@/shared/ui/button'
import { HkDialog } from '@/shared/ui/dialog'
import { HkFormField } from '@/shared/ui/form-field'
import { HkNote } from '@/shared/ui/note'
import { HkSelect } from '@/shared/ui/select'

const props = defineProps<{
  studentName: string
  saving?: boolean
  error?: string
}>()

const emit = defineEmits<{ confirm: [status: CloseStatus] }>()
const open = defineModel<boolean>('open', { default: false })
const status = ref('')
const submitted = ref(false)

const options = closeStatuses.map((item) => ({ value: item, label: closeStatusLabels[item] }))

watch(open, (isOpen) => {
  if (!isOpen) return
  status.value = ''
  submitted.value = false
})

const statusError = computed(() => (submitted.value ? validateCloseStatus(status.value) : ''))

function submit() {
  submitted.value = true
  if (validateCloseStatus(status.value) || props.saving) return
  emit('confirm', status.value as CloseStatus)
}
</script>

<template>
  <HkDialog
    v-model:open="open"
    title="Закрыть период обучения?"
    :description="`Период студента ${studentName} завершится сейчас. История сохранится, отменить закрытие нельзя.`"
  >
    <form class="space-y-5" novalidate @submit.prevent="submit">
      <HkNote v-if="error" tone="danger" role="alert">
        <span class="hk-caption">{{ error }}</span>
      </HkNote>
      <HkFormField label="Статус закрытия" :error="statusError" required>
        <HkSelect v-model="status" :options="options" :disabled="saving" :invalid="!!statusError" />
      </HkFormField>
      <div class="flex flex-wrap justify-end gap-3 pt-2">
        <HkButton type="button" variant="ghost" :disabled="saving" @click="open = false">
          Отмена
        </HkButton>
        <HkButton type="submit" variant="danger" :loading="saving">Закрыть период</HkButton>
      </div>
    </form>
  </HkDialog>
</template>
