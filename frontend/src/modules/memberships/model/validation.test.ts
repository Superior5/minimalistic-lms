import { describe, expect, it } from 'vitest'
import {
  buildEnrollmentPayload,
  validateCloseStatus,
  validateEnrollmentForm,
  type EnrollmentFormFields,
} from './validation'

const base: EnrollmentFormFields = {
  mode: 'CREATE_NEW',
  email: 'student@example.test',
  lastName: 'Иванов',
  firstName: 'Иван',
  middleName: 'Петрович',
  studentNumber: '20260001',
}

describe('enrollment form validation', () => {
  it('requires identity fields only for a new account', () => {
    expect(
      validateEnrollmentForm({
        ...base,
        email: '',
        lastName: '',
        firstName: '',
      }),
    ).toEqual({
      email: 'Введите электронную почту',
      lastName: 'Введите фамилию',
      firstName: 'Введите имя',
    })
    expect(
      validateEnrollmentForm({
        ...base,
        mode: 'EXISTING',
        email: 'bad',
        lastName: '',
        firstName: '',
      }),
    ).toEqual({ email: 'Введите корректный email' })
  })

  it('builds explicit mode payloads without fallback fields', () => {
    expect(buildEnrollmentPayload(base)).toEqual({
      mode: 'CREATE_NEW',
      email: 'student@example.test',
      lastName: 'Иванов',
      firstName: 'Иван',
      middleName: 'Петрович',
      studentNumber: '20260001',
    })
    expect(buildEnrollmentPayload({ ...base, mode: 'EXISTING' })).toEqual({
      mode: 'EXISTING',
      email: 'student@example.test',
    })
  })
})

describe('close status validation', () => {
  it('requires one of the closable statuses', () => {
    expect(validateCloseStatus('')).toBe('Выберите статус закрытия')
    expect(validateCloseStatus('ACTIVE')).toBe('Выберите статус закрытия')
    expect(validateCloseStatus('TRANSFERRED')).toBe('Выберите статус закрытия')
    expect(validateCloseStatus('EXPELLED')).toBe('')
  })
})
