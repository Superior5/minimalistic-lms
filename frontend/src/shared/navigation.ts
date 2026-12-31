import { inject, watch, type InjectionKey } from 'vue'
import type { Router, LocationQueryRaw } from 'vue-router'

export const layerKey: InjectionKey<(close: () => void) => () => void> = Symbol('navigation layer')

export function useBackLayer(visible: () => boolean, close: () => void) {
  const register = inject(layerKey, null)
  if (register)
    watch(
      visible,
      (open, _, cleanup) => {
        if (open) cleanup(register(close))
      },
      { immediate: true, flush: 'sync' },
    )
}

export function returnTo(router: Router, query: LocationQueryRaw) {
  if (router.options.history.state.back === router.resolve({ query }).fullPath) router.back()
  else return router.replace({ query })
}
