import { borders, flowers, type Border, type Flower } from '@/shared/brand/ornaments'
import { prefersReducedMotion } from '@/shared/config/motion'
import {
  MOTION_KEY,
  THEME_KEY,
  readStoredMotion,
  readStoredTheme,
  readDecoration,
  BORDER_KEY,
  FLOWER_KEY,
  writePreference,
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
  setBorder(value: Border): void
  setFlower(value: Flower): void
  dispose(): void
}

export function createSettingsController(options: SettingsControllerOptions): SettingsController {
  const win =
    options.window ??
    (typeof window !== 'undefined' ? (window as Window & typeof globalThis) : undefined)
  let storage = options.storage
  try {
    storage ??= win?.localStorage
  } catch {
    /* Preferences still work in memory. */
  }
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

  function loadDecorations() {
    store.border = readDecoration(storage, BORDER_KEY, borders, 'braid')
    store.flower = readDecoration(storage, FLOWER_KEY, flowers, 'rosette')
  }
  loadDecorations()
  store.setTheme(readStoredTheme(storage) ?? 'paper')
  applyTheme(store.theme)
  applyMotionFromPreference()

  function onReducedMotionChange(event: MediaQueryListEvent) {
    if (storedMotion === null) store.setMotion(!event.matches)
  }
  media?.addEventListener?.('change', onReducedMotionChange)

  function onStorage(event: StorageEvent) {
    if (event.key === BORDER_KEY || event.key === FLOWER_KEY || event.key === null)
      loadDecorations()
    if (event.key === THEME_KEY || event.key === null) {
      const theme = readStoredTheme(storage) ?? 'paper'
      store.setTheme(theme)
      applyTheme(theme)
    }
    if (event.key === MOTION_KEY || event.key === null) {
      storedMotion = readStoredMotion(storage)
      applyMotionFromPreference()
    }
  }
  win?.addEventListener('storage', onStorage)

  function setTheme(theme: Theme) {
    store.setTheme(theme)
    writePreference(storage, THEME_KEY, theme)
    applyTheme(theme)
  }

  function toggleTheme() {
    setTheme(store.theme === 'night' ? 'paper' : 'night')
  }

  function setMotion(enabled: boolean) {
    storedMotion = enabled
    store.setMotion(enabled)
    writePreference(storage, MOTION_KEY, String(enabled))
  }

  function setBorder(value: Border) {
    store.border = value
    writePreference(storage, BORDER_KEY, value)
  }
  function setFlower(value: Flower) {
    store.flower = value
    writePreference(storage, FLOWER_KEY, value)
  }
  function dispose() {
    media?.removeEventListener?.('change', onReducedMotionChange)
    win?.removeEventListener('storage', onStorage)
  }

  return { setTheme, toggleTheme, setMotion, setBorder, setFlower, dispose }
}
