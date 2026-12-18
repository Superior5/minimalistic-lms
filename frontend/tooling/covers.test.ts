/// <reference lib="dom" />
/// <reference types="vite/client" />
// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { h } from 'vue'
import { it, expect, vi } from 'vitest'
import HikmaCover from '../stories/screens/HikmaCover.vue'

it('keeps references inside each copy of an illustration', () => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  try {
    const wrapper = mount({
      render: () =>
        (['architecture', 'botanical-atlas', 'computation'] as const).flatMap((name) =>
          [0, 1].map((phase) => h(HikmaCover, { name, phase, mode: 'static' })),
        ),
    })
    const ids = new Set<string>()
    const copies = wrapper.findAll('svg')
    expect(copies).toHaveLength(6)
    for (const copy of copies) {
      const svg = copy.element
      const local = new Set<string>()
      for (const el of svg.querySelectorAll('[id]')) {
        expect(ids.has(el.id)).toBe(false)
        ids.add(el.id)
        local.add(el.id)
      }
      for (const id of svg.getAttribute('aria-labelledby')!.split(' '))
        expect(local.has(id)).toBe(true)
      for (const match of svg.outerHTML.matchAll(/(?:url\(#|href="#)([\w-]+)/g))
        expect(local.has(match[1]!)).toBe(true)
    }
    wrapper.unmount()
  } finally {
    vi.unstubAllGlobals()
  }
})
