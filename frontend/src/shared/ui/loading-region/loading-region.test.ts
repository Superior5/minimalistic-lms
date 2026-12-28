// @vitest-environment jsdom
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { HkLoadingRegion } from './index'

enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

function render(pending = true) {
  return mount(HkLoadingRegion, {
    props: { pending },
    slots: { loading: '<span role="status">Загрузка</span>', default: '<button>Данные</button>' },
  })
}

it('counts from mount, including time spent waiting for a quick response', async () => {
  const box = render()
  await vi.advanceTimersByTimeAsync(80)
  await box.setProps({ pending: false })
  await vi.advanceTimersByTimeAsync(279)
  expect(box.find('button').exists()).toBe(false)
  expect(box.get('[role="status"]').text()).toBe('Загрузка')
  await vi.advanceTimersByTimeAsync(1)
  expect(box.get('button').text()).toBe('Данные')
})

it('skips the placeholder for cached content and adds no minimum after a slow response', async () => {
  const box = render(false)
  expect(box.find('button').exists()).toBe(true)
  await box.setProps({ pending: true })
  await vi.advanceTimersByTimeAsync(2400)
  expect(box.find('button').exists()).toBe(false)
  await box.setProps({ pending: false })
  await vi.advanceTimersByTimeAsync(0)
  expect(box.find('button').exists()).toBe(true)
})

it('keeps one continuous placeholder across overlapping requests and restarts for a new load', async () => {
  const box = render()
  const original = box.get('[role="status"]').element
  await box.setProps({ pending: false })
  await vi.advanceTimersByTimeAsync(290)
  await box.setProps({ pending: true })
  await vi.advanceTimersByTimeAsync(120)
  expect(box.get('[role="status"]').element).toBe(original)
  await box.setProps({ pending: false })
  await vi.advanceTimersByTimeAsync(0)
  expect(box.find('button').exists()).toBe(true)
  await box.setProps({ pending: true })
  await box.setProps({ pending: false })
  await vi.advanceTimersByTimeAsync(300)
  expect(box.find('button').exists()).toBe(false)
  box.unmount()
  expect(vi.getTimerCount()).toBe(0)
})
