import { describe, expect, it } from 'vitest'
import {
  adminStudentListQuery,
  adminStudentQuery,
  parseStudentQuery,
  studentHistoryQuery,
  teacherStudentListQuery,
  teacherStudentQuery,
} from './query'

const GROUP_ID = '11111111-1111-4111-8111-111111111111'
const YEAR_ID = '22222222-2222-4222-8222-222222222222'

describe('student list query', () => {
  it('parses and normalizes URL filters', () => {
    expect(parseStudentQuery({})).toEqual({
      page: 1,
      search: '',
      isActive: undefined,
      groupId: undefined,
      academicYearId: undefined,
      membershipStatus: 'ACTIVE',
    })
    expect(
      parseStudentQuery({
        page: '3',
        search: 'Иванов',
        isActive: 'false',
        groupId: GROUP_ID,
        academicYearId: YEAR_ID,
        membershipStatus: 'EXPELLED',
      }),
    ).toEqual({
      page: 3,
      search: 'Иванов',
      isActive: false,
      groupId: GROUP_ID,
      academicYearId: YEAR_ID,
      membershipStatus: 'EXPELLED',
    })
    expect(
      parseStudentQuery({
        page: '0',
        search: ['Петров'],
        isActive: 'yes',
        groupId: 'not-a-uuid',
        membershipStatus: 'UNKNOWN',
      }),
    ).toEqual({
      page: 1,
      search: 'Петров',
      isActive: undefined,
      groupId: undefined,
      academicYearId: undefined,
      membershipStatus: 'ACTIVE',
    })
  })

  it('serializes only admin filters for the admin directory', () => {
    const filters = {
      ...parseStudentQuery({
        page: '2',
        search: '  Иванов ',
        isActive: 'true',
        groupId: GROUP_ID,
        membershipStatus: 'EXPELLED',
      }),
    }
    expect(adminStudentQuery(filters)).toEqual({
      page: '2',
      search: 'Иванов',
      isActive: 'true',
    })
    expect(adminStudentListQuery(filters)).toEqual({
      page: 2,
      limit: 20,
      search: 'Иванов',
      isActive: true,
    })
  })

  it('serializes teacher filters and omits the default membership status', () => {
    const filters = parseStudentQuery({
      page: '1',
      search: '  Иванов ',
      isActive: 'false',
      groupId: GROUP_ID,
      academicYearId: YEAR_ID,
      membershipStatus: 'TRANSFERRED',
    })
    expect(teacherStudentQuery(filters)).toEqual({
      search: 'Иванов',
      isActive: 'false',
      groupId: GROUP_ID,
      academicYearId: YEAR_ID,
      membershipStatus: 'TRANSFERRED',
    })
    expect(teacherStudentQuery(parseStudentQuery({}))).toEqual({})
    expect(teacherStudentListQuery(filters)).toEqual({
      page: 1,
      limit: 20,
      search: 'Иванов',
      isActive: false,
      groupId: GROUP_ID,
      academicYearId: YEAR_ID,
      membershipStatus: 'TRANSFERRED',
    })
  })

  it('builds history queries with optional filters', () => {
    expect(
      studentHistoryQuery({
        page: 2,
        groupId: GROUP_ID,
        academicYearId: undefined,
        status: 'ACTIVE',
      }),
    ).toEqual({ page: 2, limit: 10, groupId: GROUP_ID, status: 'ACTIVE' })
    expect(
      studentHistoryQuery({
        page: 1,
        groupId: undefined,
        academicYearId: YEAR_ID,
        status: undefined,
      }),
    ).toEqual({ page: 1, limit: 10, academicYearId: YEAR_ID })
  })
})
