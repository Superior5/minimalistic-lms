export interface GroupFormFields {
  code: string
  name: string
  description: string
  admissionYear: string
  academicYearId: string
  studyYear: string
}

export type GroupFormErrors = Partial<Record<keyof GroupFormFields, string>>

export interface GroupFormPayload {
  code: string
  name: string
  description: string | null
  admissionYear: number
  academicYearId?: string
  studyYear?: number
}

export interface StateFormFields {
  academicYearId: string
  studyYear: string
}

export type StateFormErrors = Partial<Record<keyof StateFormFields, string>>

export interface StateFormPayload {
  academicYearId?: string
  studyYear: number
}

function validateStudyYear(value: string): string {
  const trimmed = value.trim()
  if (!/^\d+$/.test(trimmed)) return 'Укажите целое число'
  const number = Number(trimmed)
  if (number < 1 || number > 32767) return 'Курс должен быть от 1 до 32767'
  return ''
}

export function validateGroupForm(
  fields: GroupFormFields,
  options: { create: boolean },
): GroupFormErrors {
  const errors: GroupFormErrors = {}
  const code = fields.code.trim()
  if (!code) errors.code = 'Введите код группы'
  else if (code.length > 50) errors.code = 'Не более 50 символов'
  const name = fields.name.trim()
  if (!name) errors.name = 'Введите название группы'
  else if (name.length > 255) errors.name = 'Не более 255 символов'
  if (fields.description.trim().length > 5000) errors.description = 'Не более 5000 символов'
  const admission = fields.admissionYear.trim()
  if (!/^\d+$/.test(admission)) {
    errors.admissionYear = 'Укажите год целым числом'
  } else {
    const year = Number(admission)
    if (year < 1900 || year > 2200) errors.admissionYear = 'Год поступления: от 1900 до 2200'
  }
  if (options.create) {
    if (!fields.academicYearId) errors.academicYearId = 'Выберите учебный год'
    const studyError = validateStudyYear(fields.studyYear)
    if (studyError) errors.studyYear = studyError
  }
  return errors
}

export function validateStateForm(
  fields: StateFormFields,
  options: { create: boolean },
): StateFormErrors {
  const errors: StateFormErrors = {}
  if (options.create && !fields.academicYearId) errors.academicYearId = 'Выберите учебный год'
  const studyError = validateStudyYear(fields.studyYear)
  if (studyError) errors.studyYear = studyError
  return errors
}
