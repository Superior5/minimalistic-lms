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

test('wrong current password stays on the change screen using the stable error code', async ({
  page,
}) => {
  const api = await mockApi(page)
  api.on('GET', '/auth/me', () => ({ body: identity() }))
  api.on('POST', '/auth/change-password', () => ({
    status: 401,
    body: {
      statusCode: 401,
      code: 'CURRENT_PASSWORD_INCORRECT',
      message: 'Current password is incorrect',
    },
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
  expect(api.calls.filter((call) => call.path === '/auth/me')).toHaveLength(1)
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

  await expect(page).toHaveURL(/\/space\/teacher$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Преподавание' })).toBeVisible()
  await expect(page.getByText('Тимур Орлов', { exact: true }).first()).toBeVisible()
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

for (const restricted of [false, true]) {
  test(
    'login wipe reveals ' +
      (restricted ? 'password change' : 'space overview') +
      ' without delaying navigation',
    async ({ page }) => {
      const api = await mockApi(page)
      api.on('POST', '/auth/login', () => ({
        status: 201,
        body: { accessToken: 'fixture', user: loginUser({ mustChangePassword: restricted }) },
      }))
      await page.goto('/login')
      if (restricted) {
        await page.setViewportSize({ width: 390, height: 844 })
        await page.getByRole('button', { name: 'Тёмная тема' }).click()
      }
      // Hold the CSS timeline so the test never races a short transition.
      await page.addStyleTag({
        content:
          '.login-leaving, .login-cover, .rim circle {animation-play-state:paused !important}',
      })
      await page.locator('input[name=email]').fill('teacher@example.test')
      await page.locator('input[name=password]').fill('test-input')
      await page.getByRole('button', { name: 'Войти' }).click()
      await expect(page).toHaveURL(restricted ? /\/change-password$/ : /\/space\/teacher$/)
      const outgoing = page.locator('.login-leaving')
      await expect(outgoing).toHaveJSProperty('inert', true)
      await expect(outgoing).toHaveCSS('pointer-events', 'none')
      expect(
        await outgoing
          .locator('input[name=password]')
          .evaluate((el: HTMLInputElement) => el.value === ''),
      ).toBe(true)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        restricted ? 'Смена пароля' : 'Преподавание',
      )
      const timeline = await outgoing.evaluate((el) => {
        const reveal = el.getAnimations()[0]!
        const cover = el.querySelector('.login-cover')!
        const fill = cover.getAnimations()[0]!
        const duration = Number(reveal.effect!.getTiming().duration)
        const rings = [...cover.querySelectorAll('.rim circle')]
        const animations = [reveal, fill, ...rings.flatMap((ring) => ring.getAnimations())]
        function frame(fraction: number) {
          for (const animation of animations) animation.currentTime = duration * fraction
          const clips = [el, cover].map((node) =>
            parseFloat(getComputedStyle(node).clipPath.slice(7)),
          )
          const radii = rings.map((ring) =>
            parseFloat(getComputedStyle(ring).getPropertyValue('r')),
          )
          return { clips, radii }
        }
        const frames = [0, 0.2, 0.5, 0.8, 1].map(frame)
        frame(0.5)
        return { duration, frames }
      })
      expect(timeline.duration).toBeCloseTo(1200)
      for (const { clips, radii } of timeline.frames) {
        expect(radii).toHaveLength(3)
        for (const radius of radii) expect(radius).toBeCloseTo(Math.min(...clips), 1)
      }
      expect(
        timeline.frames.filter((_, index) => index % 2 === 0).map((frame) => frame.clips),
      ).toEqual([
        [72, 0],
        [72, 72],
        [0, 72],
      ])
      if (restricted) {
        await page.keyboard.press('Tab')
        await expect(page.getByRole('link', { name: 'Хикма — на главную' })).toBeFocused()
      } else {
        await outgoing.evaluate((el) => el.getAnimations()[0]!.play())
      }
      await expect(outgoing).toHaveCount(0)
      expect(api.calls.filter((call) => call.path === '/auth/login')).toHaveLength(1)
    },
  )
}

for (const mode of ['switch', 'reduced', 'forced colors'] as const) {
  test('login skips the wipe with ' + mode, async ({ page }) => {
    if (mode === 'reduced') await page.emulateMedia({ reducedMotion: 'reduce' })
    if (mode === 'forced colors') await page.emulateMedia({ forcedColors: 'active' })
    const api = await mockApi(page)
    api.on('POST', '/auth/login', () => ({
      status: 201,
      body: { accessToken: 'fixture', user: loginUser({ mustChangePassword: false }) },
    }))
    await page.goto('/login')
    const motion = page.getByRole('switch', { name: 'Движение' })
    if (mode === 'switch') await motion.click()
    // An explicit opt-in for the illustration must not override reduced motion for navigation.
    if (mode === 'reduced') await motion.check()
    await page.addStyleTag({ content: '.login-leaving {animation-play-state:paused !important}' })
    await page.locator('input[name=email]').fill('teacher@example.test')
    await page.locator('input[name=password]').fill('test-input')
    await page.getByRole('button', { name: 'Войти' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Преподавание' })).toBeVisible()
    expect(await page.locator('.login-leaving').count()).toBe(0)
  })
}

test('space shows role navigation and preserves theme and motion settings', async ({ page }) => {
  const api = await mockApi(page)
  api.on('POST', '/auth/login', () => ({
    status: 201,
    body: {
      accessToken: 'fixture',
      user: loginUser({ mustChangePassword: false, roles: ['TEACHER'] }),
    },
  }))
  api.on('GET', '/auth/me', () => ({
    body: identity({ mustChangePassword: false, roles: ['TEACHER'] }),
  }))
  await page.goto('/login')
  await page.getByRole('button', { name: 'Тёмная тема' }).click()
  const loginMotion = page.getByRole('switch', { name: 'Движение' })
  await loginMotion.click()
  await expect(loginMotion).not.toBeChecked()
  await page.getByRole('textbox', { name: 'Электронная почта' }).fill('teacher@example.test')
  await page.getByRole('textbox', { name: 'Пароль', exact: true }).fill('test-input')
  await page.getByRole('button', { name: 'Войти' }).click()

  await expect(page).toHaveURL(/\/space\/teacher$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Преподавание' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'night')
  const sidebar = page.locator('aside nav')
  await expect(sidebar.getByRole('link', { name: /Группы/ })).toBeVisible()
  await expect(sidebar.getByRole('link', { name: /Студенты/ })).toBeVisible()
  await expect(sidebar.getByRole('link', { name: /Календарь/ })).toBeVisible()
  await expect(sidebar.getByRole('link', { name: /Зачисления/ })).toBeVisible()
  await expect(sidebar.getByRole('link', { name: /Преподаватели/ })).toHaveCount(0)
  expect(
    await page.evaluate(() => ({
      theme: localStorage.getItem('hikma.theme'),
      motion: localStorage.getItem('hikma.motion'),
      token: localStorage.getItem('hikma.accessToken'),
      workspace: localStorage.getItem('hikma.workspace'),
    })),
  ).toEqual({
    theme: 'night',
    motion: 'false',
    token: 'fixture',
    workspace: 'teacher',
  })

  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Преподавание' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'night')
  await expect(page.getByRole('button', { name: 'Светлая тема' })).toBeVisible()
  await expect(page.locator('header').getByRole('switch', { name: 'Движение' })).not.toBeChecked()
})

test('anonymous deep link returns to the requested section and forbidden roles redirect', async ({
  page,
}) => {
  const api = await mockApi(page)
  api.on('POST', '/auth/login', () => ({
    status: 201,
    body: {
      accessToken: 'fixture',
      user: loginUser({ mustChangePassword: false, roles: ['TEACHER'] }),
    },
  }))
  api.on('GET', '/auth/me', () => ({
    body: identity({ mustChangePassword: false, roles: ['TEACHER'] }),
  }))
  await page.goto('/space/teacher/groups')
  await expect(page).toHaveURL(/\/login\?redirect=\/space\/teacher\/groups$/)
  await page.getByRole('textbox', { name: 'Электронная почта' }).fill('teacher@example.test')
  await page.getByRole('textbox', { name: 'Пароль', exact: true }).fill('test-input')
  await page.getByRole('button', { name: 'Войти' }).click()
  await expect(page).toHaveURL(/\/space\/teacher\/groups$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Группы' })).toBeVisible()
  await expect(page.getByText('Раздел в разработке')).toBeVisible()

  await page.goto('/space/admin/teachers')
  await expect(page).toHaveURL(/\/space\/teacher\?denied=1$/)
  await expect(page.getByText('Недостаточно прав для выбранного раздела.')).toBeVisible()
})

test('public home stays available and logout returns to login', async ({ page }) => {
  const api = await mockApi(page)
  api.on('GET', '/auth/me', () => ({
    body: identity({ mustChangePassword: false, roles: ['ADMIN'] }),
  }))
  await page.goto('/')
  await page.evaluate(
    ([key, token]) => window.localStorage.setItem(key!, token!),
    [TOKEN_KEY, 'admin-token'],
  )
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Хикма' })).toBeVisible()
  await page.getByRole('button', { name: 'Перейти к работе' }).click()
  await expect(page).toHaveURL(/\/space\/admin$/)
  await expect(page.locator('aside nav').getByRole('link', { name: /Преподаватели/ })).toBeVisible()
  await page.getByRole('button', { name: 'Меню аккаунта' }).click()
  await page.getByRole('menuitem', { name: 'Выйти' }).click()
  await expect(page).toHaveURL(/\/login$/)
  expect(await page.evaluate((key) => window.localStorage.getItem(key), TOKEN_KEY)).toBeNull()
})

test('mobile space navigation opens a dialog and closes after choosing a section', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const api = await mockApi(page)
  api.on('GET', '/auth/me', () => ({
    body: identity({ mustChangePassword: false, roles: ['TEACHER'] }),
  }))
  await page.goto('/')
  await page.evaluate(
    ([key, token]) => window.localStorage.setItem(key!, token!),
    [TOKEN_KEY, 'teacher-token'],
  )
  await page.goto('/space')
  await expect(page).toHaveURL(/\/space\/teacher$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Преподавание' })).toBeVisible()
  const menu = page.getByRole('button', { name: 'Открыть меню' })
  await menu.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: 'Разделы' })).toBeVisible()
  await dialog.getByRole('link', { name: /Группы/ }).click()
  await expect(page).toHaveURL(/\/space\/teacher\/groups$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Группы' })).toBeVisible()
})

test('page transitions animate main content and respect the motion switch', async ({ page }) => {
  await page.addInitScript(() => {
    const original = Element.prototype.animate
    const state = window as Window & { __pageAnimations?: number }
    state.__pageAnimations = 0
    Element.prototype.animate = function (
      this: Element,
      keyframes: Keyframe[] | PropertyIndexedKeyframes | null,
      options?: number | KeyframeAnimationOptions,
    ) {
      const first = Array.isArray(keyframes) ? keyframes[0] : undefined
      if (first && typeof first === 'object' && 'opacity' in first && first.opacity === 0) {
        state.__pageAnimations = (state.__pageAnimations ?? 0) + 1
      }
      return original.call(this, keyframes, options)
    } as typeof Element.prototype.animate
  })
  const api = await mockApi(page)
  api.on('GET', '/auth/me', () => ({
    body: identity({ mustChangePassword: false, roles: ['TEACHER'] }),
  }))
  await page.goto('/')
  await page.evaluate(
    ([key, token]) => window.localStorage.setItem(key!, token!),
    [TOKEN_KEY, 'teacher-token'],
  )
  await page.goto('/space/teacher')
  await expect(page.getByRole('heading', { level: 1, name: 'Преподавание' })).toBeVisible()
  const sidebar = page.locator('aside')
  const sidebarHandle = await sidebar.elementHandle()
  await sidebar.getByRole('link', { name: /Группы/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Группы' })).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(() => (window as Window & { __pageAnimations?: number }).__pageAnimations ?? 0),
    )
    .toBeGreaterThan(0)
  expect(await sidebarHandle!.evaluate((el) => el.isConnected)).toBe(true)

  const before = await page.evaluate(
    () => (window as Window & { __pageAnimations?: number }).__pageAnimations ?? 0,
  )
  await page.locator('header').getByRole('switch', { name: 'Движение' }).click()
  await expect(page.locator('header').getByRole('switch', { name: 'Движение' })).not.toBeChecked()
  await sidebar.getByRole('link', { name: /Студенты/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Студенты' })).toBeVisible()
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))
  expect(
    await page.evaluate(
      () => (window as Window & { __pageAnimations?: number }).__pageAnimations ?? 0,
    ),
  ).toBe(before)
})

test('multi-role workspace switcher remembers the last workspace', async ({ page }) => {
  const api = await mockApi(page)
  api.on('GET', '/auth/me', () => ({
    body: identity({ mustChangePassword: false, roles: ['ADMIN', 'TEACHER'] }),
  }))
  await page.goto('/')
  await page.evaluate(
    ([key, token]) => window.localStorage.setItem(key!, token!),
    [TOKEN_KEY, 'multi-token'],
  )
  await page.goto('/space')
  await expect(page).toHaveURL(/\/space\/admin$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Администрирование' })).toBeVisible()
  const sidebar = page.locator('aside')
  await expect(sidebar.getByRole('link', { name: /Преподаватели/ })).toBeVisible()
  await sidebar.getByRole('button', { name: 'Рабочая область: Администрирование' }).click()
  await page.getByRole('menuitem', { name: 'Преподавание' }).click()
  await expect(page).toHaveURL(/\/space\/teacher$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Преподавание' })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('hikma.workspace'))).toBe('teacher')

  await page.reload()
  await expect(page.getByRole('heading', { level: 1, name: 'Преподавание' })).toBeVisible()
  await expect(sidebar.getByRole('link', { name: /Группы/ })).toBeVisible()
  await expect(sidebar.getByRole('link', { name: /Преподаватели/ })).toHaveCount(0)
})

for (const theme of ['paper', 'night'] as const) {
  test('space fits review viewports — ' + theme, async ({ page }) => {
    const api = await mockApi(page)
    api.on('GET', '/auth/me', () => ({
      body: identity({ mustChangePassword: false, roles: ['TEACHER'] }),
    }))
    await page.goto('/')
    await page.evaluate(
      ([key, token]) => window.localStorage.setItem(key!, token!),
      [TOKEN_KEY, 'teacher-token'],
    )
    await page.goto('/space')
    await page.locator('html').evaluate((el, value) => {
      el.dataset.theme = value
    }, theme)
    await expect(page.getByRole('heading', { level: 1, name: 'Преподавание' })).toBeVisible()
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
