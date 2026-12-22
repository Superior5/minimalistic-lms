import { describe, expect, it } from 'vitest'
import { academicQuery, parseAcademicQuery } from './query'

const yearId = '11111111-1111-4111-8111-111111111111'

describe('academic list query', () => {
  it('parses and normalizes URL filters', () => {
    expect(parseAcademicQuery({})).toEqual({ page: 1, status: undefined, year: undefined })
    expect(parseAcademicQuery({ page: '3', status: 'ACTIVE', year: yearId })).toEqual({
      page: 3,
      status: 'ACTIVE',
      year: yearId,
    })
    expect(parseAcademicQuery({ page: '0', status: 'ARCHIVED', year: 'not-a-uuid' })).toEqual({
      page: 1,
      status: undefined,
      year: undefined,
    })
    expect(parseAcademicQuery({ page: ['2'], status: ['CLOSED'], year: [yearId] })).toEqual({
      page: 2,
      status: 'CLOSED',
      year: yearId,
    })
  })

  it('omits defaults from the URL query', () => {
    expect(academicQuery({ page: 1, status: undefined, year: undefined })).toEqual({})
    expect(academicQuery({ page: 2, status: 'PLANNED', year: yearId })).toEqual({
      status: 'PLANNED',
      page: '2',
      year: yearId,
    })
  })
})
