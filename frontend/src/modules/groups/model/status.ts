import type { GroupStatus, StateStatus, YearView } from '../api/groupsApi'

type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info'

export const groupStatuses: readonly GroupStatus[] = ['ACTIVE', 'ARCHIVED', 'GRADUATED']

export const groupStatusLabels: Record<GroupStatus, string> = {
  ACTIVE: 'Активная',
  ARCHIVED: 'Архивная',
  GRADUATED: 'Выпущена',
}

export const groupStatusTones: Record<GroupStatus, BadgeTone> = {
  ACTIVE: 'success',
  ARCHIVED: 'neutral',
  GRADUATED: 'info',
}

export const stateStatusLabels: Record<StateStatus, string> = {
  ACTIVE: 'Состав активен',
  ARCHIVED: 'Состав архивный',
  GRADUATED: 'Состав выпущен',
}

export const stateStatusTones: Record<StateStatus, BadgeTone> = {
  ACTIVE: 'success',
  ARCHIVED: 'neutral',
  GRADUATED: 'info',
}

export type YearStatus = YearView['status']

export const yearStatusLabels: Record<YearStatus, string> = {
  PLANNED: 'Запланирован',
  ACTIVE: 'Активный',
  CLOSED: 'Закрытый',
}

export const yearStatusTones: Record<YearStatus, BadgeTone> = {
  PLANNED: 'warning',
  ACTIVE: 'success',
  CLOSED: 'neutral',
}
