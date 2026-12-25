import type { LocationQuery } from 'vue-router'
import type { GroupListQuery, GroupStatus } from '../api/groupsApi'
import { groupStatuses } from './status'

export const GROUPS_PAGE_SIZE = 20

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface GroupListFilters {
  page: number
  search: string
  status: GroupStatus
  academicYearId: string | undefined
  studyYear: number | undefined
}

function firstValue(value: LocationQuery[string] | undefined): string | undefined {
  if (Array.isArray(value)) {
    const first = value[0]
    return typeof first === 'string' ? first : undefined
  }
  return typeof value === 'string' ? value : undefined
}

export function parseGroupQuery(query: LocationQuery): GroupListFilters {
  const pageValue = firstValue(query.page)
  const pageNumber = pageValue && /^\d+$/.test(pageValue) ? Number(pageValue) : 1
  const search = firstValue(query.search) ?? ''
  const statusValue = firstValue(query.status)
  const status = groupStatuses.find((item) => item === statusValue) ?? 'ACTIVE'
  const yearValue = firstValue(query.academicYearId)
  const academicYearId = yearValue && uuidPattern.test(yearValue) ? yearValue : undefined
  const studyValue = firstValue(query.studyYear)
  const parsedStudy = studyValue && /^\d+$/.test(studyValue) ? Number(studyValue) : undefined
  const studyYear =
    parsedStudy !== undefined && parsedStudy >= 1 && parsedStudy <= 32767 ? parsedStudy : undefined
  return {
    page: pageNumber >= 1 ? pageNumber : 1,
    search,
    status,
    academicYearId,
    studyYear,
  }
}

export function groupQuery(filters: GroupListFilters): Record<string, string> {
  const query: Record<string, string> = {}
  if (filters.page > 1) query.page = String(filters.page)
  const search = filters.search.trim()
  if (search) query.search = search
  if (filters.status !== 'ACTIVE') query.status = filters.status
  if (filters.academicYearId) query.academicYearId = filters.academicYearId
  if (filters.studyYear !== undefined) query.studyYear = String(filters.studyYear)
  return query
}

export function groupListQuery(
  filters: GroupListFilters,
  limit = GROUPS_PAGE_SIZE,
): GroupListQuery {
  const search = filters.search.trim()
  return {
    page: filters.page,
    limit,
    status: filters.status,
    ...(search ? { search } : {}),
    ...(filters.academicYearId ? { academicYearId: filters.academicYearId } : {}),
    ...(filters.studyYear !== undefined ? { studyYear: filters.studyYear } : {}),
  }
}
