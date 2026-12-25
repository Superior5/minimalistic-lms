import { describe, expect, it } from 'vitest'
import { ApiError } from '@/shared/api'
import { groupErrorMessage } from './errors'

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

describe('group error messages', () => {
  it('maps stable domain codes and statuses', () => {
    expect(
      groupErrorMessage(apiError({ statusCode: 409, code: 'GROUP_CODE_ALREADY_EXISTS' })),
    ).toBe('Группа с таким кодом уже существует.')
    expect(
      groupErrorMessage(
        apiError({ statusCode: 409, code: 'GROUP_ACADEMIC_YEAR_HAS_OPEN_MEMBERSHIPS' }),
      ),
    ).toContain('сначала закройте или переведите студентов')
    expect(
      groupErrorMessage(apiError({ statusCode: 400, code: 'GROUP_ADMISSION_CONFLICT' })),
    ).toContain('Год поступления не может быть позже')
    expect(groupErrorMessage(apiError({ statusCode: 403, code: 'TEACHER_PROFILE_REQUIRED' }))).toBe(
      'Для работы с группами нужен профиль преподавателя.',
    )
    expect(
      groupErrorMessage(apiError({ statusCode: 404, code: 'GROUP_ACADEMIC_YEAR_NOT_FOUND' })),
    ).toBe('Годовой состав не найден.')
    expect(groupErrorMessage(apiError({ reason: 'network' }))).toContain(
      'Не удалось связаться с сервером',
    )
    expect(groupErrorMessage(new Error('unknown'))).toBe(
      'Не удалось выполнить запрос. Попробуйте ещё раз.',
    )
  })
})
