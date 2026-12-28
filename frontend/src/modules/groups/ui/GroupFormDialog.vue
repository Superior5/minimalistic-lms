<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import type { GroupView, YearView } from '../api/groupsApi'
import { yearStatusLabels } from '../model/status'
import { validateGroupForm, type GroupFormPayload } from '../model/validation'
import { HkButton } from '@/shared/ui/button'
import { HkDialog } from '@/shared/ui/dialog'
import { HkFormField } from '@/shared/ui/form-field'
import { HkInput } from '@/shared/ui/input'
import { HkNote } from '@/shared/ui/note'
import { HkSelect } from '@/shared/ui/select'
import { HkTextarea } from '@/shared/ui/textarea'

const props = defineProps<{
  mode: 'create' | 'edit'
  group?: GroupView | null
  years: readonly YearView[]
  yearsLoading?: boolean
  yearsError?: string
  saving?: boolean
  error?: string
}>()

const emit = defineEmits<{
  submit: [payload: GroupFormPayload]
  retryYears: []
}>()

const open = defineModel<boolean>('open', { default: false })
const submitted = ref(false)
const fields = reactive({
  code: '',
  name: '',
  description: '',
  admissionYear: '',
  academicYearId: '',
  studyYear: '1',
})

const title = computed(() => (props.mode === 'create' ? 'Новая группа' : 'Редактировать группу'))

watch(
  [open, () => props.mode, () => props.group],
  ([isOpen, mode, group]) => {
    if (!isOpen) return
    submitted.value = false
    if (mode === 'create') {
      fields.code = ''
      fields.name = ''
      fields.description = ''
      fields.admissionYear = ''
      fields.academicYearId = ''
      fields.studyYear = '1'
    } else if (group) {
      fields.code = group.code
      fields.name = group.name
      fields.description = group.description ?? ''
      fields.admissionYear = String(group.admissionYear)
      fields.academicYearId = ''
      fields.studyYear = ''
    }
  },
  { immediate: true },
)

const admissionNumber = computed(() => {
  const value = fields.admissionYear.trim()
  if (!/^\d+$/.test(value)) return undefined
  const number = Number(value)
  return number >= 1900 && number <= 2200 ? number : undefined
})

const availableYears = computed(() =>
  props.years.filter(
    (year) =>
      year.status !== 'CLOSED' &&
      (admissionNumber.value === undefined ||
        Number(year.startDate.slice(0, 4)) >= admissionNumber.value),
  ),
)
const yearOptions = computed(() =>
  availableYears.value.map((year) => ({
    value: year.id,
    label: `${year.name} — ${yearStatusLabels[year.status].toLowerCase()}`,
  })),
)

watch(
  () => availableYears.value.map((year) => year.id).join(','),
  () => {
    if (props.mode !== 'create' || !fields.academicYearId) return
    if (!availableYears.value.some((year) => year.id === fields.academicYearId)) {
      fields.academicYearId = ''
    }
  },
)

const errors = computed(() => validateGroupForm(fields, { create: props.mode === 'create' }))
const showErrors = computed(() => (submitted.value ? errors.value : {}))

function submit(event: SubmitEvent) {
  const form = event.currentTarget as HTMLFormElement
  submitted.value = true
  if (props.saving) return
  if (Object.keys(errors.value).length) {
    void nextTick(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
    return
  }
  const payload: GroupFormPayload = {
    code: fields.code.trim(),
    name: fields.name.trim(),
    description: fields.description.trim() || null,
    admissionYear: Number(fields.admissionYear.trim()),
  }
  if (props.mode === 'create') {
    payload.academicYearId = fields.academicYearId
    payload.studyYear = Number(fields.studyYear.trim())
  }
  emit('submit', payload)
}
</script>

<template>
  <HkDialog v-model:open="open" :title="title">
    <form class="space-y-4" novalidate @submit.prevent="submit">
      <HkNote v-if="error" tone="danger" role="alert">
        <span class="hk-caption">{{ error }}</span>
      </HkNote>
      <h3 v-if="mode === 'create'" class="hk-label text-heading">Данные группы</h3>
      <div class="grid gap-5 sm:grid-cols-[8rem_minmax(0,1fr)]">
        <HkFormField
          label="Код"
          :error="showErrors.code"
          hint="Код сохраняется заглавными буквами."
          required
        >
          <HkInput
            v-model="fields.code"
            name="code"
            placeholder="ИВТ-24-1"
            maxlength="50"
            :disabled="saving"
            :invalid="!!showErrors.code"
          />
        </HkFormField>
        <HkFormField label="Название" :error="showErrors.name" required>
          <HkInput
            v-model="fields.name"
            name="name"
            maxlength="255"
            :disabled="saving"
            :invalid="!!showErrors.name"
          />
        </HkFormField>
      </div>
      <HkFormField label="Описание" :error="showErrors.description">
        <HkTextarea
          v-model="fields.description"
          name="description"
          :rows="3"
          maxlength="5000"
          :disabled="saving"
          :invalid="!!showErrors.description"
        />
      </HkFormField>
      <HkFormField
        label="Год поступления"
        :error="showErrors.admissionYear"
        hint="Не позже начала учебных годов группы."
        required
      >
        <HkInput
          v-model="fields.admissionYear"
          name="admissionYear"
          inputmode="numeric"
          maxlength="4"
          placeholder="2024"
          :disabled="saving"
          :invalid="!!showErrors.admissionYear"
        />
      </HkFormField>

      <template v-if="mode === 'create'">
        <h3 class="hk-label text-heading border-line border-t pt-4">Первый учебный год</h3>
        <HkNote v-if="yearsError" tone="danger" role="alert">
          <div class="space-y-2">
            <span class="hk-caption">{{ yearsError }}</span>
            <div>
              <HkButton type="button" variant="secondary" size="sm" @click="emit('retryYears')">
                Повторить
              </HkButton>
            </div>
          </div>
        </HkNote>
        <div class="grid gap-5 sm:grid-cols-[minmax(0,1fr)_7rem]">
          <HkFormField
            label="Учебный год первого состава"
            :error="showErrors.academicYearId"
            :hint="
              yearsLoading
                ? 'Загружаем учебные годы…'
                : !yearsError && !availableYears.length
                  ? 'Нет доступных незакрытых учебных годов.'
                  : 'Доступны незакрытые учебные годы.'
            "
            required
          >
            <HkSelect
              v-model="fields.academicYearId"
              :options="yearOptions"
              :disabled="saving || yearsLoading"
              :invalid="!!showErrors.academicYearId"
            />
          </HkFormField>
          <HkFormField label="Курс" :error="showErrors.studyYear" required>
            <HkInput
              v-model="fields.studyYear"
              name="studyYear"
              inputmode="numeric"
              maxlength="5"
              :disabled="saving"
              :invalid="!!showErrors.studyYear"
            />
          </HkFormField>
        </div>
        <p class="hk-caption text-muted-ink">
          Укажите курс вручную. После создания группы можно будет зачислить студентов.
        </p>
      </template>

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
