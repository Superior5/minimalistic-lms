import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
for (const theme of ['paper', 'night']) {
  test('Уроки · ' + theme, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    for (const id of ['reader', 'editor', 'structure', 'media', 'vue', 'empty']) {
      await page.goto('/iframe.html?viewMode=story&id=learning--' + id + '&globals=theme:' + theme)
      await expect(page.locator('.lesson-sheet h1')).toBeVisible()
      if (id === 'vue') {
        await expect(page.locator('.hljs-keyword').first()).toHaveText('import')
        await expect(page.locator('.hljs-attribute')).toHaveText('font-weight')
        await expect(page.locator('.listing-actions button')).toHaveCount(4)
      }
      if (id === 'media') {
        await expect
          .poll(() =>
            page.locator('.edit-preview img').evaluate((img: HTMLImageElement) => img.naturalWidth),
          )
          .toBe(800)
        const local = page.getByRole('button', { name: /Локальная копия/ })
        await local.press('Space')
        await expect(page.getByRole('button', { name: 'Восстановить копию' })).toBeVisible()
        await local.press('Space')
        await expect(page.getByRole('button', { name: 'Восстановить копию' })).toHaveCount(0)
      }
      if (id === 'reader') await expect(page.locator('.listing').first()).toBeVisible()
      await page.evaluate(async () => {
        await document.fonts.ready
      })
      for (const [width, height] of [
        [1440, 900],
        [1366, 768],
        [1920, 1080],
        [1024, 768],
        [768, 1024],
        [390, 844],
        [360, 800],
      ] as const) {
        await page.setViewportSize({ width, height })
        if (process.env.LEARNING_SHOTS && id === 'vue')
          await page.screenshot({ path: '/tmp/vue-' + theme + '-' + width + '.png' })
        if (process.env.LEARNING_SHOTS && id === 'media')
          await page.screenshot({ path: '/tmp/media8-' + theme + '-' + width + '.png' })
        if (process.env.LEARNING_SHOTS && id === 'editor')
          await page.screenshot({ path: '/tmp/lesson-' + theme + '-' + width + '.png' })
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
          id + ' ' + width,
        ).toBe(width)
      }
      const audit = await new AxeBuilder({ page })
        .include('.learning')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      expect(
        audit.violations.map((v) => [v.id, v.nodes[0]?.target]),
        id,
      ).toEqual([])
      if (id === 'empty') {
        const text = page.getByRole('textbox', { name: 'Текст блока' })
        await text.click()
        await expect(text).toBeFocused()
        await page.keyboard.type('## ')
        await expect(page.getByLabel('Уровень заголовка')).toContainText('H2')
        await page.getByText('＋ Добавить блок', { exact: true }).click()
        await page.getByLabel('Найти блок').press('ArrowDown')
        await expect(page.getByRole('button', { name: 'Текст', exact: true })).toBeFocused()
        await page.keyboard.press('ArrowDown')
        await expect(page.getByRole('button', { name: 'Заголовок', exact: true })).toBeFocused()
        await page.keyboard.press('Enter')
        await expect(text).toHaveCount(2)
        await expect(text.last()).toBeFocused()
      }
    }
    expect(errors).toEqual([])
  })
}
