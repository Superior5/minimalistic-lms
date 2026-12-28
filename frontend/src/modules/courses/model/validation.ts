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
  if (!name) errors.name = 'Введите название предмета'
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
  if (!fields.subjectId) errors.subjectId = 'Выберите предмет'
  else if (!uuidPattern.test(fields.subjectId)) errors.subjectId = 'Выберите предмет из списка'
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
