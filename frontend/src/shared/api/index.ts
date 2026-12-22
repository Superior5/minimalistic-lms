export {
  bearerHeaders,
  createApiClient,
  isApiError,
  unwrap,
  type ApiClient,
  type ApiResponse,
} from './client'
export {
  apiKey,
  createAuthenticatedApi,
  useApi,
  type ApiRequestContext,
  type AuthenticatedApi,
  type AuthenticatedApiOptions,
  type AuthenticatedRequestHelpers,
} from './authenticated'
export {
  ApiError,
  httpError,
  isAbortError,
  transportError,
  unconfiguredApiError,
  withApiErrorContext,
  type ApiErrorInit,
  type ApiErrorReason,
} from './errors'
export type {
  ChangePasswordDto,
  IdentityView,
  LoginDto,
  LoginUser,
  LoginView,
  PasswordChanged,
  RoleCode,
  SessionUser,
  components,
  operations,
  paths,
} from './types'
