<script setup lang="ts">
import { onBeforeUnmount, provide, toRef, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import { useSettings } from '@/modules/settings'
import { createBloomSchedule, bloomKey } from '@/shared/brand/bloom'
import { enterPage, motionKey } from '@/shared/motion'

const route = useRoute()
const { state: settings } = useSettings()
const blooms = createBloomSchedule()
provide(bloomKey, blooms)
provide(motionKey, toRef(settings, 'motion'))
function syncBlooms() {
  blooms.sync(settings.motion && !document.hidden)
}
watch(() => settings.motion, syncBlooms)
document.addEventListener('visibilitychange', syncBlooms)
onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', syncBlooms)
  blooms.stop()
})

let finishExit: (() => void) | undefined

// Mount the destination immediately. Only the inert outgoing view stays for the wipe.
function leave(element: Element, done: () => void) {
  finishExit?.()
  const exitRoot =
    element instanceof HTMLElement
      ? element.matches('[data-login-exit]')
        ? element
        : element.querySelector<HTMLElement>('[data-login-exit]')
      : null
  if (!exitRoot) {
    done()
    return
  }

  const scroll = window.scrollY
  exitRoot.inert = true
  exitRoot.setAttribute('aria-hidden', 'true')
  exitRoot.classList.add('login-leaving')
  exitRoot.scrollTop = scroll
  const exit = exitRoot.getAnimations?.()[0]
  if (!exit) {
    done()
    return
  }

  const listeners = new AbortController()
  function finish() {
    if (finishExit !== finish) return
    finishExit = undefined
    listeners.abort()
    done()
  }
  finishExit = finish
  for (const event of ['pointerdown', 'keydown', 'focusin', 'visibilitychange']) {
    document.addEventListener(event, finish, { capture: true, signal: listeners.signal })
  }
  void exit.finished.then(finish, finish)
}

function enter(element: Element, done: () => void) {
  enterPage(element, done, {
    enabled: settings.motion,
    variant: route.meta.pageTransition ?? 'rise',
  })
}

onBeforeUnmount(() => finishExit?.())
</script>

<template>
  <RouterView v-slot="{ Component, route: currentRoute }">
    <Transition :css="false" @enter="enter" @leave="leave">
      <div :key="currentRoute.matched[0]?.path ?? currentRoute.path" class="min-h-full">
        <component :is="Component" />
      </div>
    </Transition>
  </RouterView>
</template>
