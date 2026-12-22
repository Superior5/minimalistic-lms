import { describe, expect, it } from 'vitest'
import { validateTermForm, validateYearForm } from './validation'

const year = { startDate: '2026-09-01', endDate: '2027-06-30' }

describe('academic form validation', () => {
  it('validates year names and inclusive date periods', () => {
    expect(
      validateYearForm({ name: ' 2026/2027 ', startDate: '2026-09-01', endDate: '2027-06-30' }),
    ).toEqual({})
    expect(validateYearForm({ name: '', startDate: '', endDate: '' })).toEqual({
      name: 'Введите название учебного года',
      startDate: 'Укажите дату начала',
      endDate: 'Укажите дату окончания',
    })
    expect(
      validateYearForm({ name: '2026/2027', startDate: '2027-06-30', endDate: '2027-06-30' }),
    ).toEqual({ endDate: 'Дата окончания должна быть позже даты начала' })
  })

  it('skips date validation when active year dates are locked', () => {
    expect(
      validateYearForm(
        { name: '2026/2027', startDate: '2027-06-30', endDate: '2026-09-01' },
        { datesLocked: true },
      ),
    ).toEqual({})
  })

  it('validates term fields and containment inside the selected year', () => {
    expect(
      validateTermForm(
        { number: '1', name: 'Осенний семестр', startDate: '2026-09-01', endDate: '2027-01-31' },
        year,
      ),
    ).toEqual({})
    expect(
      validateTermForm(
        { number: '0', name: '', startDate: '2026-08-01', endDate: '2027-07-01' },
        year,
      ),
    ).toEqual({
      number: 'Введите целое число от 1 до 32767',
      name: 'Введите название семестра',
      period: 'Семестр должен быть внутри границ учебного года',
    })
  })
})
