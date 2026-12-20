// @vitest-environment jsdom
import { QueryClient } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { ApiError, type IdentityView, type LoginUser } from '@/shared/api'
import { createAuthCoordinator, type AuthCoordinator } from './coordinator'
import { AUTH_TOKEN_KEY } from './storage'
import { useAuthStore } from './store'

const API = 'http://api.test'

const identity = (overrides: Partial<IdentityView> = {}): IdentityView => ({
  id: '11111111-1111-4111-8111-111111111111',
  email: 'teacher@example.test',
  firstName: 'Тимур',
  lastName: 'Орлов',
  middleName: null,
  roles: ['TEACHER'],
  mustChangePassword: false,
  isActive: true,
  ...overrides,
})

const loginUser = (overrides: Partial<LoginUser> = {}): LoginUser => ({
  id: '11111111-1111-4111-8111-111111111111',
  email: 'teacher@example.test',
  firstName: 'Тимур',
  lastName: 'Орлов',
  middleName: null,
  roles: ['TEACHER'],
  mustChangePassword: false,
  ...overrides,
})

const server = setupServer()
let coordinator: AuthCoordinator | undefined
let queryClient: QueryClient
let store: ReturnType<typeof useAuthStore>

function create(apiBaseUrl: string | null = API) {
  const pinia = createPinia()
  setActivePinia(pinia)
  queryClient = new QueryClient()
  store = useAuthStore(pinia)
  coordinator = createAuthCoordinator({
    apiBaseUrl: apiBaseUrl ?? undefined,
    store,
    queryClient,
    storage: window.localStorage,
    window,
  })
  return coordinator
}

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  coordinator?.dispose()
  coordinator = undefined
  server.resetHandlers()
  window.localStorage.clear()
})
afterAll(() => server.close())

beforeEach(() => {
  window.localStorage.clear()
})

describe('auth coordinator', () => {
  it('reports an explicit unconfigured state without calling the network', async () => {
    const requests: string[] = []
    server.use(
      http.get(API + '/auth/me', () => {
        requests.push('me')
        return HttpResponse.json(identity())
      }),
    )
    const auth = create(null)
    await auth.initialize()
    expect(store.status).toBe('unconfigured')
    expect(store.apiConfigured).toBe(false)
    await expect(auth.login('teacher@example.test', 'temporary-pass')).rejects.toMatchObject({
      reason: 'unconfigured',
    })
    expect(requests).toEqual([])
    expect(window.localStorage.length).toBe(0)
  })

  it('stores only the access token after login and derives authenticated state', async () => {
    server.use(
      http.post(API + '/auth/login', async ({ request }) => {
        expect(await request.json()).toEqual({
          email: 'teacher@example.test',
          password: 'temporary-pass',
        })
        return HttpResponse.json({ accessToken: 'token-1', user: loginUser() }, { status: 201 })
      }),
    )
    const auth = create()
    await auth.initialize()
    expect(store.status).toBe('anonymous')
    await auth.login('teacher@example.test', 'temporary-pass')
    expect(store.status).toBe('authenticated')
    expect(store.user?.roles).toEqual(['TEACHER'])
    expect(window.localStorage.length).toBe(1)
    expect(window.localStorage.getItem(AUTH_TOKEN_KEY)).toBe('token-1')
  })

  it('enters password-change-required after a temporary-password login', async () => {
    server.use(
      http.post(API + '/auth/login', () =>
        HttpResponse.json(
          { accessToken: 'token-2', user: loginUser({ mustChangePassword: true }) },
          { status: 201 },
        ),
      ),
    )
    const auth = create()
    await auth.initialize()
    await auth.login('teacher@example.test', 'temporary-pass')
    expect(store.status).toBe('password-change-required')
    expect(store.user?.mustChangePassword).toBe(true)
  })

  it('bootstraps a stored token through me and sends the bearer token', async () => {
    window.localStorage.setItem(AUTH_TOKEN_KEY, 'stored-token')
    let header: string | null = null
    server.use(
      http.get(API + '/auth/me', ({ request }) => {
        header = request.headers.get('authorization')
        return HttpResponse.json(identity({ mustChangePassword: true }))
      }),
    )
    const auth = create()
    await auth.initialize()
    expect(header).toBe('Bearer stored-token')
    expect(store.status).toBe('password-change-required')
    expect(store.user?.id).toBe(identity().id)
  })

  it('clears a rejected token, user queries and reports an expired session', async () => {
    window.localStorage.setItem(AUTH_TOKEN_KEY, 'revoked-token')
    queryClient = new QueryClient()
    const pinia = createPinia()
    setActivePinia(pinia)
    store = useAuthStore(pinia)
    queryClient.setQueryData(['private-data'], { secret: true })
    coordinator = createAuthCoordinator({
      apiBaseUrl: API,
      store,
      queryClient,
      storage: window.localStorage,
      window,
    })
    server.use(
      http.get(API + '/auth/me', () =>
        HttpResponse.json({ statusCode: 401, message: 'Unauthorized' }, { status: 401 }),
      ),
    )
    await coordinator.initialize()
    expect(store.status).toBe('anonymous')
    expect(store.notice).toBe('session-expired')
    expect(window.localStorage.getItem(AUTH_TOKEN_KEY)).toBeNull()
    expect(queryClient.getQueryData(['private-data'])).toBeUndefined()
  })

  it('keeps the token on offline startup and retries bootstrap successfully', async () => {
    window.localStorage.setItem(AUTH_TOKEN_KEY, 'stored-token')
    let attempts = 0
    server.use(
      http.get(API + '/auth/me', () => {
        attempts += 1
        if (attempts === 1) return HttpResponse.error()
        return HttpResponse.json(identity())
      }),
    )
    const auth = create()
    await auth.initialize()
    expect(store.status).toBe('offline')
    expect(window.localStorage.getItem(AUTH_TOKEN_KEY)).toBe('stored-token')
    await auth.retryBootstrap()
    expect(attempts).toBe(2)
    expect(store.status).toBe('authenticated')
    expect(store.user?.roles).toEqual(['TEACHER'])
  })

  it('refreshes roles on focus and shares one in-flight request', async () => {
    window.localStorage.setItem(AUTH_TOKEN_KEY, 'stored-token')
    server.use(http.get(API + '/auth/me', () => HttpResponse.json(identity())))
    const auth = create()
    await auth.initialize()
    expect(store.user?.roles).toEqual(['TEACHER'])

    let requests = 0
    let release: (() => void) | undefined
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    let seenRequest: (() => void) | undefined
    const requestSeen = new Promise<void>((resolve) => {
      seenRequest = resolve
    })
    server.use(
      http.get(API + '/auth/me', async () => {
        requests += 1
        seenRequest?.()
        await gate
        return HttpResponse.json(identity({ roles: ['ADMIN', 'TEACHER'] }))
      }),
    )
    window.dispatchEvent(new Event('focus'))
    window.dispatchEvent(new Event('focus'))
    const both = Promise.all([auth.refreshIdentity(), auth.refreshIdentity()])
    await requestSeen
    expect(requests).toBe(1)
    release?.()
    await both
    expect(requests).toBe(1)
    expect(store.user?.roles).toEqual(['ADMIN', 'TEACHER'])
  })

  it('keeps the authenticated session when a focus refresh is offline', async () => {
    window.localStorage.setItem(AUTH_TOKEN_KEY, 'stored-token')
    server.use(http.get(API + '/auth/me', () => HttpResponse.json(identity())))
    const auth = create()
    await auth.initialize()
    server.use(http.get(API + '/auth/me', () => HttpResponse.error()))
    window.dispatchEvent(new Event('focus'))
    await auth.refreshIdentity()
    expect(store.status).toBe('authenticated')
    expect(store.user?.id).toBe(identity().id)
    expect(window.localStorage.getItem(AUTH_TOKEN_KEY)).toBe('stored-token')
  })

  it('handles simultaneous unauthorized refreshes once and clears the session', async () => {
    window.localStorage.setItem(AUTH_TOKEN_KEY, 'revoked-token')
    let meCalls = 0
    server.use(
      http.get(API + '/auth/me', () => {
        meCalls += 1
        return HttpResponse.json({ statusCode: 401, message: 'Unauthorized' }, { status: 401 })
      }),
    )
    const auth = create()
    await Promise.all([auth.initialize(), auth.refreshIdentity(), auth.refreshIdentity()])
    expect(meCalls).toBe(1)
    expect(store.status).toBe('anonymous')
    expect(store.notice).toBe('session-expired')
    expect(window.localStorage.getItem(AUTH_TOKEN_KEY)).toBeNull()
  })

  it('logs out locally, aborts active requests and ignores late bootstrap responses', async () => {
    window.localStorage.setItem(AUTH_TOKEN_KEY, 'stored-token')
    let started: (() => void) | undefined
    const requestStarted = new Promise<void>((resolve) => {
      started = resolve
    })
    let release: (() => void) | undefined
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    server.use(
      http.get(API + '/auth/me', async () => {
        started?.()
        await gate
        return HttpResponse.json(identity())
      }),
    )
    const auth = create()
    queryClient.setQueryData(['private-data'], { secret: true })
    const ready = auth.initialize()
    await requestStarted
    auth.logout()
    expect(store.status).toBe('anonymous')
    expect(store.user).toBeNull()
    expect(window.localStorage.getItem(AUTH_TOKEN_KEY)).toBeNull()
    expect(queryClient.getQueryData(['private-data'])).toBeUndefined()
    release?.()
    await ready
    expect(store.status).toBe('anonymous')
    expect(store.user).toBeNull()
  })

  it('synchronizes token additions and removals from another tab', async () => {
    server.use(http.get(API + '/auth/me', () => HttpResponse.json(identity())))
    const auth = create()
    await auth.initialize()
    window.localStorage.setItem(AUTH_TOKEN_KEY, 'other-tab-token')
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: AUTH_TOKEN_KEY,
        newValue: 'other-tab-token',
        storageArea: window.localStorage,
      }),
    )
    await auth.refreshIdentity()
    expect(store.status).toBe('authenticated')

    queryClient.setQueryData(['private-data'], { secret: true })
    window.localStorage.removeItem(AUTH_TOKEN_KEY)
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: AUTH_TOKEN_KEY,
        newValue: null,
        storageArea: window.localStorage,
      }),
    )
    expect(store.status).toBe('anonymous')
    expect(store.user).toBeNull()
    expect(queryClient.getQueryData(['private-data'])).toBeUndefined()
  })

  it('discards the revoked token after a successful password change', async () => {
    window.localStorage.setItem(AUTH_TOKEN_KEY, 'restricted-token')
    server.use(
      http.get(API + '/auth/me', () => HttpResponse.json(identity({ mustChangePassword: true }))),
      http.post(API + '/auth/change-password', () =>
        HttpResponse.json({ message: 'Password changed successfully' }, { status: 201 }),
      ),
    )
    const auth = create()
    await auth.initialize()
    queryClient.setQueryData(['private-data'], { secret: true })
    const message = await auth.changePassword('temporary-pass', 'new-pass-123')
    expect(message).toBe('Password changed successfully')
    expect(store.status).toBe('anonymous')
    expect(store.user).toBeNull()
    expect(store.notice).toBe('password-changed')
    expect(window.localStorage.getItem(AUTH_TOKEN_KEY)).toBeNull()
    expect(queryClient.getQueryData(['private-data'])).toBeUndefined()
  })

  it('keeps the session for CURRENT_PASSWORD_INCORRECT without an extra me probe', async () => {
    window.localStorage.setItem(AUTH_TOKEN_KEY, 'restricted-token')
    let meCalls = 0
    server.use(
      http.get(API + '/auth/me', () => {
        meCalls += 1
        return HttpResponse.json(identity({ mustChangePassword: true }))
      }),
      http.post(API + '/auth/change-password', () =>
        HttpResponse.json(
          {
            statusCode: 401,
            code: 'CURRENT_PASSWORD_INCORRECT',
            message: 'Current password is incorrect',
          },
          { status: 401 },
        ),
      ),
    )
    const auth = create()
    await auth.initialize()
    expect(meCalls).toBe(1)
    await expect(auth.changePassword('wrong-pass', 'new-pass-123')).rejects.toMatchObject({
      statusCode: 401,
      code: 'CURRENT_PASSWORD_INCORRECT',
      field: 'currentPassword',
    })
    expect(meCalls).toBe(1)
    expect(store.status).toBe('password-change-required')
    expect(window.localStorage.getItem(AUTH_TOKEN_KEY)).toBe('restricted-token')
  })

  it('clears the session on generic change-password unauthorized without probing me', async () => {
    window.localStorage.setItem(AUTH_TOKEN_KEY, 'revoked-token')
    let meCalls = 0
    server.use(
      http.get(API + '/auth/me', () => {
        meCalls += 1
        return HttpResponse.json(identity({ mustChangePassword: true }))
      }),
      http.post(API + '/auth/change-password', () =>
        HttpResponse.json({ statusCode: 401, message: 'Unauthorized' }, { status: 401 }),
      ),
    )
    const auth = create()
    await auth.initialize()
    expect(meCalls).toBe(1)
    await expect(auth.changePassword('temporary-pass', 'new-pass-123')).rejects.toMatchObject({
      statusCode: 401,
      sessionExpired: true,
    })
    expect(meCalls).toBe(1)
    expect(store.status).toBe('anonymous')
    expect(store.notice).toBe('session-expired')
    expect(window.localStorage.getItem(AUTH_TOKEN_KEY)).toBeNull()
  })

  it('preserves the session on change-password network and validation errors', async () => {
    window.localStorage.setItem(AUTH_TOKEN_KEY, 'restricted-token')
    server.use(
      http.get(API + '/auth/me', () => HttpResponse.json(identity({ mustChangePassword: true }))),
      http.post(API + '/auth/change-password', () => HttpResponse.error()),
    )
    const auth = create()
    await auth.initialize()
    await expect(auth.changePassword('temporary-pass', 'new-pass-123')).rejects.toBeInstanceOf(
      ApiError,
    )
    expect(store.status).toBe('password-change-required')
    expect(window.localStorage.getItem(AUTH_TOKEN_KEY)).toBe('restricted-token')

    server.use(
      http.post(API + '/auth/change-password', () =>
        HttpResponse.json(
          { statusCode: 400, message: ['newPassword must be longer than 8 characters'] },
          { status: 400 },
        ),
      ),
    )
    await expect(auth.changePassword('temporary-pass', 'new-pass-123')).rejects.toMatchObject({
      statusCode: 400,
      messages: ['newPassword must be longer than 8 characters'],
    })
    expect(store.status).toBe('password-change-required')
  })
})
