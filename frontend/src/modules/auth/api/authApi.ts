import {
  bearerHeaders,
  createApiClient,
  unwrap,
  type ChangePasswordDto,
  type IdentityView,
  type LoginDto,
  type LoginView,
  type PasswordChanged,
} from '@/shared/api'

export interface AuthApi {
  login(body: LoginDto): Promise<LoginView>
  me(token: string): Promise<IdentityView>
  changePassword(body: ChangePasswordDto, token: string): Promise<PasswordChanged>
}

export function createAuthApi(options: {
  baseUrl: string
  getSignal: () => AbortSignal | undefined
}): AuthApi {
  const client = createApiClient(options)
  return {
    login: (body) => unwrap(() => client.POST('/auth/login', { body })),
    me: (token) => unwrap(() => client.GET('/auth/me', { headers: bearerHeaders(token) })),
    changePassword: (body, token) =>
      unwrap(() => client.POST('/auth/change-password', { body, headers: bearerHeaders(token) })),
  }
}
