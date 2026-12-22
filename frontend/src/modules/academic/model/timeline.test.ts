import { expect, it } from 'vitest'
import { timeline, shiftDay } from './timeline'

it('orders by dates and includes both boundaries, leap day and gaps', () => {
  const parts = timeline({ startDate: '2028-02-01', endDate: '2028-03-05' }, [
    { number: 1, startDate: '2028-03-02', endDate: '2028-03-04' },
    { number: 2, startDate: '2028-02-02', endDate: '2028-02-29' },
  ])
  expect(parts.map((p) => [p.label, p.length])).toEqual([
    ['Без семестра', 1],
    ['Семестр 2', 28],
    ['Без семестра', 1],
    ['Семестр 1', 3],
    ['Без семестра', 1],
  ])
  expect(shiftDay('2028-02-29', 1)).toBe('2028-03-01')
})
