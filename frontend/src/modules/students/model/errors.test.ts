import { describe, expect, it } from 'vitest'
import { ApiError } from '@/shared/api'
import { studentErrorMessage } from './errors'

function apiError(overrides: {
  reason?: 'http' | 'network' | 'aborted' | 'unconfigured'
  statusCode?: number
  code?: string
}) {
  return new ApiError({
    reason: overrides.reason ?? 'http',
    statusCode: overrides.statusCode,
    code: overrides.code,
    messages: ['server message'],
  })
}

describe('student error messages', () => {
  it('maps stable domain codes and statuses', () => {
    expect(
      studentErrorMessage(apiError({ statusCode: 409, code: 'STUDENT_EMAIL_ALREADY_EXISTS' })),
    ).toBe('Пользователь с таким email уже существует.')
    expect(
      studentErrorMessage(apiError({ statusCode: 403, code: 'ADMIN_ACCOUNT_PROTECTED' })),
    ).toBe('Учётная запись администратора защищена от этого действия.')
    expect(studentErrorMessage(apiError({ statusCode: 404 }))).toBe('Студент не найден.')
    expect(studentErrorMessage(apiError({ statusCode: 429 }))).toBe(
      'Слишком много попыток. Повторите чуть позже.',
    )
    expect(studentErrorMessage(apiError({ reason: 'network' }))).toContain(
      'Не удалось связаться с сервером',
    )
    expect(studentErrorMessage(new Error('unknown'))).toBe(
      'Не удалось выполнить запрос. Попробуйте ещё раз.',
    )
  })
})
