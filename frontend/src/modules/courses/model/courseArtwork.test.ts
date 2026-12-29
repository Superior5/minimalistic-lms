import { describe, expect, it } from 'vitest'
import {
  courseArtworkName,
  courseColorOptions,
  courseColorValue,
  courseCoverLabel,
  courseCoverOptions,
  courseCoverPresetId,
} from './courseArtwork'

describe('course artwork catalog', () => {
  it('offers one visual preset per bundled artwork and maps seed identifiers', () => {
    expect(courseCoverOptions).toHaveLength(3)
    expect(courseArtworkName('cover-algorithms-grid')).toBe('computation')
    expect(courseArtworkName('cover-database-layers')).toBe('architecture')
    expect(courseCoverLabel('cover-graph-nodes')).toBe('Граф связей')
    expect(courseArtworkName('cover-physics-orbits')).toBe('architecture')
    expect(courseCoverLabel('cover-code-blocks')).toBe('Сетка алгоритмов')
    expect(courseCoverPresetId('cover-language-notes')).toBe('cover-graph-nodes')
  })

  it('falls back for unknown or missing covers and colors', () => {
    expect(['architecture', 'botanical-atlas', 'computation']).toContain(courseArtworkName(null))
    expect(['architecture', 'botanical-atlas', 'computation']).toContain(
      courseArtworkName('custom-cover'),
    )
    expect(courseCoverLabel('custom-cover')).toBe('')
    expect(courseColorOptions).toHaveLength(7)
    expect(courseColorValue('ocean')).toBe('var(--hk-ref-ocean)')
    expect(courseColorValue('custom')).toBe('var(--hk-ref-slate)')
  })
})
