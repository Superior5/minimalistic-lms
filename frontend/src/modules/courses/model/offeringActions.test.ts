import { describe, expect, it } from 'vitest'
import type { OfferingView } from '../api/coursesApi'
import { offeringActions } from './offeringActions'

function offering(status: OfferingView['status']): OfferingView {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    courseId: '22222222-2222-4222-8222-222222222222',
    academicTermId: '33333333-3333-4333-8333-333333333333',
    title: 'Поток',
    code: 'FLOW-1',
    academicHours: null,
    credits: null,
    assessmentTypes: [],
    status,
    archivedAt: status === 'ARCHIVED' ? '2026-01-01T00:00:00.000Z' : null,
    academicTerm: {
      id: '33333333-3333-4333-8333-333333333333',
      academicYearId: '44444444-4444-4444-8444-444444444444',
      number: 1,
      name: 'Осенний',
      startDate: '2026-09-01',
      endDate: '2027-01-31',
      closedAt: null,
    },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
}

describe('offering actions', () => {
  it('enables transitions for open periods and active courses', () => {
    const open = { courseActive: true, periodOpen: true }
    expect(offeringActions(offering('DRAFT'), open).map((action) => action.id)).toEqual([
      'details',
      'edit',
      'activate',
      'archive',
    ])
    expect(offeringActions(offering('ACTIVE'), open).map((action) => action.id)).toEqual([
      'details',
      'edit',
      'complete',
    ])
    expect(offeringActions(offering('COMPLETED'), open).map((action) => action.id)).toEqual([
      'details',
      'edit',
      'reopen',
      'archive',
    ])
    expect(offeringActions(offering('ARCHIVED'), open).map((action) => action.id)).toEqual([
      'details',
      'edit',
    ])
  })

  it('disables mutations for closed periods, inactive courses and archived offerings', () => {
    const closed = offeringActions(offering('DRAFT'), {
      courseActive: true,
      periodOpen: false,
    })
    expect(closed.every((action) => action.id === 'details' || action.disabled)).toBe(true)
    const inactiveCourse = offeringActions(offering('DRAFT'), {
      courseActive: false,
      periodOpen: true,
    })
    expect(inactiveCourse.find((action) => action.id === 'activate')?.disabled).toBe(true)
    expect(inactiveCourse.find((action) => action.id === 'edit')?.disabled).toBe(false)
    const archived = offeringActions(offering('ARCHIVED'), {
      courseActive: true,
      periodOpen: true,
    })
    expect(archived.find((action) => action.id === 'edit')?.disabled).toBe(true)
  })
})
