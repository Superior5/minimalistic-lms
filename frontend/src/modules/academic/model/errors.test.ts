import { describe, expect, it } from 'vitest'
import { ApiError, httpError, withApiErrorContext } from '@/shared/api'
import { academicErrorMessage, blockingOfferings } from './errors'

const offering = {
  id: '22222222-2222-4222-8222-222222222222',
  courseId: '33333333-3333-4333-8333-333333333333',
  title: 'Математический анализ',
  code: 'MATH-101',
  status: 'ACTIVE',
}

function conflict(code: string, details: Record<string, unknown> = {}) {
  return httpError(
    { statusCode: 409, code, message: code.toLowerCase(), ...details },
    new Response(null, { status: 409 }),
  )
}

describe('academic errors', () => {
  it('maps stable business codes to Russian messages', () => {
    expect(academicErrorMessage(conflict('ACADEMIC_YEAR_DATE_OVERLAP'))).toBe(
      'Даты учебного года пересекаются с другим учебным годом.',
    )
    expect(academicErrorMessage(conflict('ACTIVE_ACADEMIC_YEAR_EXISTS'))).toBe(
      'Сначала закройте текущий активный учебный год.',
    )
    expect(academicErrorMessage(conflict('ACADEMIC_TERM_CLOSED'))).toBe(
      'Семестр закрыт: его параметры изменить нельзя.',
    )
    expect(
      academicErrorMessage(new ApiError({ reason: 'network', messages: ['offline'] })),
    ).toContain('Не удалось связаться с сервером')
    expect(
      academicErrorMessage(
        new ApiError({
          reason: 'http',
          statusCode: 403,
          code: 'PASSWORD_CHANGE_REQUIRED',
          messages: [],
        }),
      ),
    ).toBe('Сначала смените временный пароль.')
    expect(
      academicErrorMessage(new ApiError({ reason: 'http', statusCode: 404, messages: [] })),
    ).toBe('Запись не найдена.')
  })

  it('extracts blocking offerings and keeps details across error context', () => {
    const error = conflict('ACADEMIC_TERM_HAS_OFFERINGS', {
      blockingOfferings: [offering, { id: 'incomplete' }],
    })
    expect(blockingOfferings(error)).toEqual([offering])
    const wrapped = withApiErrorContext(error, { sessionExpired: true })
    expect(blockingOfferings(wrapped)).toEqual([offering])
    expect(blockingOfferings(conflict('ACADEMIC_TERM_HAS_OFFERINGS'))).toEqual([])
    expect(blockingOfferings(new Error('not an api error'))).toEqual([])
  })
})
