export const groups = {
  'Поверхности и границы': [
    'bg-page',
    'bg-surface',
    'bg-subtle',
    'bg-selected',
    'bg-note',
    'border-subtle',
    'border-control',
  ],
  'Текст и графика': [
    'text-primary',
    'text-heading',
    'text-secondary',
    'text-editorial',
    'text-link',
    'brand-ink',
    'brand-leaf',
  ],
  Действия: [
    'action-primary',
    'action-hover',
    'action-pressed',
    'action-foreground',
    'focus-ring',
    'bg-disabled',
    'text-disabled',
  ],
  Статусы: [
    'success-ink',
    'success-bg',
    'info-ink',
    'info-bg',
    'warning-ink',
    'warning-bg',
    'danger-ink',
    'danger-bg',
  ],
  Код: [
    'code-bg',
    'listing-bg',
    'code-text',
    'code-keyword',
    'code-function',
    'code-number',
    'code-string',
    'code-comment',
    'code-selection',
  ],
}
export const roles = Object.values(groups).flat()

// CSS minification can shorten repeated digits, e.g. the foreground on paper.
export function fullHex(value: string) {
  return value.toUpperCase().replace(/^#([A-F0-9])([A-F0-9])([A-F0-9])$/, '#$1$1$2$2$3$3')
}
function luminance(value: string) {
  const hex = fullHex(value)
  if (!/^#[\da-f]{6}$/i.test(hex)) throw new Error('Expected a six-digit HEX color')
  return [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
    const x = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255
    return sum + weight * (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
  }, 0)
}

export function contrast(colors: Record<string, string>) {
  const values = new Map(
    roles.map((role) => {
      const hex = colors[role]
      if (!hex) throw new Error('Missing --hk-' + role)
      return [role, luminance(hex)]
    }),
  )
  const pairs: { fg: string; bg: string; min: number; ratio: number }[] = []
  function pair(fg: string, bg: string, min = 4.5) {
    const a = values.get(fg),
      b = values.get(bg)
    if (a === undefined || b === undefined) throw new Error(fg + ' / ' + bg)
    pairs.push({ fg, bg, min, ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) })
  }
  for (const bg of ['bg-page', 'bg-surface', 'bg-subtle', 'bg-selected']) {
    for (const fg of [
      'text-primary',
      'text-heading',
      'text-secondary',
      'text-editorial',
      'text-link',
      'brand-ink',
    ])
      pair(fg, bg)
    for (const fg of ['focus-ring', 'border-control']) pair(fg, bg, 3)
  }
  for (const bg of ['action-primary', 'action-hover', 'action-pressed'])
    pair('action-foreground', bg)
  for (const state of ['success', 'info', 'warning', 'danger']) pair(state + '-ink', state + '-bg')
  for (const item of ['text', 'keyword', 'function', 'number', 'string', 'comment'])
    for (const bg of ['code-bg', 'listing-bg']) pair('code-' + item, bg)
  pair('action-primary', 'listing-bg')
  pair('focus-ring', 'listing-bg', 3)
  pair('text-primary', 'bg-note')
  pair('text-editorial', 'bg-note')
  pair('code-text', 'code-selection')
  pair('text-disabled', 'bg-disabled')
  return pairs
}
