export type Theme = 'paper' | 'night'

export const THEME_KEY = 'hikma.theme'
export const MOTION_KEY = 'hikma.motion'

export type PreferenceStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function readStoredTheme(storage: PreferenceStorage | undefined): Theme | null {
  if (!storage) return null
  try {
    const value = storage.getItem(THEME_KEY)
    return value === 'night' || value === 'paper' ? value : null
  } catch {
    return null
  }
}

export function readStoredMotion(storage: PreferenceStorage | undefined): boolean | null {
  if (!storage) return null
  try {
    const value = storage.getItem(MOTION_KEY)
    if (value === 'true') return true
    if (value === 'false') return false
    return null
  } catch {
    return null
  }
}

export function writeStoredTheme(storage: PreferenceStorage | undefined, theme: Theme): void {
  if (!storage) return
  try {
    storage.setItem(THEME_KEY, theme)
  } catch {
    // Storage can be unavailable; keep the preference for this mount.
  }
}

export function writeStoredMotion(storage: PreferenceStorage | undefined, enabled: boolean): void {
  if (!storage) return
  try {
    storage.setItem(MOTION_KEY, String(enabled))
  } catch {
    // Storage can be unavailable; keep the preference for this mount.
  }
}
