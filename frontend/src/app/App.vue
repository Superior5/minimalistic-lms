<script setup lang="ts">
import { onBeforeUnmount } from 'vue'
import { RouterView } from 'vue-router'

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

onBeforeUnmount(() => finishExit?.())
</script>

<template>
  <RouterView v-slot="{ Component }">
    <Transition :css="false" @leave="leave">
      <component :is="Component" />
    </Transition>
  </RouterView>
</template>
