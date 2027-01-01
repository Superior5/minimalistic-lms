import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { contrast, roles } from '../stories/contrast'

const css = readFileSync(new URL('../src/shared/styles/colors.css', import.meta.url), 'utf8')
const refs = new Map(
  Array.from(css.matchAll(/--hk-ref-([\w-]+)\s*:\s*(#[\da-f]{6})\s*;/gi), (match) => [
    match[1],
    match[2],
  ]),
)

// Inheritance can otherwise conceal a missing night override in the browser.
it.each(['paper', 'night'])('%s defines every semantic alias and passes contrast', (theme) => {
  const block = css.match(
    new RegExp('\\[data-theme=["\']' + theme + '["\']\\]\\s*\\{([^}]*)\\}'),
  )?.[1]
  if (!block) throw new Error('Missing theme ' + theme)
  const colors: Record<string, string> = {}
  for (const [, name, ref] of block.matchAll(/--hk-([\w-]+)\s*:\s*var\(--hk-ref-([\w-]+)\)\s*;/g)) {
    const value = refs.get(ref)
    if (!name || !value) throw new Error('Missing --hk-ref-' + ref)
    expect(colors).not.toHaveProperty(name)
    colors[name] = value
  }
  expect(Object.keys(colors).sort()).toEqual([...roles].sort())
  const pairs = contrast(colors)
  expect(pairs).toHaveLength(57)
  for (const { fg, bg, min, ratio } of pairs)
    expect(ratio, fg + ' / ' + bg).toBeGreaterThanOrEqual(min)
})
