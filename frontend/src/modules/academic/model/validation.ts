import { isIsoDate } from './dates'

export interface YearFormFields {
  name: string
  startDate: string
  endDate: string
}

export interface YearFormErrors {
  name?: string
  startDate?: string
  endDate?: string
}

export interface YearFormPayload {
  name: string
  startDate?: string
  endDate?: string
}

export interface TermFormPayload {
  number: number
  name: string
  startDate: string
  endDate: string
}

export interface TermFormFields {
  number: string
  name: string
  startDate: string
  endDate: string
}

export interface TermFormErrors {
  number?: string
  name?: string
  startDate?: string
  endDate?: string
  period?: string
}

function periodErrors(
  startDate: string,
  endDate: string,
): Pick<YearFormErrors, 'startDate' | 'endDate'> {
  const errors: Pick<YearFormErrors, 'startDate' | 'endDate'> = {}
  if (!startDate) errors.startDate = 'Укажите дату начала'
  else if (!isIsoDate(startDate)) errors.startDate = 'Дата должна быть в формате ГГГГ-ММ-ДД'
  if (!endDate) errors.endDate = 'Укажите дату окончания'
  else if (!isIsoDate(endDate)) errors.endDate = 'Дата должна быть в формате ГГГГ-ММ-ДД'
  if (!errors.startDate && !errors.endDate && endDate <= startDate)
    errors.endDate = 'Дата окончания должна быть позже даты начала'
  return errors
}

export function validateYearForm(
  fields: YearFormFields,
  options: { datesLocked?: boolean } = {},
): YearFormErrors {
  const name = fields.name.trim()
  const errors: YearFormErrors = {}
  if (!name) errors.name = 'Введите название учебного года'
  else if (name.length > 20) errors.name = 'Не более 20 символов'
  if (!options.datesLocked) Object.assign(errors, periodErrors(fields.startDate, fields.endDate))
  return errors
}

export function validateTermForm(
  fields: TermFormFields,
  year: Pick<YearFormFields, 'startDate' | 'endDate'>,
): TermFormErrors {
  const number = fields.number.trim()
  const name = fields.name.trim()
  const errors: TermFormErrors = {}
  if (!number) errors.number = 'Введите номер семестра'
  else if (!/^\d+$/.test(number) || Number(number) < 1 || Number(number) > 32767)
    errors.number = 'Введите целое число от 1 до 32767'
  if (!name) errors.name = 'Введите название семестра'
  else if (name.length > 100) errors.name = 'Не более 100 символов'
  const dates = periodErrors(fields.startDate, fields.endDate)
  if (dates.startDate) errors.startDate = dates.startDate
  if (dates.endDate) errors.endDate = dates.endDate
  if (
    !errors.startDate &&
    !errors.endDate &&
    (fields.startDate < year.startDate || fields.endDate > year.endDate)
  ) {
    errors.period = 'Семестр должен быть внутри границ учебного года'
  }
  return errors
}
