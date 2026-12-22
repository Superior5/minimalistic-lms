import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { createAuthenticatedApi } from './authenticated'
import { ApiError } from './errors'

const API = 'http://api.test'
const server = setupServer()

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

function create(overrides: { baseUrl?: string; onUnauthorized?: () => void } = {}) {
  const onUnauthorized = overrides.onUnauthorized ?? vi.fn()
  const onPasswordChangeRequired = vi.fn()
  const api = createAuthenticatedApi({
    baseUrl: overrides.baseUrl ?? API,
    getContext: () => ({
      token: 'test-token',
      epoch: 1,
      signal: new AbortController().signal,
    }),
    onUnauthorized,
    onPasswordChangeRequired,
  })
  return { api, onUnauthorized, onPasswordChangeRequired }
}

describe('authenticated API client', () => {
  it('sends the bearer token and returns typed data', async () => {
    let authorization: string | null = null
    server.use(
      http.get(API + '/admin/teachers', ({ request }) => {
        authorization = request.headers.get('authorization')
        return HttpResponse.json({ items: [], page: 1, limit: 20, total: 0, totalPages: 0 })
      }),
    )
    const { api } = create()
    const result = await api.request(({ client, headers, signal }) =>
      client.GET('/admin/teachers', { params: { query: { page: 1, limit: 20 } }, headers, signal }),
    )
    expect(authorization).toBe('Bearer test-token')
    expect(result.items).toEqual([])
  })

  it('reports 401 to the session owner and marks the error as session-expired', async () => {
    server.use(
      http.get(API + '/admin/teachers', () =>
        HttpResponse.json({ statusCode: 401, message: 'Unauthorized' }, { status: 401 }),
      ),
    )
    const { api, onUnauthorized } = create()
    await expect(
      api.request(({ client, headers, signal }) =>
        client.GET('/admin/teachers', { params: { query: {} }, headers, signal }),
      ),
    ).rejects.toMatchObject({ statusCode: 401, sessionExpired: true })
    expect(onUnauthorized).toHaveBeenCalledWith({ token: 'test-token', epoch: 1 })
  })

  it('notifies the owner about PASSWORD_CHANGE_REQUIRED', async () => {
    server.use(
      http.get(API + '/admin/teachers', () =>
        HttpResponse.json(
          {
            statusCode: 403,
            code: 'PASSWORD_CHANGE_REQUIRED',
            message: 'Password change is required',
          },
          { status: 403 },
        ),
      ),
    )
    const { api, onPasswordChangeRequired } = create()
    await expect(
      api.request(({ client, headers, signal }) =>
        client.GET('/admin/teachers', { params: { query: {} }, headers, signal }),
      ),
    ).rejects.toBeInstanceOf(ApiError)
    expect(onPasswordChangeRequired).toHaveBeenCalledWith({ token: 'test-token', epoch: 1 })
  })

  it('reports missing configuration and network failures', async () => {
    const { api } = create({ baseUrl: '' })
    expect(api.configured).toBe(false)
    await expect(
      api.request(({ client }) => client.GET('/admin/teachers', { params: { query: {} } })),
    ).rejects.toMatchObject({ reason: 'unconfigured' })

    const online = create().api
    server.use(http.get(API + '/admin/teachers', () => HttpResponse.error()))
    await expect(
      online.request(({ client, headers, signal }) =>
        client.GET('/admin/teachers', { params: { query: {} }, headers, signal }),
      ),
    ).rejects.toMatchObject({ reason: 'network' })
  })
})
