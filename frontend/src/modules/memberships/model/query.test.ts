import { describe, expect, it } from 'vitest'
import { membershipQuery, parseMembershipQuery, rosterQuery } from './query'

const GROUP_ID = '11111111-1111-4111-8111-111111111111'
const STATE_ID = '22222222-2222-4222-8222-222222222222'
const TARGET_ID = '33333333-3333-4333-8333-333333333333'

describe('membership query', () => {
  it('parses context, filters and rollover panel parameters', () => {
    expect(parseMembershipQuery({})).toEqual({
      groupId: undefined,
      stateId: undefined,
      panel: 'roster',
      targetId: undefined,
      search: '',
      status: 'ACTIVE',
      page: 1,
    })
    expect(
      parseMembershipQuery({
        group: GROUP_ID,
        state: STATE_ID,
        panel: 'rollover',
        target: TARGET_ID,
        search: 'Иванов',
        status: 'EXPELLED',
        page: '3',
      }),
    ).toEqual({
      groupId: GROUP_ID,
      stateId: STATE_ID,
      panel: 'rollover',
      targetId: TARGET_ID,
      search: 'Иванов',
      status: 'EXPELLED',
      page: 3,
    })
    expect(
      parseMembershipQuery({
        group: 'bad',
        state: 'bad',
        panel: 'other',
        target: 'bad',
        status: 'UNKNOWN',
        page: '0',
      }),
    ).toEqual({
      groupId: undefined,
      stateId: undefined,
      panel: 'roster',
      targetId: undefined,
      search: '',
      status: 'ACTIVE',
      page: 1,
    })
  })

  it('serializes clean routes and omits rollover-only fields on roster', () => {
    const base = parseMembershipQuery({ group: GROUP_ID, state: STATE_ID })
    expect(membershipQuery(base)).toEqual({ group: GROUP_ID, state: STATE_ID })
    expect(
      membershipQuery({
        ...base,
        panel: 'rollover',
        targetId: TARGET_ID,
      }),
    ).toEqual({
      group: GROUP_ID,
      state: STATE_ID,
      panel: 'rollover',
      target: TARGET_ID,
    })
    expect(
      membershipQuery({
        ...base,
        search: '  Иванов ',
        status: 'TRANSFERRED',
        page: 2,
      }),
    ).toEqual({
      group: GROUP_ID,
      state: STATE_ID,
      search: 'Иванов',
      status: 'TRANSFERRED',
      page: '2',
    })
  })

  it('builds roster requests with explicit status and optional search', () => {
    const filters = parseMembershipQuery({})
    expect(rosterQuery({ ...filters, status: 'EXPELLED', search: ' Иванов ' })).toEqual({
      page: 1,
      limit: 20,
      status: 'EXPELLED',
      search: 'Иванов',
    })
    expect(rosterQuery(filters)).toEqual({
      page: 1,
      limit: 20,
      status: 'ACTIVE',
    })
  })
})
