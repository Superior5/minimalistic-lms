// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { HkNote } from './index'

it('renders a decorative ornament, optional title and slot content', () => {
  const note = mount(HkNote, {
    props: { title: 'Временный пароль' },
    slots: { default: 'После входа потребуется задать новый пароль.' },
  })
  expect(note.attributes('role')).toBe('note')
  expect(note.classes()).toContain('bg-note')
  expect(note.classes()).not.toContain('border-l-2')
  expect(note.text()).toContain('Временный пароль')
  expect(note.text()).toContain('После входа потребуется задать новый пароль.')
  expect(note.get('svg').attributes('aria-hidden')).toBe('true')
  expect(note.find('[aria-label]').exists()).toBe(false)
})

it('supports status tones and explicit roles', () => {
  const note = mount(HkNote, {
    props: { tone: 'danger', role: 'alert' },
    slots: { default: 'Неверный email или пароль.' },
  })
  expect(note.attributes('role')).toBe('alert')
  expect(note.classes()).toContain('bg-danger-bg')
  expect(note.classes()).toContain('text-danger-ink')
})
