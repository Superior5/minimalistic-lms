import { h, type Component } from 'vue'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import InputsExample from './InputsExample.vue'
import ChoicesExample from './ChoicesExample.vue'
import OverlaysExample from './OverlaysExample.vue'
export default { title: 'Components' } satisfies Meta
const guides = {
  Accordion: 'Раскройте параметры щелчком, клавишей Enter или пробелом.',
  Button: 'Сравните размеры и варианты. При загрузке ширина кнопки сохраняется.',
  IconButton: 'Нажмите на закладку, чтобы добавить или убрать её.',
  Input: 'Измените название материала и сравните состояния одного поля.',
  PasswordInput: 'Введите вымышленное значение и проверьте его видимость.',
  Textarea: 'Добавьте новую строку клавишей Enter. Поле растёт автоматически.',
  FormField: 'Измените баллы, чтобы убрать ошибку. Форма работает локально.',
  Checkbox: 'Выберите все главы сразу или измените отдельную настройку.',
  Switch: 'Нажмите на подпись или используйте пробел для переключения.',
  Select: 'Перемещайтесь стрелками. Enter подтверждает выбор, Escape отменяет.',
  DatePicker: 'Откройте календарь мышью или клавишей Enter, выберите день стрелками.',
  Badge: 'Сравните одни и те же результаты в двух таблицах.',
  Note: 'Сравните тона информационного блока и его орнамент.',
  Skeleton: 'Завершите загрузку или повторите её, чтобы сравнить состояния.',
  Dialog: 'Выберите тему практикума и сохраните её. Для сравнения смените фон примера.',
  DropdownMenu: 'Откройте список команд у правого края рабочей области.',
  Tooltip: 'У подсказки есть пояснение, а у кнопки — собственное имя.',
  Toast: 'Запустите серию и закройте одно уведомление в середине стека.',
}
function example(component: Component, kind: keyof typeof guides): StoryObj['render'] {
  return (_, context) => ({
    setup: () => () =>
      h('section', { class: 'space-y-6' }, [
        h(
          'p',
          { class: 'hk-label text-editorial' },
          'Hikma UI · Hk' + (kind === 'Toast' ? 'ToastProvider' : kind),
        ),
        h('header', { class: 'space-y-2' }, [
          h('h1', { class: 'hk-title text-heading' }, context.name),
          h('p', { class: 'text-muted-ink max-w-(--hk-reading-max)' }, guides[kind]),
        ]),
        h(component, { kind }),
      ]),
  })
}
export const Accordion: StoryObj = {
  name: 'Аккордеон',
  render: example(ChoicesExample, 'Accordion'),
}
export const Button: StoryObj = { name: 'Кнопка', render: example(InputsExample, 'Button') }
export const IconButton: StoryObj = {
  name: 'Кнопка с иконкой',
  render: example(InputsExample, 'IconButton'),
}
export const Input: StoryObj = { name: 'Текстовое поле', render: example(InputsExample, 'Input') }
export const PasswordInput: StoryObj = {
  name: 'Поле пароля',
  render: example(InputsExample, 'PasswordInput'),
}
export const Textarea: StoryObj = {
  name: 'Многострочное поле',
  render: example(InputsExample, 'Textarea'),
}
export const FormField: StoryObj = {
  name: 'Форма практикума',
  render: example(InputsExample, 'FormField'),
}
export const Checkbox: StoryObj = { name: 'Флажок', render: example(ChoicesExample, 'Checkbox') }
export const Switch: StoryObj = { name: 'Переключатель', render: example(ChoicesExample, 'Switch') }
export const Select: StoryObj = {
  name: 'Выбор варианта',
  render: example(ChoicesExample, 'Select'),
}
export const DatePicker: StoryObj = {
  name: 'Выбор даты',
  render: example(OverlaysExample, 'DatePicker'),
}
export const Badge: StoryObj = { name: 'Статусы и баллы', render: example(ChoicesExample, 'Badge') }
export const Note: StoryObj = {
  name: 'Информационный блок',
  render: example(ChoicesExample, 'Note'),
}
export const Skeleton: StoryObj = {
  name: 'Загрузка содержимого',
  render: example(ChoicesExample, 'Skeleton'),
}
export const Dialog: StoryObj = {
  name: 'Диалог выбора',
  render: example(OverlaysExample, 'Dialog'),
}
export const DropdownMenu: StoryObj = {
  name: 'Меню действий',
  render: example(OverlaysExample, 'DropdownMenu'),
}
export const Tooltip: StoryObj = { name: 'Подсказка', render: example(OverlaysExample, 'Tooltip') }
export const Toast: StoryObj = { name: 'Уведомления', render: example(OverlaysExample, 'Toast') }
