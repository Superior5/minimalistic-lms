<script setup lang="ts">
import { onBeforeUnmount } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import { useSettings } from '@/modules/settings'
import { enterPage } from '@/shared/motion'

const route = useRoute()
const { state: settings } = useSettings()
let finishExit: (() => void) | undefined

// Mount the destination immediately. Only the inert outgoing view stays for the wipe.
function leave(element: Element, done: () => void) {
  finishExit?.()
  if (!(element instanceof HTMLElement) || !element.hasAttribute('data-login-exit')) {
    done()
    return
  }

  const scroll = window.scrollY
  element.inert = true
  element.setAttribute('aria-hidden', 'true')
  element.classList.add('login-leaving')
  element.scrollTop = scroll
  const exit = element.getAnimations?.()[0]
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
      <component :is="Component" :key="currentRoute.matched[0]?.path ?? currentRoute.path" />
    </Transition>
  </RouterView>
</template>
