// @vitest-environment jsdom
import { it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { HkCheckbox } from './checkbox'
import { HkSwitch } from './switch'
import { HkSelect } from './select'
import { HkBadge } from './badge'
import { HkSkeleton } from './skeleton'
it('exposes mixed state and boolean changes', async () => {
  const w = mount(HkCheckbox, { props: { label: 'Все', indeterminate: true } })
  expect(w.get('input').element.indeterminate).toBe(true)
  await w.get('input').setValue(true)
  expect(w.emitted('update:indeterminate')).toEqual([[false]])
  expect(w.emitted('update:modelValue')).toEqual([[true]])
})
it('switch respects disabled and updates on change', async () => {
  const w = mount(HkSwitch, { props: { label: 'Код', disabled: true } })
  w.get('input').element.click()
  expect(w.emitted('update:modelValue')).toBeUndefined()
  await w.setProps({ disabled: false })
  await w.get('input').setValue(true)
  expect(w.emitted('update:modelValue')).toEqual([[true]])
})
it('shows select placeholder and handles empty options', async () => {
  const w = mount(HkSelect, { props: { options: [] } })
  expect(w.get('button').element.disabled).toBe(true)
  expect(w.text()).toContain('Нет вариантов')
  await w.setProps({ options: [{ label: 'Глава', value: '1' }] })
  expect(w.get('button').element.disabled).toBe(false)
  expect(w.text()).toContain('Выберите вариант')
  w.unmount()
})
it('names the status in text', () => {
  expect(mount(HkBadge, { props: { label: 'Зачтено', tone: 'success' } }).text()).toBe('Зачтено')
})
it('reserves the requested area without duplicate announcements', () => {
  const w = mount(HkSkeleton, { props: { height: '2rem', lines: 3 } })
  expect(w.attributes('aria-hidden')).toBe('true')
  expect(w.element.children.length).toBe(3)
  expect(w.element.firstElementChild?.getAttribute('style')).toContain('2rem')
})
