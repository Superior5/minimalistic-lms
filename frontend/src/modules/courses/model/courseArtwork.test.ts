import { describe, expect, it } from 'vitest'
import {
  courseArtworkName,
  courseColorOptions,
  courseColorValue,
  courseCoverLabel,
  courseCoverOptions,
} from './courseArtwork'

describe('course artwork catalog', () => {
  it('maps known seed cover identifiers to existing artwork', () => {
    expect(courseCoverOptions).toHaveLength(7)
    expect(courseArtworkName('cover-algorithms-grid')).toBe('computation')
    expect(courseArtworkName('cover-database-layers')).toBe('architecture')
    expect(courseCoverLabel('cover-graph-nodes')).toBe('Граф связей')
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
