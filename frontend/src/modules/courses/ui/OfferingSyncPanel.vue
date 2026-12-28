<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { RotateCcw } from 'lucide-vue-next'
import {
  useCoursesApi,
  type CourseView,
  type EnrollmentDiffItem,
  type EnrollmentSyncDto,
  type OfferingView,
} from '../api/coursesApi'
import { ApiError } from '@/shared/api'
import {
  courseErrorMessage,
  enrollmentSyncConflicts,
  syncConflictReasonLabel,
  type EnrollmentSyncConflict,
} from '../model/errors'
import { formatDateTime, personFullName } from '../model/format'
import {
  enrollmentStatusLabels,
  manualOverrideLabels,
  syncActionLabels,
  syncActionTones,
} from '../model/status'
import ConfirmDialog from './ConfirmDialog.vue'
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import { HkBadge } from '@/shared/ui/badge'
import { HkButton } from '@/shared/ui/button'
import { HkCheckbox } from '@/shared/ui/checkbox'
import { HkFormField } from '@/shared/ui/form-field'
import { HkInput } from '@/shared/ui/input'
import { HkNote } from '@/shared/ui/note'
import { HkLoadingRegion } from '@/shared/ui/loading-region'

const props = defineProps<{
  course: CourseView
  offering: OfferingView
  periodOpen: boolean
  notify: (message: string) => void
}>()

const api = useCoursesApi()
const queryClient = useQueryClient()

const canSync = computed(
  () =>
    props.periodOpen &&
    props.course.status !== 'ARCHIVED' &&
    (props.offering.status === 'DRAFT' || props.offering.status === 'ACTIVE'),
)
const blockedReason = computed(() => {
  if (!props.periodOpen)
    return 'Семестр или учебный год закрыт: синхронизация зачислений недоступна.'
  if (props.course.status === 'ARCHIVED')
    return 'Курс в архиве: синхронизация зачислений недоступна.'
  if (props.offering.status === 'ARCHIVED')
    return 'Офферинг в архиве: синхронизация зачислений недоступна.'
  if (props.offering.status === 'COMPLETED')
    return 'Офферинг завершён: синхронизация доступна только для черновика или активного офферинга.'
  return ''
})

const diffQuery = useQuery({
  queryKey: computed(() => ['courses', 'enrollment-diff', props.course.id, props.offering.id]),
  queryFn: () => api.enrollmentDiff(props.course.id, props.offering.id),
})
const diff = computed(() => diffQuery.data.value ?? null)
const items = computed<EnrollmentDiffItem[]>(() => diff.value?.items ?? [])
const loading = computed(
  () => diffQuery.isPending.value || (diffQuery.isError.value && diffQuery.isFetching.value),
)
const loadError = computed(() =>
  diffQuery.isError.value ? courseErrorMessage(diffQuery.error.value) : '',
)

function selectionKey(item: EnrollmentDiffItem): string {
  return `${item.student.id}:${item.proposedAction}`
}

const selectedKeys = ref<string[]>([])
const reason = ref('')
const inlineError = ref('')
const inlineConflicts = ref<readonly EnrollmentSyncConflict[]>([])
const dialogError = ref('')
const confirmOpen = ref(false)

const eligibleItems = computed(() => items.value.filter((item) => item.proposedAction !== 'NONE'))
const selectedItems = computed(() =>
  items.value.filter(
    (item) => item.proposedAction !== 'NONE' && selectedKeys.value.includes(selectionKey(item)),
  ),
)
const allSelected = computed(
  () => eligibleItems.value.length > 0 && selectedKeys.value.length === eligibleItems.value.length,
)
const someSelected = computed(() => selectedKeys.value.length > 0 && !allSelected.value)

watch(
  items,
  (list) => {
    const valid = new Set(
      list.filter((item) => item.proposedAction !== 'NONE').map((item) => selectionKey(item)),
    )
    const next = selectedKeys.value.filter((key) => valid.has(key))
    if (next.length !== selectedKeys.value.length) selectedKeys.value = next
  },
  { immediate: true },
)

watch(
  () => props.offering.id,
  () => {
    selectedKeys.value = []
    reason.value = ''
    inlineError.value = ''
    inlineConflicts.value = []
    dialogError.value = ''
    confirmOpen.value = false
  },
)

function setSelected(item: EnrollmentDiffItem, checked: boolean) {
  const key = selectionKey(item)
  if (checked) {
    if (!selectedKeys.value.includes(key)) selectedKeys.value = [...selectedKeys.value, key]
  } else {
    selectedKeys.value = selectedKeys.value.filter((itemKey) => itemKey !== key)
  }
  inlineError.value = ''
  inlineConflicts.value = []
  dialogError.value = ''
}

function selectAll() {
  selectedKeys.value = eligibleItems.value.map(selectionKey)
  inlineError.value = ''
  inlineConflicts.value = []
}
function clearSelection() {
  selectedKeys.value = []
  inlineError.value = ''
  inlineConflicts.value = []
}

function conflictStudentName(studentId: string): string {
  const item = items.value.find((entry) => entry.student.id === studentId)
  return item ? personFullName(item.student) : 'Студент'
}
function actionLabel(value: string | null): string {
  if (!value) return '—'
  return syncActionLabels[value as keyof typeof syncActionLabels] ?? value
}

const confirmDescription = computed(() => {
  const add = selectedItems.value.filter((item) => item.proposedAction === 'ADD').length
  const remove = selectedItems.value.filter((item) => item.proposedAction === 'REMOVE').length
  return `Будут применены изменения для ${selectedItems.value.length} студентов: добавления — ${add}, исключения — ${remove}. Операция выполняется одной транзакцией; при конфликте ничего не изменится.`
})

const syncMutation = useMutation({
  mutationFn: (body: EnrollmentSyncDto) =>
    api.enrollmentSync(props.course.id, props.offering.id, body),
})

async function refreshAll() {
  await queryClient.invalidateQueries({ queryKey: ['courses'] })
}

function openConfirm() {
  if (!selectedItems.value.length || !canSync.value) return
  dialogError.value = ''
  syncMutation.reset()
  confirmOpen.value = true
}

async function confirmSync() {
  if (!selectedItems.value.length) return
  dialogError.value = ''
  const body = {
    items: selectedItems.value.map((item) => ({
      studentId: item.student.id,
      action: item.proposedAction as 'ADD' | 'REMOVE',
    })),
    ...(reason.value.trim() ? { reason: reason.value.trim() } : {}),
    confirm: true,
  } as EnrollmentSyncDto
  try {
    const result = await syncMutation.mutateAsync(body)
    confirmOpen.value = false
    selectedKeys.value = []
    reason.value = ''
    inlineError.value = ''
    inlineConflicts.value = []
    await refreshAll()
    props.notify(`Синхронизация применена: ${result.applied}`)
  } catch (error) {
    const conflicts = enrollmentSyncConflicts(error)
    inlineConflicts.value = conflicts
    inlineError.value = courseErrorMessage(error)
    if (error instanceof ApiError && error.code === 'ENROLLMENT_SYNC_CONFLICT') {
      confirmOpen.value = false
      await diffQuery.refetch()
    } else {
      dialogError.value = courseErrorMessage(error)
    }
  }
}
</script>

<template>
  <section class="space-y-4">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h3 class="hk-section text-heading">Синхронизация зачислений</h3>
        <p class="hk-caption text-muted-ink">
          Предпросмотр изменений по активным группам и ручным решениям. Изменения применяются только
          после явного подтверждения.
        </p>
      </div>
      <HkButton
        type="button"
        variant="secondary"
        :loading="diffQuery.isFetching.value"
        @click="diffQuery.refetch()"
      >
        <template #leading><RotateCcw /></template>
        Обновить предпросмотр
      </HkButton>
    </div>

    <HkNote v-if="blockedReason" tone="note">{{ blockedReason }}</HkNote>

    <HkNote v-if="inlineError" tone="danger" role="alert" title="Конфликт синхронизации">
      <div class="space-y-2">
        <p class="hk-caption">{{ inlineError }}</p>
        <ul v-if="inlineConflicts.length" class="hk-caption list-disc space-y-1 pl-5">
          <li v-for="conflict in inlineConflicts" :key="conflict.studentId">
            {{ conflictStudentName(conflict.studentId) }}:
            {{ syncConflictReasonLabel(conflict.reason) }}
            (запрошено {{ actionLabel(conflict.requestedAction) }}, сейчас
            {{ actionLabel(conflict.proposedAction) }})
          </li>
        </ul>
        <div>
          <HkButton type="button" variant="secondary" size="sm" @click="diffQuery.refetch()">
            Обновить предпросмотр
          </HkButton>
        </div>
      </div>
    </HkNote>

    <HkLoadingRegion :pending="loading">
      <template #loading>
        <div
          class="border-line bg-surface rounded-panel grid min-h-40 place-items-center border p-6"
        >
          <HikmaLoader label="Считаем изменения…" />
        </div>
      </template>
      <div v-if="loadError" class="space-y-4">
        <HkNote tone="danger" role="alert" title="Не удалось рассчитать синхронизацию">
          <span class="hk-caption">{{ loadError }}</span>
        </HkNote>
        <HkButton type="button" variant="secondary" @click="diffQuery.refetch()">
          Повторить
        </HkButton>
      </div>
      <template v-else-if="diff">
        <div
          class="border-line bg-surface rounded-panel flex flex-wrap items-center gap-3 border p-4"
        >
          <HkBadge
            :label="'Добавить: ' + diff.summary.add"
            :tone="diff.summary.add ? 'success' : 'neutral'"
          />
          <HkBadge
            :label="'Исключить: ' + diff.summary.remove"
            :tone="diff.summary.remove ? 'danger' : 'neutral'"
          />
          <HkBadge :label="'Без изменений: ' + diff.summary.none" tone="neutral" />
          <span class="hk-caption text-muted-ink sm:ml-auto">
            Рассчитано {{ formatDateTime(diff.generatedAt) }}
          </span>
        </div>

        <div v-if="!eligibleItems.length">
          <HkNote tone="note" title="Расхождений нет">
            Зачисления соответствуют активным группам и ручным решениям.
          </HkNote>
        </div>
        <template v-else>
          <div class="flex flex-wrap items-center justify-between gap-3">
            <p class="hk-caption text-muted-ink">
              Выбрано {{ selectedItems.length }} из {{ eligibleItems.length }}
            </p>
            <div class="flex flex-wrap gap-2">
              <HkButton
                type="button"
                variant="ghost"
                size="sm"
                :disabled="!canSync || allSelected"
                @click="selectAll"
              >
                Выбрать все
              </HkButton>
              <HkButton
                type="button"
                variant="ghost"
                size="sm"
                :disabled="!someSelected && !allSelected"
                @click="clearSelection"
              >
                Снять выбор
              </HkButton>
            </div>
          </div>

          <ul class="border-line rounded-panel divide-line divide-y border">
            <li v-for="item in items" :key="item.student.id" class="p-4">
              <div class="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                <div class="min-w-0 space-y-2">
                  <HkCheckbox
                    v-if="item.proposedAction !== 'NONE'"
                    :label="personFullName(item.student)"
                    :model-value="selectedKeys.includes(selectionKey(item))"
                    :disabled="!canSync"
                    @update:model-value="setSelected(item, $event)"
                  />
                  <p v-else class="hk-table font-medium text-heading">
                    {{ personFullName(item.student) }}
                  </p>
                  <p class="hk-caption text-muted-ink">{{ item.student.email }}</p>
                  <div class="flex flex-wrap items-center gap-2">
                    <HkBadge
                      :label="syncActionLabels[item.proposedAction]"
                      :tone="syncActionTones[item.proposedAction]"
                    />
                    <HkBadge
                      v-if="item.currentStatus"
                      :label="'Сейчас: ' + enrollmentStatusLabels[item.currentStatus]"
                      tone="neutral"
                    />
                    <HkBadge
                      v-if="item.manualOverride"
                      :label="manualOverrideLabels[item.manualOverride]"
                      :tone="item.manualOverride === 'INCLUDE' ? 'info' : 'warning'"
                    />
                  </div>
                  <p v-if="item.grounds.length" class="hk-caption text-muted-ink">
                    Основания:
                    {{
                      item.grounds
                        .map((ground) => `${ground.groupCode} — ${ground.groupName}`)
                        .join('; ')
                    }}
                  </p>
                  <p v-if="item.reason" class="hk-caption text-muted-ink">
                    Причина: {{ item.reason }}
                  </p>
                </div>
              </div>
            </li>
          </ul>

          <HkFormField
            label="Комментарий к синхронизации"
            hint="Необязательно. Сохранится в истории изменений статусов."
          >
            <HkInput
              v-model="reason"
              name="syncReason"
              maxlength="500"
              :disabled="!canSync || syncMutation.isPending.value"
            />
          </HkFormField>

          <div class="flex flex-wrap items-center justify-end gap-3">
            <HkButton
              type="button"
              :disabled="!canSync || !selectedItems.length"
              :loading="syncMutation.isPending.value"
              @click="openConfirm"
            >
              Синхронизировать выбранные ({{ selectedItems.length }})
            </HkButton>
          </div>
        </template>
      </template>
    </HkLoadingRegion>

    <ConfirmDialog
      v-model:open="confirmOpen"
      title="Применить синхронизацию?"
      :description="confirmDescription"
      confirm-label="Синхронизировать"
      :loading="syncMutation.isPending.value"
      :error="dialogError"
      @confirm="confirmSync"
    >
      <ul class="hk-caption max-h-56 list-disc space-y-1 overflow-y-auto pl-5">
        <li v-for="item in selectedItems" :key="selectionKey(item)">
          {{ personFullName(item.student) }} — {{ syncActionLabels[item.proposedAction] }}
        </li>
      </ul>
    </ConfirmDialog>
  </section>
</template>
