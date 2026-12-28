const dateTimeFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Moscow',
})

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return dateTimeFormatter.format(date)
}

export interface StudentName {
  lastName: string
  firstName: string
  middleName: string | null
}

export function studentFullName(student: StudentName): string {
  return [student.lastName, student.firstName, student.middleName].filter(Boolean).join(' ')
}

const dateFormatter = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow' })
export function formatDate(value: string | null): string {
  return value ? dateFormatter.format(new Date(value)) : '—'
}
