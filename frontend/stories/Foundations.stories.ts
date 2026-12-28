import SpaceIconsGallery from './SpaceIconsGallery.vue'
import BloomGallery from './BloomGallery.vue'
import HikmaBand from '@/shared/brand/HikmaBand.vue'
import HikmaOrnament from '@/shared/brand/HikmaOrnament.vue'
import HikmaEmptyState from '@/shared/brand/HikmaEmptyState.vue'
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

export const Ornaments: StoryObj = {
  name: 'Разделители и иллюстрации',
  render: () => ({
    components: { HikmaBand, HikmaOrnament, HikmaEmptyState },
    template: `<div class="space-y-6"><HikmaBand pattern="braid"/><HikmaOrnament/><HikmaBand pattern="diamonds"/><HikmaOrnament flower="palmette"/><HikmaBand pattern="vine"/><HikmaOrnament flower="bud"/><HikmaEmptyState subject="terms" title="Семестров пока нет">Добавьте семестр в пределах учебного года.</HikmaEmptyState></div>`,
  }),
}
export const Blooms: StoryObj = { name: 'Распускание виньеток', render: () => BloomGallery }
export const SpaceIcons: StoryObj = { name: 'Значки разделов', render: () => SpaceIconsGallery }
