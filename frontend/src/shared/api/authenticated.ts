import { inject, type InjectionKey } from 'vue'
import { bearerHeaders, createApiClient, unwrap, type ApiClient, type ApiResponse } from './client'
import { ApiError, unconfiguredApiError, withApiErrorContext } from './errors'

export interface ApiRequestContext {
  token: string | null
  epoch: number
  signal: AbortSignal
}

export interface AuthenticatedRequestHelpers {
  client: ApiClient
  headers: { Authorization: string } | undefined
  signal: AbortSignal
}

export interface AuthenticatedApi {
  readonly configured: boolean
  request<T>(call: (helpers: AuthenticatedRequestHelpers) => Promise<ApiResponse<T>>): Promise<T>
}

export interface AuthenticatedApiOptions {
  baseUrl?: string
  getContext: () => ApiRequestContext
  onUnauthorized: (snapshot: { token: string | null; epoch: number }) => Promise<void> | void
  onPasswordChangeRequired?: (snapshot: { token: string | null; epoch: number }) => void
}

export function createAuthenticatedApi(options: AuthenticatedApiOptions): AuthenticatedApi {
  const baseUrl = options.baseUrl?.trim() ? options.baseUrl : undefined
  const client = baseUrl ? createApiClient({ baseUrl }) : null

  return {
    configured: Boolean(client),
    async request<T>(call: (helpers: AuthenticatedRequestHelpers) => Promise<ApiResponse<T>>) {
      if (!client) throw unconfiguredApiError()
      const context = options.getContext()
      const snapshot = { token: context.token, epoch: context.epoch }
      try {
        return await unwrap(() =>
          call({
            client,
            headers: bearerHeaders(context.token),
            signal: context.signal,
          }),
        )
      } catch (error) {
        if (error instanceof ApiError) {
          if (error.statusCode === 401) {
            await options.onUnauthorized(snapshot)
            throw withApiErrorContext(error, { sessionExpired: true })
          }
          if (error.statusCode === 403 && error.code === 'PASSWORD_CHANGE_REQUIRED') {
            options.onPasswordChangeRequired?.(snapshot)
          }
        }
        throw error
      }
    },
  }
}

export const apiKey: InjectionKey<AuthenticatedApi> = Symbol('hikma-api')

export function useApi(): AuthenticatedApi {
  const api = inject(apiKey)
  if (!api) throw new Error('Authenticated API is not provided')
  return api
}
