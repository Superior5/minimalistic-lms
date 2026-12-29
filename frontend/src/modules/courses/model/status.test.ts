import { describe, expect, it } from 'vitest'
import { enrollmentReasonLabel } from './status'

describe('enrollment reason labels', () => {
  it('translates known sync reasons and preserves free-form text', () => {
    expect(enrollmentReasonLabel('ACTIVE_GROUP_GROUND')).toBe('Активная группа')
    expect(enrollmentReasonLabel('MANUAL_EXCLUDE')).toBe('Ручное исключение')
    expect(enrollmentReasonLabel('NO_GROUNDS')).toBe('Нет оснований')
    expect(enrollmentReasonLabel('Перевод из группы')).toBe('Перевод из группы')
    expect(enrollmentReasonLabel(null)).toBe('')
  })
})
