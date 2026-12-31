import { createMemoryHistory } from 'vue-router'
import { expect, test, vi } from 'vitest'
import { contextualHistory } from './navigation'

function setup() {
  const base = createMemoryHistory()
  base.push('/courses')
  base.push('/lesson')
  const nav = contextualHistory(base)
  const route = vi.fn()
  nav.history.listen(route)
  return { ...nav, route }
}
test('nested Back closes only the top surface, then resumes ordinary route changes', async () => {
  const { history, register, route } = setup()
  const preview = vi.fn(),
    library = vi.fn()
  register(preview)
  register(library)
  await Promise.resolve()
  history.go(-1)
  expect(library).toHaveBeenCalledOnce()
  expect(preview).not.toHaveBeenCalled()
  history.go(-1)
  expect(preview).toHaveBeenCalledOnce()
  expect(route).not.toHaveBeenCalled()
  history.go(-1)
  expect(history.location).toBe('/courses')
  expect(route).toHaveBeenCalledOnce()
})
test('closing a parent and child manually leaves no extra Back steps', async () => {
  const { history, register, ready } = setup()
  const close = vi.fn()
  const parent = register(close),
    child = register(close)
  await Promise.resolve()
  parent()
  child()
  await ready()
  expect(close).not.toHaveBeenCalled()
  history.go(-1)
  expect(history.location).toBe('/courses')
})
test('navigation from a dialog returns to the underlying view', async () => {
  const { history, register } = setup()
  const close = vi.fn()
  register(close)
  await Promise.resolve()
  history.push('/settings')
  expect(close).toHaveBeenCalledOnce()
  history.go(-1)
  expect(history.location).toBe('/lesson')
  history.go(-1)
  expect(history.location).toBe('/courses')
})
