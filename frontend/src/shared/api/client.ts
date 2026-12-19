import createClient, { type Client } from 'openapi-fetch'
import { ApiError, httpError, transportError } from './errors'
import type { paths } from './types'

export type ApiClient = Client<paths>

export interface ApiResponse<T> {
  data?: T
  error?: unknown
  response: Response
}

function combineSignals(
  requestSignal: AbortSignal,
  sessionSignal: AbortSignal | undefined,
): AbortSignal {
  if (!sessionSignal || requestSignal === sessionSignal) return requestSignal
  if (typeof AbortSignal.any === 'function') return AbortSignal.any([requestSignal, sessionSignal])
  return sessionSignal
}

export function createApiClient(options: {
  baseUrl: string
  getSignal?: () => AbortSignal | undefined
}): ApiClient {
  return createClient<paths>({
    baseUrl: options.baseUrl,
    fetch: (request) => {
      const signal = combineSignals(request.signal, options.getSignal?.())
      return signal === request.signal ? fetch(request) : fetch(request, { signal })
    },
  })
}

export async function unwrap<T>(call: () => Promise<ApiResponse<T>>): Promise<T> {
  let result: ApiResponse<T>
  try {
    result = await call()
  } catch (error) {
    throw transportError(error)
  }
  if (result.error !== undefined || !result.response.ok) {
    throw httpError(result.error, result.response)
  }
  return result.data as T
}

export function bearerHeaders(
  token: string | null | undefined,
): { Authorization: string } | undefined {
  return token ? { Authorization: 'Bearer ' + token } : undefined
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}
