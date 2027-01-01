import type { Meta, StoryObj } from '@storybook/vue3-vite'
import LessonDemo from './LessonDemo.vue'
export default {
  title: 'Хикма/Материалы курса',
  id: 'learning',
  component: LessonDemo,
} satisfies Meta<typeof LessonDemo>
type Story = StoryObj<typeof LessonDemo>
export const Editor: Story = { name: 'Редактор урока', args: { mode: 'edit' } }
export const Empty: Story = { name: 'Новый урок', args: { mode: 'empty' } }
export const Reader: Story = { name: 'Чтение', args: { mode: 'read' } }
export const Structure: Story = { name: 'Вложенные блоки', args: { mode: 'layout' } }

export const Media: Story = { name: 'Медиа и локальная копия', args: { mode: 'media' } }

export const Vue: Story = { name: 'Подсветка Vue', args: { mode: 'vue' } }
