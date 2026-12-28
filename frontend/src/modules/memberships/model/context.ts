import type { GroupView, StateView, YearView } from '../api/membershipsApi'

export interface GroupEntry {
  group: GroupView
  states: readonly StateView[]
}

export interface ResolvedMembershipContext {
  group: GroupView
  state: StateView
  states: readonly StateView[]
}

export interface TransferTargetOption {
  value: string
  groupId: string
  label: string
}

export interface RolloverTargetOption {
  value: string
  label: string
}

const groupStatusSuffix: Record<GroupView['status'], string> = {
  ACTIVE: '',
  ARCHIVED: ' · архивная',
  GRADUATED: ' · выпущена',
}

const stateStatusSuffix: Record<StateView['status'], string> = {
  ACTIVE: 'активный состав',
  ARCHIVED: 'архивный состав',
  GRADUATED: 'выпущенный состав',
}

export function groupChoiceLabel(group: GroupView): string {
  return `${group.code} — ${group.name}${groupStatusSuffix[group.status]}`
}

export function stateChoiceLabel(state: StateView): string {
  const suffix =
    state.status !== 'ACTIVE'
      ? stateStatusSuffix[state.status]
      : state.academicYear.status === 'PLANNED'
        ? 'планируется'
        : state.academicYear.status === 'CLOSED'
          ? 'год закрыт'
          : ''
  return `${state.academicYear.name} · ${state.studyYear} курс${suffix ? ' · ' + suffix : ''}`
}

export function defaultStateForEntry(entry: GroupEntry): StateView | null {
  const current = entry.states.find(
    (state) => state.status === 'ACTIVE' && state.academicYear.status === 'ACTIVE',
  )
  if (current) return current
  const active = [...entry.states].reverse().find((state) => state.status === 'ACTIVE')
  if (active) return active
  return entry.states[entry.states.length - 1] ?? null
}

export function resolveMembershipContext(
  groupId: string | undefined,
  stateId: string | undefined,
  entries: readonly GroupEntry[],
): ResolvedMembershipContext | null {
  if (!entries.length) return null
  let entry = groupId ? entries.find((item) => item.group.id === groupId) : undefined
  if (!entry && stateId) {
    entry = entries.find((item) => item.states.some((state) => state.id === stateId))
  }
  if (!entry) {
    entry =
      entries.find((item) =>
        item.states.some(
          (state) => state.status === 'ACTIVE' && state.academicYear.status === 'ACTIVE',
        ),
      ) ?? entries.find((item) => item.states.length > 0)
  }
  if (!entry) return null
  const requested = stateId ? entry.states.find((state) => state.id === stateId) : undefined
  const state = requested ?? defaultStateForEntry(entry)
  if (!state) return null
  return { group: entry.group, state, states: entry.states }
}

export function canManageMemberships(group: GroupView, state: StateView): boolean {
  return (
    group.status === 'ACTIVE' && state.status === 'ACTIVE' && state.academicYear.status !== 'CLOSED'
  )
}

export function transferTargetChoices(
  entries: readonly GroupEntry[],
  sourceGroup: GroupView,
  sourceState: StateView,
): TransferTargetOption[] {
  if (!canManageMemberships(sourceGroup, sourceState)) return []
  return entries.flatMap(({ group, states }) => {
    if (group.id === sourceGroup.id || group.status !== 'ACTIVE') return []
    return states
      .filter(
        (state) =>
          state.status === 'ACTIVE' &&
          state.academicYearId === sourceState.academicYearId &&
          state.academicYear.status !== 'CLOSED',
      )
      .map((state) => ({
        value: state.id,
        groupId: group.id,
        label: `${group.code} — ${group.name} · ${state.studyYear} курс`,
      }))
  })
}

export function nextAcademicYear(
  years: readonly YearView[],
  sourceState: StateView,
): YearView | null {
  const sourceYear = years.find((year) => year.id === sourceState.academicYearId)
  if (!sourceYear) return null
  return (
    years
      .filter((year) => year.startDate > sourceYear.endDate)
      .sort((left, right) => left.startDate.localeCompare(right.startDate))[0] ?? null
  )
}

export function rolloverTargetChoices(
  nextYear: YearView | null,
  states: readonly StateView[],
): RolloverTargetOption[] {
  if (!nextYear || nextYear.status === 'CLOSED') return []
  return states
    .filter((state) => state.academicYearId === nextYear.id && state.status === 'ACTIVE')
    .map((state) => ({
      value: state.id,
      label: `${nextYear.name} · ${state.studyYear} курс`,
    }))
}
