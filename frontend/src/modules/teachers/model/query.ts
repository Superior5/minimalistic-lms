import type { LocationQuery } from 'vue-router'

export const TEACHERS_PAGE_SIZE = 20

export interface TeacherListFilters {
  page: number
  search: string
  isActive: boolean | undefined
}

export function parseTeacherQuery(query: LocationQuery): TeacherListFilters {
  const pageValue = Array.isArray(query.page) ? query.page[0] : query.page
  const pageNumber =
    typeof pageValue === 'string' && /^\d+$/.test(pageValue) ? Number(pageValue) : 1
  const searchValue = Array.isArray(query.search) ? query.search[0] : query.search
  const search = typeof searchValue === 'string' ? searchValue : ''
  const activeValue = Array.isArray(query.isActive) ? query.isActive[0] : query.isActive
  const isActive = activeValue === 'true' ? true : activeValue === 'false' ? false : undefined
  return { page: pageNumber >= 1 ? pageNumber : 1, search, isActive }
}

export function teacherQuery(filters: TeacherListFilters): Record<string, string> {
  const query: Record<string, string> = {}
  if (filters.page > 1) query.page = String(filters.page)
  const search = filters.search.trim()
  if (search) query.search = search
  if (filters.isActive !== undefined) query.isActive = String(filters.isActive)
  return query
}

export interface TeacherFormPayload {
  email?: string
  firstName: string
  lastName: string
  middleName: string | null
  department: string | null
  position: string | null
}
