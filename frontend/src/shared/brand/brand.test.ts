// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { it, expect } from 'vitest'
import HikmaOrnament from './HikmaOrnament.vue'
import HikmaEmptyState from './HikmaEmptyState.vue'
import HikmaLogo from './HikmaLogo.vue'
import HikmaLoader from './HikmaLoader.vue'

it('preserves the seven leaves and both view boxes', async () => {
  const logo = mount(HikmaLogo)
  expect(logo.attributes('aria-label')).toBe('Хикма')
  expect(logo.attributes('viewBox')).toBe('0 0 512 512')
  expect(logo.findAll('.hk-leaf')).toHaveLength(7)
  await logo.setProps({ horizontal: true, label: 'На главную' })
  expect(logo.attributes('aria-label')).toBe('На главную')
  expect(logo.attributes('viewBox')).toBe('0 0 1800 512')
  expect(logo.findAll('.hk-leaf')).toHaveLength(7)
  expect(logo.findAll('[fill="var(--hk-brand-leaf)"]')).toHaveLength(1)
})
it('announces status once and hides decorative artwork', () => {
  const loader = mount(HikmaLoader, { props: { label: 'Загружаем…' } })
  expect(loader.attributes('role')).toBe('status')
  expect(loader.text()).toBe('Загружаем…')
  expect(loader.get('svg').attributes('aria-hidden')).toBe('true')
  expect(loader.find('[aria-label]').exists()).toBe(false)
})

it('keeps ornaments and temporary illustrations decorative', async () => {
  const divider = mount(HikmaOrnament)
  expect(divider.attributes('aria-hidden')).toBe('true')
  expect(divider.get('[data-flower="rosette"]').findAll('path')).toHaveLength(8)
  expect(divider.get('svg').attributes('width')).toBe('118')
  await divider.setProps({ joint: true })
  expect(divider.get('svg').attributes('width')).toBe('34')
  const empty = mount(HikmaEmptyState, {
    props: { subject: 'terms', title: 'Семестров пока нет' },
    slots: { default: 'Добавьте семестр' },
  })
  expect(empty.find('[aria-hidden="true"] svg').exists()).toBe(true)
  expect(empty.text()).toContain('Добавьте семестр')
})
