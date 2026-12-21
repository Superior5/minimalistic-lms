export {
  createSettingsController,
  type SettingsController,
  type SettingsControllerOptions,
} from './model/controller'
export { settingsKey, useSettings } from './model/context'
export { useSettingsStore, type SettingsStore } from './model/store'
export {
  MOTION_KEY,
  THEME_KEY,
  readStoredMotion,
  readStoredTheme,
  type PreferenceStorage,
  type Theme,
} from './model/storage'
