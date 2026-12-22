export type ApiErrorReason = 'http' | 'network' | 'aborted' | 'unconfigured'

export interface ApiErrorInit {
  reason: ApiErrorReason
  statusCode?: number
  code?: string
  messages: readonly string[]
  field?: string
  sessionExpired?: boolean
  details?: unknown
  cause?: unknown
}

const fallbackMessage = 'Не удалось выполнить запрос. Попробуйте ещё раз.'

export class ApiError extends Error {
  readonly reason: ApiErrorReason
  readonly statusCode?: number
  readonly code?: string
  readonly messages: readonly string[]
  readonly field?: string
  readonly sessionExpired: boolean
  readonly details?: unknown

  constructor(init: ApiErrorInit) {
    super(init.messages[0] || fallbackMessage, { cause: init.cause })
    this.name = 'ApiError'
    this.reason = init.reason
    this.statusCode = init.statusCode
    this.code = init.code
    this.messages = init.messages.length ? [...init.messages] : [fallbackMessage]
    this.field = init.field
    this.sessionExpired = init.sessionExpired ?? false
    this.details = init.details
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function messagesFrom(payload: unknown, response: Response): string[] {
  if (isRecord(payload)) {
    const message = payload.message
    if (typeof message === 'string' && message.trim()) return [message.trim()]
    if (Array.isArray(message)) {
      const messages = message.filter(
        (item): item is string => typeof item === 'string' && item.trim().length > 0,
      )
      if (messages.length) return messages.map((item) => item.trim())
    }
  }
  if (typeof payload === 'string' && payload.trim()) return [payload.trim()]
  if (response.statusText.trim()) return [response.statusText.trim()]
  return ['Ошибка запроса (HTTP ' + response.status + ').']
}

export function httpError(payload: unknown, response: Response): ApiError {
  const statusCode =
    isRecord(payload) && typeof payload.statusCode === 'number'
      ? payload.statusCode
      : response.status
  const code =
    isRecord(payload) && typeof payload.code === 'string' && payload.code.trim()
      ? payload.code.trim()
      : undefined
  return new ApiError({
    reason: 'http',
    statusCode,
    code,
    messages: messagesFrom(payload, response),
    details: payload,
  })
}

export function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException || error instanceof Error) &&
    (error.name === 'AbortError' || error.name === 'TimeoutError')
  )
}

export function transportError(cause: unknown): ApiError {
  if (isAbortError(cause)) {
    return new ApiError({ reason: 'aborted', messages: ['Запрос отменён'], cause })
  }
  return new ApiError({
    reason: 'network',
    messages: ['Не удалось связаться с сервером.'],
    cause,
  })
}

export function unconfiguredApiError(): ApiError {
  return new ApiError({ reason: 'unconfigured', messages: ['API не настроен.'] })
}

export function withApiErrorContext(
  error: ApiError,
  context: { field?: string; sessionExpired?: boolean },
): ApiError {
  return new ApiError({
    reason: error.reason,
    statusCode: error.statusCode,
    code: error.code,
    messages: error.messages,
    field: context.field ?? error.field,
    sessionExpired: context.sessionExpired ?? error.sessionExpired,
    details: error.details,
    cause: error,
  })
}
