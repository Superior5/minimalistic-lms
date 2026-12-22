import type { TermView, YearView } from '../api/academicApi'
import { formatDate } from './dates'

type Period = Pick<YearView, 'startDate' | 'endDate'>
const day = 86400000
export function days(start: string, end: string) {
  return (Date.parse(end) - Date.parse(start)) / day
}
export function shiftDay(value: string, offset: number) {
  return new Date(Date.parse(value) + offset * day).toISOString().slice(0, 10)
}
export function timeline(
  year: Period,
  terms: readonly Pick<TermView, 'number' | 'startDate' | 'endDate'>[],
) {
  const segments: {
    label: string
    description: string
    length: number
    gap: boolean
    alternate: boolean
  }[] = []
  let alternate = false
  function append(start: string, end: string, number?: number) {
    const length = days(start, end) + 1
    if (length <= 0) return
    const label = number ? 'Семестр ' + number : 'Без семестра'
    segments.push({
      label,
      description: label + ' · ' + formatDate(start) + ' — ' + formatDate(end),
      length,
      gap: !number,
      alternate,
    })
  }
  let cursor = year.startDate
  for (const term of [...terms].sort((a, b) => a.startDate.localeCompare(b.startDate))) {
    if (cursor < term.startDate) append(cursor, shiftDay(term.startDate, -1))
    append(term.startDate, term.endDate, term.number)
    if (term.endDate >= year.endDate) return segments
    alternate = !alternate
    cursor = shiftDay(term.endDate, 1)
  }
  append(cursor, year.endDate)
  return segments
}
