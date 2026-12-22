import { describe, expect, it } from 'vitest'
import { parseTeacherQuery, teacherQuery } from './query'

describe('teacher list query', () => {
  it('parses and normalizes URL filters', () => {
    expect(parseTeacherQuery({})).toEqual({ page: 1, search: '', isActive: undefined })
    expect(parseTeacherQuery({ page: '3', search: 'Иванов', isActive: 'false' })).toEqual({
      page: 3,
      search: 'Иванов',
      isActive: false,
    })
    expect(parseTeacherQuery({ page: '0', search: ['Петров'], isActive: 'yes' })).toEqual({
      page: 1,
      search: 'Петров',
      isActive: undefined,
    })
  })

  it('omits defaults from the URL query', () => {
    expect(teacherQuery({ page: 1, search: '  ', isActive: undefined })).toEqual({})
    expect(teacherQuery({ page: 2, search: '  Иванов ', isActive: true })).toEqual({
      page: '2',
      search: 'Иванов',
      isActive: 'true',
    })
  })
})
