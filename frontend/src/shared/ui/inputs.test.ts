// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { HkButton } from './button'
import { HkIconButton } from './icon-button'
import { HkInput } from './input'
import { HkPasswordInput } from './password-input'
import { HkTextarea } from './textarea'
import { HkFormField } from './form-field'

it('stops repeat actions while preserving button text', async () => {
  const onClick = vi.fn()
  const w = mount(HkButton, { attrs: { onClick }, slots: { default: 'Далее' } })
  expect(w.element.type).toBe('button')
  w.element.click()
  await w.setProps({ loading: true })
  expect(w.text()).toBe('Далее')
  expect(w.attributes('aria-busy')).toBe('true')
  w.element.click()
  await w.setProps({ loading: false, disabled: true })
  w.element.click()
  expect(onClick).toHaveBeenCalledTimes(1)
})
it('names icon actions without submitting', () => {
  const w = mount(HkIconButton, { props: { label: 'Закрыть' } })
  expect(w.attributes('aria-label')).toBe('Закрыть')
  expect(w.attributes('type')).toBe('button')
})
it('preserves empty and Cyrillic strings', async () => {
  const w = mount(HkInput, { props: { modelValue: '1' } })
  await w.setValue('')
  await w.setValue('Йога')
  expect(w.emitted('update:modelValue')).toEqual([[''], ['Йога']])
})
it('keeps multiline edits', async () => {
  const w = mount(HkTextarea, { props: { rows: 2 }, attrs: { maxlength: 10 } })
  await w.setValue('а\nб')
  expect(w.emitted('update:modelValue')).toEqual([['а\nб']])
  expect(w.attributes('rows')).toBe('2')
  expect(w.attributes('maxlength')).toBe('10')
})
it('toggles visibility without changing the model', async () => {
  const w = mount(HkPasswordInput, { attrs: { autocomplete: 'off' } })
  const input = w.get('input')
  expect(input.element.type).toBe('password')
  await input.setValue('пример')
  await w.get('button').trigger('click')
  expect(input.element.type).toBe('text')
  expect(input.element.value).toBe('пример')
  expect(input.attributes('autocomplete')).toBe('off')
  expect(w.get('button').attributes('aria-label')).toBe('Скрыть пароль')
})
it('binds distinct controls, preserving external descriptions as errors change', async () => {
  const w = mount({
    components: { HkFormField, HkPasswordInput },
    data: () => ({ error: 'Ошибка' }),
    template:
      '<div><p id="more">Описание</p><HkFormField v-for="i in 2" :key="i" label="Код" hint="Подсказка" :error="error" required><HkPasswordInput aria-describedby="more"/></HkFormField></div>',
  })
  const ids = w.findAll('input').map((el) => el.element.id)
  expect(new Set(ids).size).toBe(2)
  expect(w.findAll('label').map((el) => el.element.htmlFor)).toEqual(ids)
  const input = w.get('input')
  expect(input.element.required).toBe(true)
  expect(input.attributes('aria-describedby')).toBe('more ' + ids[0] + '-hint ' + ids[0] + '-error')
  await w.setData({ error: '' })
  expect(input.attributes('aria-describedby')).toBe('more ' + ids[0] + '-hint')
  expect(input.attributes('aria-invalid')).toBeUndefined()
})

it('keeps an explicit form id and forwards attributes to the editable element', async () => {
  const w = mount({
    components: { HkFormField, HkInput },
    template:
      '<HkFormField id="score" label="Баллы"><HkInput name="points" inputmode="numeric" readonly /></HkFormField>',
  })
  const field = w.get('input')
  expect(field.element.id).toBe('score')
  expect(w.get('label').element.htmlFor).toBe('score')
  expect(field.element.name).toBe('points')
  expect(field.element.inputMode).toBe('numeric')
  expect(field.element.readOnly).toBe(true)
  expect(field.attributes('aria-describedby')).toBeUndefined()
})
