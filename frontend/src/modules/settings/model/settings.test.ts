// @vitest-environment jsdom
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createSettingsController } from './controller'
import { MOTION_KEY, THEME_KEY, BORDER_KEY, FLOWER_KEY } from './storage'
import { useSettingsStore } from './store'

describe('application settings', () => {
  beforeEach(() => {
    window.localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
  })
  afterEach(() => {
    window.localStorage.clear()
  })

  it('stores theme and motion separately from the auth token and restores them', () => {
    window.localStorage.setItem('hikma.accessToken', 'token')
    const pinia = createPinia()
    setActivePinia(pinia)
    const store = useSettingsStore(pinia)
    const settings = createSettingsController({ store, storage: window.localStorage, window })
    expect(store.theme).toBe('paper')
    expect(document.documentElement.dataset.theme).toBe('paper')

    expect(store.border).toBe('braid')
    expect(store.flower).toBe('rosette')
    settings.setBorder('diamonds')
    settings.setFlower('bud')
    settings.setTheme('night')
    settings.setMotion(false)
    expect(window.localStorage.getItem(THEME_KEY)).toBe('night')
    expect(window.localStorage.getItem(MOTION_KEY)).toBe('false')
    expect(window.localStorage.getItem('hikma.accessToken')).toBe('token')
    expect(document.documentElement.dataset.theme).toBe('night')
    settings.dispose()

    const second = useSettingsStore(createPinia())
    const restored = createSettingsController({
      store: second,
      storage: window.localStorage,
      window,
    })
    expect(second.theme).toBe('night')
    expect(second.motion).toBe(false)
    expect(second.border).toBe('diamonds')
    expect(second.flower).toBe('bud')
    window.localStorage.setItem(BORDER_KEY, 'constructor')
    window.localStorage.setItem(FLOWER_KEY, 'palmette')
    window.dispatchEvent(new StorageEvent('storage', { key: BORDER_KEY }))
    expect(second.border).toBe('braid')
    expect(second.flower).toBe('palmette')
    restored.dispose()
  })

  it('uses the current system reduced-motion preference until the user changes it', () => {
    const originalMatchMedia = window.matchMedia
    window.matchMedia = ((query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent: () => false,
    })) as typeof window.matchMedia
    try {
      const pinia = createPinia()
      setActivePinia(pinia)
      const store = useSettingsStore(pinia)
      const settings = createSettingsController({ store, storage: window.localStorage, window })
      expect(store.motion).toBe(false)
      settings.setMotion(true)
      expect(window.localStorage.getItem(MOTION_KEY)).toBe('true')
      settings.dispose()
    } finally {
      window.matchMedia = originalMatchMedia
    }
  })
})
