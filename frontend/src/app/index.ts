import './global.css'
import { layerKey } from '@/shared/navigation'
import { contextualHistory } from './navigation'
import { watch } from 'vue'
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createWebHistory } from 'vue-router'
import { authKey, createAuthCoordinator, useAuthStore } from '@/modules/auth'
import { apiKey, createAuthenticatedApi } from '@/shared/api'
import {
  createSettingsController,
  settingsKey,
  useSettingsStore,
  type PreferenceStorage,
} from '@/modules/settings'
import { readStoredWorkspace, resolveWorkspace, workspacesForRoles } from '@/modules/space'
import { readConfig } from '@/shared/config/env'
import App from './App.vue'
import { createAppRouter, safeSpaceRedirect } from './router'

export interface CreateApplicationOptions {
  apiBaseUrl?: string | undefined
  storage?: Storage
  settingsStorage?: PreferenceStorage
}

export function createApplication(
  history = createWebHistory(import.meta.env.BASE_URL),
  options: CreateApplicationOptions = {},
) {
  const configuredValue =
    'apiBaseUrl' in options ? options.apiBaseUrl : import.meta.env.VITE_API_BASE_URL
  const config = readConfig(configuredValue)
  const pinia = createPinia()
  const queryClient = new QueryClient()
  const authStore = useAuthStore(pinia)
  const settingsStore = useSettingsStore(pinia)
  const coordinator = createAuthCoordinator({
    apiBaseUrl: config.apiBaseUrl,
    store: authStore,
    queryClient,
    storage: options.storage,
  })
  const settings = createSettingsController({
    store: settingsStore,
    storage:
      options.settingsStorage ??
      options.storage ??
      (typeof window !== 'undefined' ? window.localStorage : undefined),
  })
  const api = createAuthenticatedApi({
    baseUrl: config.apiBaseUrl,
    getContext: () => coordinator.getRequestContext(),
    onUnauthorized: (snapshot) => coordinator.handleUnauthorized(snapshot),
    onPasswordChangeRequired: (snapshot) => coordinator.handlePasswordChangeRequired(snapshot),
  })
  const navigation = contextualHistory(history)
  const router = createAppRouter(navigation.history, coordinator, authStore)
  router.beforeEach(navigation.ready)
  const app = createApp(App).use(pinia).use(router).use(VueQueryPlugin, { queryClient })
  app.provide(layerKey, navigation.register)
  app.provide(authKey, coordinator)
  app.provide(settingsKey, settings)
  app.provide(apiKey, api)
  void coordinator.initialize()

  const stopWatch = watch(
    () => authStore.status,
    (status) => {
      const route = router.currentRoute.value
      const current = route.name
      if (!current) return
      if (status === 'password-change-required' && current !== 'change-password') {
        void router.replace({ name: 'change-password' })
      } else if (
        status === 'authenticated' &&
        (current === 'login' || current === 'change-password')
      ) {
        void router.replace(safeSpaceRedirect(route.query.redirect) ?? { name: 'space' })
      } else if (
        status === 'anonymous' &&
        (current === 'change-password' ||
          route.matched.some((record) => record.meta.requiresAuth === true))
      ) {
        void router.replace({ name: 'login' })
      } else if (status === 'offline' && current !== 'login') {
        void router.replace({ name: 'login' })
      }
    },
  )

  const stopRecoveryWatch = watch(
    () => authStore.user?.id,
    (id, previous) => {
      if (previous && previous !== id && typeof indexedDB !== 'undefined') {
        void import('@/modules/learning')
          .then(({ forgetDrafts }) => forgetDrafts(previous))
          .catch(() => undefined)
      }
    },
  )
  const stopRoleWatch = watch(
    () => authStore.user?.roles,
    (roles) => {
      if (authStore.status !== 'authenticated' || !roles) return
      const route = router.currentRoute.value
      const workspace = route.meta.workspace
      if (!workspace) return
      if (workspacesForRoles(roles).some((item) => item.id === workspace)) return
      const target = resolveWorkspace(roles, readStoredWorkspace())
      void router.replace(target ? { name: target.name, query: { denied: '1' } } : { name: 'home' })
    },
  )

  function dispose() {
    stopWatch()
    stopRecoveryWatch()
    stopRoleWatch()
    settings.dispose()
    coordinator.dispose()
  }

  return {
    app,
    router,
    pinia,
    queryClient,
    auth: coordinator,
    settings,
    dispose,
  }
}
