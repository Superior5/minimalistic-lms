import { prefersReducedMotion } from '@/shared/config/motion'

export type PageTransitionVariant = 'rise' | 'fade' | 'none'

interface PageTransitionOptions {
  enabled?: boolean
  variant?: PageTransitionVariant
}

function forcedColorsActive(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(forced-colors: active)').matches
  )
}

function parseDuration(value: string, fallback: number): number {
  const number = Number.parseFloat(value)
  if (!Number.isFinite(number)) return fallback
  return value.trim().endsWith('ms') ? number : number * 1000
}

export function enterPage(
  element: Element,
  done: () => void,
  options: PageTransitionOptions = {},
): void {
  const variant = options.variant ?? 'rise'
  if (
    options.enabled === false ||
    variant === 'none' ||
    prefersReducedMotion() ||
    forcedColorsActive() ||
    !(element instanceof HTMLElement) ||
    typeof element.animate !== 'function'
  ) {
    done()
    return
  }

  const style = getComputedStyle(element)
  const duration = parseDuration(style.getPropertyValue('--hk-time-panel').trim(), 240)
  const easing = style.getPropertyValue('--hk-ease-out').trim() || 'cubic-bezier(0.2, 0, 0, 1)'
  if (duration <= 0) {
    done()
    return
  }

  const keyframes: Keyframe[] =
    variant === 'fade'
      ? [{ opacity: 0 }, { opacity: 1 }]
      : [
          { opacity: 0, transform: 'translateY(8px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ]

  let settled = false
  const finish = () => {
    if (settled) return
    settled = true
    done()
  }

  const animation = element.animate(keyframes, { duration, easing })
  void animation.finished.then(finish, finish)
}
