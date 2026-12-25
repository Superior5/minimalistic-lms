import type { LocationQuery } from 'vue-router'
import type {
  AdminStudentListQuery,
  MembershipStatus,
  StudentHistoryQuery,
  TeacherStudentListQuery,
} from '../api/studentsApi'
import { membershipStatuses } from './status'

export const STUDENTS_PAGE_SIZE = 20
export const STUDENT_HISTORY_PAGE_SIZE = 10

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface StudentListFilters {
  page: number
  search: string
  isActive: boolean | undefined
  groupId: string | undefined
  academicYearId: string | undefined
  membershipStatus: MembershipStatus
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

export function parseStudentQuery(query: LocationQuery): StudentListFilters {
  const pageValue = firstValue(query.page)
  const pageNumber = pageValue && /^\d+$/.test(pageValue) ? Number(pageValue) : 1
  const search = firstValue(query.search) ?? ''
  const activeValue = firstValue(query.isActive)
  const isActive = activeValue === 'true' ? true : activeValue === 'false' ? false : undefined
  const statusValue = firstValue(query.membershipStatus)
  const membershipStatus = membershipStatuses.find((item) => item === statusValue) ?? 'ACTIVE'
  return {
    page: pageNumber >= 1 ? pageNumber : 1,
    search,
    isActive,
    groupId: uuidValue(firstValue(query.groupId)),
    academicYearId: uuidValue(firstValue(query.academicYearId)),
    membershipStatus,
  }
}

function baseQuery(filters: StudentListFilters): Record<string, string> {
  const query: Record<string, string> = {}
  if (filters.page > 1) query.page = String(filters.page)
  const search = filters.search.trim()
  if (search) query.search = search
  if (filters.isActive !== undefined) query.isActive = String(filters.isActive)
  return query
}

export function adminStudentQuery(filters: StudentListFilters): Record<string, string> {
  return baseQuery(filters)
}

export function teacherStudentQuery(filters: StudentListFilters): Record<string, string> {
  const query = baseQuery(filters)
  if (filters.groupId) query.groupId = filters.groupId
  if (filters.academicYearId) query.academicYearId = filters.academicYearId
  if (filters.membershipStatus !== 'ACTIVE') query.membershipStatus = filters.membershipStatus
  return query
}

export function adminStudentListQuery(
  filters: StudentListFilters,
  limit = STUDENTS_PAGE_SIZE,
): AdminStudentListQuery {
  const search = filters.search.trim()
  return {
    page: filters.page,
    limit,
    ...(search ? { search } : {}),
    ...(filters.isActive !== undefined ? { isActive: filters.isActive } : {}),
  }
}

export function teacherStudentListQuery(
  filters: StudentListFilters,
  limit = STUDENTS_PAGE_SIZE,
): TeacherStudentListQuery {
  return {
    ...adminStudentListQuery(filters, limit),
    ...(filters.groupId ? { groupId: filters.groupId } : {}),
    ...(filters.academicYearId ? { academicYearId: filters.academicYearId } : {}),
    membershipStatus: filters.membershipStatus,
  }
}

export interface StudentFormPayload {
  email: string
  firstName: string
  lastName: string
  middleName: string | null
  studentNumber: string | null
}

export interface StudentHistoryFilters {
  page: number
  groupId: string | undefined
  academicYearId: string | undefined
  status: MembershipStatus | undefined
}

export function studentHistoryQuery(
  filters: StudentHistoryFilters,
  limit = STUDENT_HISTORY_PAGE_SIZE,
): StudentHistoryQuery {
  return {
    page: filters.page,
    limit,
    ...(filters.groupId ? { groupId: filters.groupId } : {}),
    ...(filters.academicYearId ? { academicYearId: filters.academicYearId } : {}),
    ...(filters.status ? { status: filters.status } : {}),
  }
}
