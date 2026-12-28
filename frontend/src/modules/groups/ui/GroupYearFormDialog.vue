<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import type { GroupView, StateView, YearView } from '../api/groupsApi'
import { yearStatusLabels } from '../model/status'
import { validateStateForm, type StateFormPayload } from '../model/validation'
import { HkButton } from '@/shared/ui/button'
import { HkDialog } from '@/shared/ui/dialog'
import { HkFormField } from '@/shared/ui/form-field'
import { HkInput } from '@/shared/ui/input'
import { HkNote } from '@/shared/ui/note'
import { HkSelect } from '@/shared/ui/select'

const props = defineProps<{
  mode: 'create' | 'edit'
  group: GroupView | null
  state?: StateView | null
  years: readonly YearView[]
  existingStates: readonly StateView[]
  saving?: boolean
  error?: string
}>()

const emit = defineEmits<{ submit: [payload: StateFormPayload] }>()
const open = defineModel<boolean>('open', { default: false })
const submitted = ref(false)
const fields = reactive({
  academicYearId: '',
  studyYear: '',
})

const title = computed(() =>
  props.mode === 'create' ? 'Добавить годовой состав' : 'Изменить курс',
)

watch(
  [open, () => props.mode, () => props.state],
  ([isOpen, mode, state]) => {
    if (!isOpen) return
    submitted.value = false
    if (mode === 'create') {
      fields.academicYearId = ''
      fields.studyYear = '1'
    } else if (state) {
      fields.academicYearId = state.academicYearId
      fields.studyYear = String(state.studyYear)
    }
  },
  { immediate: true },
)

const availableYears = computed(() => {
  if (props.mode !== 'create' || !props.group) return []
  const used = new Set(props.existingStates.map((state) => state.academicYearId))
  return props.years.filter(
    (year) =>
      year.status !== 'CLOSED' &&
      !used.has(year.id) &&
      Number(year.startDate.slice(0, 4)) >= props.group!.admissionYear,
  )
})
const yearOptions = computed(() =>
  availableYears.value.map((year) => ({
    value: year.id,
    label: `${year.name} — ${yearStatusLabels[year.status].toLowerCase()}`,
  })),
)
const yearHint = computed(() =>
  !availableYears.value.length
    ? 'Нет доступных незакрытых учебных годов.'
    : 'Доступны незакрытые учебные годы.',
)
const hint = computed(() =>
  props.mode === 'edit'
    ? 'Курс можно изменить, пока в составе нет записей студентов.'
    : 'Новый годовой состав не переводит студентов. Курс указывается вручную.',
)

const errors = computed(() => validateStateForm(fields, { create: props.mode === 'create' }))
const showErrors = computed(() => (submitted.value ? errors.value : {}))

function submit(event: SubmitEvent) {
  const form = event.currentTarget as HTMLFormElement
  submitted.value = true
  if (props.saving) return
  if (Object.keys(errors.value).length) {
    void nextTick(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
    return
  }
  const payload: StateFormPayload = { studyYear: Number(fields.studyYear.trim()) }
  if (props.mode === 'create') payload.academicYearId = fields.academicYearId
  emit('submit', payload)
}
</script>

<template>
  <HkDialog v-model:open="open" :title="title">
    <form class="space-y-5" novalidate @submit.prevent="submit">
      <HkNote v-if="error" tone="danger" role="alert">
        <span class="hk-caption">{{ error }}</span>
      </HkNote>
      <div v-if="group" class="space-y-1">
        <p class="hk-table font-medium text-heading">{{ group.code }} — {{ group.name }}</p>
        <p v-if="mode === 'edit' && state" class="hk-caption text-muted-ink">
          {{ state.academicYear.name }} · сейчас {{ state.studyYear }} курс
        </p>
      </div>
      <HkFormField
        v-if="mode === 'create'"
        label="Учебный год"
        :error="showErrors.academicYearId"
        :hint="yearHint"
        required
      >
        <HkSelect
          v-model="fields.academicYearId"
          :options="yearOptions"
          :disabled="saving"
          :invalid="!!showErrors.academicYearId"
        />
      </HkFormField>
      <HkFormField
        label="Курс"
        :error="showErrors.studyYear"
        :hint="mode === 'edit' ? hint : undefined"
        required
      >
        <HkInput
          v-model="fields.studyYear"
          name="studyYear"
          inputmode="numeric"
          maxlength="5"
          :disabled="saving"
          :invalid="!!showErrors.studyYear"
        />
      </HkFormField>
      <p v-if="mode === 'create'" class="hk-caption text-muted-ink">{{ hint }}</p>
      <div class="flex flex-wrap justify-end gap-3 pt-2">
        <HkButton type="button" variant="ghost" :disabled="saving" @click="open = false">
          Отмена
        </HkButton>
        <HkButton type="submit" :loading="saving">
          {{ mode === 'create' ? 'Добавить' : 'Сохранить' }}
        </HkButton>
      </div>
    </form>
  </HkDialog>
</template>
