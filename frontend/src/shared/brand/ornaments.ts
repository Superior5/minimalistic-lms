import type { InjectionKey } from 'vue'

export const borders = { braid: 'Плетёнка', diamonds: 'Ромбовая вязь', vine: 'Вьющийся побег' }
export const flowers = { rosette: 'Розетка', palmette: 'Пальметта', bud: 'Ветка с бутоном' }
export type Border = keyof typeof borders
export type Flower = keyof typeof flowers
export const ornamentKey: InjectionKey<Readonly<{ flower: Flower; motion: boolean }>> =
  Symbol('ornament')
