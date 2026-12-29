import { describe, expect, it } from 'vitest'
import { ApiError } from '@/shared/api'
import { courseErrorMessage, enrollmentSyncConflicts, syncConflictReasonLabel } from './errors'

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
    ).toBe('Дисциплина с таким кодом уже существует.')
    expect(
      courseErrorMessage(apiError({ statusCode: 409, code: 'COURSE_HAS_OFFERINGS' })),
    ).toContain('нельзя архивировать')
    expect(
      courseErrorMessage(apiError({ statusCode: 409, code: 'COURSE_SUBJECT_LOCKED' })),
    ).toContain('после создания первого потока')
    expect(
      courseErrorMessage(apiError({ statusCode: 403, code: 'TEACHER_ROLE_REQUIRED' })),
    ).toContain('только преподаватель')
    expect(courseErrorMessage(apiError({ statusCode: 404, code: 'COURSE_NOT_FOUND' }))).toBe(
      'Курс не найден.',
    )
    expect(
      courseErrorMessage(apiError({ statusCode: 409, code: 'ENROLLMENT_SYNC_CONFLICT' })),
    ).toContain('Проверьте обновлённый список')
    expect(courseErrorMessage(apiError({ reason: 'network' }))).toContain(
      'Не удалось связаться с сервером',
    )
    expect(courseErrorMessage(new Error('unknown'))).toBe(
      'Не удалось выполнить запрос. Попробуйте ещё раз.',
    )
  })

  it('extracts enrollment sync conflicts and maps their reasons', () => {
    const conflict = new ApiError({
      reason: 'http',
      statusCode: 409,
      code: 'ENROLLMENT_SYNC_CONFLICT',
      messages: ['enrollment sync conflict'],
      details: {
        conflicts: [
          {
            studentId: 'd1111111-1111-4111-8111-111111111111',
            requestedAction: 'ADD',
            proposedAction: 'NONE',
            reason: 'MANUAL_OVERRIDE',
          },
        ],
      },
    })
    expect(enrollmentSyncConflicts(conflict)).toEqual([
      {
        studentId: 'd1111111-1111-4111-8111-111111111111',
        requestedAction: 'ADD',
        proposedAction: 'NONE',
        reason: 'MANUAL_OVERRIDE',
      },
    ])
    expect(syncConflictReasonLabel('MANUAL_OVERRIDE')).toBe(
      'Для студента действует индивидуальное правило.',
    )
    expect(syncConflictReasonLabel('UNKNOWN')).toBe('Предпросмотр изменился.')
    expect(enrollmentSyncConflicts(new Error('not api'))).toEqual([])
    expect(
      enrollmentSyncConflicts(
        new ApiError({ reason: 'http', statusCode: 409, messages: [], details: {} }),
      ),
    ).toEqual([])
  })
})
