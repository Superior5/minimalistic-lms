// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { it, expect } from 'vitest'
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
