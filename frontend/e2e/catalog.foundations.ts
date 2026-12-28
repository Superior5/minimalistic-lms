import { expect, test, type Page } from '@playwright/test'
import { roles, contrast } from '../stories/contrast'

async function openStory(page: Page, id: string, theme = 'paper') {
  await page.goto('/iframe.html?viewMode=story&id=foundations--' + id + '&globals=theme:' + theme)
  await expect(page.locator('main h1')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
  await page.evaluate(async () => {
    await document.fonts.ready
  })
}

test('обе палитры проходят 49 проверок контраста каждая', async ({ page }) => {
  await openStory(page, 'colors')
  for (const theme of ['paper', 'night']) {
    const colors = await page
      .locator('main section[data-theme="' + theme + '"]')
      .evaluate((el, names) => {
        const css = getComputedStyle(el)
        return Object.fromEntries(
          names.map((name) => [name, css.getPropertyValue('--hk-' + name).trim()]),
        )
      }, roles)
    const pairs = contrast(colors)
    expect(pairs).toHaveLength(49)
    for (const { fg, bg, min, ratio } of pairs)
      expect(ratio, theme + ' ' + fg + ' / ' + bg).toBeGreaterThanOrEqual(min)
  }
})

test('панель меняет фон, текст и цветовую схему без перезагрузки', async ({ page }) => {
  await page.goto('/?path=/story/foundations--states')
  const preview = page.frameLocator('#storybook-preview-iframe')
  const main = preview.locator('main')
  await expect(main).toHaveCSS('color-scheme', 'light')
  const before = await main.evaluate((el) => [
    getComputedStyle(el).backgroundColor,
    getComputedStyle(el).color,
  ])
  await page.getByText('Бумага', { exact: true }).first().click()
  await page.getByText('Ночь', { exact: true }).first().click()
  await expect(main).toHaveCSS('color-scheme', 'dark')
  await expect(main).not.toHaveCSS('background-color', before[0]!)
  await expect(main).not.toHaveCSS('color', before[1]!)
  await page.getByText('Ночь', { exact: true }).first().click()
  await page.getByText('Бумага', { exact: true }).first().click()
  await expect(main).toHaveCSS('background-color', before[0]!)
})

test('локальные шрифты загружены и применены', async ({ page, baseURL }) => {
  const fonts: string[] = []
  page.on('response', (resp) => {
    if (
      resp.request().resourceType() === 'font' &&
      resp.ok() &&
      new URL(resp.url()).origin === baseURL
    )
      fonts.push(resp.url())
  })
  await openStory(page, 'typography')
  for (const [selector, name] of [
    ['main', 'Golos Text'],
    ['.font-serif', 'Lora'],
    ['code.font-mono', 'JetBrains Mono'],
  ] as const) {
    await expect(page.locator(selector)).toHaveCSS('font-family', new RegExp(name + ' Variable'))
    const faces = await page.evaluate(async (family) => {
      const faces = await document.fonts.load(
        '500 16px "' + family + ' Variable"',
        'Ёё Йй «Пример» — TypeScript',
      )
      return faces.filter((face) => face.status === 'loaded').length
    }, name)
    expect(faces).toBeGreaterThanOrEqual(2)
    for (const subset of ['latin', 'cyrillic'])
      expect(
        fonts.some((url) =>
          url.includes(name.toLowerCase().replaceAll(' ', '-') + '-' + subset + '-'),
        ),
      ).toBe(true)
  }
  await expect(page.locator('main pre')).toHaveCSS('font-variant-ligatures', 'none')
})

test('фокус и наведение запускают один проход, загрузчик независим', async ({ page }) => {
  await openStory(page, 'brand')
  const links = page.locator('main a')
  const leaf = links.first().locator('.hk-l6')
  await page.keyboard.press('Tab')
  await expect(links.first()).toBeFocused()
  await expect(links.first()).toHaveCSS('outline-style', 'solid')
  await expect(leaf).toHaveCSS('animation-duration', '0.72s')
  await expect(leaf).toHaveCSS('animation-delay', '0.19s')
  await expect(links.last().locator('.hk-l6')).toHaveCSS('animation-name', 'none')
  await leaf.evaluate(async (el) => {
    await Promise.all(el.getAnimations().map((a) => a.finished))
  })
  await expect(leaf).toHaveCSS('transform', 'none')
  await links.last().hover()
  await expect(links.last().locator('.hk-l6')).toHaveCSS('animation-name', 'hk-breeze')
  await page.getByRole('button', { name: 'Запустить загрузку' }).click()
  await expect(page.locator('[role=status] .hk-l1')).toHaveCSS('animation-duration', '1.96s')
  await expect(page.locator('main svg [id]')).toHaveCount(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await links.first().hover()
  await expect(leaf).toHaveCSS('animation-name', 'none')
  await expect(page.locator('[role=status] .hk-l1')).toHaveCSS('animation-name', 'none')
  await page.getByRole('button', { name: 'Остановить' }).click()
  await expect(page.locator('main [role=status]')).toHaveCount(0)
  await openStory(page, 'motion')
  await page.locator('main button').click()
  await expect(page.locator('.hk-l1')).toHaveCSS('animation-name', 'none')
  await expect(page.locator('main div').first()).toHaveCSS('transition-duration', '0s')
})

for (const [width, height] of [
  [390, 844],
  [1366, 768],
  [1440, 900],
] as const) {
  test('обе темы без обрезки и ошибок при ширине ' + width, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (err) => errors.push(err.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await page.setViewportSize({ width, height })
    for (const theme of ['paper', 'night']) {
      for (const id of ['colors', 'typography', 'rhythm', 'states', 'brand', 'motion']) {
        await openStory(page, id, theme)
        if (id === 'colors')
          await page
            .locator('details')
            .evaluateAll((nodes) => nodes.forEach((node) => node.setAttribute('open', '')))
        const clipped = await page.evaluate(() =>
          [document.documentElement, ...document.querySelectorAll<HTMLElement>('main,main *')]
            .filter(
              (el) =>
                el.clientWidth &&
                !el.closest('pre,svg') &&
                (el.scrollWidth > el.clientWidth + 1 ||
                  (el.scrollHeight > el.clientHeight + 1 &&
                    getComputedStyle(el).overflowY === 'hidden')),
            )
            .map((el) => el.tagName + '.' + el.className),
        )
        expect(clipped, id + ' ' + theme).toEqual([])
        expect(errors).toEqual([])
      }
    }
  })
}

test('утилиты Tailwind используют семантические роли', async ({ page }) => {
  for (const theme of ['paper', 'night']) {
    for (const [id, checks] of [
      [
        'brand',
        [
          ['.bg-page', 'background-color', 'bg-page'],
          ['.text-ink', 'color', 'text-primary'],
          ['.text-heading', 'color', 'text-heading'],
          ['.bg-primary', 'background-color', 'action-primary'],
          ['.text-primary-foreground', 'color', 'action-foreground'],
        ],
      ],
      ['states', [['.border-control', 'border-top-color', 'border-control']]],
    ] as const) {
      await openStory(page, id, theme)
      for (const [selector, property, role] of checks) {
        const expected = await page
          .locator(selector)
          .first()
          .evaluate((el, name) => {
            const probe = document.createElement('span')
            probe.style.color = 'var(--hk-' + name + ')'
            el.parentElement?.append(probe)
            const color = getComputedStyle(probe).color
            probe.remove()
            return color
          }, role)
        await expect(page.locator(selector).first()).toHaveCSS(property, expected)
      }
    }
  }
})

test('значки разделов реагируют на всю строку и сохраняют положение текста', async ({ page }) => {
  for (const theme of ['paper', 'night']) {
    await openStory(page, 'space-icons', theme)
    const icons = page.locator('svg[data-icon]')
    await expect(icons).toHaveCount(8)
    for (const icon of await icons.all()) {
      const row = icon.locator('..')
      const part = icon.locator('.move').first()
      const rest = await part.evaluate((el) => getComputedStyle(el).transform)
      const bounds = await row.boundingBox()
      await row.hover({ position: { x: 120, y: 16 } })
      await expect(part).not.toHaveCSS('transform', rest)
      await page.mouse.move(1, 1)
      await expect(part).toHaveCSS('transform', rest)
      expect(await row.boundingBox()).toEqual(bounds)
    }
  }
})
