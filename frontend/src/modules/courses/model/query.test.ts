import { describe, expect, it } from 'vitest'
import {
  courseListQuery,
  courseQuery,
  offeringListQuery,
  parseCourseQuery,
  parseStudentCourseQuery,
  parseSubjectQuery,
  studentCourseListQuery,
  studentCourseQuery,
  subjectListQuery,
  subjectQuery,
} from './query'

const SUBJECT_ID = '11111111-1111-4111-8111-111111111111'
const COURSE_ID = '22222222-2222-4222-8222-222222222222'
const OFFERING_ID = '33333333-3333-4333-8333-333333333333'
const TERM_ID = '44444444-4444-4444-8444-444444444444'

describe('subject list query', () => {
  it('parses and serializes search and pagination', () => {
    expect(parseSubjectQuery({})).toEqual({ page: 1, search: '' })
    expect(parseSubjectQuery({ page: '3', search: ['Математика'] })).toEqual({
      page: 3,
      search: 'Математика',
    })
    expect(parseSubjectQuery({ page: '0' })).toEqual({ page: 1, search: '' })
    expect(subjectQuery({ page: 1, search: '  ' })).toEqual({})
    expect(subjectQuery({ page: 2, search: '  Математика ' })).toEqual({
      page: '2',
      search: 'Математика',
    })
    expect(subjectListQuery({ page: 1, search: '  ' })).toEqual({ page: 1, limit: 20 })
    expect(subjectListQuery({ page: 2, search: ' Математика ' })).toEqual({
      page: 2,
      limit: 20,
      search: 'Математика',
    })
  })
})

describe('course list query', () => {
  it('parses and normalizes URL filters including selected course', () => {
    expect(parseCourseQuery({})).toEqual({
      page: 1,
      search: '',
      status: undefined,
      subjectId: undefined,
      courseId: undefined,
      offeringId: undefined,
      offeringPage: 1,
      offeringStatus: undefined,
      offeringTermId: undefined,
    })
    expect(
      parseCourseQuery({
        page: '2',
        search: 'Алгебра',
        status: 'DRAFT',
        subjectId: SUBJECT_ID,
        course: COURSE_ID,
        offering: OFFERING_ID,
        offeringPage: '3',
        offeringStatus: 'COMPLETED',
        offeringTermId: TERM_ID,
      }),
    ).toEqual({
      page: 2,
      search: 'Алгебра',
      status: 'DRAFT',
      subjectId: SUBJECT_ID,
      courseId: COURSE_ID,
      offeringId: OFFERING_ID,
      offeringPage: 3,
      offeringStatus: 'COMPLETED',
      offeringTermId: TERM_ID,
    })
    expect(
      parseCourseQuery({
        page: '0',
        status: 'UNKNOWN',
        subjectId: 'bad',
        course: 'bad',
        offering: 'bad',
        offeringPage: '0',
        offeringStatus: 'UNKNOWN',
        offeringTermId: 'bad',
      }),
    ).toEqual({
      page: 1,
      search: '',
      status: undefined,
      subjectId: undefined,
      courseId: undefined,
      offeringId: undefined,
      offeringPage: 1,
      offeringStatus: undefined,
      offeringTermId: undefined,
    })
  })

  it('omits defaults and preserves the selected course and offering in the route', () => {
    expect(
      courseQuery({
        page: 1,
        search: ' ',
        status: undefined,
        subjectId: undefined,
        courseId: undefined,
        offeringId: undefined,
        offeringPage: 1,
        offeringStatus: undefined,
        offeringTermId: undefined,
      }),
    ).toEqual({})
    expect(
      courseQuery({
        page: 2,
        search: ' Алгебра ',
        status: 'ACTIVE',
        subjectId: SUBJECT_ID,
        courseId: COURSE_ID,
        offeringId: OFFERING_ID,
        offeringPage: 3,
        offeringStatus: 'COMPLETED',
        offeringTermId: TERM_ID,
      }),
    ).toEqual({
      page: '2',
      search: 'Алгебра',
      status: 'ACTIVE',
      subjectId: SUBJECT_ID,
      course: COURSE_ID,
      offering: OFFERING_ID,
      offeringPage: '3',
      offeringStatus: 'COMPLETED',
      offeringTermId: TERM_ID,
    })
  })

  it('builds course and offering list requests with independent filters', () => {
    const filters = {
      page: 1,
      search: ' Алгебра ',
      status: 'DRAFT' as const,
      subjectId: SUBJECT_ID,
      courseId: COURSE_ID,
      offeringId: OFFERING_ID,
      offeringPage: 3,
      offeringStatus: 'COMPLETED' as const,
      offeringTermId: TERM_ID,
    }
    expect(courseListQuery(filters)).toEqual({
      page: 1,
      limit: 20,
      search: 'Алгебра',
      status: 'DRAFT',
      subjectId: SUBJECT_ID,
    })
    expect(offeringListQuery(filters)).toEqual({
      page: 3,
      limit: 10,
      status: 'COMPLETED',
      academicTermId: TERM_ID,
    })
    expect(
      courseListQuery({
        ...filters,
        search: '',
        status: undefined,
        subjectId: undefined,
        offeringPage: 1,
        offeringStatus: undefined,
        offeringTermId: undefined,
      }),
    ).toEqual({ page: 1, limit: 20 })
    expect(
      offeringListQuery({
        ...filters,
        offeringPage: 1,
        offeringStatus: undefined,
        offeringTermId: undefined,
      }),
    ).toEqual({ page: 1, limit: 10 })
  })
})

describe('student course query', () => {
  it('parses status filters and pagination', () => {
    expect(parseStudentCourseQuery({})).toEqual({ page: 1, status: undefined })
    expect(parseStudentCourseQuery({ page: '4', status: 'COMPLETED' })).toEqual({
      page: 4,
      status: 'COMPLETED',
    })
    expect(parseStudentCourseQuery({ page: '0', status: 'UNKNOWN' })).toEqual({
      page: 1,
      status: undefined,
    })
    expect(studentCourseQuery({ page: 1, status: undefined })).toEqual({})
    expect(studentCourseQuery({ page: 3, status: 'WITHDRAWN' })).toEqual({
      page: '3',
      status: 'WITHDRAWN',
    })
    expect(studentCourseListQuery({ page: 1, status: undefined })).toEqual({
      page: 1,
      limit: 20,
    })
    expect(studentCourseListQuery({ page: 2, status: 'ACTIVE' })).toEqual({
      page: 2,
      limit: 20,
      status: 'ACTIVE',
    })
  })
})
