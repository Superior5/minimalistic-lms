import { inject, onMounted, onUnmounted, ref, watch, type InjectionKey } from 'vue'
import type { Flower } from './ornaments'

const duration = 1600
const closing = 320
type Place = 'header' | 'page'
type Start = (initial: boolean) => void

// One schedule per application. Routes only replace the current drawing.
export function createBloomSchedule() {
  const listeners = new Map<Place, Start>()
  const timers = new Map<Place, ReturnType<typeof setTimeout>>()
  let opened = false
  let pageShown = false
  let pendingPage: ReturnType<typeof setTimeout> | undefined
  let busyUntil = 0
  function reserve() {
    busyUntil = Date.now() + duration + closing + 200
  }
  function enqueue(place: Place, delay: number) {
    const previous = timers.get(place)
    if (previous !== undefined) clearTimeout(previous)
    timers.set(
      place,
      setTimeout(() => {
        timers.delete(place)
        const play = listeners.get(place)
        if (!play) {
          enqueue(place, 270000)
          return
        }
        const wait = busyUntil - Date.now()
        if (wait > 0) {
          enqueue(place, wait)
          return
        }
        reserve()
        play(false)
        enqueue(place, 270000)
      }, delay),
    )
  }
  function stop() {
    clearTimeout(pendingPage)
    for (const timer of timers.values()) clearTimeout(timer)
    timers.clear()
    busyUntil = 0
  }
  function start() {
    stop()
    enqueue('header', 240000)
    enqueue('page', 300000)
  }
  // The overview mounts the header but may have no page divider.
  function showFirstPage() {
    const play = listeners.get('page')
    if (!opened || pageShown || !play) return
    const wait = busyUntil - Date.now()
    if (wait > 0) {
      clearTimeout(pendingPage)
      pendingPage = setTimeout(showFirstPage, wait)
      return
    }
    pageShown = true
    if (timers.has('page')) play(true)
  }
  function register(place: Place, play: Start) {
    listeners.set(place, play)
    if (place === 'page') showFirstPage()
    return () => {
      if (listeners.get(place) !== play) return
      listeners.delete(place)
      if (place === 'page') clearTimeout(pendingPage)
    }
  }
  function open(enabled: boolean) {
    if (opened) return
    opened = true
    if (enabled) start()
    showFirstPage()
    if (enabled) listeners.get('header')?.(true)
  }
  function sync(enabled: boolean) {
    if (!opened) return
    if (enabled) start()
    else stop()
  }
  return { open, sync, start, stop, register, reserve, hasPage: () => listeners.has('page') }
}
export const bloomKey: InjectionKey<ReturnType<typeof createBloomSchedule>> =
  Symbol('flower schedule')

export function progress(time: number, start: number, span: number) {
  const t = Math.max(0, Math.min(1, (time - start) / span))
  return t * t * (3 - 2 * t)
}

export function useBloom(
  kind: () => Flower,
  motion: () => boolean,
  place: Place | undefined,
  speed: () => number,
) {
  const schedule = inject(bloomKey, null)
  const displayed = ref(kind())
  const time = ref(duration)
  const running = ref(false)
  let frame = 0
  let delayed: ReturnType<typeof setTimeout> | undefined
  const forced = window.matchMedia?.('(forced-colors: active)')
  function stop() {
    clearTimeout(delayed)
    cancelAnimationFrame(frame)
    running.value = false
    time.value = duration
    displayed.value = kind()
  }
  function play(fold: boolean) {
    if (!motion() || document.hidden || forced?.matches) {
      stop()
      return
    }
    if (place) schedule?.reserve()
    cancelAnimationFrame(frame)
    const from = time.value
    const retreat = fold ? (closing * from) / duration : 0
    const start = performance.now()
    running.value = true
    function tick(now: number) {
      const elapsed = Math.max(0, now - start) * speed()
      if (elapsed < retreat) {
        time.value = from * (1 - progress(elapsed, 0, retreat))
      } else {
        displayed.value = kind()
        time.value = Math.min(duration, elapsed - retreat)
      }
      if (time.value === duration && elapsed >= retreat) running.value = false
      else frame = requestAnimationFrame(tick)
    }
    tick(start)
  }
  function enter(fold: boolean) {
    clearTimeout(delayed)
    if (!motion()) {
      stop()
      return
    }
    const delay = place === 'header' && schedule?.hasPage() ? duration + closing + 200 : 0
    if (delay > 0) {
      cancelAnimationFrame(frame)
      running.value = false
      time.value = duration
      delayed = setTimeout(() => play(true), delay)
    } else play(fold)
  }
  let unregister: (() => void) | undefined
  function visibility() {
    if (document.hidden || forced?.matches) stop()
  }
  onMounted(() => {
    if (place)
      unregister = schedule?.register(place, (initial) => (initial ? enter(false) : play(true)))
    if (!place && !motion()) return
    document.addEventListener('visibilitychange', visibility)
    forced?.addEventListener('change', visibility)
    if (!schedule) enter(false)
  })
  watch(kind, () => enter(true))
  watch(motion, (enabled) => {
    if (!enabled) stop()
  })
  onUnmounted(() => {
    unregister?.()
    document.removeEventListener('visibilitychange', visibility)
    forced?.removeEventListener('change', visibility)
    stop()
  })
  return { time, displayed, running, replay: () => play(false) }
}
