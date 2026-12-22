// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { nextTick, ref } from 'vue'
import { HkDatePicker } from './index'
import { HkFormField } from '../form-field'

enableAutoUnmount(afterEach)

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  document.body.innerHTML = ''
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function mountPicker(props: Record<string, unknown> = {}) {
  const { modelValue: initial, ...options } = props
  const value = ref((initial as string | undefined) ?? '')
  const w = mount({
    attachTo: document.body,
    components: { HkFormField, HkDatePicker },
    setup: () => ({ value }),
    template:
      '<HkFormField label="Дата начала" required><HkDatePicker v-model="value" name="startDate" v-bind="options" /></HkFormField>',
    data: () => ({ options }),
  })
  return { w, value }
}

async function openCalendar(w: ReturnType<typeof mountPicker>['w']) {
  await w.get('button[aria-haspopup="dialog"]').trigger('click')
  await flushPromises()
  await nextTick()
  return document.querySelector<HTMLElement>('.hk-datepicker')!
}

describe('HkDatePicker', () => {
  it('shows a Russian value, placeholder, label association and hidden input', () => {
    const { w } = mountPicker({ modelValue: '2026-09-01' })
    const trigger = w.get('button[aria-haspopup="dialog"]')
    expect(trigger.text()).toContain('01.09.2026')
    expect(w.get('label').attributes('for')).toBe(trigger.attributes('id'))
    expect(w.get('input[name="startDate"]').attributes('value')).toBe('2026-09-01')
    expect(w.get('label').text()).toContain('*')

    const placeholder = mount(HkDatePicker, {
      props: { modelValue: '', placeholder: 'Выберите дату' },
    })
    expect(placeholder.get('button').text()).toContain('Выберите дату')
  })

  it('opens with the selected month, selects a day and returns to the trigger', async () => {
    const { w, value } = mountPicker({ modelValue: '2026-09-01' })
    const trigger = w.get('button[aria-haspopup="dialog"]')
    const calendar = await openCalendar(w)
    expect(calendar.querySelector('.date-heading')?.textContent).toContain('Сентябрь 2026')
    expect(calendar.querySelectorAll('.date-weekday')).toHaveLength(7)
    expect(calendar.querySelector('.date-weekday')?.textContent?.trim()).toBe('пн')
    expect(
      calendar.querySelector('[data-value="2026-09-01"]')?.getAttribute('data-selected'),
    ).not.toBeNull()

    calendar.querySelector<HTMLButtonElement>('[data-value="2026-09-15"]')!.click()
    await flushPromises()
    await nextTick()
    expect(value.value).toBe('2026-09-15')
    expect(trigger.text()).toContain('15.09.2026')
    expect(document.querySelector('.hk-datepicker')).toBeNull()
  })

  it('keeps a value when the selected day is chosen again and clears with Delete', async () => {
    const { w, value } = mountPicker({ modelValue: '2026-09-01' })
    const trigger = w.get('button[aria-haspopup="dialog"]')
    const calendar = await openCalendar(w)
    calendar.querySelector<HTMLButtonElement>('[data-value="2026-09-01"]')!.click()
    await flushPromises()
    await nextTick()
    expect(value.value).toBe('2026-09-01')
    expect(document.querySelector('.hk-datepicker')).toBeNull()

    await trigger.trigger('keydown', { key: 'Delete' })
    expect(value.value).toBe('')
    expect(trigger.text()).toContain('дд.мм.гггг')
  })

  it('disables dates outside min and max range', async () => {
    const { w, value } = mountPicker({
      modelValue: '',
      minDate: '2026-09-01',
      maxDate: '2026-09-30',
    })
    await openCalendar(w)
    const early = document.querySelector<HTMLButtonElement>('[data-value="2026-08-31"]')!
    const late = document.querySelector<HTMLButtonElement>('[data-value="2026-10-01"]')!
    expect(early.getAttribute('aria-disabled')).toBe('true')
    expect(late.getAttribute('aria-disabled')).toBe('true')
    early.click()
    await nextTick()
    expect(value.value).toBe('')
    document.querySelector<HTMLButtonElement>('[data-value="2026-09-15"]')!.click()
    await flushPromises()
    expect(value.value).toBe('2026-09-15')
  })
})
