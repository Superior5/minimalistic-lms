// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { DOMWrapper } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import { useQueryClient } from '@tanstack/vue-query'
import { getActivePinia } from 'pinia'
import { createApplication } from './index'

it('renders the home route with independent application providers', async () => {
  const first = createApplication(createMemoryHistory())
  const second = createApplication(createMemoryHistory())
  expect(first.router).not.toBe(second.router)
  expect(first.pinia).not.toBe(second.pinia)
  expect(first.queryClient).not.toBe(second.queryClient)

  for (const { app, router, pinia, queryClient, dispose } of [first, second]) {
    const root = document.body.appendChild(document.createElement('div'))
    app.mount(root)
    try {
      await router.isReady()
      expect(router.currentRoute.value.path).toBe('/')
      expect(app.runWithContext(() => getActivePinia())).toBe(pinia)
      expect(app.runWithContext(() => useQueryClient())).toBe(queryClient)
      const title = new DOMWrapper(root).get('h1')
      expect(title.isVisible()).toBe(true)
      expect(title.text()).toBe('Хикма')
    } finally {
      app.unmount()
      dispose()
      root.remove()
    }
  }
})
