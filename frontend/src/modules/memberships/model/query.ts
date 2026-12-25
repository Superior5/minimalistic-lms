import type { LocationQuery } from 'vue-router'
import type { MembershipStatus, RosterQuery } from '../api/membershipsApi'
import { membershipStatuses } from './status'

export const MEMBERSHIPS_PAGE_SIZE = 20

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type MembershipPanel = 'roster' | 'rollover'

export interface MembershipFilters {
  groupId: string | undefined
  stateId: string | undefined
  panel: MembershipPanel
  targetId: string | undefined
  search: string
  status: MembershipStatus
  page: number
}

function firstValue(value: LocationQuery[string] | undefined): string | undefined {
  if (Array.isArray(value)) {
    const first = value[0]
    return typeof first === 'string' ? first : undefined
  }
  return typeof value === 'string' ? value : undefined
}

function uuidValue(value: string | undefined): string | undefined {
  return value && uuidPattern.test(value) ? value : undefined
}

export function parseMembershipQuery(query: LocationQuery): MembershipFilters {
  const pageValue = firstValue(query.page)
  const pageNumber = pageValue && /^\d+$/.test(pageValue) ? Number(pageValue) : 1
  const search = firstValue(query.search) ?? ''
  const statusValue = firstValue(query.status)
  const status = membershipStatuses.find((item) => item === statusValue) ?? 'ACTIVE'
  const panelValue = firstValue(query.panel)
  return {
    groupId: uuidValue(firstValue(query.group)),
    stateId: uuidValue(firstValue(query.state)),
    panel: panelValue === 'rollover' ? 'rollover' : 'roster',
    targetId: uuidValue(firstValue(query.target)),
    search,
    status,
    page: pageNumber >= 1 ? pageNumber : 1,
  }
}

export function membershipQuery(filters: MembershipFilters): Record<string, string> {
  const query: Record<string, string> = {}
  if (filters.groupId) query.group = filters.groupId
  if (filters.stateId) query.state = filters.stateId
  if (filters.panel === 'rollover') {
    query.panel = 'rollover'
    if (filters.targetId) query.target = filters.targetId
  }
  const search = filters.search.trim()
  if (search) query.search = search
  if (filters.status !== 'ACTIVE') query.status = filters.status
  if (filters.page > 1) query.page = String(filters.page)
  return query
}

export function rosterQuery(
  filters: MembershipFilters,
  limit = MEMBERSHIPS_PAGE_SIZE,
): RosterQuery {
  const search = filters.search.trim()
  return {
    page: filters.page,
    limit,
    status: filters.status,
    ...(search ? { search } : {}),
  }
}
