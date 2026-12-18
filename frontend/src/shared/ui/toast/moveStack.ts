import { nextTick } from 'vue'

// Vue's TransitionGroup cannot measure the individually teleported Reka rows.
// Read their current visual positions before the keyed list changes, including
// any motion in progress. Animate the difference to the natural flex layout.
export async function moveStack(host: HTMLElement, update: () => void) {
  // A single Vue patch can mount multiple replacement teleports in reverse.
  // Match the explicit flex order even when their DOM order differs.
  const rows = () =>
    Array.from(host.querySelectorAll<HTMLElement>('[data-notice]')).sort(
      (a, b) => Number(a.dataset.notice) - Number(b.dataset.notice),
    )
  const before = new Map(rows().map((el) => [el, el.getBoundingClientRect().top]))
  update()
  await nextTick()
  if (!host.isConnected || !host.animate) return
  const css = getComputedStyle(host)
  // Production CSS can serialize 180ms as .18s. Web Animations takes milliseconds.
  const time = css.getPropertyValue('--hk-time-base').trim()
  const duration = parseFloat(time) * (time.endsWith('ms') ? 1 : 1000)
  const easing = css.getPropertyValue('--hk-ease-out').trim()
  const elements = rows()
  for (const el of elements) {
    for (const anim of el.getAnimations()) if (anim.id === 'hk-stack') anim.cancel()
  }
  if (!duration) return
  const gap = parseFloat(getComputedStyle(host.querySelector('.hk-viewport')!).rowGap)
  let bottom: number | undefined
  for (const el of elements) {
    const rect = el.getBoundingClientRect()
    const start = before.get(el) ?? (bottom === undefined ? rect.top + gap : bottom + gap)
    bottom = start + rect.height
    const delta = start - rect.top
    if (Math.abs(delta) > 0.1)
      el.animate([{ translate: '0 ' + delta + 'px' }, { translate: '0 0' }], {
        duration,
        easing,
        id: 'hk-stack',
      })
  }
}
