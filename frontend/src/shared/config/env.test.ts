import { describe, expect, it } from 'vitest'
import { readConfig } from './env'

describe('public API configuration', () => {
  it('can start without a backend', () => {
    expect(readConfig(undefined).apiBaseUrl).toBeUndefined()
  })
  it.each(['http://127.0.0.1:3100', 'https://example.test/service'])('preserves %s', (value) => {
    expect(readConfig(value).apiBaseUrl).toBe(value)
  })
  it.each([
    '',
    '/api',
    'ftp://example.test',
    'https://',
    'https://user@example.test',
    'https://example.test/with space',
  ])('reports invalid input without echoing it (case %#)', (value) => {
    expect(() => readConfig(value)).toThrow(
      /^VITE_API_BASE_URL должен быть абсолютным HTTP\(S\) URL без учётных данных\.$/,
    )
  })
})
