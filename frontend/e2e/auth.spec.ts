import { expect, test, type Page } from '@playwright/test'

const API = process.env.VITE_API_BASE_URL || 'http://127.0.0.1:3100'
const TOKEN_KEY = 'hikma.accessToken'

const identity = (overrides: Record<string, unknown> = {}) => ({
  id: '11111111-1111-4111-8111-111111111111',
  email: 'teacher@example.test',
  firstName: 'Тимур',
  lastName: 'Орлов',
  middleName: null,
  roles: ['TEACHER'],
  mustChangePassword: true,
  isActive: true,
  ...overrides,
})

const loginUser = (overrides: Record<string, unknown> = {}) => ({
  id: '11111111-1111-4111-8111-111111111111',
  email: 'teacher@example.test',
  firstName: 'Тимур',
  lastName: 'Орлов',
  middleName: null,
  roles: ['TEACHER'],
  mustChangePassword: true,
  ...overrides,
})

type Reply = { status?: number; body?: unknown } | 'network-error'

interface ApiRequest {
  method: string
  path: string
  body: unknown
  authorization: string | null
}

type ApiHandler = (request: ApiRequest) => Reply | Promise<Reply>

async function mockApi(page: Page) {
  const handlers = new Map<string, ApiHandler>()
  const calls: ApiRequest[] = []
  const cors = {
    'Access-Control-Allow-Origin': 'http://127.0.0.1:4173',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
    'Content-Type': 'application/json',
  }

  await page.route(
    (url) => url.origin === API,
    async (route) => {
      const request = route.request()
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
      const url = new URL(request.url())
      const raw = request.postData()
      const body = raw ? (JSON.parse(raw) as unknown) : undefined
      const entry: ApiRequest = {
        method: request.method(),
        path: url.pathname,
        body,
        authorization: request.headers()['authorization'] ?? null,
      }
      calls.push(entry)
      const handler = handlers.get(entry.method + ' ' + entry.path)
      if (!handler) {
        return route.fulfill({
          status: 404,
          headers: cors,
          body: JSON.stringify({ statusCode: 404, message: 'Not mocked' }),
        })
      }
      const reply = await handler(entry)
      if (reply === 'network-error') return route.abort('failed')
      return route.fulfill({
        status: reply.status ?? 200,
        headers: cors,
        body: JSON.stringify(reply.body),
      })
    },
  )

  return {
    calls,
    on(method: string, path: string, handler: ApiHandler) {
      handlers.set(method + ' ' + path, handler)
    },
  }
}

async function openRestricted(page: Page) {
  await page.goto('/')
  await page.evaluate(
    ([key, token]) => window.localStorage.setItem(key!, token!),
    [TOKEN_KEY, 'restricted-token'],
  )
  await page.goto('/change-password')
  await expect(page.getByRole('heading', { level: 1, name: 'Смена пароля' })).toBeVisible()
}

test('temporary-password login is confined to change-password across navigation and reload', async ({
  page,
}) => {
  const api = await mockApi(page)
  api.on('POST', '/auth/login', () => ({
    status: 201,
    body: { accessToken: 'restricted-token', user: loginUser() },
  }))
  api.on('GET', '/auth/me', () => ({ body: identity() }))

  await page.goto('/login')
  await expect(page.getByRole('heading', { level: 1, name: 'Вход в Хикму' })).toBeVisible()
  await page.getByRole('textbox', { name: 'Электронная почта' }).fill('teacher@example.test')
  await page.getByRole('textbox', { name: 'Пароль', exact: true }).fill('temporary-pass')
  await page.getByRole('button', { name: 'Войти' }).click()

  await expect(page).toHaveURL(/\/change-password$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Смена пароля' })).toBeVisible()
  await expect(page.getByText('Аккаунт: teacher@example.test')).toBeVisible()
  expect(await page.evaluate((key) => window.localStorage.getItem(key), TOKEN_KEY)).toBe(
    'restricted-token',
  )
  expect(await page.evaluate(() => Object.keys(window.localStorage))).toEqual([TOKEN_KEY])

  await page.goto('/')
  await expect(page).toHaveURL(/\/change-password$/)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Смена пароля' })).toBeVisible()
})

test('cancelling a forced password change clears the token without saving', async ({ page }) => {
  const api = await mockApi(page)
  api.on('GET', '/auth/me', () => ({ body: identity() }))
  await openRestricted(page)

  await page.getByRole('textbox', { name: 'Текущий пароль', exact: true }).fill('temporary-pass')
  await page.getByRole('textbox', { name: 'Новый пароль', exact: true }).fill('new-pass-123')
  await page.getByRole('button', { name: 'Отменить и выйти' }).click()

  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Вход в Хикму' })).toBeVisible()
  expect(await page.evaluate((key) => window.localStorage.getItem(key), TOKEN_KEY)).toBeNull()
  expect(
    api.calls.filter((call) => call.method === 'POST' && call.path === '/auth/change-password'),
  ).toEqual([])
})

test('wrong current password stays on the change screen after the me fallback', async ({
  page,
}) => {
  const api = await mockApi(page)
  api.on('GET', '/auth/me', () => ({ body: identity() }))
  api.on('POST', '/auth/change-password', () => ({
    status: 401,
    body: { statusCode: 401, message: 'Current password is incorrect' },
  }))
  await openRestricted(page)

  await page.getByRole('textbox', { name: 'Текущий пароль', exact: true }).fill('wrong-pass')
  await page.getByRole('textbox', { name: 'Новый пароль', exact: true }).fill('new-pass-123')
  await page.getByRole('button', { name: 'Сменить пароль' }).click()

  await expect(page.getByText('Неверный текущий пароль.')).toBeVisible()
  await expect(page).toHaveURL(/\/change-password$/)
  expect(await page.evaluate((key) => window.localStorage.getItem(key), TOKEN_KEY)).toBe(
    'restricted-token',
  )
  expect(api.calls.filter((call) => call.path === '/auth/me')).toHaveLength(2)
})

test('revoked token during password change clears the session and returns to login', async ({
  page,
}) => {
  const api = await mockApi(page)
  let invalidated = false
  api.on('GET', '/auth/me', () =>
    invalidated
      ? { status: 401, body: { statusCode: 401, message: 'Unauthorized' } }
      : { body: identity() },
  )
  api.on('POST', '/auth/change-password', () => ({
    status: 401,
    body: { statusCode: 401, message: 'Unauthorized' },
  }))
  await openRestricted(page)
  invalidated = true

  await page.getByRole('textbox', { name: 'Текущий пароль', exact: true }).fill('temporary-pass')
  await page.getByRole('textbox', { name: 'Новый пароль', exact: true }).fill('new-pass-123')
  await page.getByRole('button', { name: 'Сменить пароль' }).click()

  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByText('Сессия истекла. Войдите снова.')).toBeVisible()
  expect(await page.evaluate((key) => window.localStorage.getItem(key), TOKEN_KEY)).toBeNull()
})

test('successful password change discards the token and allows a fresh login', async ({ page }) => {
  const api = await mockApi(page)
  api.on('GET', '/auth/me', () => ({ body: identity() }))
  api.on('POST', '/auth/change-password', () => ({
    status: 201,
    body: { message: 'Password changed successfully' },
  }))
  api.on('POST', '/auth/login', (request) => {
    const body = request.body as { password: string }
    return {
      status: 201,
      body: {
        accessToken: body.password === 'new-pass-123' ? 'fresh-token' : 'wrong-token',
        user: loginUser({ mustChangePassword: false }),
      },
    }
  })
  await openRestricted(page)

  await page.getByRole('textbox', { name: 'Текущий пароль', exact: true }).fill('temporary-pass')
  await page.getByRole('textbox', { name: 'Новый пароль', exact: true }).fill('new-pass-123')
  await page.getByRole('button', { name: 'Сменить пароль' }).click()

  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByText('Пароль изменён. Войдите с новым паролем.')).toBeVisible()
  expect(await page.evaluate((key) => window.localStorage.getItem(key), TOKEN_KEY)).toBeNull()

  await page.getByRole('textbox', { name: 'Электронная почта' }).fill('teacher@example.test')
  await page.getByRole('textbox', { name: 'Пароль', exact: true }).fill('new-pass-123')
  await page.getByRole('button', { name: 'Войти' }).click()

  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByText('Вы вошли как Тимур Орлов.')).toBeVisible()
  expect(await page.evaluate((key) => window.localStorage.getItem(key), TOKEN_KEY)).toBe(
    'fresh-token',
  )
})

test('offline startup retains the token and retry restores the restricted session', async ({
  page,
}) => {
  const api = await mockApi(page)
  let offline = true
  api.on('GET', '/auth/me', () => (offline ? 'network-error' : { body: identity() }))
  await page.goto('/')
  await page.evaluate(
    ([key, token]) => window.localStorage.setItem(key!, token!),
    [TOKEN_KEY, 'restricted-token'],
  )
  await page.goto('/')

  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByText('Нет связи с сервером')).toBeVisible()
  expect(await page.evaluate((key) => window.localStorage.getItem(key), TOKEN_KEY)).toBe(
    'restricted-token',
  )
  offline = false
  await page.getByRole('button', { name: 'Повторить' }).click()
  await expect(page).toHaveURL(/\/change-password$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Смена пароля' })).toBeVisible()
})

test('invalid credentials show a form error without storing a token', async ({ page }) => {
  const api = await mockApi(page)
  api.on('POST', '/auth/login', () => ({
    status: 401,
    body: { statusCode: 401, message: 'Invalid email or password' },
  }))
  await page.goto('/login')
  await page.getByRole('textbox', { name: 'Электронная почта' }).fill('teacher@example.test')
  await page.getByRole('textbox', { name: 'Пароль', exact: true }).fill('wrong-pass')
  await page.getByRole('button', { name: 'Войти' }).click()

  await expect(page.getByText('Неверный email или пароль.')).toBeVisible()
  await expect(page).toHaveURL(/\/login$/)
  expect(await page.evaluate((key) => window.localStorage.getItem(key), TOKEN_KEY)).toBeNull()
})

test('login keeps a single illustration through theme, help and validation changes', async ({
  page,
}) => {
  await page.goto('/login')
  const art = page.locator('.scene svg')
  await expect(art).toHaveCount(1)
  const title = await art.locator('title').textContent()
  expect(['Архитектура мысли', 'Ботанический атлас', 'Вычисления']).toContain(title)
  await expect(page.locator('.binding')).toBeVisible()
  await expect(page.locator('figcaption, .illustration button')).toHaveCount(0)
  await page.getByRole('button', { name: 'Тёмная тема' }).click()
  await expect(page.locator('main')).toHaveCSS('color-scheme', 'dark')
  const hint = page.getByRole('button', { name: 'У меня временный пароль' })
  await hint.focus()
  await page.keyboard.press('Space')
  await expect(hint).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByText('Введите его в поле', { exact: false })).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(hint).toHaveAttribute('aria-expanded', 'false')
  await page.getByRole('button', { name: 'Войти' }).click()
  await expect(page.getByText('Введите электронную почту')).toBeVisible()
  await expect(page.getByText('Введите пароль', { exact: true })).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('.binding')).toBeHidden()
  await expect(art.locator('title')).toHaveText(title!)
})

test('login artwork responds to the pointer, settles for the form and can be paused', async ({
  page,
}) => {
  await page.goto('/login')
  const toggle = page.getByRole('switch', { name: 'Движение' })
  const scene = page.locator('.scene')
  const part = scene.locator('[class$="-reaction"]').first()
  await expect(toggle).toBeChecked()
  const atRest = 'matrix(1, 0, 0, 1, 0, 0)'
  await page.mouse.move(70, 90)
  await expect(part).not.toHaveCSS('transform', atRest)
  await page.getByRole('textbox', { name: 'Электронная почта' }).focus()
  await page.mouse.move(1100, 600)
  await expect(part).toHaveCSS('transform', atRest)
  await toggle.focus()
  await page.mouse.move(90, 120)
  await expect(part).not.toHaveCSS('transform', atRest)
  await toggle.click()
  await expect(toggle).not.toBeChecked()
  await page.mouse.move(1100, 600)
  await expect(part).toHaveCSS('transform', atRest)
})

test('reduced motion starts static and permits explicit opt-in', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/login')
  const toggle = page.getByRole('switch', { name: 'Движение' })
  const scene = page.locator('.scene')
  await expect(toggle).not.toBeChecked()
  await page.mouse.move(90, 120)
  expect(await scene.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0)
  await toggle.click()
  await page.mouse.move(90, 120)
  await expect(toggle).toBeChecked()
  await expect
    .poll(() => scene.evaluate((el) => Number(getComputedStyle(el).getPropertyValue('--x'))))
    .toBeLessThan(0)
})

for (const theme of ['paper', 'night'] as const) {
  test('auth screens fit review viewports — ' + theme, async ({ page }) => {
    const api = await mockApi(page)
    api.on('GET', '/auth/me', () => ({ body: identity() }))
    await page.goto('/login')
    await page.locator('html').evaluate((el, value) => {
      el.dataset.theme = value
    }, theme)
    await expect(page.locator('html')).toHaveCSS(
      'color-scheme',
      theme === 'night' ? 'dark' : 'light',
    )
    for (const [width, height] of [
      [1920, 1080],
      [1440, 900],
      [1366, 768],
      [1024, 768],
      [768, 1024],
      [390, 844],
      [360, 800],
    ] as const) {
      await page.setViewportSize({ width, height })
      expect(
        await page.evaluate(() => [window.innerWidth, document.documentElement.scrollWidth]),
      ).toEqual([width, width])
    }

    await page.evaluate(
      ([key, token]) => window.localStorage.setItem(key!, token!),
      [TOKEN_KEY, 'restricted-token'],
    )
    await page.goto('/change-password')
    await page.locator('html').evaluate((el, value) => {
      el.dataset.theme = value
    }, theme)
    await expect(page.getByRole('heading', { level: 1, name: 'Смена пароля' })).toBeVisible()
    for (const [width, height] of [
      [1920, 1080],
      [1440, 900],
      [1366, 768],
      [1024, 768],
      [768, 1024],
      [390, 844],
      [360, 800],
    ] as const) {
      await page.setViewportSize({ width, height })
      expect(
        await page.evaluate(() => [window.innerWidth, document.documentElement.scrollWidth]),
      ).toEqual([width, width])
    }
  })
}
