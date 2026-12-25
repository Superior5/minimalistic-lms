<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { ArrowRight, RotateCcw, UserPlus } from 'lucide-vue-next'
import {
  useMembershipsApi,
  type CloseStatus,
  type EnrollmentRequest,
  type MembershipDetail,
  type MembershipView,
  type TransferMembershipDto,
} from '../api/membershipsApi'
import {
  canManageMemberships,
  defaultStateForEntry,
  groupChoiceLabel,
  resolveMembershipContext,
  stateChoiceLabel,
  transferTargetChoices,
} from '../model/context'
import { membershipErrorMessage } from '../model/errors'
import { studentFullName } from '../model/format'
import {
  membershipQuery,
  MEMBERSHIPS_PAGE_SIZE,
  parseMembershipQuery,
  rosterQuery as buildRosterQuery,
  type MembershipFilters,
} from '../model/query'
import {
  groupStatusLabels,
  groupStatusTones,
  membershipStatusLabels,
  membershipStatuses,
  stateStatusLabels,
  stateStatusTones,
  yearStatusLabels,
  yearStatusTones,
} from '../model/status'
import CloseMembershipDialog from './CloseMembershipDialog.vue'
import ConfirmDialog from './ConfirmDialog.vue'
import EnrollmentDialog from './EnrollmentDialog.vue'
import MembershipDetailDialog from './MembershipDetailDialog.vue'
import MembershipListSkeleton from './MembershipListSkeleton.vue'
import MembershipRosterTable from './MembershipRosterTable.vue'
import RolloverPanel from './RolloverPanel.vue'
import TemporaryPasswordDialog from './TemporaryPasswordDialog.vue'
import TransferMembershipDialog from './TransferMembershipDialog.vue'
import HikmaEmptyState from '@/shared/brand/HikmaEmptyState.vue'
import HikmaLoader from '@/shared/brand/HikmaLoader.vue'
import HikmaOrnament from '@/shared/brand/HikmaOrnament.vue'
import { HkBadge } from '@/shared/ui/badge'
import { HkButton } from '@/shared/ui/button'
import { HkFormField } from '@/shared/ui/form-field'
import { HkInput } from '@/shared/ui/input'
import { HkNote } from '@/shared/ui/note'
import { HkSelect } from '@/shared/ui/select'
import { HkSkeleton } from '@/shared/ui/skeleton'

const props = defineProps<{
  notify: (message: string) => void
}>()

interface ActionTarget {
  membershipId: string
  groupId: string
  groupYearId: string
  student: {
    firstName: string
    lastName: string
    middleName: string | null
    email: string
  }
}

const route = useRoute()
const router = useRouter()
const api = useMembershipsApi()
const queryClient = useQueryClient()

const filters = computed(() => parseMembershipQuery(route.query))

function applyFilters(next: Partial<MembershipFilters>) {
  void router.replace({ query: membershipQuery({ ...filters.value, ...next }) })
}

const contextQuery = useQuery({
  queryKey: ['memberships', 'context'],
  queryFn: async () => {
    const groups = await api.ownedGroups()
    return Promise.all(
      groups.map(async (group) => ({ group, states: await api.groupStates(group.id) })),
    )
  },
})
const contextEntries = computed(() => contextQuery.data.value ?? [])
const context = computed(() =>
  resolveMembershipContext(filters.value.groupId, filters.value.stateId, contextEntries.value),
)
const contextLoading = computed(
  () =>
    contextQuery.isPending.value || (contextQuery.isError.value && contextQuery.isFetching.value),
)
const contextError = computed(() =>
  contextQuery.isError.value ? membershipErrorMessage(contextQuery.error.value) : '',
)

watch(
  context,
  (value) => {
    if (!value) return
    if (filters.value.groupId !== value.group.id || filters.value.stateId !== value.state.id) {
      applyFilters({ groupId: value.group.id, stateId: value.state.id })
    }
  },
  { immediate: true },
)

const yearsQuery = useQuery({
  queryKey: ['memberships', 'academic-years'],
  queryFn: () => api.academicYears(),
})
const years = computed(() => yearsQuery.data.value ?? [])
const yearsLoading = computed(
  () => yearsQuery.isPending.value || (yearsQuery.isError.value && yearsQuery.isFetching.value),
)
const yearsError = computed(() =>
  yearsQuery.isError.value ? membershipErrorMessage(yearsQuery.error.value) : '',
)

const groupSelectOptions = computed(() =>
  contextEntries.value.map((entry) => ({
    value: entry.group.id,
    label: groupChoiceLabel(entry.group),
  })),
)
const stateSelectOptions = computed(() => {
  const entry = context.value
    ? contextEntries.value.find((item) => item.group.id === context.value!.group.id)
    : undefined
  if (!entry) return []
  return [...entry.states]
    .reverse()
    .map((state) => ({ value: state.id, label: stateChoiceLabel(state) }))
})

function setGroup(value: string | undefined) {
  const entry = contextEntries.value.find((item) => item.group.id === value)
  if (!entry) return
  const state = defaultStateForEntry(entry)
  if (!state) return
  applyFilters({
    groupId: entry.group.id,
    stateId: state.id,
    panel: 'roster',
    targetId: undefined,
    page: 1,
  })
}

function setState(value: string | undefined) {
  if (!value) return
  applyFilters({ stateId: value, panel: 'roster', targetId: undefined, page: 1 })
}

const canManage = computed(() =>
  context.value ? canManageMemberships(context.value.group, context.value.state) : false,
)
const managementNote = computed(() => {
  const value = context.value
  if (!value || canManage.value) return ''
  if (value.group.status !== 'ACTIVE')
    return 'Группа архивная: новые зачисления, переводы и восстановление недоступны. Закрыть открытые периоды можно.'
  if (value.state.status !== 'ACTIVE')
    return 'Годовой состав неактивен: новые зачисления, переводы и восстановление недоступны. Закрыть открытые периоды можно.'
  return 'Учебный год закрыт: новые зачисления, переводы и восстановление недоступны. Закрыть открытые периоды можно.'
})

const statusOptions = membershipStatuses.map((status) => ({
  value: status,
  label: membershipStatusLabels[status],
}))

const searchInput = ref(filters.value.search)
let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(
  () => filters.value.search,
  (value) => {
    if (value !== searchInput.value) searchInput.value = value
  },
)
watch(searchInput, (value) => {
  if (value === filters.value.search) return
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    searchTimer = undefined
    if (value !== filters.value.search) applyFilters({ search: value, page: 1 })
  }, 300)
})
onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer)
})

function submitSearch() {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = undefined
  applyFilters({ search: searchInput.value, page: 1 })
}

function setStatus(value: string | undefined) {
  const status = membershipStatuses.find((item) => item === value) ?? 'ACTIVE'
  applyFilters({ status, page: 1 })
}

const hasFilters = computed(
  () =>
    !!filters.value.search.trim() || filters.value.status !== 'ACTIVE' || filters.value.page > 1,
)

function resetFilters() {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = undefined
  searchInput.value = ''
  applyFilters({ search: '', status: 'ACTIVE', page: 1 })
}

function openRollover() {
  applyFilters({ panel: 'rollover', targetId: undefined, page: 1 })
}
function exitRollover() {
  applyFilters({ panel: 'roster', targetId: undefined, page: 1 })
}
function setRolloverTarget(value: string | undefined) {
  applyFilters({ targetId: value })
}

const rosterListQuery = useQuery({
  queryKey: computed(() => [
    'memberships',
    'roster',
    context.value?.group.id,
    context.value?.state.id,
    buildRosterQuery(filters.value),
  ]),
  queryFn: () =>
    api.roster(
      { groupId: context.value!.group.id, groupYearId: context.value!.state.id },
      buildRosterQuery(filters.value, MEMBERSHIPS_PAGE_SIZE),
    ),
  enabled: computed(() => !!context.value && filters.value.panel === 'roster'),
})
const memberships = computed(() => rosterListQuery.data.value?.items ?? [])
const total = computed(() => rosterListQuery.data.value?.total ?? 0)
const totalPages = computed(() => rosterListQuery.data.value?.totalPages ?? 0)
const rosterLoading = computed(
  () =>
    rosterListQuery.isPending.value ||
    (rosterListQuery.isError.value && rosterListQuery.isFetching.value),
)
const rosterError = computed(() =>
  rosterListQuery.isError.value ? membershipErrorMessage(rosterListQuery.error.value) : '',
)
const rosterIsError = computed(() => rosterListQuery.isError.value)
const rosterFetching = computed(() => rosterListQuery.isFetching.value)
const pageLabel = computed(() =>
  total.value
    ? `Страница ${filters.value.page} из ${Math.max(1, totalPages.value)} · всего ${total.value}`
    : '',
)
const emptyText = computed(() => {
  if (hasFilters.value) return 'Измените запрос или сбросьте фильтры.'
  if (filters.value.status === 'ACTIVE')
    return 'В этом годовом составе пока нет активных студентов.'
  return 'Периодов с выбранным статусом нет.'
})

function changePage(page: number) {
  if (page < 1 || page > totalPages.value) return
  applyFilters({ page })
}

async function refreshMemberships() {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['memberships', 'roster'] }),
    queryClient.invalidateQueries({ queryKey: ['memberships', 'detail'] }),
    queryClient.invalidateQueries({ queryKey: ['memberships', 'rollover-preview'] }),
    queryClient.invalidateQueries({ queryKey: ['students'] }),
  ])
}

// Detail dialog
const detailTarget = ref<{
  groupId: string
  stateId: string
  membershipId: string
} | null>(null)
const detailOpen = computed({
  get: () => !!detailTarget.value,
  set: (value: boolean) => {
    if (!value) detailTarget.value = null
  },
})
function openDetail(row: MembershipView) {
  const ctx = context.value
  if (!ctx) return
  detailTarget.value = {
    groupId: ctx.group.id,
    stateId: ctx.state.id,
    membershipId: row.membershipId,
  }
}

function targetFromRow(row: MembershipView): ActionTarget | null {
  const ctx = context.value
  if (!ctx) return null
  return {
    membershipId: row.membershipId,
    groupId: ctx.group.id,
    groupYearId: ctx.state.id,
    student: row.student,
  }
}

function targetFromDetail(detail: MembershipDetail): ActionTarget | null {
  const location = detailTarget.value
  if (!location) return null
  return {
    membershipId: detail.id,
    groupId: location.groupId,
    groupYearId: location.stateId,
    student: detail.student,
  }
}

// Enrollment
const enrollOpen = ref(false)
const enrollMutation = useMutation({
  mutationFn: (payload: EnrollmentRequest) => {
    const ctx = context.value!
    return api.enroll({ groupId: ctx.group.id, groupYearId: ctx.state.id }, payload)
  },
})
const enrollSaving = computed(() => enrollMutation.isPending.value)
const enrollError = computed(() =>
  enrollMutation.error.value ? membershipErrorMessage(enrollMutation.error.value) : '',
)
const temporary = ref<{ studentName: string; email: string; password: string } | null>(null)
const temporaryOpen = computed({
  get: () => !!temporary.value,
  set: (value: boolean) => {
    if (!value) temporary.value = null
  },
})

function openEnroll() {
  if (!context.value || !canManage.value) return
  enrollMutation.reset()
  enrollOpen.value = true
}

async function submitEnrollment(payload: EnrollmentRequest) {
  try {
    const result = await enrollMutation.mutateAsync(payload)
    enrollOpen.value = false
    await refreshMemberships()
    await nextTick()
    if (result.accountCreated) {
      temporary.value = {
        studentName: studentFullName(result.student),
        email: result.student.email,
        password: result.temporaryPassword,
      }
    }
    props.notify('Студент зачислен')
  } catch {
    // The mutation error is shown inside the form.
  }
}

// Close membership
const closeTarget = ref<ActionTarget | null>(null)
const closeOpen = computed({
  get: () => !!closeTarget.value,
  set: (value: boolean) => {
    if (!value) closeTarget.value = null
  },
})
const closeMutation = useMutation({
  mutationFn: ({ target, status }: { target: ActionTarget; status: CloseStatus }) =>
    api.close(
      {
        groupId: target.groupId,
        groupYearId: target.groupYearId,
        membershipId: target.membershipId,
      },
      status,
    ),
})
const closeSaving = computed(() => closeMutation.isPending.value)
const closeError = computed(() =>
  closeMutation.error.value ? membershipErrorMessage(closeMutation.error.value) : '',
)

function openCloseTarget(target: ActionTarget) {
  closeMutation.reset()
  closeTarget.value = target
}
function openClose(row: MembershipView) {
  const target = targetFromRow(row)
  if (target) openCloseTarget(target)
}
async function closeFromDetail(detail: MembershipDetail) {
  const target = targetFromDetail(detail)
  detailTarget.value = null
  if (!target) return
  await nextTick()
  openCloseTarget(target)
}
async function confirmClose(status: CloseStatus) {
  const target = closeTarget.value
  if (!target) return
  try {
    await closeMutation.mutateAsync({ target, status })
    closeTarget.value = null
    await refreshMemberships()
    props.notify('Период закрыт')
  } catch {
    // The mutation error is shown inside the dialog.
  }
}

// Transfer
const transferTarget = ref<ActionTarget | null>(null)
const transferOpen = computed({
  get: () => !!transferTarget.value,
  set: (value: boolean) => {
    if (!value) transferTarget.value = null
  },
})
const transferOptions = computed(() => {
  const ctx = context.value
  if (!ctx) return []
  return transferTargetChoices(contextEntries.value, ctx.group, ctx.state)
})
const transferSourceLabel = computed(() => {
  const ctx = context.value
  if (!ctx) return ''
  return `${ctx.group.code} · ${ctx.state.academicYear.name} · ${ctx.state.studyYear} курс`
})
const transferMutation = useMutation({
  mutationFn: ({ target, payload }: { target: ActionTarget; payload: TransferMembershipDto }) =>
    api.transfer(
      {
        groupId: target.groupId,
        groupYearId: target.groupYearId,
        membershipId: target.membershipId,
      },
      payload,
    ),
})
const transferSaving = computed(() => transferMutation.isPending.value)
const transferError = computed(() =>
  transferMutation.error.value ? membershipErrorMessage(transferMutation.error.value) : '',
)

function openTransferTarget(target: ActionTarget) {
  transferMutation.reset()
  transferTarget.value = target
}
function openTransfer(row: MembershipView) {
  if (!canManage.value) return
  const target = targetFromRow(row)
  if (target) openTransferTarget(target)
}
async function transferFromDetail(detail: MembershipDetail) {
  const target = targetFromDetail(detail)
  detailTarget.value = null
  if (!target) return
  await nextTick()
  openTransferTarget(target)
}
async function confirmTransfer(payload: TransferMembershipDto) {
  const target = transferTarget.value
  if (!target) return
  try {
    await transferMutation.mutateAsync({ target, payload })
    transferTarget.value = null
    await refreshMemberships()
    props.notify('Студент переведён')
  } catch {
    // The mutation error is shown inside the dialog.
  }
}

// Restore
const restoreTarget = ref<ActionTarget | null>(null)
const restoreOpen = computed({
  get: () => !!restoreTarget.value,
  set: (value: boolean) => {
    if (!value) restoreTarget.value = null
  },
})
const restoreMutation = useMutation({
  mutationFn: (target: ActionTarget) =>
    api.restore({
      groupId: target.groupId,
      groupYearId: target.groupYearId,
      membershipId: target.membershipId,
    }),
})
const restoreSaving = computed(() => restoreMutation.isPending.value)
const restoreError = computed(() =>
  restoreMutation.error.value ? membershipErrorMessage(restoreMutation.error.value) : '',
)
const restoreDescription = computed(() => {
  const target = restoreTarget.value
  const ctx = context.value
  if (!target || !ctx) return ''
  return `Для студента ${studentFullName(target.student)} в составе «${ctx.group.code} · ${ctx.state.academicYear.name} · ${ctx.state.studyYear} курс» будет создан новый активный период. Закрытый период сохранится в истории.`
})

function openRestoreTarget(target: ActionTarget) {
  restoreMutation.reset()
  restoreTarget.value = target
}
function openRestore(row: MembershipView) {
  if (!canManage.value) return
  const target = targetFromRow(row)
  if (target) openRestoreTarget(target)
}
async function restoreFromDetail(detail: MembershipDetail) {
  const target = targetFromDetail(detail)
  detailTarget.value = null
  if (!target) return
  await nextTick()
  openRestoreTarget(target)
}
async function confirmRestore() {
  const target = restoreTarget.value
  if (!target) return
  try {
    await restoreMutation.mutateAsync(target)
    restoreTarget.value = null
    await refreshMemberships()
    props.notify('Период восстановлен')
  } catch {
    // The mutation error is shown inside the dialog.
  }
}
</script>

<template>
  <div class="space-y-6">
    <header>
      <nav aria-label="Навигационная цепочка" class="hk-caption text-muted-ink">
        <RouterLink :to="{ name: 'space-teacher' }" class="text-link underline underline-offset-4">
          Преподавание
        </RouterLink>
        <span aria-hidden="true"> / </span>
        <span>Зачисления</span>
      </nav>
      <h1 class="hk-display text-heading mt-3">Зачисления</h1>
      <p class="hk-reading text-muted-ink mt-3 max-w-(--hk-reading-max)">
        Периоды обучения, зачисление, переводы, восстановление и ручной перевод на следующий год.
      </p>
    </header>
    <HikmaOrnament />

    <div v-if="contextLoading" class="space-y-4" aria-busy="true">
      <HikmaLoader label="Загружаем группы и годовые составы…" />
      <div
        aria-hidden="true"
        class="border-line rounded-control grid gap-4 border p-4 md:grid-cols-2"
      >
        <div class="space-y-2">
          <HkSkeleton width="28%" height="0.75rem" />
          <HkSkeleton height="2.5rem" />
        </div>
        <div class="space-y-2">
          <HkSkeleton width="34%" height="0.75rem" />
          <HkSkeleton height="2.5rem" />
        </div>
      </div>
    </div>
    <div v-else-if="contextError" class="space-y-4">
      <HkNote tone="danger" role="alert" title="Не удалось загрузить группы">
        <span class="hk-caption">{{ contextError }}</span>
      </HkNote>
      <HkButton type="button" variant="secondary" @click="contextQuery.refetch()">
        Повторить
      </HkButton>
    </div>
    <div v-else-if="!contextEntries.length" class="space-y-4">
      <HikmaEmptyState subject="memberships" title="Нет годовых составов">
        Сначала создайте группу и годовой состав.
      </HikmaEmptyState>
      <RouterLink
        :to="{ name: 'space-teacher-groups' }"
        class="text-link underline underline-offset-4"
      >
        Перейти к группам
      </RouterLink>
    </div>
    <template v-else-if="context">
      <section
        class="border-line rounded-control space-y-4 border p-4"
        aria-label="Контекст состава"
      >
        <div class="grid gap-4 md:grid-cols-2">
          <HkFormField label="Группа">
            <HkSelect
              :model-value="context.group.id"
              :options="groupSelectOptions"
              @update:model-value="setGroup"
            />
          </HkFormField>
          <HkFormField label="Годовой состав">
            <HkSelect
              :model-value="context.state.id"
              :options="stateSelectOptions"
              @update:model-value="setState"
            />
          </HkFormField>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap gap-2">
            <HkBadge
              :label="groupStatusLabels[context.group.status]"
              :tone="groupStatusTones[context.group.status]"
            />
            <HkBadge
              :label="stateStatusLabels[context.state.status]"
              :tone="stateStatusTones[context.state.status]"
            />
            <HkBadge
              :label="'Год: ' + yearStatusLabels[context.state.academicYear.status].toLowerCase()"
              :tone="yearStatusTones[context.state.academicYear.status]"
            />
          </div>
          <div v-if="filters.panel === 'roster'" class="flex flex-wrap gap-2">
            <HkButton type="button" variant="secondary" @click="openRollover">
              <template #leading><ArrowRight /></template>
              Перевод на следующий год
            </HkButton>
            <HkButton type="button" :disabled="!canManage" @click="openEnroll">
              <template #leading><UserPlus /></template>
              Зачислить
            </HkButton>
          </div>
        </div>
        <HkNote v-if="filters.panel === 'roster' && managementNote" tone="note">
          <span class="hk-caption">{{ managementNote }}</span>
        </HkNote>
      </section>

      <RolloverPanel
        v-if="filters.panel === 'rollover'"
        :group="context.group"
        :source-state="context.state"
        :states="context.states"
        :years="years"
        :years-loading="yearsLoading"
        :years-error="yearsError"
        :target-id="filters.targetId"
        :notify="props.notify"
        @back="exitRollover"
        @retry-years="yearsQuery.refetch()"
        @update:target-id="setRolloverTarget"
      />

      <template v-else>
        <form
          class="grid items-end gap-4 md:grid-cols-[minmax(0,1fr)_15rem_auto]"
          role="search"
          @submit.prevent="submitSearch"
        >
          <HkFormField label="Поиск">
            <HkInput
              v-model="searchInput"
              name="search"
              type="search"
              placeholder="ФИО или email студента"
            />
          </HkFormField>
          <HkFormField label="Статус периода">
            <HkSelect
              :model-value="filters.status"
              :options="statusOptions"
              @update:model-value="setStatus"
            />
          </HkFormField>
          <HkButton type="button" variant="ghost" :disabled="!hasFilters" @click="resetFilters">
            <template #leading><RotateCcw /></template>
            Сбросить
          </HkButton>
        </form>

        <MembershipListSkeleton v-if="rosterLoading" />
        <div v-else-if="rosterIsError" class="space-y-4">
          <HkNote tone="danger" role="alert" title="Не удалось загрузить студентов состава">
            <span class="hk-caption">{{ rosterError }}</span>
          </HkNote>
          <HkButton type="button" variant="secondary" @click="rosterListQuery.refetch()">
            Повторить
          </HkButton>
        </div>
        <template v-else>
          <div v-if="!memberships.length" class="space-y-4">
            <HikmaEmptyState subject="memberships" title="Студенты не найдены">
              {{ emptyText }}
            </HikmaEmptyState>
            <HkButton v-if="hasFilters" type="button" variant="secondary" @click="resetFilters">
              Сбросить фильтры
            </HkButton>
          </div>
          <div v-else :aria-busy="rosterFetching">
            <MembershipRosterTable
              :memberships="memberships"
              :can-manage="canManage"
              @details="openDetail"
              @close="openClose"
              @transfer="openTransfer"
              @restore="openRestore"
            />
            <div
              class="border-line text-muted-ink mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4"
            >
              <p class="hk-caption">{{ pageLabel }}</p>
              <div class="flex flex-wrap gap-2">
                <HkButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  :disabled="filters.page <= 1"
                  @click="changePage(filters.page - 1)"
                >
                  Назад
                </HkButton>
                <HkButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  :disabled="filters.page >= Math.max(1, totalPages)"
                  @click="changePage(filters.page + 1)"
                >
                  Вперёд
                </HkButton>
              </div>
            </div>
          </div>
        </template>
      </template>
    </template>

    <MembershipDetailDialog
      v-model:open="detailOpen"
      :group-id="detailTarget?.groupId ?? null"
      :state-id="detailTarget?.stateId ?? null"
      :membership-id="detailTarget?.membershipId ?? null"
      :can-manage="canManage"
      @close-membership="closeFromDetail"
      @transfer="transferFromDetail"
      @restore="restoreFromDetail"
    />

    <EnrollmentDialog
      v-model:open="enrollOpen"
      :group="context?.group ?? null"
      :state="context?.state ?? null"
      :saving="enrollSaving"
      :error="enrollError"
      @submit="submitEnrollment"
    />

    <CloseMembershipDialog
      v-model:open="closeOpen"
      :student-name="closeTarget ? studentFullName(closeTarget.student) : ''"
      :saving="closeSaving"
      :error="closeError"
      @confirm="confirmClose"
    />

    <TransferMembershipDialog
      v-model:open="transferOpen"
      :student-name="transferTarget ? studentFullName(transferTarget.student) : ''"
      :source-label="transferSourceLabel"
      :targets="transferOptions"
      :saving="transferSaving"
      :error="transferError"
      @confirm="confirmTransfer"
    />

    <ConfirmDialog
      v-model:open="restoreOpen"
      title="Восстановить студента?"
      :description="restoreDescription"
      confirm-label="Восстановить"
      :loading="restoreSaving"
      :error="restoreError"
      @confirm="confirmRestore"
    />

    <TemporaryPasswordDialog
      v-model:open="temporaryOpen"
      :password="temporary?.password ?? ''"
      :student-name="temporary?.studentName ?? ''"
      :email="temporary?.email ?? ''"
    />
  </div>
</template>
