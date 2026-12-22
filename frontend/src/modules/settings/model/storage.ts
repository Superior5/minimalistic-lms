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

export function writePreference(
  storage: PreferenceStorage | undefined,
  key: string,
  value: string,
) {
  try {
    storage?.setItem(key, value)
  } catch {
    // Keep the preference for this mount when storage is unavailable.
  }
}

export const BORDER_KEY = 'hikma.border'
export const FLOWER_KEY = 'hikma.flower'

export function readDecoration<T extends string>(
  storage: PreferenceStorage | undefined,
  key: string,
  choices: Record<T, string>,
  fallback: T,
): T {
  try {
    const value = storage?.getItem(key)
    if (value && Object.hasOwn(choices, value)) return value as T
  } catch {
    // Local storage may be blocked.
  }
  return fallback
}
