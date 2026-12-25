import { describe, expect, it } from 'vitest'
import { ApiError } from '@/shared/api'
import { membershipErrorMessage } from './errors'
import {
  blockingReasonLabel,
  candidateReasonLabel,
  eligibleMembershipIds,
  rolloverConflicts,
  toggleMembershipSelection,
} from './rollover'
import type { RolloverCandidate } from '../api/membershipsApi'

function apiError(overrides: {
  reason?: 'http' | 'network' | 'aborted' | 'unconfigured'
  statusCode?: number
  code?: string
  details?: unknown
}) {
  return new ApiError({
    reason: overrides.reason ?? 'http',
    statusCode: overrides.statusCode,
    code: overrides.code,
    messages: ['server message'],
    details: overrides.details,
  })
}

describe('membership errors', () => {
  it('maps stable membership, enrollment and rollover codes', () => {
    expect(
      membershipErrorMessage(apiError({ statusCode: 409, code: 'MEMBERSHIP_ALREADY_EXISTS' })),
    ).toContain('уже есть активный период')
    expect(
      membershipErrorMessage(
        apiError({ statusCode: 409, code: 'TRANSFER_ACADEMIC_YEAR_MISMATCH' }),
      ),
    ).toContain('одного учебного года')
    expect(
      membershipErrorMessage(apiError({ statusCode: 409, code: 'ROLLOVER_MEMBERSHIP_CONFLICT' })),
    ).toContain('проверьте выбор')
    expect(membershipErrorMessage(apiError({ statusCode: 429 }))).toContain('Слишком много попыток')
    expect(
      membershipErrorMessage(apiError({ statusCode: 404, code: 'MEMBERSHIP_NOT_FOUND' })),
    ).toBe('Период обучения не найден.')
    expect(membershipErrorMessage(apiError({ reason: 'network' }))).toContain(
      'Не удалось связаться с сервером',
    )
  })
})

describe('rollover helpers', () => {
  const candidate = (id: string, eligible: boolean): RolloverCandidate => ({
    membershipId: id,
    student: null,
    eligible,
    reason: eligible ? null : 'TARGET_MEMBERSHIP_ALREADY_EXISTS',
  })

  it('parses conflict details and labels reasons', () => {
    const error = apiError({
      statusCode: 409,
      code: 'ROLLOVER_MEMBERSHIP_CONFLICT',
      details: {
        conflicts: [
          { membershipId: 'm1', reason: 'MEMBERSHIP_ALREADY_CLOSED' },
          { membershipId: 'bad' },
        ],
      },
    })
    expect(rolloverConflicts(error)).toEqual([
      { membershipId: 'm1', reason: 'MEMBERSHIP_ALREADY_CLOSED' },
    ])
    expect(rolloverConflicts(new Error('x'))).toEqual([])
    expect(candidateReasonLabel('TARGET_MEMBERSHIP_ALREADY_EXISTS')).toContain('целевом составе')
    expect(blockingReasonLabel('SOURCE_ACADEMIC_YEAR_NOT_CLOSED')).toContain('не закрыт')
  })

  it('computes eligible ids and toggles selection', () => {
    const items = [candidate('m1', true), candidate('m2', false), candidate('m3', true)]
    expect(eligibleMembershipIds(items)).toEqual(['m1', 'm3'])
    expect(toggleMembershipSelection(['m1'], 'm3', true)).toEqual(['m1', 'm3'])
    expect(toggleMembershipSelection(['m1', 'm3'], 'm1', false)).toEqual(['m3'])
  })
})
