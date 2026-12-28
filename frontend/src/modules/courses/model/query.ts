import type { LocationQuery } from 'vue-router'
import type {
  CourseListQuery,
  CourseStatus,
  StudentCourseListQuery,
  StudentCourseStatus,
  SubjectListQuery,
} from '../api/coursesApi'
import { courseStatuses, studentCourseStatuses } from './status'

export const SUBJECTS_PAGE_SIZE = 20
export const COURSES_PAGE_SIZE = 20
export const STUDENT_COURSES_PAGE_SIZE = 20

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function firstValue(value: LocationQuery[string] | undefined): string | undefined {
  if (Array.isArray(value)) {
    const first = value[0]
    return typeof first === 'string' ? first : undefined
  }
  return typeof value === 'string' ? value : undefined
}

function parsePage(value: LocationQuery[string] | undefined): number {
  const raw = firstValue(value)
  const number = raw && /^\d+$/.test(raw) ? Number(raw) : 1
  return number >= 1 ? number : 1
}

export interface SubjectListFilters {
  page: number
  search: string
}

export function parseSubjectQuery(query: LocationQuery): SubjectListFilters {
  return {
    page: parsePage(query.page),
    search: firstValue(query.search) ?? '',
  }
}

export function subjectQuery(filters: SubjectListFilters): Record<string, string> {
  const query: Record<string, string> = {}
  if (filters.page > 1) query.page = String(filters.page)
  const search = filters.search.trim()
  if (search) query.search = search
  return query
}

export function subjectListQuery(
  filters: SubjectListFilters,
  limit = SUBJECTS_PAGE_SIZE,
): SubjectListQuery {
  const search = filters.search.trim()
  return {
    page: filters.page,
    limit,
    ...(search ? { search } : {}),
  }
}

export interface CourseListFilters {
  page: number
  search: string
  status: CourseStatus | undefined
  subjectId: string | undefined
  courseId: string | undefined
}

export function parseCourseQuery(query: LocationQuery): CourseListFilters {
  const statusValue = firstValue(query.status)
  const status = courseStatuses.find((item) => item === statusValue)
  const subjectValue = firstValue(query.subjectId)
  const courseValue = firstValue(query.course)
  return {
    page: parsePage(query.page),
    search: firstValue(query.search) ?? '',
    status,
    subjectId: subjectValue && uuidPattern.test(subjectValue) ? subjectValue : undefined,
    courseId: courseValue && uuidPattern.test(courseValue) ? courseValue : undefined,
  }
}

export function courseQuery(filters: CourseListFilters): Record<string, string> {
  const query: Record<string, string> = {}
  if (filters.page > 1) query.page = String(filters.page)
  const search = filters.search.trim()
  if (search) query.search = search
  if (filters.status) query.status = filters.status
  if (filters.subjectId) query.subjectId = filters.subjectId
  if (filters.courseId) query.course = filters.courseId
  return query
}

export function courseListQuery(
  filters: CourseListFilters,
  limit = COURSES_PAGE_SIZE,
): CourseListQuery {
  const search = filters.search.trim()
  return {
    page: filters.page,
    limit,
    ...(search ? { search } : {}),
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.subjectId ? { subjectId: filters.subjectId } : {}),
  }
}

export interface StudentCourseListFilters {
  page: number
  status: StudentCourseStatus | undefined
}

export function parseStudentCourseQuery(query: LocationQuery): StudentCourseListFilters {
  const statusValue = firstValue(query.status)
  const status = studentCourseStatuses.find((item) => item === statusValue)
  return {
    page: parsePage(query.page),
    status,
  }
}

export function studentCourseQuery(filters: StudentCourseListFilters): Record<string, string> {
  const query: Record<string, string> = {}
  if (filters.page > 1) query.page = String(filters.page)
  if (filters.status) query.status = filters.status
  return query
}

export function studentCourseListQuery(
  filters: StudentCourseListFilters,
  limit = STUDENT_COURSES_PAGE_SIZE,
): StudentCourseListQuery {
  return {
    page: filters.page,
    limit,
    ...(filters.status ? { status: filters.status } : {}),
  }
}
