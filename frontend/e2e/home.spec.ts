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
