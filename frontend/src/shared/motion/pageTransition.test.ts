// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { enterPage } from './pageTransition'

function mockElement() {
  const element = document.createElement('div')
  const animation = { finished: Promise.resolve() }
  element.animate = vi.fn(() => animation as unknown as Animation)
  return element
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('page transition helper', () => {
  it('animates a rising page with the panel token duration', async () => {
    const element = mockElement()
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      getPropertyValue: (name: string) =>
        name === '--hk-time-panel' ? '240ms' : 'cubic-bezier(0.2, 0, 0, 1)',
    } as CSSStyleDeclaration)
    const done = vi.fn()
    enterPage(element, done)
    expect(element.animate).toHaveBeenCalledWith(
      [
        { opacity: 0, transform: 'translateY(8px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: 240, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
    )
    await Promise.resolve()
    expect(done).toHaveBeenCalledTimes(1)
  })

  it('supports fade and skips animation when disabled or unsupported', () => {
    const element = mockElement()
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      getPropertyValue: () => '',
    } as unknown as CSSStyleDeclaration)
    const done = vi.fn()
    enterPage(element, done, { variant: 'fade' })
    expect(element.animate).toHaveBeenCalledWith([{ opacity: 0 }, { opacity: 1 }], {
      duration: 240,
      easing: 'cubic-bezier(0.2, 0, 0, 1)',
    })

    const disabled = mockElement()
    const disabledDone = vi.fn()
    enterPage(disabled, disabledDone, { enabled: false })
    expect(disabled.animate).not.toHaveBeenCalled()
    expect(disabledDone).toHaveBeenCalledTimes(1)

    const none = mockElement()
    const noneDone = vi.fn()
    enterPage(none, noneDone, { variant: 'none' })
    expect(none.animate).not.toHaveBeenCalled()
    expect(noneDone).toHaveBeenCalledTimes(1)
  })

  it('skips animation for reduced motion and forced colors', () => {
    const original = window.matchMedia
    window.matchMedia = ((query: string) => ({
      matches: query.includes('prefers-reduced-motion') || query.includes('forced-colors'),
      media: query,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
      dispatchEvent: () => false,
    })) as typeof window.matchMedia
    try {
      const element = mockElement()
      const done = vi.fn()
      enterPage(element, done)
      expect(element.animate).not.toHaveBeenCalled()
      expect(done).toHaveBeenCalledTimes(1)
    } finally {
      window.matchMedia = original
    }
  })
})
