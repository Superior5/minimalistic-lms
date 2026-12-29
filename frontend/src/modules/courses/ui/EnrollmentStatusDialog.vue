<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import type { EnrollmentStatus, EnrollmentView } from '../api/coursesApi'
import { personFullName } from '../model/format'
import {
  enrollmentNextStatuses,
  enrollmentStatusLabels,
  enrollmentStatusTones,
} from '../model/status'
import { HkBadge } from '@/shared/ui/badge'
import { HkButton } from '@/shared/ui/button'
import { HkDialog } from '@/shared/ui/dialog'
import { HkFormField } from '@/shared/ui/form-field'
import { HkNote } from '@/shared/ui/note'
import { HkSelect } from '@/shared/ui/select'
import { HkTextarea } from '@/shared/ui/textarea'

const props = defineProps<{
  enrollment: EnrollmentView | null
  offeringActive: boolean
  saving?: boolean
  error?: string
}>()

const emit = defineEmits<{
  submit: [status: EnrollmentStatus, reason: string]
}>()

const open = defineModel<boolean>('open', { default: false })
const submitted = ref(false)
const fields = reactive({ status: '', reason: '' })

const options = computed(() => {
  if (!props.enrollment) return []
  return enrollmentNextStatuses(props.enrollment.status).map((status) => ({
    value: status,
    label: enrollmentStatusLabels[status],
    disabled: status === 'ACTIVE' && !props.offeringActive,
  }))
})
const hasEnabledOption = computed(() => options.value.some((option) => !option.disabled))

watch(
  [open, () => props.enrollment],
  ([isOpen, enrollment]) => {
    if (!isOpen) return
    submitted.value = false
    fields.reason = ''
    const allowed = enrollment ? enrollmentNextStatuses(enrollment.status) : []
    const firstEnabled = allowed.find((status) => !(status === 'ACTIVE' && !props.offeringActive))
    fields.status = firstEnabled ?? allowed[0] ?? ''
  },
  { immediate: true },
)

const statusError = computed(() => {
  if (submitted.value && !fields.status) return 'Выберите новый статус'
  return ''
})
const reasonError = computed(() => {
  const value = fields.reason.trim()
  if (submitted.value && !value) return 'Укажите причину'
  if (value.length > 500) return 'Не более 500 символов'
  return ''
})

function submit(event: SubmitEvent) {
  event.preventDefault()
  submitted.value = true
  if (props.saving || statusError.value || reasonError.value || !fields.status) return
  emit('submit', fields.status as EnrollmentStatus, fields.reason.trim())
}
</script>

<template>
  <HkDialog v-model:open="open" title="Изменить статус зачисления">
    <form id="enrollment-status-form" class="space-y-4" novalidate @submit.prevent="submit">
      <HkNote v-if="error" tone="danger" role="alert">
        <span class="hk-caption">{{ error }}</span>
      </HkNote>
      <div
        v-if="props.enrollment"
        class="bg-subtle border-line rounded-control flex flex-wrap items-center justify-between gap-3 border px-3 py-2.5"
      >
        <div class="min-w-0">
          <p class="hk-table text-heading font-medium [overflow-wrap:anywhere]">
            {{ personFullName(props.enrollment.student) }}
          </p>
          <p class="hk-caption text-muted-ink">{{ props.enrollment.student.email }}</p>
        </div>
        <div class="flex shrink-0 items-center gap-2">
          <span class="hk-caption text-muted-ink">Сейчас</span>
          <HkBadge
            class="shrink-0 whitespace-nowrap"
            :label="enrollmentStatusLabels[props.enrollment.status]"
            :tone="enrollmentStatusTones[props.enrollment.status]"
          />
        </div>
      </div>
      <p class="hk-caption text-muted-ink border-line border-l-2 pl-3">
        Ручная смена статуса закрепит ручное решение за студентом и защитит его от синхронизации,
        пока решение не будет очищено.
      </p>
      <HkNote v-if="!hasEnabledOption" tone="warning" role="alert">
        Доступных переходов нет: чтобы восстановить зачисление, офферинг должен быть активным.
      </HkNote>
      <HkFormField label="Новый статус" :error="statusError" required>
        <HkSelect
          v-model="fields.status"
          :options="options"
          :disabled="saving || !hasEnabledOption"
          :invalid="!!statusError"
          placeholder="Выберите статус"
        />
      </HkFormField>
      <HkFormField label="Причина" :error="reasonError" required>
        <HkTextarea
          v-model="fields.reason"
          name="reason"
          :rows="3"
          maxlength="500"
          :disabled="saving"
          :invalid="!!reasonError"
        />
      </HkFormField>
    </form>
    <template #actions>
      <HkButton type="button" variant="ghost" :disabled="saving" @click="open = false">
        Отмена
      </HkButton>
      <HkButton
        type="submit"
        form="enrollment-status-form"
        :loading="saving"
        :disabled="!hasEnabledOption"
      >
        Изменить статус
      </HkButton>
    </template>
  </HkDialog>
</template>
