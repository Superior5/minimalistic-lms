// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { HkAccordion } from './index'

it('links the trigger to its panel and makes collapsed content inert', async () => {
  const wrapper = mount(HkAccordion, {
    props: { title: 'Параметры' },
    slots: { default: '<input value="72">' },
  })
  const trigger = wrapper.get('button')
  const panel = wrapper.get('[role="region"]')
  expect(trigger.attributes('type')).toBe('button')
  expect(trigger.attributes('aria-controls')).toBe(panel.attributes('id'))
  expect(panel.attributes('aria-labelledby')).toBe(trigger.attributes('id'))
  expect(panel.attributes('inert')).toBeDefined()
  await trigger.trigger('click')
  expect(trigger.attributes('aria-expanded')).toBe('true')
  expect(panel.attributes('inert')).toBeUndefined()
  await trigger.trigger('click')
  expect(wrapper.emitted('update:open')).toEqual([[true], [false]])
  expect(panel.get('input').element.value).toBe('72')
  wrapper.unmount()
})
