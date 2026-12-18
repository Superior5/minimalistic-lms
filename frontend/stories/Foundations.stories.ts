import type { Meta, StoryObj } from '@storybook/vue3-vite'
import ColorGallery from './ColorGallery.vue'
import TypeGallery from './TypeGallery.vue'
import RhythmGallery from './RhythmGallery.vue'
import StateGallery from './StateGallery.vue'
import BrandGallery from './BrandGallery.vue'
import MotionGallery from './MotionGallery.vue'

export default { title: 'Foundations' } satisfies Meta
export const Colors: StoryObj = { name: 'Цвета', render: () => ColorGallery }
export const Typography: StoryObj = { name: 'Типографика', render: () => TypeGallery }
export const Rhythm: StoryObj = { name: 'Ритм и сетка', render: () => RhythmGallery }
export const States: StoryObj = { name: 'Контуры и состояния', render: () => StateGallery }
export const Brand: StoryObj = { name: 'Бренд', render: () => BrandGallery }
export const Motion: StoryObj = { name: 'Движение', render: () => MotionGallery }
