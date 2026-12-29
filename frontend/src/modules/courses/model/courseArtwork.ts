import type { ArtworkName } from '@/shared/artwork'

export interface CourseCoverOption {
  id: string
  label: string
  artwork: ArtworkName
}

export const courseCoverOptions: readonly CourseCoverOption[] = [
  {
    id: 'cover-algorithms-grid',
    label: 'Сетка алгоритмов',
    artwork: 'computation',
  },
  {
    id: 'cover-database-layers',
    label: 'Слои базы данных',
    artwork: 'architecture',
  },
  {
    id: 'cover-graph-nodes',
    label: 'Граф связей',
    artwork: 'botanical-atlas',
  },
]

const legacyCoverArtwork: Record<string, ArtworkName> = {
  'cover-code-blocks': 'computation',
  'cover-physics-orbits': 'architecture',
  'cover-calculus-curves': 'botanical-atlas',
  'cover-language-notes': 'botanical-atlas',
}

const fallbackArtworks: readonly ArtworkName[] = ['architecture', 'botanical-atlas', 'computation']

export function courseArtworkName(coverId: string | null | undefined): ArtworkName {
  const known = courseCoverOptions.find((option) => option.id === coverId)
  if (known) return known.artwork
  if (coverId && legacyCoverArtwork[coverId]) return legacyCoverArtwork[coverId]!
  const source = coverId || ''
  let hash = 0
  for (let index = 0; index < source.length; index++)
    hash = (hash * 31 + source.charCodeAt(index)) | 0
  return fallbackArtworks[Math.abs(hash) % fallbackArtworks.length] ?? 'architecture'
}

export function courseCoverLabel(coverId: string | null | undefined): string {
  const known = courseCoverOptions.find((option) => option.id === coverId)
  if (known) return known.label
  if (!coverId) return ''
  const artwork = legacyCoverArtwork[coverId]
  return courseCoverOptions.find((option) => option.artwork === artwork)?.label ?? ''
}

export function courseCoverPresetId(coverId: string | null | undefined): string {
  const known = courseCoverOptions.find((option) => option.id === coverId)
  if (known) return known.id
  const artwork = courseArtworkName(coverId)
  return courseCoverOptions.find((option) => option.artwork === artwork)?.id ?? ''
}

export interface CourseColorOption {
  id: string
  label: string
  value: string
}

export const courseColorOptions: readonly CourseColorOption[] = [
  { id: 'ocean', label: 'Океан', value: 'var(--hk-ref-ocean)' },
  { id: 'amber', label: 'Янтарь', value: 'var(--hk-ref-ochre)' },
  { id: 'violet', label: 'Фиалка', value: 'var(--hk-ref-plum)' },
  { id: 'graphite', label: 'Графит', value: 'var(--hk-ref-graphite)' },
  { id: 'crimson', label: 'Кармин', value: 'var(--hk-ref-crimson)' },
  { id: 'teal', label: 'Бирюза', value: 'var(--hk-ref-teal)' },
  { id: 'sand', label: 'Песок', value: 'var(--hk-ref-wheat)' },
]

export function courseColorValue(color: string | null | undefined): string {
  return courseColorOptions.find((option) => option.id === color)?.value ?? 'var(--hk-ref-slate)'
}
