<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import type { YearView } from '../api/academicApi'
import { parseDate } from '@internationalized/date'
import { validateYearForm, type YearFormPayload } from '../model/validation'
import { HkButton } from '@/shared/ui/button'
import { HkDatePicker } from '@/shared/ui/date-picker'
import { HkDialog } from '@/shared/ui/dialog'
import { HkFormField } from '@/shared/ui/form-field'
import { HkInput } from '@/shared/ui/input'
import { HkNote } from '@/shared/ui/note'

const props = defineProps<{
  mode: 'create' | 'edit'
  year?: YearView | null
  example?: YearView | null
  saving?: boolean
  error?: string
}>()

const emit = defineEmits<{ submit: [payload: YearFormPayload] }>()
const open = defineModel<boolean>('open', { default: false })
const submitted = ref(false)
const fields = reactive({
  name: '',
  startDate: '',
  endDate: '',
})

const datesLocked = computed(() => props.mode === 'edit' && props.year?.status === 'ACTIVE')
const title = computed(() =>
  props.mode === 'create'
    ? 'Новый учебный год'
    : datesLocked.value
      ? 'Переименовать учебный год'
      : 'Учебный год',
)

watch(
  [open, () => props.mode, () => props.year],
  ([isOpen, mode, year]) => {
    if (!isOpen) return
    submitted.value = false
    if (mode === 'create') {
      fields.name = ''
      fields.startDate = ''
      fields.endDate = ''
    } else if (year) {
      fields.name = year.name
      fields.startDate = year.startDate
      fields.endDate = year.endDate
    }
  },
  { immediate: true },
)

const errors = computed(() => validateYearForm(fields, { datesLocked: datesLocked.value }))
const showErrors = computed(() => (submitted.value ? errors.value : {}))

function useExample(year: YearView) {
  fields.startDate = parseDate(year.startDate).add({ years: 1 }).toString()
  fields.endDate = parseDate(year.endDate).add({ years: 1 }).toString()
  const start = fields.startDate.slice(0, 4)
  const end = fields.endDate.slice(0, 4)
  fields.name = start === end ? start : start + '/' + end
}

function submit() {
  submitted.value = true
  if (Object.keys(errors.value).length || props.saving) return
  const payload: YearFormPayload = { name: fields.name.trim() }
  if (!datesLocked.value) {
    payload.startDate = fields.startDate
    payload.endDate = fields.endDate
  }
  emit('submit', payload)
}
</script>

<template>
  <HkDialog v-model:open="open" :title="title">
    <form class="space-y-5" novalidate @submit.prevent="submit">
      <HkNote v-if="error" tone="danger" role="alert">
        <span class="hk-caption">{{ error }}</span>
      </HkNote>
      <HkButton
        v-if="
          mode === 'create' &&
          example &&
          example.endDate < '9999-01-01' &&
          !fields.startDate &&
          !fields.endDate &&
          !fields.name
        "
        variant="ghost"
        size="sm"
        :disabled="saving"
        @click="useExample(example)"
        >Следующий год по образцу {{ example.name }}</HkButton
      >
      <HkFormField label="Название" :error="showErrors.name" required>
        <HkInput
          v-model="fields.name"
          name="name"
          placeholder="2026/2027"
          maxlength="20"
          :disabled="saving"
          :invalid="!!showErrors.name"
        />
      </HkFormField>
      <HkFormField
        label="Дата начала"
        :error="showErrors.startDate"
        :hint="datesLocked ? 'Даты активного учебного года изменить нельзя.' : undefined"
        required
      >
        <HkDatePicker
          v-model="fields.startDate"
          name="startDate"
          :disabled="datesLocked || saving"
          :invalid="!!showErrors.startDate"
        />
      </HkFormField>
      <HkFormField label="Дата окончания" :error="showErrors.endDate" required>
        <HkDatePicker
          v-model="fields.endDate"
          name="endDate"
          :disabled="datesLocked || saving"
          :invalid="!!showErrors.endDate"
        />
      </HkFormField>
      <p v-if="mode === 'create'" class="hk-caption text-muted-ink">
        Даты включительно. Учебный год создаётся в статусе «Запланирован».
      </p>
      <div class="flex flex-wrap justify-end gap-3 pt-2">
        <HkButton type="button" variant="ghost" :disabled="saving" @click="open = false">
          Отмена
        </HkButton>
        <HkButton type="submit" :loading="saving">
          {{ mode === 'create' ? 'Создать' : 'Сохранить' }}
        </HkButton>
      </div>
    </form>
  </HkDialog>
</template>
