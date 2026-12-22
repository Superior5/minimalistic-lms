import { defineStore } from 'pinia'
import type { SessionUser } from '@/shared/api'

export type SessionStatus =
  | 'unconfigured'
  | 'checking'
  | 'anonymous'
  | 'authenticated'
  | 'password-change-required'
  | 'offline'

export type SessionNotice = 'password-changed' | 'session-expired' | null

export const useAuthStore = defineStore('auth', {
  state: () => ({
    apiConfigured: true,
    status: 'checking' as SessionStatus,
    user: null as SessionUser | null,
    notice: null as SessionNotice,
  }),
  getters: {
    isAuthenticated: (state) => state.status === 'authenticated',
    isRestricted: (state) => state.status === 'password-change-required',
  },
  actions: {
    configure(configured: boolean) {
      this.apiConfigured = configured
      this.status = configured ? 'checking' : 'unconfigured'
      this.user = null
    },
    beginChecking() {
      this.status = 'checking'
      this.user = null
    },
    setStatus(status: SessionStatus) {
      this.status = status
    },
    setSession(user: SessionUser, status: 'authenticated' | 'password-change-required') {
      this.status = status
      this.user = user
    },
    setNotice(notice: SessionNotice) {
      this.notice = notice
    },
    requirePasswordChange() {
      this.status = 'password-change-required'
      if (this.user) this.user = { ...this.user, mustChangePassword: true }
    },
    clearNotice() {
      this.notice = null
    },
    clearSession(notice: SessionNotice = null) {
      this.status = 'anonymous'
      this.user = null
      this.notice = notice
    },
  },
})

export type AuthStore = ReturnType<typeof useAuthStore>
