// @vitest-environment jsdom
import { expect, it, vi, afterEach, beforeEach } from 'vitest'
import { mount, enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { HkDialog } from './dialog'
import { HkDropdownMenu } from './dropdown-menu'
import { HkTooltip } from './tooltip'
import { HkToastProvider } from './toast'
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
it('requests controlled opening with a named trigger', async () => {
  const w = mount(HkDialog, {
    props: { title: 'Раздел', open: false },
    slots: { trigger: '<button>Открыть</button>' },
  })
  await w.get('button').trigger('click')
  expect(w.emitted('update:open')).toEqual([[true]])
  expect(w.get('button').attributes('aria-haspopup')).toBe('dialog')
})
it('identifies a command menu for assistive technology', () => {
  const w = mount(HkDropdownMenu, {
    props: { items: [{ id: 'one', label: 'Копия' }] },
    slots: { default: '<button>Действия</button>' },
  })
  expect(w.get('button').attributes('aria-haspopup')).toBe('menu')
  expect(w.get('button').attributes('aria-expanded')).toBe('false')
})
it('keeps tooltip action named and clickable even when closed', async () => {
  const w = mount({
    components: { HkTooltip },
    data: () => ({ n: 0 }),
    template: '<HkTooltip text="Вернуться"><button @click="n++">Назад {{n}}</button></HkTooltip>',
  })
  await w.get('button').trigger('click')
  expect(w.get('button').text()).toBe('Назад 1')
})
it('isolates queues and clears active timeouts on unmount', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  vi.spyOn(document, 'hasFocus').mockReturnValue(true)
  const create = (label: string) =>
    mount({
      components: { HkToastProvider },
      setup: () => ({ label }),
      template:
        '<HkToastProvider v-slot="{notify}"><button @click="notify(label)">{{label}}</button></HkToastProvider>',
    })
  const a = create('Первая'),
    b = create('Вторая')
  await a.get('button').trigger('click')
  await b.get('button').trigger('click')
  await flushPromises()
  expect(document.querySelectorAll('li.hk-notice')).toHaveLength(2)
  expect(vi.getTimerCount()).toBeGreaterThanOrEqual(2)
  a.unmount()
  expect(document.querySelector('li.hk-notice')?.textContent).toBe('Вторая')
  b.unmount()
  await flushPromises()
  await vi.advanceTimersByTimeAsync(500)
  expect(document.querySelectorAll('li.hk-notice')).toHaveLength(0)
  expect(vi.getTimerCount()).toBe(0)
})
