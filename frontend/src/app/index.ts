import './global.css'
import { watch } from 'vue'
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createWebHistory } from 'vue-router'
import { authKey, createAuthCoordinator, useAuthStore } from '@/modules/auth'
import { readConfig } from '@/shared/config/env'
import App from './App.vue'
import { createAppRouter } from './router'

export interface CreateApplicationOptions {
  apiBaseUrl?: string | undefined
  storage?: Storage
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
  const coordinator = createAuthCoordinator({
    apiBaseUrl: config.apiBaseUrl,
    store: authStore,
    queryClient,
    storage: options.storage,
  })
  const router = createAppRouter(history, coordinator, authStore)
  const app = createApp(App).use(pinia).use(router).use(VueQueryPlugin, { queryClient })
  app.provide(authKey, coordinator)
  void coordinator.initialize()

  const stopWatch = watch(
    () => authStore.status,
    (status) => {
      const current = router.currentRoute.value.name
      if (!current) return
      if (status === 'password-change-required' && current !== 'change-password') {
        void router.replace({ name: 'change-password' })
      } else if (
        status === 'authenticated' &&
        (current === 'login' || current === 'change-password')
      ) {
        void router.replace({ name: 'home' })
      } else if (status === 'anonymous' && current === 'change-password') {
        void router.replace({ name: 'login' })
      } else if (status === 'offline' && current !== 'login') {
        void router.replace({ name: 'login' })
      }
    },
  )

  function dispose() {
    stopWatch()
    coordinator.dispose()
  }

  return { app, router, pinia, queryClient, auth: coordinator, dispose }
}
