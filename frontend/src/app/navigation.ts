import type { RouterHistory } from 'vue-router'

// Keep transient UI out of route guards and the address bar. Only live layers
// have callbacks, so Forward cannot replay a confirmation or a mutation.
export function contextualHistory(base: RouterHistory) {
  const layers: { close: () => void; disposed: boolean }[] = []
  let pending: Promise<void> | undefined
  let finish: (() => void) | undefined
  function consume() {
    if (pending || !layers.at(-1)?.disposed) return
    pending = new Promise((resolve) => {
      finish = resolve
    })
    base.go(-1)
  }
  async function ready() {
    while (pending) await pending
  }
  function register(close: () => void) {
    const layer = { close, disposed: false }
    void ready().then(() => {
      if (layer.disposed) return
      layers.push(layer)
      base.push(base.location, { hikmaLayer: true })
    })
    return () => {
      layer.disposed = true
      consume()
    }
  }
  function clear() {
    for (const layer of layers.splice(0).reverse()) if (!layer.disposed) layer.close()
  }
  const history: RouterHistory = {
    ...base,
    get state() {
      return base.state
    },
    get location() {
      return base.location
    },
    listen(listener) {
      return base.listen((to, from, info) => {
        finish?.()
        finish = undefined
        pending = undefined
        if (to === from) {
          for (let i = 0; i < -info.delta && layers.length; i++) {
            const layer = layers.pop()!
            if (!layer.disposed) layer.close()
          }
          consume()
          return
        }
        clear()
        listener(to, from, info)
      })
    },
    push(to, data) {
      if (!layers.length) return base.push(to, data)
      clear()
      base.replace(to, { ...data, hikmaLayer: false })
    },
    replace(to, data) {
      if (to !== base.location) clear()
      base.replace(to, data)
    },
  }
  return { history, register, ready }
}
