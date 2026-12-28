import { describe, expect, it } from 'vitest'
import { ApiError } from '@/shared/api'
import { courseErrorMessage } from './errors'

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

describe('course error messages', () => {
  it('maps stable domain codes and statuses', () => {
    expect(
      courseErrorMessage(apiError({ statusCode: 409, code: 'SUBJECT_CODE_ALREADY_EXISTS' })),
    ).toBe('Предмет с таким кодом уже существует.')
    expect(
      courseErrorMessage(apiError({ statusCode: 409, code: 'COURSE_HAS_OFFERINGS' })),
    ).toContain('нельзя архивировать')
    expect(
      courseErrorMessage(apiError({ statusCode: 409, code: 'COURSE_SUBJECT_LOCKED' })),
    ).toContain('после создания первого офферинга')
    expect(
      courseErrorMessage(apiError({ statusCode: 403, code: 'TEACHER_ROLE_REQUIRED' })),
    ).toContain('только преподаватель')
    expect(courseErrorMessage(apiError({ statusCode: 404, code: 'COURSE_NOT_FOUND' }))).toBe(
      'Курс не найден.',
    )
    expect(
      courseErrorMessage(apiError({ statusCode: 409, code: 'ENROLLMENT_SYNC_CONFLICT' })),
    ).toContain('Обновите предпросмотр')
    expect(courseErrorMessage(apiError({ reason: 'network' }))).toContain(
      'Не удалось связаться с сервером',
    )
    expect(courseErrorMessage(new Error('unknown'))).toBe(
      'Не удалось выполнить запрос. Попробуйте ещё раз.',
    )
  })
})
