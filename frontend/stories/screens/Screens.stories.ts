import { h } from 'vue'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import StudentOverview from './StudentOverview.vue'
import ReadingMaterial from './ReadingMaterial.vue'
import TeacherGroup from './TeacherGroup.vue'
export default {
  title: 'Хикма/Экраны',
  id: 'screens',
  parameters: { layout: 'fullscreen', screen: true },
} satisfies Meta
export const Student: StoryObj<typeof StudentOverview> = {
  name: '01 · Обзор студента',
  render: (args) => ({ setup: () => () => h(StudentOverview, args) }),
  args: { motion: 'interactive' },
  argTypes: {
    motion: { name: 'Обложки', control: 'radio', options: ['interactive', 'static', 'ambient'] },
  },
}
export const Material: StoryObj = {
  name: '02 · Учебный материал',
  render: () => ({ setup: () => () => h(ReadingMaterial) }),
}
export const Group: StoryObj<typeof TeacherGroup> = {
  name: '03 · Группа преподавателя',
  render: (args) => ({ setup: () => () => h(TeacherGroup, args) }),
  args: { loading: false, fieldError: false },
  argTypes: {
    loading: { name: 'Загрузка', control: 'boolean' },
    fieldError: { name: 'Ошибка комментария', control: 'boolean' },
  },
}
