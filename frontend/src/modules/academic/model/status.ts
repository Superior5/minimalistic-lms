import type { YearStatus } from '../api/academicApi'

export type BadgeTone = 'neutral' | 'success' | 'info' | 'warning' | 'danger'

export const yearStatusLabels: Record<YearStatus, string> = {
  PLANNED: 'Запланирован',
  ACTIVE: 'Активный',
  CLOSED: 'Закрыт',
}

export const yearStatusTones: Record<YearStatus, BadgeTone> = {
  PLANNED: 'info',
  ACTIVE: 'success',
  CLOSED: 'neutral',
}

export function offeringStatusLabel(status: string): string {
  if (status === 'DRAFT') return 'Черновик'
  if (status === 'ACTIVE') return 'Активен'
  return status
}
