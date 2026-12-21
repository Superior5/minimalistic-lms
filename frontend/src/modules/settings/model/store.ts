import { defineStore } from 'pinia'
import type { Theme } from './storage'

export const useSettingsStore = defineStore('settings', {
  state: () => ({
    theme: 'paper' as Theme,
    motion: true,
  }),
  actions: {
    setTheme(theme: Theme) {
      this.theme = theme
    },
    setMotion(enabled: boolean) {
      this.motion = enabled
    },
  },
})

export type SettingsStore = ReturnType<typeof useSettingsStore>
