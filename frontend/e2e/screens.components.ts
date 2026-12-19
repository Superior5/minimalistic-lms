import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

async function open(page: Page, scene: string, theme = 'paper', args = '') {
  await page.goto(
    '/iframe.html?viewMode=story&id=screens--' +
      scene +
      '&globals=theme:' +
      theme +
      '&args=' +
      args,
  )
  await expect(page.locator('main h1')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
  await page.evaluate(async () => {
    await document.fonts.ready
  })
}
for (const theme of ['paper', 'night']) {
  test('Экраны без переполнения и нарушений axe — ' + theme, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (const scene of ['student', 'material', 'group']) {
      await open(page, scene, theme)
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
        expect(
          await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth]),
        ).toEqual([width, width])
        if (scene === 'student') {
          await expect(page.locator('.hk-cover svg')).toHaveCount(3)
          if (width === 1366) await expect(page.getByText('Сегодня, 18:00')).toBeInViewport()
        }
        if (width === 1440 || width === 390) {
          const result = await new AxeBuilder({ page }).analyze()
          expect
            .soft(result.violations.map((v) => [scene, width, v.id, v.nodes.map((n) => n.target)]))
            .toEqual([])
        }
      }
    }
    expect(errors).toEqual([])
  })
  test('Черновик, вложенный список и сохранение — ' + theme, async ({ page }) => {
    await open(page, 'group', theme)
    const trigger = page.getByRole('button', { name: 'Действия — Абдуллина Лейла Ринатовна' })
    const dialog = page.getByRole('dialog')
    const select = dialog.getByRole('combobox')
    const row = page.locator('main tbody tr').first()
    async function edit() {
      await trigger.press('Enter')
      await page.getByRole('menuitem', { name: 'Открыть работу' }).press('Enter')
      await expect(select).toBeFocused()
      await expect(dialog).toHaveAttribute('data-theme', theme)
    }
    await edit()
    await expect(row).toContainText('На проверке')
    await dialog.getByRole('textbox').fill('Отменённый текст')
    await select.press('Enter')
    await expect(page.getByRole('listbox')).toHaveAttribute('data-theme', theme)
    await expect(page.getByRole('option', { name: 'На проверке' })).toHaveAttribute(
      'data-state',
      'checked',
    )
    await page.getByRole('option', { name: 'Зачтено' }).click()
    await expect(select).toHaveText('Зачтено')
    await select.press('Enter')
    await expect(page.getByRole('option', { name: 'Зачтено' })).toHaveAttribute(
      'data-state',
      'checked',
    )
    await page.keyboard.press('Escape')
    await expect(select).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(trigger).toBeFocused()
    await expect(row).toContainText('На проверке')
    await expect(row).not.toContainText('Зачтено')
    await expect(page.getByText('Изменения сохранены')).toHaveCount(0)
    await edit()
    await expect(dialog.getByRole('textbox')).toHaveValue('')
    await expect(select).toHaveText('На проверке')
    await select.click()
    const done = page.getByRole('option', { name: 'Зачтено' })
    await done.hover()
    await done.click()
    await dialog.getByRole('textbox').fill('Хорошая работа')
    await dialog.getByText('Сохранить').click()
    await expect(page.locator('main tbody tr').first()).toContainText('Зачтено')
    await expect(page.locator('.hk-notice').first()).toContainText('Изменения сохранены')
    await expect(trigger).toBeFocused()
  })
}
test('Курсы, чтение и оглавление', async ({ page }) => {
  await open(page, 'student')
  const card = page.locator('#courses button').first()
  await card.focus()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Shift+Tab')
  await expect(card).toBeFocused()
  await expect(card).toHaveCSS('outline-style', 'solid')
  const before = await card.boundingBox()
  await card.hover()
  await card.press('Enter')
  await expect(page.locator('#tasks li')).toHaveCount(1)
  expect(await card.boundingBox()).toEqual(before)
  await page.getByText('Все курсы').click()
  await expect(page.locator('#tasks li')).toHaveCount(3)
  await page.getByText('Бинарный поиск', { exact: true }).click()
  await expect(page.locator('article')).toBeVisible()
  const current = page.locator('nav a[aria-current]')
  await expect(current).toHaveCSS('font-weight', '500')
  const pre = page.locator('article pre')
  expect(
    await pre.evaluate(
      (el) =>
        el.getBoundingClientRect().top - el.previousElementSibling!.getBoundingClientRect().bottom,
    ),
  ).toBe(16)
  await page.setViewportSize({ width: 360, height: 800 })
  await page.getByRole('button', { name: 'Оглавление' }).click()
  await page.locator('nav a[href="#middle"]').click()
  await expect(pre).toBeInViewport()
  await expect(page.locator('nav a[href="#middle"]')).toHaveAttribute('aria-current', 'location')
})
test('Поиск, фильтрация и состояния Controls', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, 'group', 'paper', 'loading:true')
  await expect(page.locator('[aria-busy=true]')).toBeVisible()
  await open(page, 'group', 'night', 'fieldError:true')
  await page.getByRole('searchbox').fill('елкина')
  await expect(page.locator('main tbody tr')).toHaveCount(1)
  await page.getByRole('combobox').click()
  await page.getByRole('option', { name: 'Зачтено' }).click()
  await expect(page.getByText(/Никого не нашли/)).toBeVisible()
  await page.getByText('Сбросить').click()
  await expect(page.locator('main tbody tr')).toHaveCount(12)
  await page.locator('#row-0').click()
  await page.getByRole('menuitem').click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByText('Сохранить')).toBeDisabled()
  await page.getByRole('textbox').fill('Проверьте границы')
  await expect(page.getByText('Сохранить')).toBeEnabled()
  await page.getByText('Отмена').click()
  await expect(page.locator('#row-0')).toBeFocused()
})
test('Обложки реагируют на выбор режима и видимость', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, 'student', 'night', 'motion:ambient')
  const first = page.locator('.hk-cover').first()
  const count = () => first.evaluate((el) => el.getAnimations({ subtree: true }).length)
  await expect.poll(count).toBeGreaterThan(0)
  await page.locator('#materials').scrollIntoViewIfNeeded()
  await expect.poll(count).toBe(0)
  await page.getByRole('switch').click()
  await expect(first).toHaveAttribute('data-mode', 'static')
  await page.getByRole('switch').click()
  await expect.poll(count).toBeGreaterThan(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(count).toBe(0)
})
