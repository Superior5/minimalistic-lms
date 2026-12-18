import { onMounted, onBeforeUnmount, ref } from 'vue'
import './portal.css'
// A teleported surface inherits from body, so mirror only the nearest explicit theme.
export function usePortalTheme() {
  const anchor = ref<HTMLElement>()
  const theme = ref<string>()
  let observer: MutationObserver | undefined
  onMounted(() => {
    const update = () => {
      theme.value = anchor.value?.closest('[data-theme]')?.getAttribute('data-theme') ?? 'paper'
    }
    update()
    observer = new MutationObserver(update)
    for (let el = anchor.value?.parentElement; el; el = el.parentElement)
      observer.observe(el, { attributes: true, attributeFilter: ['data-theme'] })
  })
  onBeforeUnmount(() => observer?.disconnect())
  return { anchor, theme }
}
