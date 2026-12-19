import { expectTypeOf, it } from 'vitest'
import type { components } from './types'

type GroupView = components['schemas']['GroupView']
type Candidate = components['schemas']['Candidate']
type StateView = components['schemas']['StateView']
type StudentIdentity = components['schemas']['StudentIdentity']

it('keeps required nullable allOf fields typed as nullable references', () => {
  expectTypeOf<GroupView>().toHaveProperty('currentAcademicYear')
  expectTypeOf<GroupView['currentAcademicYear']>().toEqualTypeOf<StateView | null>()
  expectTypeOf<GroupView['currentAcademicYear']>().not.toEqualTypeOf<string>()

  expectTypeOf<Candidate>().toHaveProperty('student')
  expectTypeOf<Candidate['student']>().toEqualTypeOf<StudentIdentity | null>()
  expectTypeOf<Candidate['student']>().not.toEqualTypeOf<string>()
})
