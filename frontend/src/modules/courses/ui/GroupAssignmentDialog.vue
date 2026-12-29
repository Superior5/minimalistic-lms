<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { useCoursesApi, type CourseView, type OfferingView } from '../api/coursesApi'
import { courseErrorMessage } from '../model/errors'
import { HkButton } from '@/shared/ui/button'
import { HkDialog } from '@/shared/ui/dialog'
import { HkFormField } from '@/shared/ui/form-field'
import { HkNote } from '@/shared/ui/note'
import { HkSelect } from '@/shared/ui/select'

const props = defineProps<{
  course: CourseView
  offering: OfferingView
  assignedGroupYearIds?: readonly string[]
  saving?: boolean
  error?: string
}>()

const emit = defineEmits<{ submit: [groupAcademicYearId: string] }>()
const open = defineModel<boolean>('open', { default: false })
const api = useCoursesApi()
const selected = ref('')
const submitted = ref(false)

watch(open, (isOpen) => {
  if (!isOpen) return
  submitted.value = false
  selected.value = ''
})

const optionsQuery = useQuery({
  queryKey: computed(() => [
    'courses',
    'group-assignment-options',
    props.offering.academicTerm.academicYearId,
  ]),
  queryFn: async () => {
    const groups = await api.activeOwnedGroups()
    const entries = await Promise.all(
      groups.map(async (group) => ({ group, states: await api.groupStates(group.id) })),
    )
    return entries.flatMap(({ group, states }) =>
      states
        .filter(
          (state) =>
            state.status === 'ACTIVE' &&
            state.academicYearId === props.offering.academicTerm.academicYearId,
        )
        .map((state) => ({ group, state })),
    )
  },
  enabled: computed(() => open.value),
})

const options = computed(() =>
  (optionsQuery.data.value ?? [])
    .filter((entry) => !props.assignedGroupYearIds?.includes(entry.state.id))
    .sort((left, right) =>
      `${left.group.code} ${left.group.name}`.localeCompare(
        `${right.group.code} ${right.group.name}`,
        'ru',
      ),
    )
    .map((entry) => ({
      value: entry.state.id,
      label: `${entry.group.code} — ${entry.group.name} · ${entry.state.studyYear} курс`,
    })),
)
const loading = computed(
  () =>
    optionsQuery.isPending.value || (optionsQuery.isError.value && optionsQuery.isFetching.value),
)
const loadError = computed(() =>
  optionsQuery.isError.value ? courseErrorMessage(optionsQuery.error.value) : '',
)
const selectionError = computed(() => (submitted.value && !selected.value ? 'Выберите группу' : ''))

function submit(event: SubmitEvent) {
  event.preventDefault()
  submitted.value = true
  if (props.saving || selectionError.value) return
  emit('submit', selected.value)
}
</script>

<template>
  <HkDialog v-model:open="open" title="Назначить группу">
    <form id="group-assignment-form" class="space-y-4" novalidate @submit.prevent="submit">
      <HkNote v-if="error" tone="danger" role="alert">
        <span class="hk-caption">{{ error }}</span>
      </HkNote>
      <p class="hk-caption text-muted-ink border-line border-l-2 pl-3">
        На офферинг назначаются группы своей рабочей области в том же учебном году. Активные
        студенты выбранной группы будут автоматически зачислены; ручные исключения сохранятся.
      </p>
      <HkNote v-if="loadError" tone="danger" role="alert">
        <div class="space-y-2">
          <span class="hk-caption">{{ loadError }}</span>
          <div>
            <HkButton type="button" variant="secondary" size="sm" @click="optionsQuery.refetch()">
              Повторить
            </HkButton>
          </div>
        </div>
      </HkNote>
      <HkFormField
        label="Группа"
        :error="selectionError"
        :hint="
          loading
            ? 'Загружаем ваши группы и их учебные годы…'
            : !loadError && !options.length
              ? 'Нет доступных активных групп в учебном году офферинга.'
              : 'Показаны активные группы с активным составом в нужном учебном году.'
        "
        required
      >
        <HkSelect
          v-model="selected"
          :options="options"
          :disabled="saving || loading || !options.length"
          :invalid="!!selectionError"
          placeholder="Выберите группу"
        />
      </HkFormField>
    </form>
    <template #actions>
      <HkButton type="button" variant="ghost" :disabled="saving" @click="open = false">
        Отмена
      </HkButton>
      <HkButton type="submit" form="group-assignment-form" :loading="saving">
        Назначить группу
      </HkButton>
    </template>
  </HkDialog>
</template>
