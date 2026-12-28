import type { CourseStatus, StudentCourseStatus } from '../api/coursesApi'

type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info'

export const courseStatuses: readonly CourseStatus[] = ['DRAFT', 'ACTIVE', 'ARCHIVED']

export const courseStatusLabels: Record<CourseStatus, string> = {
  DRAFT: 'Черновик',
  ACTIVE: 'Активный',
  ARCHIVED: 'В архиве',
}

export const courseStatusTones: Record<CourseStatus, BadgeTone> = {
  DRAFT: 'warning',
  ACTIVE: 'success',
  ARCHIVED: 'neutral',
}

export const studentCourseStatuses: readonly StudentCourseStatus[] = [
  'ACTIVE',
  'COMPLETED',
  'TRANSFERRED',
  'WITHDRAWN',
]

export const studentCourseStatusLabels: Record<StudentCourseStatus, string> = {
  ACTIVE: 'Активное',
  COMPLETED: 'Завершено',
  TRANSFERRED: 'Переведено',
  WITHDRAWN: 'Выбыл',
}

export const studentCourseStatusTones: Record<StudentCourseStatus, BadgeTone> = {
  ACTIVE: 'success',
  COMPLETED: 'info',
  TRANSFERRED: 'warning',
  WITHDRAWN: 'neutral',
}

export type AssessmentType =
  'EXAM' | 'CREDIT' | 'GRADED_CREDIT' | 'COURSE_WORK' | 'COURSE_PROJECT' | 'OTHER'

export const assessmentTypeLabels: Record<AssessmentType, string> = {
  EXAM: 'Экзамен',
  CREDIT: 'Зачёт',
  GRADED_CREDIT: 'Дифференцированный зачёт',
  COURSE_WORK: 'Курсовая работа',
  COURSE_PROJECT: 'Курсовой проект',
  OTHER: 'Другое',
}

export function assessmentTypeLabel(value: string): string {
  return assessmentTypeLabels[value as AssessmentType] ?? value
}
