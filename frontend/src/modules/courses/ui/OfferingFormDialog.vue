<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import type { OfferingView } from '../api/coursesApi'
import { assessmentTypeLabels, assessmentTypes, type AssessmentType } from '../model/status'
import {
  offeringFormPayload,
  validateOfferingForm,
  type OfferingFormPayload,
} from '../model/validation'
import { HkButton } from '@/shared/ui/button'
import { HkCheckbox } from '@/shared/ui/checkbox'
import { HkDialog } from '@/shared/ui/dialog'
import { HkFormField } from '@/shared/ui/form-field'
import { HkInput } from '@/shared/ui/input'
import { HkNote } from '@/shared/ui/note'
import { HkSelect } from '@/shared/ui/select'

export interface OfferingTermOption {
  value: string
  label: string
}

const props = defineProps<{
  mode: 'create' | 'edit'
  offering?: OfferingView | null
  terms: readonly OfferingTermOption[]
  termsLoading?: boolean
  termsError?: string
  saving?: boolean
  error?: string
}>()

const emit = defineEmits<{
  submit: [payload: OfferingFormPayload]
  retryTerms: []
}>()

const open = defineModel<boolean>('open', { default: false })
const submitted = ref(false)
const fields = reactive({
  academicTermId: '',
  title: '',
  code: '',
  academicHours: '',
  credits: '',
  assessmentTypes: [] as AssessmentType[],
})

const title = computed(() =>
  props.mode === 'create' ? 'Новый офферинг' : 'Редактировать офферинг',
)

watch(
  [open, () => props.mode, () => props.offering],
  ([isOpen, mode, offering]) => {
    if (!isOpen) return
    submitted.value = false
    if (mode === 'create') {
      fields.academicTermId = ''
      fields.title = ''
      fields.code = ''
      fields.academicHours = ''
      fields.credits = ''
      fields.assessmentTypes = []
    } else if (offering) {
      fields.academicTermId = offering.academicTermId
      fields.title = offering.title ?? ''
      fields.code = offering.code ?? ''
      fields.academicHours = offering.academicHours?.toString() ?? ''
      fields.credits = offering.credits?.toString() ?? ''
      fields.assessmentTypes = [...offering.assessmentTypes]
    }
  },
  { immediate: true },
)

const errors = computed(() => validateOfferingForm(fields, { create: props.mode === 'create' }))
const showErrors = computed(() => (submitted.value ? errors.value : {}))

function setAssessmentType(type: AssessmentType, checked: boolean) {
  if (checked) {
    if (!fields.assessmentTypes.includes(type)) fields.assessmentTypes.push(type)
  } else {
    fields.assessmentTypes = fields.assessmentTypes.filter((item) => item !== type)
  }
}

function submit(event: SubmitEvent) {
  const form = event.currentTarget as HTMLFormElement
  submitted.value = true
  if (props.saving) return
  if (Object.keys(errors.value).length) {
    void nextTick(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
    return
  }
  emit('submit', offeringFormPayload(fields, { create: props.mode === 'create' }))
}
</script>

<template>
  <HkDialog v-model:open="open" :title="title">
    <form id="offering-form" class="space-y-4" novalidate @submit.prevent="submit">
      <HkNote v-if="error" tone="danger" role="alert">
        <span class="hk-caption">{{ error }}</span>
      </HkNote>

      <HkNote v-if="termsError" tone="danger" role="alert">
        <div class="space-y-2">
          <span class="hk-caption">{{ termsError }}</span>
          <div>
            <HkButton type="button" variant="secondary" size="sm" @click="emit('retryTerms')">
              Повторить
            </HkButton>
          </div>
        </div>
      </HkNote>
      <HkFormField
        v-if="mode === 'create'"
        label="Семестр"
        :error="showErrors.academicTermId"
        :hint="
          termsLoading
            ? 'Загружаем семестры…'
            : !termsError && !terms.length
              ? 'Нет открытых семестров в незакрытых учебных годах.'
              : 'Доступны семестры из незакрытых учебных годов.'
        "
        required
      >
        <HkSelect
          v-model="fields.academicTermId"
          :options="terms"
          :disabled="saving || termsLoading || !terms.length"
          :invalid="!!showErrors.academicTermId"
          placeholder="Выберите семестр"
        />
      </HkFormField>
      <p v-else class="hk-caption text-muted-ink border-line border-l-2 pl-3">
        Семестр офферинга изменить нельзя. Текущий семестр: семестр
        {{ offering?.academicTerm.number }} · {{ offering?.academicTerm.name }}.
      </p>

      <div class="grid gap-5 sm:grid-cols-[minmax(0,1fr)_9rem]">
        <HkFormField label="Название потока" :error="showErrors.title" hint="Необязательно.">
          <HkInput
            v-model="fields.title"
            name="title"
            maxlength="255"
            :disabled="saving"
            :invalid="!!showErrors.title"
          />
        </HkFormField>
        <HkFormField
          label="Код потока"
          :error="showErrors.code"
          hint="Необязательно, сохраняется заглавными."
        >
          <HkInput
            v-model="fields.code"
            name="code"
            maxlength="50"
            placeholder="ALG-1"
            :disabled="saving"
            :invalid="!!showErrors.code"
          />
        </HkFormField>
      </div>

      <div class="grid gap-5 sm:grid-cols-2">
        <HkFormField
          label="Академические часы"
          :error="showErrors.academicHours"
          hint="Необязательно, от 1 до 5000."
        >
          <HkInput
            v-model="fields.academicHours"
            name="academicHours"
            inputmode="numeric"
            maxlength="4"
            :disabled="saving"
            :invalid="!!showErrors.academicHours"
          />
        </HkFormField>
        <HkFormField
          label="Кредиты"
          :error="showErrors.credits"
          hint="Необязательно, от 0,01 до 100."
        >
          <HkInput
            v-model="fields.credits"
            name="credits"
            inputmode="decimal"
            :disabled="saving"
            :invalid="!!showErrors.credits"
          />
        </HkFormField>
      </div>

      <fieldset class="space-y-3">
        <legend class="hk-label text-heading">Формы аттестации</legend>
        <div class="grid gap-2 sm:grid-cols-2">
          <HkCheckbox
            v-for="type in assessmentTypes"
            :key="type"
            :label="assessmentTypeLabels[type]"
            :model-value="fields.assessmentTypes.includes(type)"
            :disabled="saving"
            :name="'assessment-' + type"
            @update:model-value="setAssessmentType(type, $event)"
          />
        </div>
      </fieldset>
    </form>
    <template #actions>
      <HkButton type="button" variant="ghost" :disabled="saving" @click="open = false">
        Отмена
      </HkButton>
      <HkButton type="submit" form="offering-form" :loading="saving">
        {{ mode === 'create' ? 'Создать офферинг' : 'Сохранить изменения' }}
      </HkButton>
    </template>
  </HkDialog>
</template>
