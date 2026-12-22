<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import type { TermView, YearView } from '../api/academicApi'
import { formatDate } from '../model/dates'
import { days, shiftDay } from '../model/timeline'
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
  terms: readonly TermView[]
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
      const end = props.terms.reduce(
        (last, item) => (item.endDate > last ? item.endDate : last),
        '',
      )
      fields.startDate = !end
        ? props.year.startDate
        : days(end, props.year.endDate) >= 2
          ? shiftDay(end, 1)
          : ''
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

const errors = computed(() => {
  const result = validateTermForm(fields, props.year)
  if (!result.startDate && !result.endDate && !result.period) {
    const conflict = props.terms.find(
      (t) =>
        t.id !== props.term?.id && fields.startDate <= t.endDate && fields.endDate >= t.startDate,
    )
    if (conflict)
      result.period =
        'Даты пересекаются с семестром «' +
        conflict.name +
        '» (' +
        formatDate(conflict.startDate) +
        ' — ' +
        formatDate(conflict.endDate) +
        ').'
  }
  return result
})
const duration = computed(() =>
  fields.startDate && fields.endDate && fields.endDate > fields.startDate
    ? days(fields.startDate, fields.endDate) + 1
    : 0,
)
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
            :placeholder="
              fields.startDate
                ? (Number(fields.startDate.slice(5, 7)) >= 8 ? 'Осенний' : 'Весенний') +
                  ' семестр ' +
                  fields.startDate.slice(0, 4)
                : 'Название семестра'
            "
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
      <HkNote v-if="errors.period" tone="danger" role="alert">
        <span class="hk-caption">{{ errors.period }}</span>
      </HkNote>
      <p v-else-if="duration" class="hk-caption text-muted-ink" role="status">
        Продолжительность в днях — {{ duration }}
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
