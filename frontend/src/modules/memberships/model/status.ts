import type { CloseStatus, GroupStatus, MembershipStatus, StateView } from '../api/membershipsApi'

type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info'

export const membershipStatuses: readonly MembershipStatus[] = [
  'ACTIVE',
  'TRANSFERRED',
  'EXPELLED',
  'GRADUATED',
  'ACADEMIC_LEAVE',
  'COMPLETED',
]

export const membershipStatusLabels: Record<MembershipStatus, string> = {
  ACTIVE: 'Активное',
  TRANSFERRED: 'Переведён',
  EXPELLED: 'Отчислен',
  GRADUATED: 'Выпущен',
  ACADEMIC_LEAVE: 'Академический отпуск',
  COMPLETED: 'Завершено',
}

export const membershipStatusTones: Record<MembershipStatus, BadgeTone> = {
  ACTIVE: 'success',
  TRANSFERRED: 'info',
  EXPELLED: 'danger',
  GRADUATED: 'info',
  ACADEMIC_LEAVE: 'warning',
  COMPLETED: 'neutral',
}

export const closeStatuses: readonly CloseStatus[] = [
  'EXPELLED',
  'ACADEMIC_LEAVE',
  'GRADUATED',
  'COMPLETED',
]

export const closeStatusLabels: Record<CloseStatus, string> = {
  EXPELLED: 'Отчислен',
  ACADEMIC_LEAVE: 'Академический отпуск',
  GRADUATED: 'Выпущен',
  COMPLETED: 'Завершено',
}

export const groupStatusLabels: Record<GroupStatus, string> = {
  ACTIVE: 'Активная группа',
  ARCHIVED: 'Архивная группа',
  GRADUATED: 'Выпущенная группа',
}

export const groupStatusTones: Record<GroupStatus, BadgeTone> = {
  ACTIVE: 'success',
  ARCHIVED: 'neutral',
  GRADUATED: 'info',
}

export const stateStatusLabels: Record<StateView['status'], string> = {
  ACTIVE: 'Состав активен',
  ARCHIVED: 'Состав архивный',
  GRADUATED: 'Состав выпущен',
}

export const stateStatusTones: Record<StateView['status'], BadgeTone> = {
  ACTIVE: 'success',
  ARCHIVED: 'neutral',
  GRADUATED: 'info',
}

export const yearStatusLabels: Record<StateView['academicYear']['status'], string> = {
  PLANNED: 'Запланирован',
  ACTIVE: 'Активный',
  CLOSED: 'Закрытый',
}

export const yearStatusTones: Record<StateView['academicYear']['status'], BadgeTone> = {
  PLANNED: 'warning',
  ACTIVE: 'success',
  CLOSED: 'neutral',
}
