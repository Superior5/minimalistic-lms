import { inject, type InjectionKey } from 'vue'
import type { SettingsController } from './controller'
import { useSettingsStore } from './store'

export const settingsKey: InjectionKey<SettingsController> = Symbol('hikma-settings')

export function useSettings() {
  const controller = inject(settingsKey)
  if (!controller) throw new Error('Settings controller is not provided')
  const state = useSettingsStore()
  return {
    state,
    setTheme: controller.setTheme,
    toggleTheme: controller.toggleTheme,
    setMotion: controller.setMotion,
    setBorder: controller.setBorder,
    setFlower: controller.setFlower,
  }
}
