import { describe, expect, it } from 'vitest'
import { formatDate, formatDateTime, isIsoDate } from './dates'

describe('academic dates', () => {
  it('accepts only real ISO calendar dates', () => {
    expect(isIsoDate('2026-09-01')).toBe(true)
    expect(isIsoDate('2024-02-29')).toBe(true)
    expect(isIsoDate('2026-02-29')).toBe(false)
    expect(isIsoDate('2026-13-01')).toBe(false)
    expect(isIsoDate('01.09.2026')).toBe(false)
    expect(isIsoDate('0000-01-01')).toBe(false)
  })

  it('formats dates and Moscow audit timestamps for the interface', () => {
    expect(formatDate('2026-09-01')).toBe('01.09.2026')
    expect(formatDate('invalid')).toBe('invalid')
    expect(formatDateTime('2026-09-01T09:30:00.000Z')).toBe('01.09.2026, 12:30')
    expect(formatDateTime('invalid')).toBe('invalid')
  })
})
