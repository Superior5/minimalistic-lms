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

type Schemas = components['schemas']

it('keeps both lesson versions available for editing, preview and student reading', () => {
  type Document = Schemas['LessonDocument'] | Schemas['LessonDocumentV2']
  expectTypeOf<Document['schemaVersion']>().toEqualTypeOf<1 | 2>()
  expectTypeOf<Schemas['DraftLesson']['document']>().toEqualTypeOf<Document>()
  expectTypeOf<Schemas['StudentLesson']['document']>().toEqualTypeOf<Document>()
  expectTypeOf<Schemas['EditLessonDto']['document']>().toEqualTypeOf<Document | undefined>()
  expectTypeOf<Schemas['EditLessonDto']['expectedRevisionId']>().toEqualTypeOf<string>()
})

it('distinguishes omitted releases on publish from null in publication history', () => {
  type Releases = Schemas['LessonRelease'][]
  expectTypeOf<Schemas['PublishSectionDto']['releases']>().toEqualTypeOf<Releases | undefined>()
  expectTypeOf<Schemas['PublicationView']['releases']>().toEqualTypeOf<Releases | null>()
})
