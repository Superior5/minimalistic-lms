import { describe, expect, it } from 'vitest'
import type { GroupView, StateView, YearView } from '../api/membershipsApi'
import {
  canManageMemberships,
  defaultStateForEntry,
  nextAcademicYear,
  resolveMembershipContext,
  rolloverTargetChoices,
  transferTargetChoices,
} from './context'

function group(id: string, overrides: Partial<GroupView> = {}): GroupView {
  return {
    id,
    code: 'ИВТ-24',
    name: 'Информатика',
    admissionYear: 2024,
    description: null,
    status: 'ACTIVE',
    currentAcademicYear: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function state(id: string, academicYearId: string, overrides: Partial<StateView> = {}): StateView {
  return {
    id,
    academicYearId,
    studyYear: 1,
    status: 'ACTIVE',
    academicYear: { id: academicYearId, name: '2026/2027', status: 'ACTIVE' },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function year(
  id: string,
  name: string,
  startDate: string,
  endDate: string,
  status: YearView['status'] = 'PLANNED',
): YearView {
  return {
    id,
    name,
    startDate,
    endDate,
    status,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
}

const YEAR_1 = '11111111-1111-4111-8111-111111111111'
const YEAR_2 = '22222222-2222-4222-8222-222222222222'
const GROUP_1 = '33333333-3333-4333-8333-333333333333'
const GROUP_2 = '44444444-4444-4444-8444-444444444444'
const STATE_1 = '55555555-5555-4555-8555-555555555555'
const STATE_2 = '66666666-6666-4666-8666-666666666666'
const STATE_3 = '77777777-7777-4777-8777-777777777777'

describe('membership context', () => {
  const current = state(STATE_1, YEAR_1)
  const archived = state(STATE_2, YEAR_2, {
    status: 'ARCHIVED',
    academicYear: { id: YEAR_2, name: '2025/2026', status: 'CLOSED' },
  })
  const entries = [
    { group: group(GROUP_1), states: [archived, current] },
    {
      group: group(GROUP_2, { code: 'ПИ-23' }),
      states: [state(STATE_3, YEAR_1, { studyYear: 2 })],
    },
  ]

  it('resolves valid context and falls back to current active state', () => {
    expect(resolveMembershipContext(GROUP_1, STATE_2, entries)?.state.id).toBe(STATE_2)
    expect(resolveMembershipContext(undefined, undefined, entries)).toMatchObject({
      group: { id: GROUP_1 },
      state: { id: STATE_1 },
    })
    expect(resolveMembershipContext('invalid', 'invalid', entries)).toMatchObject({
      group: { id: GROUP_1 },
      state: { id: STATE_1 },
    })
    expect(defaultStateForEntry({ group: group(GROUP_1), states: [archived] })?.id).toBe(STATE_2)
    expect(resolveMembershipContext(undefined, undefined, [])).toBeNull()
  })

  it('allows management only for active open states', () => {
    const activeGroup = group(GROUP_1)
    expect(canManageMemberships(activeGroup, current)).toBe(true)
    expect(canManageMemberships({ ...activeGroup, status: 'ARCHIVED' }, current)).toBe(false)
    expect(canManageMemberships(activeGroup, { ...current, status: 'ARCHIVED' })).toBe(false)
    expect(
      canManageMemberships(activeGroup, {
        ...current,
        academicYear: { ...current.academicYear, status: 'CLOSED' },
      }),
    ).toBe(false)
  })

  it('offers only active same-year owned groups as transfer targets', () => {
    const targets = transferTargetChoices(entries, group(GROUP_1), current)
    expect(targets).toEqual([
      { value: STATE_3, groupId: GROUP_2, label: 'ПИ-23 — Информатика · 2 курс' },
    ])
    expect(transferTargetChoices(entries, group(GROUP_1), archived)).toEqual([])
  })

  it('computes the next registered year and active rollover target states', () => {
    const years = [
      year(YEAR_1, '2026/2027', '2026-09-01', '2027-06-30', 'CLOSED'),
      year(YEAR_2, '2027/2028', '2027-09-01', '2028-06-30', 'ACTIVE'),
    ]
    const next = nextAcademicYear(years, current)
    expect(next?.id).toBe(YEAR_2)
    expect(
      rolloverTargetChoices(next, [state(STATE_2, YEAR_2, { studyYear: 2 }), archived]),
    ).toEqual([{ value: STATE_2, label: '2027/2028 · 2 курс' }])
    expect(rolloverTargetChoices({ ...next!, status: 'CLOSED' }, [state(STATE_2, YEAR_2)])).toEqual(
      [],
    )
    expect(nextAcademicYear([], current)).toBeNull()
  })
})
