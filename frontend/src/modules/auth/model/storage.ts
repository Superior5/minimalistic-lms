export const AUTH_TOKEN_KEY = 'hikma.accessToken'

export type TokenStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function readStoredToken(storage: TokenStorage | undefined): string | null {
  if (!storage) return null
  try {
    const value = storage.getItem(AUTH_TOKEN_KEY)
    return value && value.trim() ? value : null
  } catch {
    return null
  }
}

export function writeStoredToken(storage: TokenStorage | undefined, token: string): void {
  if (!storage) return
  try {
    storage.setItem(AUTH_TOKEN_KEY, token)
  } catch {
    // Storage can be disabled by browser policy; the in-memory session still works.
  }
}

export function clearStoredToken(storage: TokenStorage | undefined): void {
  if (!storage) return
  try {
    storage.removeItem(AUTH_TOKEN_KEY)
  } catch {
    // Ignore unavailable storage during sign-out.
  }
}
