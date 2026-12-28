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
import { ApiError } from '@/shared/api'
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import { HkBadge } from '@/shared/ui/badge'
import { HkButton } from '@/shared/ui/button'
import { HkCheckbox } from '@/shared/ui/checkbox'
import { HkNote } from '@/shared/ui/note'
import { HkLoadingRegion } from '@/shared/ui/loading-region'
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

const result = ref<RolloverResult | null>(null)
const executeError = ref('')
const conflictItems = ref<{ membershipId: string; reason: string; studentName: string }[]>([])
const selectedIds = ref<string[]>([])
const confirmOpen = ref(false)

watch([() => props.group.id, () => props.sourceState.id, validTargetId], () => {
  confirmOpen.value = false
  result.value = null
  executeError.value = ''
  conflictItems.value = []
  selectedIds.value = []
})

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

const limit = 500
const eligibleIds = computed(() => eligibleMembershipIds(preview.value?.items ?? []))
const selected = computed(() => new Set(selectedIds.value))
const chosen = computed(() =>
  candidates.value.filter((item) => selected.value.has(item.membershipId)),
)

watch(preview, (value) => {
  // A refreshed preview may remove people from a manual selection, never add them.
  confirmOpen.value = false
  const allowed = new Set(eligibleIds.value)
  selectedIds.value = value?.canExecute ? selectedIds.value.filter((id) => allowed.has(id)) : []
})

function selectAvailable() {
  selectedIds.value = eligibleIds.value.slice(0, limit)
}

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
  () =>
    canExecute.value &&
    validTargetId.value !== '' &&
    !previewQuery.isFetching.value &&
    !previewQuery.isError.value &&
    selectedIds.value.length > 0 &&
    selectedIds.value.length <= limit &&
    !executing.value,
)

function candidateLabel(candidate: RolloverCandidate): string {
  return candidate.student
    ? `${studentFullName(candidate.student)} · ${candidate.student.email}`
    : 'Недоступный студент'
}

function setSelected(membershipId: string, checked: boolean) {
  if (checked && selectedIds.value.length >= limit) return
  selectedIds.value = toggleMembershipSelection(selectedIds.value, membershipId, checked)
}

function studentWord(count: number): string {
  const mod10 = count % 10
  if (mod10 === 1 && count % 100 !== 11) return 'студента'
  return 'студентов'
}

const confirmDescription = computed(() => {
  const count = selectedIds.value.length
  const from = `${props.sourceState.academicYear.name} · ${props.sourceState.studyYear} курс`
  const to = preview.value
    ? `${preview.value.target.academicYear} · ${preview.value.target.studyYear} курс`
    : 'целевой годовой состав'
  return `Перевести ${count} ${studentWord(count)} из «${from}» в «${to}»? Группа ${props.group.code}. Обучение в прежнем составе завершится, в новом начнётся сразу. Отменить перевод нельзя.`
})

function openConfirm() {
  if (!canSubmit.value) return
  executeError.value = ''
  confirmOpen.value = true
}

async function confirmExecute() {
  if (!confirmOpen.value || !canSubmit.value) return
  result.value = null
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
    const uncertain =
      error instanceof ApiError && (error.reason === 'network' || (error.statusCode ?? 0) >= 500)
    executeError.value = uncertain
      ? 'Нет подтверждения от сервера. Сверьте оба состава перед повтором.'
      : membershipErrorMessage(error)
    if (uncertain) selectedIds.value = []
    conflictItems.value = rolloverConflicts(error).map((conflict) => {
      const candidate = previousItems.find((item) => item.membershipId === conflict.membershipId)
      return {
        ...conflict,
        studentName: candidate?.student ? studentFullName(candidate.student) : 'Недоступный период',
      }
    })
    confirmOpen.value = false
    await previewQuery.refetch()
  }
}
</script>

<template>
  <section class="space-y-4" aria-labelledby="rollover-title">
    <div class="space-y-3">
      <HkButton type="button" variant="ghost" size="sm" @click="emit('back')">
        <template #leading><ArrowLeft /></template>
        К составу группы
      </HkButton>
      <div>
        <h2 id="rollover-title" class="hk-section text-heading">Перевод на следующий год</h2>
        <p class="hk-ui text-muted-ink mt-2">
          {{ group.code }} · {{ sourceState.academicYear.name }} · {{ sourceState.studyYear }} курс
          <strong v-if="validTargetId" class="text-heading inline-block">
            → {{ targetChoices.find((option) => option.value === validTargetId)?.label }}</strong
          >
        </p>
      </div>
    </div>

    <HkNote v-if="result" tone="success" title="Перевод выполнен" role="status">
      <span class="hk-caption">
        Переведено студентов: {{ result.transferredCount }}. Время выполнения:
        {{ formatDateTime(result.completedAt) }}.
      </span>
    </HkNote>

    <HkNote v-if="executeError" tone="danger" role="alert" title="Проверьте перевод">
      <div class="space-y-2">
        <p class="hk-caption">{{ executeError }}</p>
        <ul v-if="conflictItems.length" class="hk-caption list-disc space-y-1 pl-5">
          <li v-for="item in conflictItems" :key="item.membershipId">
            {{ item.studentName }} — {{ candidateReasonLabel(item.reason) }}
          </li>
        </ul>
      </div>
    </HkNote>

    <HkLoadingRegion :pending="!!yearsLoading || previewLoading" class="space-y-4">
      <template #loading>
        <HikmaLoader
          :label="yearsLoading ? 'Загружаем учебные годы…' : 'Загружаем предпросмотр перевода…'"
        />
      </template>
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
      <HkNote v-else-if="!nextYear" tone="warning" title="Следующий учебный год не зарегистрирован">
        <span class="hk-caption">
          Попросите администратора добавить следующий учебный год в календарь.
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
          Добавьте состав на {{ nextYear.name }} в разделе
          <RouterLink
            :to="{ name: 'space-teacher-groups', query: { group: group.id } }"
            class="text-link underline underline-offset-4"
          >
            «Группы»
          </RouterLink>
          .
        </span>
      </HkNote>

      <template v-if="nextYear && targetChoices.length">
        <HkSelect
          v-if="targetChoices.length > 1"
          aria-label="Куда переводим"
          :model-value="validTargetId"
          :options="targetChoices"
          :disabled="executing"
          @update:model-value="emit('update:targetId', $event)"
        />
        <div v-if="previewError" class="space-y-3">
          <HkNote tone="danger" role="alert" title="Не удалось загрузить предпросмотр">
            <span class="hk-caption">{{ previewError }}</span>
          </HkNote>
          <HkButton type="button" variant="secondary" size="sm" @click="previewQuery.refetch()">
            Повторить
          </HkButton>
        </div>
        <template v-else-if="preview">
          <p class="hk-ui text-muted-ink">
            Подходят для перевода {{ preview.summary.eligible }} из
            {{ preview.summary.totalActiveMemberships }}.
            <span v-if="preview.summary.alreadyEnrolled">
              Уже зачислены — {{ preview.summary.alreadyEnrolled }}.</span
            >
            <span v-if="preview.summary.inactiveAccounts">
              Заблокированы — {{ preview.summary.inactiveAccounts }}.</span
            >
          </p>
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
                Студенты ({{ candidates.length }})
              </h3>
              <div v-if="canExecute && eligibleIds.length" class="flex flex-wrap gap-2">
                <HkButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  :disabled="executing"
                  @click="selectAvailable"
                >
                  {{ eligibleIds.length > limit ? 'Выбрать первые 500' : 'Выбрать доступных' }}
                </HkButton>
                <HkButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  :disabled="executing || !selectedIds.length"
                  @click="selectedIds = []"
                  >Снять выбор</HkButton
                >
              </div>
            </div>
            <p v-if="eligibleIds.length > limit" class="hk-caption text-muted-ink">
              За один раз можно перевести до 500 студентов. Подтвердите каждую часть списка
              отдельно.
            </p>
            <p v-if="!candidates.length" class="hk-caption text-muted-ink">
              В исходном составе нет открытых периодов для перевода.
            </p>
            <ul v-else class="space-y-3">
              <li
                v-for="candidate in candidates"
                :key="candidate.membershipId"
                class="border-line border-b py-2 [overflow-wrap:anywhere]"
              >
                <HkCheckbox
                  :model-value="selected.has(candidate.membershipId)"
                  :label="candidateLabel(candidate)"
                  :disabled="
                    !canExecute ||
                    !candidate.eligible ||
                    executing ||
                    (selectedIds.length >= limit && !selected.has(candidate.membershipId))
                  "
                  @update:model-value="setSelected(candidate.membershipId, $event)"
                />
                <div v-if="!candidate.eligible" class="pl-8">
                  <HkBadge :label="candidateReasonLabel(candidate.reason)" tone="warning" />
                </div>
              </li>
            </ul>
          </section>

          <div
            class="bg-page border-line sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t py-3"
          >
            <p class="hk-label text-heading" role="status">Выбрано: {{ selectedIds.length }}.</p>
            <HkButton type="button" :disabled="!canSubmit" @click="openConfirm">
              Перевести выбранных
            </HkButton>
          </div>
        </template>
      </template>
    </HkLoadingRegion>
    <ConfirmDialog
      v-model:open="confirmOpen"
      title="Перевести студентов на следующий год?"
      :description="confirmDescription"
      confirm-label="Перевести"
      danger
      :loading="executing"
      :error="executeError"
      @confirm="confirmExecute"
    >
      <ul
        class="border-line hk-table max-h-56 divide-y divide-line overflow-auto border-y [overflow-wrap:anywhere]"
        tabindex="0"
        aria-label="Выбранные студенты"
      >
        <li v-for="candidate in chosen" :key="candidate.membershipId" class="py-2">
          {{ candidateLabel(candidate) }}
        </li>
      </ul>
    </ConfirmDialog>
  </section>
</template>
