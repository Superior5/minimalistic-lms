import { inject, type InjectionKey } from 'vue'
import type { AuthCoordinator } from './coordinator'
import { useAuthStore } from './store'

export const authKey: InjectionKey<AuthCoordinator> = Symbol('hikma-auth')

export function useAuth() {
  const coordinator = inject(authKey)
  if (!coordinator) throw new Error('Auth coordinator is not provided')
  const state = useAuthStore()
  return {
    state,
    login: coordinator.login,
    changePassword: coordinator.changePassword,
    logout: coordinator.logout,
    retry: coordinator.retryBootstrap,
  }
}
