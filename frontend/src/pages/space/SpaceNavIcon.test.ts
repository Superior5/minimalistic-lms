// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { workspaceDefinitions } from '@/modules/space'
import SpaceNavIcon from './SpaceNavIcon.vue'

it('draws distinct decorative icons for all workspace links and keeps them mounted when motion changes', async () => {
  const sections = workspaceDefinitions.flatMap(({ sections }) => sections.map(({ id }) => id))
  const names = new Set(['overview', ...sections, 'settings'] as const)
  const drawings = new Set<string>()
  for (const name of names) {
    const icon = mount(SpaceNavIcon, { props: { name, motion: true } })
    expect(icon.attributes('aria-hidden')).toBe('true')
    expect(icon.attributes('focusable')).toBe('false')
    const part = icon.get('.move').element
    drawings.add(icon.element.innerHTML)
    expect(icon.classes()).toContain('animated')
    await icon.setProps({ motion: false })
    expect(icon.classes()).not.toContain('animated')
    expect(icon.get('.move').element).toBe(part)
    icon.unmount()
  }
  expect(drawings.size).toBe(names.size)
})
