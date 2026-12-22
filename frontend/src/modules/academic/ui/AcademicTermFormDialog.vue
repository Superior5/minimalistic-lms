<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import type { TermView, YearView } from '../api/academicApi'
import { formatDate } from '../model/dates'
import { validateTermForm, type TermFormPayload } from '../model/validation'
import { HkButton } from '@/shared/ui/button'
import { HkDatePicker } from '@/shared/ui/date-picker'
import { HkDialog } from '@/shared/ui/dialog'
import { HkFormField } from '@/shared/ui/form-field'
import { HkInput } from '@/shared/ui/input'
import { HkNote } from '@/shared/ui/note'

const props = defineProps<{
  mode: 'create' | 'edit'
  term?: TermView | null
  year: Pick<YearView, 'startDate' | 'endDate'>
  suggestedNumber?: number
  saving?: boolean
  error?: string
}>()

const emit = defineEmits<{ submit: [payload: TermFormPayload] }>()
const open = defineModel<boolean>('open', { default: false })
const submitted = ref(false)
const fields = reactive({
  number: '',
  name: '',
  startDate: '',
  endDate: '',
})

const title = computed(() => (props.mode === 'create' ? 'Новый семестр' : 'Семестр'))
const yearBounds = computed(
  () => `${formatDate(props.year.startDate)} — ${formatDate(props.year.endDate)}`,
)

watch(
  [open, () => props.mode, () => props.term],
  ([isOpen, mode, term]) => {
    if (!isOpen) return
    submitted.value = false
    if (mode === 'create') {
      fields.number = String(props.suggestedNumber ?? 1)
      fields.name = ''
      fields.startDate = ''
      fields.endDate = ''
    } else if (term) {
      fields.number = String(term.number)
      fields.name = term.name
      fields.startDate = term.startDate
      fields.endDate = term.endDate
    }
  },
  { immediate: true },
)

const errors = computed(() => validateTermForm(fields, props.year))
const showErrors = computed(() => (submitted.value ? errors.value : {}))

function submit() {
  submitted.value = true
  if (Object.keys(errors.value).length || props.saving) return
  emit('submit', {
    number: Number(fields.number.trim()),
    name: fields.name.trim(),
    startDate: fields.startDate,
    endDate: fields.endDate,
  })
}
</script>

<template>
  <HkDialog v-model:open="open" :title="title" :description="'Границы года: ' + yearBounds">
    <form class="space-y-5" novalidate @submit.prevent="submit">
      <HkNote v-if="error" tone="danger" role="alert">
        <span class="hk-caption">{{ error }}</span>
      </HkNote>
      <div class="grid gap-5 sm:grid-cols-[7rem_minmax(0,1fr)]">
        <HkFormField label="Номер" :error="showErrors.number" required>
          <HkInput
            v-model="fields.number"
            name="number"
            inputmode="numeric"
            maxlength="5"
            :disabled="saving"
            :invalid="!!showErrors.number"
          />
        </HkFormField>
        <HkFormField label="Название" :error="showErrors.name" required>
          <HkInput
            v-model="fields.name"
            name="name"
            placeholder="Осенний семестр"
            maxlength="100"
            :disabled="saving"
            :invalid="!!showErrors.name"
          />
        </HkFormField>
      </div>
      <HkFormField label="Дата начала" :error="showErrors.startDate" required>
        <HkDatePicker
          v-model="fields.startDate"
          name="startDate"
          :min-date="year.startDate"
          :max-date="year.endDate"
          :disabled="saving"
          :invalid="!!showErrors.startDate"
        />
      </HkFormField>
      <HkFormField label="Дата окончания" :error="showErrors.endDate" required>
        <HkDatePicker
          v-model="fields.endDate"
          name="endDate"
          :min-date="year.startDate"
          :max-date="year.endDate"
          :disabled="saving"
          :invalid="!!showErrors.endDate"
        />
      </HkFormField>
      <HkNote v-if="showErrors.period" tone="danger" role="alert">
        <span class="hk-caption">{{ showErrors.period }}</span>
      </HkNote>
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
