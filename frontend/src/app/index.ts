import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createRouter, createWebHistory } from 'vue-router'
import HomePage from '@/pages/common/HomePage.vue'
import { readConfig } from '@/shared/config/env'
import App from './App.vue'
import './global.css'

export function createApplication(history = createWebHistory(import.meta.env.BASE_URL)) {
  readConfig(import.meta.env.VITE_API_BASE_URL)
  const router = createRouter({ history, routes: [{ path: '/', component: HomePage }] })
  const pinia = createPinia()
  const queryClient = new QueryClient()
  const app = createApp(App).use(pinia).use(router).use(VueQueryPlugin, { queryClient })
  return { app, router, pinia, queryClient }
}
