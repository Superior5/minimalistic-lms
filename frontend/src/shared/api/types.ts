import type { components, operations, paths } from './openapi'

export type { components, operations, paths }

export type LoginDto = components['schemas']['LoginDto']
export type LoginView = components['schemas']['LoginView']
export type LoginUser = components['schemas']['LoginUser']
export type IdentityView = components['schemas']['IdentityView']
export type ChangePasswordDto = components['schemas']['ChangePasswordDto']
export type PasswordChanged = components['schemas']['PasswordChanged']
export type RoleCode = IdentityView['roles'][number]

export type SessionUser = Omit<IdentityView, 'isActive'> & { isActive?: boolean }
