// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import LoginIllustration from './LoginIllustration.vue'

it.each([
  [0, 'Архитектура мысли'],
  [0.5, 'Ботанический атлас'],
  [0.999, 'Вычисления'],
] as const)(
  'selects one plate on mount at %s and keeps its paper and artwork together',
  async (value, title) => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(value)
    try {
      const wrapper = mount(LoginIllustration, { props: { animated: false, quiet: false } })
      const plate = wrapper.get('.scene svg')
      expect(plate.get('title').text()).toBe(title)
      const paper = plate.get('pattern[id$="-paper"]').attributes('id')
      expect(wrapper.get('.grain rect').attributes('fill')).toBe('url(#' + paper + ')')
      expect((wrapper.element as HTMLElement).style.backgroundColor).toBeTruthy()
      random.mockReturnValue((value + 0.5) % 1)
      await wrapper.setProps({ quiet: true, animated: true })
      expect(wrapper.get('.scene svg').element).toBe(plate.element)
      wrapper.unmount()
    } finally {
      random.mockRestore()
    }
  },
)
