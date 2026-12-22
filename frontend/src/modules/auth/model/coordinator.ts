import type { QueryClient } from '@tanstack/vue-query'
import {
  ApiError,
  unconfiguredApiError,
  withApiErrorContext,
  type ApiRequestContext,
  type ChangePasswordDto,
  type IdentityView,
  type SessionUser,
} from '@/shared/api'
import { createAuthApi, type AuthApi } from '../api/authApi'
import {
  AUTH_TOKEN_KEY,
  clearStoredToken,
  readStoredToken,
  writeStoredToken,
  type TokenStorage,
} from './storage'
import type { AuthStore, SessionNotice } from './store'

interface Snapshot {
  epoch: number
  token: string
}

interface Flight {
  epoch: number
  token: string
  promise: Promise<boolean | void>
}

export interface AuthCoordinatorOptions {
  apiBaseUrl?: string
  store: AuthStore
  queryClient: QueryClient
  storage?: TokenStorage
  window?: Window & typeof globalThis
}

export interface AuthCoordinator {
  initialize(): Promise<void>
  ready(): Promise<void>
  retryBootstrap(): Promise<void>
  refreshIdentity(): Promise<void>
  login(email: string, password: string): Promise<void>
  changePassword(currentPassword: string, newPassword: string): Promise<string>
  logout(): void
  hasStoredToken(): boolean
  getRequestContext(): ApiRequestContext
  handleUnauthorized(snapshot: { token: string | null; epoch: number }): Promise<void>
  handlePasswordChangeRequired(snapshot: { token: string | null; epoch: number }): void
  dispose(): void
}

function sessionUser(user: IdentityView | SessionUser): SessionUser {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    middleName: user.middleName,
    roles: [...user.roles],
    mustChangePassword: user.mustChangePassword,
    ...('isActive' in user ? { isActive: user.isActive } : {}),
  }
}

function abortedError(): ApiError {
  return new ApiError({ reason: 'aborted', messages: ['Запрос отменён'] })
}

export function createAuthCoordinator(options: AuthCoordinatorOptions): AuthCoordinator {
  const win =
    options.window ??
    (typeof window !== 'undefined' ? (window as Window & typeof globalThis) : undefined)
  const storage = options.storage ?? win?.localStorage
  const apiBaseUrl = options.apiBaseUrl?.trim() ? options.apiBaseUrl : undefined
  const api: AuthApi | null = apiBaseUrl
    ? createAuthApi({ baseUrl: apiBaseUrl, getSignal: () => abortController.signal })
    : null
  const store = options.store
  const queryClient = options.queryClient

  let epoch = 0
  let abortController = new AbortController()
  let currentToken: string | null = readStoredToken(storage)
  let initialized = false
  let readyPromise: Promise<void> = Promise.resolve()
  let refreshFlight: Flight | null = null
  let unauthorizedFlight: Flight | null = null
  let disposed = false

  store.configure(Boolean(api))

  function resetRequests() {
    epoch += 1
    abortController.abort()
    abortController = new AbortController()
  }

  function clearQueries() {
    void queryClient.cancelQueries()
    queryClient.clear()
  }

  function isCurrent(snapshot: Snapshot): boolean {
    return snapshot.epoch === epoch && snapshot.token === currentToken
  }

  function applyIdentity(identity: IdentityView) {
    store.setSession(
      sessionUser(identity),
      identity.mustChangePassword ? 'password-change-required' : 'authenticated',
    )
  }

  function clearLocalSession(removeStorage: boolean, notice: SessionNotice = null) {
    resetRequests()
    currentToken = null
    if (removeStorage) clearStoredToken(storage)
    clearQueries()
    store.clearSession(notice)
  }

  function expireSession(
    snapshot: Snapshot,
    notice: SessionNotice = 'session-expired',
  ): Promise<void> {
    if (!isCurrent(snapshot)) return Promise.resolve()
    if (
      unauthorizedFlight &&
      unauthorizedFlight.epoch === snapshot.epoch &&
      unauthorizedFlight.token === snapshot.token
    )
      return unauthorizedFlight.promise.then(() => undefined)
    const promise = Promise.resolve().then(() => {
      if (!isCurrent(snapshot)) return
      clearLocalSession(true, notice)
    })
    const flight: Flight = { epoch: snapshot.epoch, token: snapshot.token, promise }
    unauthorizedFlight = flight
    void promise.finally(() => {
      if (unauthorizedFlight === flight) unauthorizedFlight = null
    })
    return promise
  }

  function refreshIdentityInternal(): Promise<boolean> {
    if (!api) {
      if (store.status !== 'unconfigured') store.configure(false)
      return Promise.resolve(false)
    }
    const token = currentToken
    if (!token) {
      store.setStatus('anonymous')
      return Promise.resolve(false)
    }
    if (refreshFlight && refreshFlight.epoch === epoch && refreshFlight.token === token) {
      return refreshFlight.promise as Promise<boolean>
    }
    const snapshot: Snapshot = { epoch, token }
    const promise = (async () => {
      try {
        const identity = await api.me(token)
        if (!isCurrent(snapshot)) return false
        if (!identity.isActive) {
          await expireSession(snapshot)
          return false
        }
        applyIdentity(identity)
        return true
      } catch (error) {
        if (!isCurrent(snapshot)) return false
        if (error instanceof ApiError) {
          if (error.reason === 'aborted') return false
          if (error.statusCode === 401) {
            await expireSession(snapshot)
            return false
          }
        }
        if (store.status === 'checking') store.setStatus('offline')
        return false
      }
    })()
    const flight: Flight = { epoch, token, promise }
    refreshFlight = flight
    void promise.finally(() => {
      if (refreshFlight === flight) refreshFlight = null
    })
    return promise
  }

  function initialize(): Promise<void> {
    if (initialized) return readyPromise
    initialized = true
    if (!api) {
      store.configure(false)
      readyPromise = Promise.resolve()
      return readyPromise
    }
    if (!currentToken) {
      store.setStatus('anonymous')
      readyPromise = Promise.resolve()
      return readyPromise
    }
    store.beginChecking()
    readyPromise = refreshIdentityInternal().then(() => undefined)
    return readyPromise
  }

  function retryBootstrap(): Promise<void> {
    if (!api) {
      store.configure(false)
      return Promise.resolve()
    }
    if (!currentToken) {
      store.setStatus('anonymous')
      return Promise.resolve()
    }
    store.beginChecking()
    readyPromise = refreshIdentityInternal().then(() => undefined)
    return readyPromise
  }

  async function refreshIdentity(): Promise<void> {
    if (!api || !currentToken) return
    await refreshIdentityInternal()
  }

  async function login(email: string, password: string): Promise<void> {
    if (!api) throw unconfiguredApiError()
    const startEpoch = epoch
    const result = await api.login({ email, password })
    if (startEpoch !== epoch || disposed) throw abortedError()
    resetRequests()
    currentToken = result.accessToken
    writeStoredToken(storage, currentToken)
    clearQueries()
    store.setNotice(null)
    store.setSession(
      sessionUser(result.user),
      result.user.mustChangePassword ? 'password-change-required' : 'authenticated',
    )
  }

  async function changePassword(currentPassword: string, newPassword: string): Promise<string> {
    if (!api) throw unconfiguredApiError()
    const token = currentToken
    if (!token) {
      store.clearSession()
      throw new ApiError({ reason: 'http', statusCode: 401, messages: ['Сессия не найдена'] })
    }
    const snapshot: Snapshot = { epoch, token }
    const body: ChangePasswordDto = { currentPassword, newPassword }
    let result
    try {
      result = await api.changePassword(body, token)
    } catch (error) {
      if (!isCurrent(snapshot)) throw abortedError()
      if (error instanceof ApiError) {
        if (error.reason === 'aborted') throw error
        if (error.statusCode === 401) {
          if (error.code === 'CURRENT_PASSWORD_INCORRECT') {
            throw withApiErrorContext(error, { field: 'currentPassword' })
          }
          await expireSession(snapshot)
          throw withApiErrorContext(error, { sessionExpired: true })
        }
      }
      throw error
    }
    if (!isCurrent(snapshot) || disposed) throw abortedError()
    clearLocalSession(true, 'password-changed')
    return result.message
  }

  function logout(): void {
    if (!api) {
      resetRequests()
      currentToken = null
      clearStoredToken(storage)
      clearQueries()
      store.configure(false)
      return
    }
    clearLocalSession(true)
  }

  function hasStoredToken(): boolean {
    return currentToken !== null
  }

  function getRequestContext(): ApiRequestContext {
    return { token: currentToken, epoch, signal: abortController.signal }
  }

  async function handleUnauthorized(snapshot: { token: string | null; epoch: number }) {
    if (!snapshot.token) return
    if (snapshot.epoch !== epoch || snapshot.token !== currentToken) return
    await expireSession({ epoch: snapshot.epoch, token: snapshot.token })
  }

  function handlePasswordChangeRequired(snapshot: { token: string | null; epoch: number }) {
    if (!snapshot.token) return
    if (snapshot.epoch !== epoch || snapshot.token !== currentToken) return
    store.requirePasswordChange()
  }

  function onFocus() {
    if (disposed || !api) return
    if (store.status === 'authenticated' || store.status === 'password-change-required') {
      void refreshIdentityInternal()
    }
  }

  function onVisibilityChange() {
    if (disposed || !win) return
    if (win.document.visibilityState === 'visible') onFocus()
  }

  function onStorage(event: StorageEvent) {
    if (disposed || event.key !== AUTH_TOKEN_KEY) return
    if (event.storageArea && storage && event.storageArea !== storage) return
    const nextToken = event.newValue && event.newValue.trim() ? event.newValue : null
    if (nextToken === currentToken) return
    resetRequests()
    if (nextToken === null) {
      currentToken = null
      clearQueries()
      if (api) store.clearSession()
      else store.configure(false)
      return
    }
    currentToken = nextToken
    if (!api) {
      store.configure(false)
      return
    }
    clearQueries()
    store.beginChecking()
    void refreshIdentityInternal()
  }

  if (win) {
    win.addEventListener('storage', onStorage)
    win.addEventListener('focus', onFocus)
    win.document.addEventListener('visibilitychange', onVisibilityChange)
  }

  function dispose() {
    if (disposed) return
    disposed = true
    resetRequests()
    if (win) {
      win.removeEventListener('storage', onStorage)
      win.removeEventListener('focus', onFocus)
      win.document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }

  return {
    initialize,
    ready: initialize,
    retryBootstrap,
    refreshIdentity,
    login,
    changePassword,
    logout,
    hasStoredToken,
    getRequestContext,
    handleUnauthorized,
    handlePasswordChangeRequired,
    dispose,
  }
}
