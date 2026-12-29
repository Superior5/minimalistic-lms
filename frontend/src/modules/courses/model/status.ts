import type { CourseStatus, OfferingStatus, StudentCourseStatus } from '../api/coursesApi'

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

export const offeringStatuses: readonly OfferingStatus[] = [
  'DRAFT',
  'ACTIVE',
  'COMPLETED',
  'ARCHIVED',
]

export const offeringStatusLabels: Record<OfferingStatus, string> = {
  DRAFT: 'Черновик',
  ACTIVE: 'Активный',
  COMPLETED: 'Завершён',
  ARCHIVED: 'В архиве',
}

export const offeringStatusTones: Record<OfferingStatus, BadgeTone> = {
  DRAFT: 'warning',
  ACTIVE: 'success',
  COMPLETED: 'info',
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

export const enrollmentStatuses: readonly StudentCourseStatus[] = studentCourseStatuses
export const enrollmentStatusLabels = studentCourseStatusLabels
export const enrollmentStatusTones = studentCourseStatusTones

const nextEnrollmentStatuses: Record<StudentCourseStatus, readonly StudentCourseStatus[]> = {
  ACTIVE: ['COMPLETED', 'TRANSFERRED', 'WITHDRAWN'],
  COMPLETED: ['ACTIVE'],
  TRANSFERRED: ['ACTIVE'],
  WITHDRAWN: ['ACTIVE'],
}

export function enrollmentNextStatuses(
  status: StudentCourseStatus,
): readonly StudentCourseStatus[] {
  return nextEnrollmentStatuses[status]
}

export type ManualOverride = 'INCLUDE' | 'EXCLUDE' | null

export const manualOverrideLabels: Record<'INCLUDE' | 'EXCLUDE', string> = {
  INCLUDE: 'Включён вручную',
  EXCLUDE: 'Исключён вручную',
}

export const syncActionLabels: Record<'ADD' | 'REMOVE' | 'NONE', string> = {
  ADD: 'Добавить',
  REMOVE: 'Исключить',
  NONE: 'Без изменений',
}

export const syncActionTones: Record<'ADD' | 'REMOVE' | 'NONE', BadgeTone> = {
  ADD: 'success',
  REMOVE: 'danger',
  NONE: 'neutral',
}

export type AssessmentType =
  'EXAM' | 'CREDIT' | 'GRADED_CREDIT' | 'COURSE_WORK' | 'COURSE_PROJECT' | 'OTHER'

export const assessmentTypes: readonly AssessmentType[] = [
  'EXAM',
  'CREDIT',
  'GRADED_CREDIT',
  'COURSE_WORK',
  'COURSE_PROJECT',
  'OTHER',
]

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

const enrollmentReasonMessages: Record<string, string> = {
  ACTIVE_GROUP_GROUND: 'Активная группа',
  MANUAL_INCLUDE: 'Ручное включение',
  MANUAL_EXCLUDE: 'Ручное исключение',
  MANUAL_OVERRIDE: 'Индивидуальное правило',
  NO_ACTIVE_GROUP_GROUND: 'Нет активной группы',
  NO_GROUNDS: 'Нет оснований',
}

export function enrollmentReasonLabel(reason: string | null | undefined): string {
  if (!reason) return ''
  return enrollmentReasonMessages[reason] ?? reason
}
