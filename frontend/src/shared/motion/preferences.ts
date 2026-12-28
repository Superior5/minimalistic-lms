import { computed, inject, onScopeDispose, ref, type InjectionKey, type Ref } from 'vue'

export const motionKey: InjectionKey<Readonly<Ref<boolean>>> = Symbol('motion')

export function useMotionAllowed() {
  const preference = inject(motionKey, ref(true))
  const media = window.matchMedia?.('(prefers-reduced-motion: reduce), (forced-colors: active)')
  const suppressed = ref(media?.matches ?? false)
  const update = () => {
    suppressed.value = !!media?.matches
  }
  media?.addEventListener?.('change', update)
  onScopeDispose(() => media?.removeEventListener?.('change', update))
  return computed(() => preference.value && !suppressed.value)
}
