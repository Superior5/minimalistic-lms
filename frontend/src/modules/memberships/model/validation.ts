import type {
  CloseStatus,
  CreateNewStudentEnrollmentDto,
  EnrollmentRequest,
  ExistingStudentEnrollmentDto,
} from '../api/membershipsApi'
import { closeStatuses } from './status'

export type EnrollmentMode = 'CREATE_NEW' | 'EXISTING'

export interface EnrollmentFormFields {
  mode: EnrollmentMode
  email: string
  lastName: string
  firstName: string
  middleName: string
  studentNumber: string
}

export type EnrollmentFormErrors = Partial<
  Record<'email' | 'lastName' | 'firstName' | 'middleName' | 'studentNumber', string>
>

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateEnrollmentForm(fields: EnrollmentFormFields): EnrollmentFormErrors {
  const errors: EnrollmentFormErrors = {}
  const email = fields.email.trim()
  if (!email) errors.email = 'Введите электронную почту'
  else if (!emailPattern.test(email)) errors.email = 'Введите корректный email'
  else if (email.length > 320) errors.email = 'Не более 320 символов'
  if (fields.mode === 'CREATE_NEW') {
    const lastName = fields.lastName.trim()
    if (!lastName) errors.lastName = 'Введите фамилию'
    else if (lastName.length > 100) errors.lastName = 'Не более 100 символов'
    const firstName = fields.firstName.trim()
    if (!firstName) errors.firstName = 'Введите имя'
    else if (firstName.length > 100) errors.firstName = 'Не более 100 символов'
    if (fields.middleName.trim().length > 100) errors.middleName = 'Не более 100 символов'
    if (fields.studentNumber.trim().length > 100) errors.studentNumber = 'Не более 100 символов'
  }
  return errors
}

export function buildEnrollmentPayload(fields: EnrollmentFormFields): EnrollmentRequest {
  const email = fields.email.trim()
  if (fields.mode === 'EXISTING') {
    const payload: ExistingStudentEnrollmentDto = { mode: 'EXISTING', email }
    return payload
  }
  const payload: CreateNewStudentEnrollmentDto = {
    mode: 'CREATE_NEW',
    email,
    firstName: fields.firstName.trim(),
    lastName: fields.lastName.trim(),
    middleName: fields.middleName.trim() || null,
    studentNumber: fields.studentNumber.trim() || null,
  }
  return payload
}

export function validateCloseStatus(value: string): string {
  return closeStatuses.includes(value as CloseStatus) ? '' : 'Выберите статус закрытия'
}
