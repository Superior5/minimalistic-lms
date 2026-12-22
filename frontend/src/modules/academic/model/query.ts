import type { LocationQuery } from 'vue-router'
import type { YearStatus } from '../api/academicApi'

export const ACADEMIC_YEAR_PAGE_SIZE = 10

export interface AcademicListFilters {
  page: number
  status: YearStatus | undefined
  year: string | undefined
}

const yearStatuses: readonly YearStatus[] = ['PLANNED', 'ACTIVE', 'CLOSED']
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function firstValue(value: LocationQuery[string] | undefined): string | undefined {
  if (Array.isArray(value)) {
    const first = value[0]
    return typeof first === 'string' ? first : undefined
  }
  return typeof value === 'string' ? value : undefined
}

export function parseAcademicQuery(query: LocationQuery): AcademicListFilters {
  const pageValue = firstValue(query.page)
  const pageNumber = pageValue && /^\d+$/.test(pageValue) ? Number(pageValue) : 1
  const statusValue = firstValue(query.status)
  const status = yearStatuses.find((item) => item === statusValue)
  const yearValue = firstValue(query.year)
  const year = yearValue && uuidPattern.test(yearValue) ? yearValue : undefined
  return { page: pageNumber >= 1 ? pageNumber : 1, status, year }
}

export function academicQuery(filters: AcademicListFilters): Record<string, string> {
  const query: Record<string, string> = {}
  if (filters.status) query.status = filters.status
  if (filters.page > 1) query.page = String(filters.page)
  if (filters.year) query.year = filters.year
  return query
}
