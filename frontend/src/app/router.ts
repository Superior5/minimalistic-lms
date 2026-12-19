import { createRouter, type RouterHistory, type RouteRecordRaw } from 'vue-router'
import type { AuthCoordinator, AuthStore } from '@/modules/auth'
import ChangePasswordPage from '@/pages/auth/ChangePasswordPage.vue'
import LoginPage from '@/pages/auth/LoginPage.vue'
import HomePage from '@/pages/common/HomePage.vue'

export const routes: RouteRecordRaw[] = [
  { path: '/', name: 'home', component: HomePage },
  { path: '/login', name: 'login', component: LoginPage },
  { path: '/change-password', name: 'change-password', component: ChangePasswordPage },
]

export function createAppRouter(
  history: RouterHistory,
  coordinator: AuthCoordinator,
  auth: AuthStore,
) {
  const router = createRouter({ history, routes })
  router.beforeEach(async (to) => {
    await coordinator.ready()
    const status = auth.status
    if (status === 'password-change-required') {
      return to.name === 'change-password' ? true : { name: 'change-password' }
    }
    if (status === 'authenticated') {
      return to.name === 'login' || to.name === 'change-password' ? { name: 'home' } : true
    }
    if (status === 'offline' || status === 'checking') {
      return to.name === 'login' ? true : { name: 'login' }
    }
    if (status === 'anonymous') {
      return to.name === 'change-password' || to.meta.requiresAuth === true
        ? { name: 'login' }
        : true
    }
    return to.name === 'change-password' || to.meta.requiresAuth === true ? { name: 'login' } : true
  })
  return router
}
