import { ApiError } from '@/shared/api'
import type { RolloverCandidate } from '../api/membershipsApi'

export interface RolloverConflictItem {
  membershipId: string
  reason: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function rolloverConflicts(error: unknown): RolloverConflictItem[] {
  if (!(error instanceof ApiError) || !isRecord(error.details)) return []
  const raw = error.details.conflicts
  if (!Array.isArray(raw)) return []
  return raw.flatMap((item) => {
    if (!isRecord(item)) return []
    if (typeof item.membershipId !== 'string' || typeof item.reason !== 'string') return []
    return [{ membershipId: item.membershipId, reason: item.reason }]
  })
}

export const candidateReasonLabels: Record<string, string> = {
  STUDENT_ACCOUNT_INACTIVE: 'Аккаунт студента заблокирован',
  STUDENT_ACCOUNT_UNAVAILABLE: 'Аккаунт недоступен для зачисления',
  STUDENT_PROFILE_INVALID: 'Профиль студента заполнен неполно',
  TARGET_MEMBERSHIP_ALREADY_EXISTS: 'Уже есть активный период в целевом составе',
  TARGET_MEMBERSHIP_PERIOD_OVERLAP: 'Периоды пересекаются в целевом составе',
  MEMBERSHIP_ALREADY_CLOSED: 'Период уже закрыт',
  MEMBERSHIP_TIME_CONFLICT: 'Конфликт времени периода',
}

export const blockingReasonLabels: Record<string, string> = {
  SOURCE_ACADEMIC_YEAR_NOT_CLOSED: 'Исходный учебный год ещё не закрыт.',
}

export function candidateReasonLabel(reason: string | null | undefined): string {
  if (!reason) return ''
  return candidateReasonLabels[reason] ?? 'Конфликт данных периода'
}

export function blockingReasonLabel(reason: string): string {
  return blockingReasonLabels[reason] ?? 'Перевод временно недоступен.'
}

export function eligibleMembershipIds(items: readonly RolloverCandidate[]): string[] {
  return items.filter((item) => item.eligible).map((item) => item.membershipId)
}

export function toggleMembershipSelection(
  selected: readonly string[],
  membershipId: string,
  checked: boolean,
): string[] {
  if (checked) return selected.includes(membershipId) ? [...selected] : [...selected, membershipId]
  return selected.filter((id) => id !== membershipId)
}
