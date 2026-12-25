import type { MembershipStatus } from '../api/studentsApi'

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

export const membershipStatusTones: Record<
  MembershipStatus,
  'neutral' | 'success' | 'warning' | 'danger' | 'info'
> = {
  ACTIVE: 'success',
  TRANSFERRED: 'info',
  EXPELLED: 'danger',
  GRADUATED: 'info',
  ACADEMIC_LEAVE: 'warning',
  COMPLETED: 'neutral',
}
