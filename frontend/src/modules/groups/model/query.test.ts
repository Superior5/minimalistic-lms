import { describe, expect, it } from 'vitest'
import { groupListQuery, groupQuery, parseGroupQuery } from './query'

const YEAR_ID = '11111111-1111-4111-8111-111111111111'

describe('group list query', () => {
  it('parses and normalizes URL filters', () => {
    expect(parseGroupQuery({})).toEqual({
      page: 1,
      search: '',
      status: 'ACTIVE',
      academicYearId: undefined,
      studyYear: undefined,
    })
    expect(
      parseGroupQuery({
        page: '3',
        search: 'ИВТ',
        status: 'ARCHIVED',
        academicYearId: YEAR_ID,
        studyYear: '2',
      }),
    ).toEqual({
      page: 3,
      search: 'ИВТ',
      status: 'ARCHIVED',
      academicYearId: YEAR_ID,
      studyYear: 2,
    })
    expect(
      parseGroupQuery({
        page: '0',
        search: ['Петров'],
        status: 'UNKNOWN',
        academicYearId: 'not-a-uuid',
        studyYear: '0',
      }),
    ).toEqual({
      page: 1,
      search: 'Петров',
      status: 'ACTIVE',
      academicYearId: undefined,
      studyYear: undefined,
    })
  })

  it('omits defaults from the route query', () => {
    expect(
      groupQuery({
        page: 1,
        search: '  ',
        status: 'ACTIVE',
        academicYearId: undefined,
        studyYear: undefined,
      }),
    ).toEqual({})
    expect(
      groupQuery({
        page: 2,
        search: '  ИВТ ',
        status: 'GRADUATED',
        academicYearId: YEAR_ID,
        studyYear: 3,
      }),
    ).toEqual({
      page: '2',
      search: 'ИВТ',
      status: 'GRADUATED',
      academicYearId: YEAR_ID,
      studyYear: '3',
    })
  })

  it('builds list requests with explicit status and optional filters', () => {
    expect(
      groupListQuery({
        page: 1,
        search: '  ИВТ ',
        status: 'ACTIVE',
        academicYearId: YEAR_ID,
        studyYear: 2,
      }),
    ).toEqual({
      page: 1,
      limit: 20,
      status: 'ACTIVE',
      search: 'ИВТ',
      academicYearId: YEAR_ID,
      studyYear: 2,
    })
    expect(
      groupListQuery({
        page: 1,
        search: ' ',
        status: 'ARCHIVED',
        academicYearId: undefined,
        studyYear: undefined,
      }),
    ).toEqual({ page: 1, limit: 20, status: 'ARCHIVED' })
  })
})
