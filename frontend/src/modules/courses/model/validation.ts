import type { AssessmentType } from './status'

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface SubjectFormFields {
  name: string
  code: string
  description: string
}

export type SubjectFormErrors = Partial<Record<keyof SubjectFormFields, string>>

export interface SubjectFormPayload {
  name: string
  code: string | null
  description: string | null
}

export function validateSubjectForm(fields: SubjectFormFields): SubjectFormErrors {
  const errors: SubjectFormErrors = {}
  const name = fields.name.trim()
  if (!name) errors.name = 'Введите название дисциплины'
  else if (name.length > 255) errors.name = 'Не более 255 символов'
  const code = fields.code.trim()
  if (code.length > 50) errors.code = 'Не более 50 символов'
  if (fields.description.trim().length > 5000) errors.description = 'Не более 5000 символов'
  return errors
}

export function subjectFormPayload(fields: SubjectFormFields): SubjectFormPayload {
  const code = fields.code.trim()
  const description = fields.description.trim()
  return {
    name: fields.name.trim(),
    code: code || null,
    description: description || null,
  }
}

export interface CourseFormFields {
  subjectId: string
  title: string
  description: string
  coverId: string
  color: string
}

export type CourseFormErrors = Partial<Record<keyof CourseFormFields, string>>

export interface CourseFormPayload {
  subjectId: string
  title: string
  description: string | null
  coverId: string | null
  color: string | null
}

export function validateCourseForm(fields: CourseFormFields): CourseFormErrors {
  const errors: CourseFormErrors = {}
  if (!fields.subjectId) errors.subjectId = 'Выберите дисциплину'
  else if (!uuidPattern.test(fields.subjectId)) errors.subjectId = 'Выберите дисциплину из списка'
  const title = fields.title.trim()
  if (!title) errors.title = 'Введите название курса'
  else if (title.length > 255) errors.title = 'Не более 255 символов'
  if (fields.description.trim().length > 5000) errors.description = 'Не более 5000 символов'
  if (fields.coverId.trim().length > 100) errors.coverId = 'Не более 100 символов'
  if (fields.color.trim().length > 50) errors.color = 'Не более 50 символов'
  return errors
}

export function courseFormPayload(fields: CourseFormFields): CourseFormPayload {
  const description = fields.description.trim()
  const coverId = fields.coverId.trim()
  const color = fields.color.trim()
  return {
    subjectId: fields.subjectId,
    title: fields.title.trim(),
    description: description || null,
    coverId: coverId || null,
    color: color || null,
  }
}

export interface OfferingFormFields {
  academicTermId: string
  title: string
  code: string
  academicHours: string
  credits: string
  assessmentTypes: AssessmentType[]
}

export type OfferingFormErrors = Partial<Record<keyof OfferingFormFields, string>>

export interface OfferingFormPayload {
  academicTermId?: string
  title: string | null
  code: string | null
  academicHours: number | null
  credits: number | null
  assessmentTypes: AssessmentType[]
}

function parseCredits(value: string): number | null | undefined {
  const trimmed = value.trim()
  if (!trimmed) return null
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(trimmed)) return undefined
  const number = Number(trimmed.replace(',', '.'))
  if (!Number.isFinite(number) || number < 0.01 || number > 100) return undefined
  return number
}

export function validateOfferingForm(
  fields: OfferingFormFields,
  options: { create: boolean },
): OfferingFormErrors {
  const errors: OfferingFormErrors = {}
  if (options.create) {
    if (!fields.academicTermId) errors.academicTermId = 'Выберите семестр'
    else if (!uuidPattern.test(fields.academicTermId))
      errors.academicTermId = 'Выберите семестр из списка'
  }
  if (fields.title.trim().length > 255) errors.title = 'Не более 255 символов'
  if (fields.code.trim().length > 50) errors.code = 'Не более 50 символов'
  const hours = fields.academicHours.trim()
  if (hours) {
    if (!/^\d+$/.test(hours)) errors.academicHours = 'Укажите целое число от 1 до 5000'
    else {
      const number = Number(hours)
      if (number < 1 || number > 5000) errors.academicHours = 'Укажите целое число от 1 до 5000'
    }
  }
  if (parseCredits(fields.credits) === undefined)
    errors.credits = 'Укажите число от 0,01 до 100 (не более 2 знаков после запятой)'
  return errors
}

export function offeringFormPayload(
  fields: OfferingFormFields,
  options: { create: boolean },
): OfferingFormPayload {
  const title = fields.title.trim()
  const code = fields.code.trim()
  const hours = fields.academicHours.trim()
  const credits = parseCredits(fields.credits)
  return {
    ...(options.create ? { academicTermId: fields.academicTermId } : {}),
    title: title || null,
    code: code || null,
    academicHours: hours ? Number(hours) : null,
    credits: credits === undefined ? null : credits,
    assessmentTypes: [...fields.assessmentTypes],
  }
}
