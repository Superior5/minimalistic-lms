// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import HikmaBackdrop from './HikmaBackdrop.vue'

it('keeps the static backdrop decorative and enables layered motion on request', async () => {
  const backdrop = mount(HikmaBackdrop)
  expect(backdrop.attributes('aria-hidden')).toBe('true')
  expect(backdrop.classes()).not.toContain('is-animated')
  expect(backdrop.findAll('svg')).toHaveLength(1)

  await backdrop.setProps({ animated: true, quiet: true, layered: true })
  expect(backdrop.classes()).toContain('is-animated')
  expect(backdrop.classes()).toContain('is-quiet')
  expect(backdrop.findAll('svg')).toHaveLength(2)
  backdrop.unmount()
})
