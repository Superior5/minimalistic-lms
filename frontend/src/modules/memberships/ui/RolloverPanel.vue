<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { ArrowLeft } from 'lucide-vue-next'
import {
  useMembershipsApi,
  type GroupView,
  type RolloverCandidate,
  type RolloverResult,
  type StateView,
  type YearView,
} from '../api/membershipsApi'
import { nextAcademicYear, rolloverTargetChoices } from '../model/context'
import { membershipErrorMessage } from '../model/errors'
import { formatDateTime, studentFullName } from '../model/format'
import {
  blockingReasonLabel,
  candidateReasonLabel,
  eligibleMembershipIds,
  rolloverConflicts,
  toggleMembershipSelection,
} from '../model/rollover'
import ConfirmDialog from './ConfirmDialog.vue'
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import { HkBadge } from '@/shared/ui/badge'
import { HkButton } from '@/shared/ui/button'
import { HkCheckbox } from '@/shared/ui/checkbox'
import { HkFormField } from '@/shared/ui/form-field'
import { HkNote } from '@/shared/ui/note'
import { HkSelect } from '@/shared/ui/select'

const props = defineProps<{
  group: GroupView
  sourceState: StateView
  states: readonly StateView[]
  years: readonly YearView[]
  yearsLoading?: boolean
  yearsError?: string
  targetId: string | undefined
  notify: (message: string) => void
}>()

const emit = defineEmits<{
  back: []
  retryYears: []
  'update:targetId': [value: string | undefined]
}>()

const api = useMembershipsApi()
const queryClient = useQueryClient()

const nextYear = computed(() => nextAcademicYear(props.years, props.sourceState))
const targetChoices = computed(() => rolloverTargetChoices(nextYear.value, props.states))
const validTargetId = computed(() =>
  props.targetId && targetChoices.value.some((item) => item.value === props.targetId)
    ? props.targetId
    : '',
)

watch(
  [targetChoices, () => props.targetId, () => props.yearsLoading, () => props.yearsError],
  () => {
    if (targetChoices.value.length) {
      if (!validTargetId.value) emit('update:targetId', targetChoices.value[0]!.value)
    } else if (!props.yearsLoading && !props.yearsError && props.targetId) {
      emit('update:targetId', undefined)
    }
  },
  { immediate: true },
)

function setTarget(value: string | undefined) {
  emit('update:targetId', value || undefined)
}

const result = ref<RolloverResult | null>(null)
const executeError = ref('')
const conflictItems = ref<{ membershipId: string; reason: string; studentName: string }[]>([])
const selectedIds = ref<string[]>([])
const confirmOpen = ref(false)

watch(
  () => [props.group.id, props.sourceState.id],
  () => {
    result.value = null
    executeError.value = ''
    conflictItems.value = []
    selectedIds.value = []
  },
)

const previewQuery = useQuery({
  queryKey: computed(() => [
    'memberships',
    'rollover-preview',
    props.group.id,
    props.sourceState.id,
    validTargetId.value,
  ]),
  queryFn: () =>
    api.rolloverPreview(
      { groupId: props.group.id, groupYearId: props.sourceState.id },
      validTargetId.value,
    ),
  enabled: computed(() => !!validTargetId.value),
})
const preview = computed(() => previewQuery.data.value ?? null)
const previewLoading = computed(
  () =>
    !!validTargetId.value &&
    (previewQuery.isPending.value || (previewQuery.isError.value && previewQuery.isFetching.value)),
)
const previewError = computed(() =>
  previewQuery.isError.value ? membershipErrorMessage(previewQuery.error.value) : '',
)

watch(
  preview,
  (value) => {
    selectedIds.value = value ? eligibleMembershipIds(value.items) : []
  },
  { immediate: true },
)

const candidates = computed(() => preview.value?.items ?? [])
const blockingReasons = computed(() => preview.value?.blockingReasons ?? [])
const canExecute = computed(
  () => preview.value?.canExecute === true && blockingReasons.value.length === 0,
)

const executeMutation = useMutation({
  mutationFn: (membershipIds: string[]) =>
    api.executeRollover(
      { groupId: props.group.id, groupYearId: props.sourceState.id },
      {
        targetGroupAcademicYearId: validTargetId.value,
        membershipIds,
        confirm: true,
      },
    ),
})
const executing = computed(() => executeMutation.isPending.value)
const canSubmit = computed(
  () => canExecute.value && selectedIds.value.length > 0 && !executing.value,
)

function candidateLabel(candidate: RolloverCandidate): string {
  return candidate.student
    ? `${studentFullName(candidate.student)} · ${candidate.student.email}`
    : 'Недоступный студент'
}

function setSelected(membershipId: string, checked: boolean) {
  selectedIds.value = toggleMembershipSelection(selectedIds.value, membershipId, checked)
}

function studentWord(count: number): string {
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod10 === 1 && mod100 !== 11) return 'студента'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'студентов'
  return 'студентов'
}

const confirmDescription = computed(() => {
  const count = selectedIds.value.length
  const from = `${props.sourceState.academicYear.name} · ${props.sourceState.studyYear} курс`
  const to = preview.value
    ? `${preview.value.target.academicYear} · ${preview.value.target.studyYear} курс`
    : 'целевой годовой состав'
  return `Перевести ${count} ${studentWord(count)} из «${from}» в «${to}»? Исходные периоды станут «Завершено», новые активные периоды начнутся сейчас. Операция необратима, автоматической архивации нет.`
})

function openConfirm() {
  if (!canSubmit.value) return
  executeError.value = ''
  confirmOpen.value = true
}

async function confirmExecute() {
  if (!validTargetId.value || !selectedIds.value.length) return
  const previousItems = preview.value?.items ?? []
  try {
    const response = await executeMutation.mutateAsync([...selectedIds.value])
    result.value = response
    executeError.value = ''
    conflictItems.value = []
    confirmOpen.value = false
    selectedIds.value = []
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['memberships', 'roster'] }),
      queryClient.invalidateQueries({ queryKey: ['memberships', 'detail'] }),
      queryClient.invalidateQueries({ queryKey: ['memberships', 'rollover-preview'] }),
      queryClient.invalidateQueries({ queryKey: ['students'] }),
    ])
    props.notify(`Переведено студентов: ${response.transferredCount}`)
  } catch (error) {
    executeError.value = membershipErrorMessage(error)
    conflictItems.value = rolloverConflicts(error).map((conflict) => {
      const candidate = previousItems.find((item) => item.membershipId === conflict.membershipId)
      return {
        ...conflict,
        studentName: candidate?.student ? studentFullName(candidate.student) : 'Недоступный период',
      }
    })
    confirmOpen.value = false
    selectedIds.value = []
    await previewQuery.refetch().catch(() => undefined)
  }
}
</script>

<template>
  <section class="space-y-5" aria-labelledby="rollover-title">
    <div class="space-y-3">
      <HkButton type="button" variant="ghost" size="sm" @click="emit('back')">
        <template #leading><ArrowLeft /></template>
        К списку состава
      </HkButton>
      <div>
        <h2 id="rollover-title" class="hk-section text-heading">Перевод на следующий год</h2>
        <p class="hk-reading text-muted-ink mt-2 max-w-(--hk-reading-max)">
          Перенос открытых периодов из {{ group.code }} · {{ sourceState.academicYear.name }} ·
          {{ sourceState.studyYear }} курс в следующий зарегистрированный учебный год той же группы.
        </p>
      </div>
    </div>

    <HkNote v-if="result" tone="success" title="Перевод выполнен" role="status">
      <span class="hk-caption">
        Переведено студентов: {{ result.transferredCount }}. Время выполнения:
        {{ formatDateTime(result.completedAt) }}.
      </span>
    </HkNote>

    <HkNote v-if="executeError" tone="danger" role="alert" title="Перевод не выполнен">
      <div class="space-y-2">
        <p class="hk-caption">{{ executeError }}</p>
        <ul v-if="conflictItems.length" class="hk-caption list-disc space-y-1 pl-5">
          <li v-for="item in conflictItems" :key="item.membershipId">
            {{ item.studentName }} — {{ candidateReasonLabel(item.reason) }}
          </li>
        </ul>
        <p class="hk-caption">
          Предпросмотр обновлён. Проверьте выбор и повторите перевод при необходимости.
        </p>
      </div>
    </HkNote>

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
    <div v-else-if="yearsLoading" aria-busy="true">
      <HikmaLoader label="Загружаем учебные годы…" />
    </div>
    <HkNote v-else-if="!nextYear" tone="warning" title="Следующий учебный год не зарегистрирован">
      <span class="hk-caption">
        Зарегистрируйте следующий учебный год в календаре и добавьте годовой состав группы в разделе
        <RouterLink
          :to="{ name: 'space-teacher-groups' }"
          class="text-link underline underline-offset-4"
        >
          «Группы»
        </RouterLink>
        .
      </span>
    </HkNote>
    <HkNote
      v-else-if="nextYear.status === 'CLOSED'"
      tone="warning"
      title="Следующий учебный год закрыт"
    >
      <span class="hk-caption">
        Учебный год {{ nextYear.name }} закрыт, поэтому перевод в него невозможен.
      </span>
    </HkNote>
    <HkNote
      v-else-if="!targetChoices.length"
      tone="warning"
      title="Нет активного годового состава для следующего года"
    >
      <span class="hk-caption">
        Добавьте активный годовой состав группы для {{ nextYear.name }} в разделе
        <RouterLink
          :to="{ name: 'space-teacher-groups' }"
          class="text-link underline underline-offset-4"
        >
          «Группы»
        </RouterLink>
        .
      </span>
    </HkNote>

    <template v-if="nextYear && targetChoices.length">
      <HkFormField label="Целевой годовой состав" required>
        <HkSelect
          :model-value="validTargetId"
          :options="targetChoices"
          :disabled="executing"
          @update:model-value="setTarget"
        />
      </HkFormField>

      <HikmaLoader v-if="previewLoading" label="Загружаем предпросмотр перевода…" />
      <div v-else-if="previewError" class="space-y-3">
        <HkNote tone="danger" role="alert" title="Не удалось загрузить предпросмотр">
          <span class="hk-caption">{{ previewError }}</span>
        </HkNote>
        <HkButton type="button" variant="secondary" size="sm" @click="previewQuery.refetch()">
          Повторить
        </HkButton>
      </div>
      <template v-else-if="preview">
        <div class="grid gap-3 sm:grid-cols-2">
          <div class="border-line rounded-control border p-3">
            <p class="hk-caption text-muted-ink">Откуда</p>
            <p class="hk-table mt-1 font-medium text-heading">
              {{ preview.source.academicYear }} · {{ preview.source.studyYear }} курс
            </p>
          </div>
          <div class="border-line rounded-control border p-3">
            <p class="hk-caption text-muted-ink">Куда</p>
            <p class="hk-table mt-1 font-medium text-heading">
              {{ preview.target.academicYear }} · {{ preview.target.studyYear }} курс
            </p>
          </div>
        </div>

        <dl class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div class="border-line rounded-control border p-3">
            <dt class="hk-caption text-muted-ink">Открытых периодов</dt>
            <dd class="hk-section text-heading mt-1">
              {{ preview.summary.totalActiveMemberships }}
            </dd>
          </div>
          <div class="border-line rounded-control border p-3">
            <dt class="hk-caption text-muted-ink">Можно перевести</dt>
            <dd class="hk-section text-heading mt-1">{{ preview.summary.eligible }}</dd>
          </div>
          <div class="border-line rounded-control border p-3">
            <dt class="hk-caption text-muted-ink">Уже зачислены</dt>
            <dd class="hk-section text-heading mt-1">{{ preview.summary.alreadyEnrolled }}</dd>
          </div>
          <div class="border-line rounded-control border p-3">
            <dt class="hk-caption text-muted-ink">Аккаунты заблокированы</dt>
            <dd class="hk-section text-heading mt-1">{{ preview.summary.inactiveAccounts }}</dd>
          </div>
        </dl>

        <HkNote v-if="!canExecute" tone="warning" title="Перевод пока недоступен" role="status">
          <ul v-if="blockingReasons.length" class="hk-caption list-disc space-y-1 pl-5">
            <li v-for="reason in blockingReasons" :key="reason">
              {{ blockingReasonLabel(reason) }}
            </li>
          </ul>
          <p v-else class="hk-caption">
            Дождитесь закрытия исходного учебного года администратором.
          </p>
        </HkNote>

        <section aria-labelledby="rollover-candidates-title" class="space-y-3">
          <div class="flex flex-wrap items-baseline justify-between gap-2">
            <h3 id="rollover-candidates-title" class="hk-section text-heading">
              Открытые периоды ({{ candidates.length }})
            </h3>
            <p class="hk-caption text-muted-ink">
              Выбрано: {{ selectedIds.length }}. Предпросмотр не резервирует места.
            </p>
          </div>
          <p v-if="!candidates.length" class="hk-caption text-muted-ink">
            В исходном составе нет открытых периодов для перевода.
          </p>
          <ul v-else class="space-y-3">
            <li
              v-for="candidate in candidates"
              :key="candidate.membershipId"
              class="border-line rounded-control space-y-2 border p-3"
            >
              <HkCheckbox
                :model-value="selectedIds.includes(candidate.membershipId)"
                :label="candidateLabel(candidate)"
                :disabled="!canExecute || !candidate.eligible"
                @update:model-value="setSelected(candidate.membershipId, $event)"
              />
              <div v-if="!candidate.eligible" class="pl-8">
                <HkBadge :label="candidateReasonLabel(candidate.reason)" tone="warning" />
              </div>
            </li>
          </ul>
        </section>

        <div class="flex flex-wrap items-center justify-end gap-3">
          <p v-if="canExecute && !selectedIds.length" class="hk-caption text-muted-ink">
            Выберите хотя бы одного студента.
          </p>
          <HkButton type="button" :disabled="!canSubmit" @click="openConfirm">
            Перевести выбранных
          </HkButton>
        </div>
      </template>
    </template>

    <ConfirmDialog
      v-model:open="confirmOpen"
      title="Перевести студентов на следующий год?"
      :description="confirmDescription"
      confirm-label="Перевести"
      danger
      :loading="executing"
      :error="executeError"
      @confirm="confirmExecute"
    />
  </section>
</template>
