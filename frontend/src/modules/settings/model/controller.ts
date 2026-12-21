import { prefersReducedMotion } from '@/shared/config/motion'
import {
  MOTION_KEY,
  THEME_KEY,
  readStoredMotion,
  readStoredTheme,
  writeStoredMotion,
  writeStoredTheme,
  type PreferenceStorage,
  type Theme,
} from './storage'
import type { SettingsStore } from './store'

export interface SettingsControllerOptions {
  store: SettingsStore
  storage?: PreferenceStorage
  window?: Window & typeof globalThis
}

export interface SettingsController {
  setTheme(theme: Theme): void
  toggleTheme(): void
  setMotion(enabled: boolean): void
  dispose(): void
}

export function createSettingsController(options: SettingsControllerOptions): SettingsController {
  const win =
    options.window ??
    (typeof window !== 'undefined' ? (window as Window & typeof globalThis) : undefined)
  const storage = options.storage ?? win?.localStorage
  const store = options.store
  const media = win?.matchMedia?.('(prefers-reduced-motion: reduce)')
  let storedMotion = readStoredMotion(storage)

  function applyTheme(theme: Theme) {
    if (win?.document.documentElement) win.document.documentElement.dataset.theme = theme
  }

  function applyMotionFromPreference() {
    if (storedMotion !== null) store.setMotion(storedMotion)
    else store.setMotion(!prefersReducedMotion())
  }

  store.setTheme(readStoredTheme(storage) ?? 'paper')
  applyTheme(store.theme)
  applyMotionFromPreference()

  function onReducedMotionChange(event: MediaQueryListEvent) {
    if (storedMotion === null) store.setMotion(!event.matches)
  }
  media?.addEventListener?.('change', onReducedMotionChange)

  function onStorage(event: StorageEvent) {
    if (event.key === THEME_KEY) {
      const theme = readStoredTheme(storage) ?? 'paper'
      store.setTheme(theme)
      applyTheme(theme)
    } else if (event.key === MOTION_KEY) {
      storedMotion = readStoredMotion(storage)
      applyMotionFromPreference()
    }
  }
  win?.addEventListener('storage', onStorage)

  function setTheme(theme: Theme) {
    store.setTheme(theme)
    writeStoredTheme(storage, theme)
    applyTheme(theme)
  }

  function toggleTheme() {
    setTheme(store.theme === 'night' ? 'paper' : 'night')
  }

  function setMotion(enabled: boolean) {
    storedMotion = enabled
    store.setMotion(enabled)
    writeStoredMotion(storage, enabled)
  }

  function dispose() {
    media?.removeEventListener?.('change', onReducedMotionChange)
    win?.removeEventListener('storage', onStorage)
  }

  return { setTheme, toggleTheme, setMotion, dispose }
}
