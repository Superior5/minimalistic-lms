import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

type JsonObject = Record<string, unknown>

const root: unknown = JSON.parse(
  readFileSync(new URL('../../docs/api/openapi.json', import.meta.url), 'utf8'),
)

const objectAt = (value: unknown, name: string): JsonObject => {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new Error(name + ' must be an object')
  return value as JsonObject
}

const document = () => objectAt(root, 'document')
const components = () => objectAt(document().components, 'components')
const paths = () => objectAt(document().paths, 'paths')
const schemas = () => objectAt(components().schemas, 'components.schemas')

const schema = (name: string) => objectAt(schemas()[name], 'components.schemas.' + name)

const property = (name: string, field: string): JsonObject =>
  objectAt(objectAt(schema(name).properties, name + '.properties')[field], name + '.' + field)

const requiredFields = (name: string): string[] => {
  const fields = schema(name).required
  if (!Array.isArray(fields)) throw new Error(name + '.required must be an array')
  return (fields as unknown[]).map((field) => {
    if (typeof field !== 'string') throw new Error(name + '.required must contain strings')
    return field
  })
}

const operation = (path: string, method: string): JsonObject =>
  objectAt(objectAt(paths()[path], 'paths.' + path)[method], 'paths.' + path + '.' + method)

const successSchema = (op: JsonObject, status: string): JsonObject => {
  const responses = objectAt(op.responses, 'responses')
  const response = objectAt(responses[status], 'response ' + status)
  const content = objectAt(response.content, 'content')
  return objectAt(objectAt(content['application/json'], 'application/json').schema, 'schema')
}

it('contains the core OpenAPI document sections', () => {
  const doc = document()
  expect(doc.openapi).toMatch(/^3\.0\.\d+$/)
  const info = objectAt(doc.info, 'info')
  expect(info.title).toBe('LMS API')
  expect(info.version).toBe('3.0')
  expect(typeof info.description).toBe('string')
  expect(Object.keys(paths()).length).toBeGreaterThan(0)
  expect(Object.keys(schemas()).length).toBeGreaterThan(0)
  expect(components().securitySchemes).toBeTypeOf('object')
})

it.each([
  ['/auth/login', 'post', '201', 'LoginView'],
  ['/auth/me', 'get', '200', 'IdentityView'],
  ['/auth/change-password', 'post', '201', 'PasswordChanged'],
] as const)('%s %s documents %s response with %s schema', (path, method, status, name) => {
  expect(successSchema(operation(path, method), status)).toEqual({
    $ref: '#/components/schemas/' + name,
  })
  expect(schema(name).type).toBe('object')
})

it('requires accessToken and mustChangePassword in auth response schemas', () => {
  expect(requiredFields('LoginView')).toEqual(expect.arrayContaining(['accessToken', 'user']))
  expect(property('LoginView', 'accessToken').type).toBe('string')
  expect(property('LoginView', 'user')).toEqual({ $ref: '#/components/schemas/LoginUser' })
  for (const name of ['LoginUser', 'IdentityView']) {
    expect(requiredFields(name)).toContain('mustChangePassword')
    expect(property(name, 'mustChangePassword').type).toBe('boolean')
  }
})

it('declares bearer JWT authentication and protects the documented auth endpoints', () => {
  const schemes = objectAt(components().securitySchemes, 'components.securitySchemes')
  expect(schemes.bearer).toEqual({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' })
  for (const [path, method] of [
    ['/auth/me', 'get'],
    ['/auth/change-password', 'post'],
  ] as const)
    expect(operation(path, method).security).toEqual([{ bearer: [] }])
  expect(operation('/auth/login', 'post').security).toBeUndefined()
})

it.each([
  ['GroupView', 'currentAcademicYear', 'StateView'],
  ['Candidate', 'student', 'StudentIdentity'],
] as const)('%s.%s keeps nullable allOf reference to %s', (name, field, target) => {
  expect(requiredFields(name)).toContain(field)
  const value = property(name, field)
  expect(value.nullable).toBe(true)
  expect(value.allOf).toContainEqual({ $ref: '#/components/schemas/' + target })
  expect(schema(target).type).toBe('object')
})

it('does not prefix business paths with /api', () => {
  for (const path of Object.keys(paths())) {
    expect(path.startsWith('/')).toBe(true)
    expect(path).not.toMatch(/^\/api(?:\/|$)/)
  }
})
