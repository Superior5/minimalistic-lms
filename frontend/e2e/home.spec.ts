import { expect, test } from '@playwright/test'

test('главная страница открывается и перезагружается без ошибок', async ({ page, baseURL }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.origin === baseURL) return route.continue()
    errors.push('Неожиданный внешний запрос')
    return route.abort()
  })
  async function checkPage() {
    await expect(page).toHaveTitle('Хикма LMS')
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru')
    await expect(page.getByRole('heading', { level: 1, name: 'Хикма', exact: true })).toBeVisible()
    expect(errors).toEqual([])
  }

  await page.goto('/')
  await checkPage()
  await page.reload()
  await checkPage()
})

test('статический знак виден на обеих панелях, тема документа переключается', async ({ page }) => {
  await page.goto('/')
  const icon = page.locator('link[rel=icon]')
  await expect(icon).toHaveAttribute('href', /hikma-.*\.svg$/)
  const initial = await page.locator('body').evaluate((el) => getComputedStyle(el).backgroundColor)
  for (const [theme, scheme] of [
    ['night', 'dark'],
    ['paper', 'light'],
  ] as const) {
    await page.emulateMedia({ colorScheme: scheme })
    await page.locator('html').evaluate((el, name) => {
      el.dataset.theme = name
    }, theme)
    await expect(page.locator('html')).toHaveCSS('color-scheme', scheme)
    const background = await page
      .locator('body')
      .evaluate((el) => getComputedStyle(el).backgroundColor)
    expect(background === initial).toBe(theme === 'paper')
    for (const size of [16, 32]) {
      const visible = await icon.evaluate(async (el, size) => {
        const image = new Image(size, size)
        image.src = (el as HTMLLinkElement).href
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = size
        const ctx = canvas.getContext('2d')!
        ctx.drawImage(image, 0, 0, size, size)
        const pixels = ctx.getImageData(0, 0, size, size).data
        let count = 0
        for (let i = 0; i < pixels.length; i += 4) {
          const green = pixels[i + 1]!
          if (
            pixels[i + 3]! > 96 &&
            (matchMedia('(prefers-color-scheme: dark)').matches ? green > 140 : green < 120)
          )
            count++
        }
        return count
      }, size)
      expect(visible).toBeGreaterThan(size * size * 0.08)
    }
  }
})
