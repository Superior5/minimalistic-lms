const dateTimeFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Moscow',
})

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'UTC',
})

const isoDatePattern = /^(?!0000)\d{4}-\d{2}-\d{2}$/
const creditsFormatter = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return dateTimeFormatter.format(date)
}

export interface PersonName {
  lastName: string
  firstName: string
  middleName: string | null
}

export function personFullName(person: PersonName): string {
  return [person.lastName, person.firstName, person.middleName].filter(Boolean).join(' ')
}

export function formatCredits(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : creditsFormatter.format(value)
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  const match = isoDatePattern.exec(value)
  if (!match) {
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return value
    return dateFormatter.format(date)
  }
  const [year, month, day] = value.split('-').map(Number) as [number, number, number]
  return dateFormatter.format(new Date(Date.UTC(year, month - 1, day)))
}
