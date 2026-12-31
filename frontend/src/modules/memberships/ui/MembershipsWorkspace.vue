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
import { membershipStatusLabels, membershipStatuses } from '../model/status'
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
import { HkButton } from '@/shared/ui/button'
import { HkFormField } from '@/shared/ui/form-field'
import { HkInput } from '@/shared/ui/input'
import { HkNote } from '@/shared/ui/note'
import { HkSelect } from '@/shared/ui/select'
import { HkLoadingRegion } from '@/shared/ui/loading-region'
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
  void (next.panel ? router.push : router.replace)({
    query: membershipQuery({ ...filters.value, ...next }),
  })
}

const groupsQuery = useQuery({
  queryKey: ['memberships', 'groups'],
  queryFn: () => api.ownedGroups(),
})
const groups = computed(() => groupsQuery.data.value ?? [])
// Only legacy state-only links need to search across all groups.
const chosenGroup = computed(() => {
  const { groupId, stateId } = filters.value
  if (groupId) return groups.value.find((group) => group.id === groupId)
  if (stateId) return undefined
  return (
    groups.value.find((group) => group.status === 'ACTIVE' && group.currentAcademicYear) ??
    groups.value.find((group) => group.status === 'ACTIVE') ??
    groups.value[0]
  )
})
const contextQuery = useQuery({
  queryKey: computed(() => [
    'memberships',
    'context',
    chosenGroup.value?.id ?? groups.value.map((group) => group.id),
  ]),
  enabled: computed(() => !!groups.value.length && (!!chosenGroup.value || !filters.value.groupId)),
  queryFn: async () => {
    const source = chosenGroup.value ? [chosenGroup.value] : groups.value
    return Promise.all(
      source.map(async (group) => ({ group, states: await api.groupStates(group.id) })),
    )
  },
})
const context = computed(() => {
  const { groupId, stateId } = filters.value
  const resolved = resolveMembershipContext(groupId, stateId, contextQuery.data.value ?? [])
  if ((groupId && resolved?.group.id !== groupId) || (stateId && resolved?.state.id !== stateId))
    return null
  return resolved
})
const contextLoading = computed(() => groupsQuery.isLoading.value || contextQuery.isLoading.value)
const contextError = computed(() => {
  const failure = groupsQuery.error.value ?? contextQuery.error.value
  return failure ? membershipErrorMessage(failure) : ''
})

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
  enabled: computed(() => filters.value.panel === 'rollover'),
})
const years = computed(() => yearsQuery.data.value ?? [])
const yearsLoading = computed(
  () => yearsQuery.isPending.value || (yearsQuery.isError.value && yearsQuery.isFetching.value),
)
const yearsError = computed(() =>
  yearsQuery.isError.value ? membershipErrorMessage(yearsQuery.error.value) : '',
)

const groupSelectOptions = computed(() =>
  groups.value.map((group) => ({ value: group.id, label: groupChoiceLabel(group) })),
)
const stateSelectOptions = computed(() =>
  [...(context.value?.states ?? [])]
    .reverse()
    .map((state) => ({ value: state.id, label: stateChoiceLabel(state) })),
)

function setGroup(value: string | undefined) {
  if (!value) return
  applyFilters({
    groupId: value,
    stateId: undefined,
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
  label: status === 'ACTIVE' ? 'Учатся сейчас' : membershipStatusLabels[status],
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
  if (searchTimer) clearTimeout(searchTimer)
  if (value === filters.value.search) return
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
  applyFilters({ status, search: searchInput.value, page: 1 })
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
    return 'В этой группе пока никто не учится в выбранном году.'
  return 'Периодов с выбранным статусом нет.'
})

watch(rosterListQuery.data, (page) => {
  if (page && !page.items.length && page.page > Math.max(1, page.totalPages))
    applyFilters({ page: Math.max(1, page.totalPages) })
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
const destination = ref<{ group: string; state: string } | null>(null)
watch(
  () => route.fullPath,
  () => {
    destination.value = null
  },
)
const transferTarget = ref<ActionTarget | null>(null)
const transferOpen = computed({
  get: () => !!transferTarget.value,
  set: (value: boolean) => {
    if (!value) transferTarget.value = null
  },
})
const transferGroups = computed(() =>
  groups.value.filter((group) => group.status === 'ACTIVE' && group.id !== context.value?.group.id),
)
const targetsQuery = useQuery({
  queryKey: computed(() => [
    'memberships',
    'targets',
    transferGroups.value.map((group) => group.id),
  ]),
  enabled: transferOpen,
  queryFn: () =>
    Promise.all(
      transferGroups.value.map(async (group) => ({
        group,
        states: await api.groupStates(group.id),
      })),
    ),
})
const transferOptions = computed(() => {
  const ctx = context.value
  if (!ctx) return []
  return transferTargetChoices(targetsQuery.data.value ?? [], ctx.group, ctx.state)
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
    destination.value = { group: payload.targetGroupId, state: payload.targetGroupAcademicYearId }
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
    props.notify('Студент снова в группе. Предыдущая запись сохранена.')
  } catch {
    // The mutation error is shown inside the dialog.
  }
}
</script>

<template>
  <div class="space-y-4 md:space-y-5">
    <header>
      <nav aria-label="Навигационная цепочка" class="hk-caption text-muted-ink">
        <RouterLink :to="{ name: 'space-teacher' }" class="text-link underline underline-offset-4">
          Преподавание
        </RouterLink>
        <span aria-hidden="true"> / </span>
        <RouterLink
          :to="{ name: 'space-teacher-groups' }"
          class="text-link underline underline-offset-4"
          >Группы</RouterLink
        >
        <span aria-hidden="true"> / </span>
        <span>Состав</span>
      </nav>
      <h1 class="hk-title text-heading mt-2 [overflow-wrap:anywhere]">
        Состав групп<span v-if="context" class="text-muted-ink"> · {{ context.group.code }}</span>
      </h1>
    </header>

    <HkLoadingRegion :pending="contextLoading" class="space-y-4 md:space-y-5">
      <template #loading>
        <div class="space-y-4" aria-busy="true">
          <div aria-hidden="true" class="grid gap-4 md:grid-cols-2">
            <div class="space-y-2">
              <HkSkeleton width="28%" height="0.75rem" />
              <HkSkeleton height="2.5rem" />
            </div>
            <div class="space-y-2">
              <HkSkeleton width="34%" height="0.75rem" />
              <HkSkeleton height="2.5rem" />
            </div>
          </div>
          <HikmaLoader label="Загружаем группы и годовые составы…" />
        </div>
      </template>
      <div v-if="contextError" class="space-y-4">
        <HkNote tone="danger" role="alert" title="Не удалось загрузить группы">
          <span class="hk-caption">{{ contextError }}</span>
        </HkNote>
        <HkButton
          type="button"
          variant="secondary"
          @click="groupsQuery.isError.value ? groupsQuery.refetch() : contextQuery.refetch()"
        >
          Повторить
        </HkButton>
      </div>
      <div v-else-if="!context" class="space-y-4">
        <HikmaEmptyState
          subject="memberships"
          :title="groups.length ? 'Состав недоступен' : 'Нет учебных групп'"
        >
          {{
            groups.length
              ? 'Откройте нужную группу и выберите учебный год.'
              : 'Сначала создайте группу и укажите учебный год.'
          }}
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
          v-if="filters.panel === 'roster'"
          class="border-line space-y-3 border-b pb-4"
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
            <HkFormField label="Учебный год и курс">
              <HkSelect
                :model-value="context.state.id"
                :options="stateSelectOptions"
                @update:model-value="setState"
              />
            </HkFormField>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 max-sm:*:w-full">
            <HkButton type="button" :disabled="!canManage" @click="openEnroll">
              <template #leading><UserPlus /></template>
              Зачислить студента
            </HkButton>
            <HkButton
              v-if="context.group.status === 'ACTIVE' && context.state.status === 'ACTIVE'"
              type="button"
              variant="ghost"
              @click="openRollover"
            >
              Перевод на следующий год
              <template #trailing><ArrowRight /></template>
            </HkButton>
          </div>
          <HkNote v-if="managementNote" tone="note">
            <span class="hk-caption">{{ managementNote }}</span>
          </HkNote>
        </section>

        <RolloverPanel
          :key="context.state.id"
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
            :class="
              hasFilters
                ? 'md:grid-cols-[minmax(0,1fr)_15rem_auto]'
                : 'md:grid-cols-[minmax(0,1fr)_15rem]'
            "
            class="grid items-end gap-3"
            role="search"
            @submit.prevent="submitSearch"
          >
            <HkFormField label="Поиск">
              <HkInput
                v-model="searchInput"
                name="search"
                type="search"
                placeholder="Фамилия, имя или почта"
              />
            </HkFormField>
            <HkFormField label="Статус обучения">
              <HkSelect
                :model-value="filters.status"
                :options="statusOptions"
                @update:model-value="setStatus"
              />
            </HkFormField>
            <HkButton type="button" variant="ghost" v-if="hasFilters" @click="resetFilters">
              <template #leading><RotateCcw /></template>
              Сбросить
            </HkButton>
          </form>

          <HkNote v-if="destination" role="status" tone="success">
            Студент переведён.
            <RouterLink
              class="text-link underline underline-offset-4"
              :to="{ name: 'space-teacher-memberships', query: destination }"
              >Открыть новый состав</RouterLink
            >
          </HkNote>
          <HkLoadingRegion :pending="rosterLoading">
            <template #loading
              ><MembershipListSkeleton :active="filters.status === 'ACTIVE'"
            /></template>
            <div v-if="rosterIsError" class="space-y-4">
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
                <h2 class="hk-section text-heading mb-2">
                  Студенты <span class="text-muted-ink">· {{ total }}</span>
                </h2>
                <MembershipRosterTable
                  :active="filters.status === 'ACTIVE'"
                  :memberships="memberships"
                  :can-manage="canManage"
                  @details="openDetail"
                  @close="openClose"
                  @transfer="openTransfer"
                  @restore="openRestore"
                />
                <div
                  v-if="totalPages > 1"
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
          </HkLoadingRegion>
        </template>
      </template>
    </HkLoadingRegion>
    <MembershipDetailDialog
      v-model:open="detailOpen"
      :source-label="transferSourceLabel"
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
      @mode-change="enrollMutation.reset()"
      @submit="submitEnrollment"
    />

    <CloseMembershipDialog
      v-model:open="closeOpen"
      :source-label="transferSourceLabel"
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
      :loading="targetsQuery.isFetching.value"
      :load-error="targetsQuery.isError.value"
      @retry="targetsQuery.refetch()"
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
