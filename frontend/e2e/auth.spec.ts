import { expect, test, type Locator, type Page } from '@playwright/test'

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
  query: Record<string, string>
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
        query: Object.fromEntries(url.searchParams),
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
  await expect(sidebar.getByRole('link', { name: /Состав групп/ })).toBeVisible()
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
  await expect(page.getByRole('searchbox', { name: 'Поиск' })).toBeVisible()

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

const TEACHER_ID = '22222222-2222-4222-8222-222222222222'
const OTHER_TEACHER_ID = '33333333-3333-4333-8333-333333333333'

const teacherView = (overrides: Record<string, unknown> = {}) => ({
  id: TEACHER_ID,
  email: 'ivanov@example.test',
  firstName: 'Иван',
  lastName: 'Иванов',
  middleName: 'Петрович',
  isActive: true,
  mustChangePassword: false,
  roles: ['TEACHER'],
  teacherProfile: {
    department: 'Кафедра информатики',
    position: 'Старший преподаватель',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
})

const otherTeacher = teacherView({
  id: OTHER_TEACHER_ID,
  email: 'petrov@example.test',
  firstName: 'Пётр',
  lastName: 'Петров',
  middleName: 'Сергеевич',
  isActive: false,
  mustChangePassword: true,
})

async function seedAdmin(page: Page) {
  const api = await mockApi(page)
  api.on('GET', '/auth/me', () => ({
    body: identity({ mustChangePassword: false, roles: ['ADMIN'] }),
  }))
  await page.goto('/')
  await page.evaluate(
    ([key, token]) => window.localStorage.setItem(key!, token!),
    [TOKEN_KEY, 'admin-token'],
  )
  return api
}

test('teacher list supports search, status filter, pagination and deep links', async ({ page }) => {
  const api = await seedAdmin(page)
  api.on('GET', '/admin/teachers', (request) => {
    if (request.query.page === '2') {
      return {
        body: {
          items: [
            teacherView({
              id: '44444444-4444-4444-8444-444444444444',
              email: 'sidorov@example.test',
              firstName: 'Сидор',
              lastName: 'Сидоров',
              middleName: null,
            }),
          ],
          page: 2,
          limit: 20,
          total: 25,
          totalPages: 2,
        },
      }
    }
    if (request.query.search === 'Петров') {
      return { body: { items: [otherTeacher], page: 1, limit: 20, total: 1, totalPages: 1 } }
    }
    if (request.query.isActive === 'false') {
      return { body: { items: [otherTeacher], page: 1, limit: 20, total: 1, totalPages: 1 } }
    }
    return {
      body: {
        items: [teacherView(), otherTeacher],
        page: 1,
        limit: 20,
        total: 25,
        totalPages: 2,
      },
    }
  })
  await page.goto('/space/admin/teachers')

  await expect(page.getByRole('heading', { level: 1, name: 'Преподаватели' })).toBeVisible()
  await expect(page.locator('table tbody tr')).toHaveCount(2)
  await expect(page.getByText('Иванов Иван Петрович')).toBeVisible()
  await expect(
    page.locator('aside nav').getByRole('link', { name: /Преподаватели/ }),
  ).not.toContainText('Скоро')
  await expect(page.getByText('Страница 1 из 2 · всего 25')).toBeVisible()

  await page.getByRole('searchbox', { name: 'Поиск' }).fill('Петров')
  await page.getByRole('searchbox', { name: 'Поиск' }).press('Enter')
  await expect(page).toHaveURL(/\/space\/admin\/teachers\?search=/)
  await expect(page.locator('table tbody tr')).toHaveCount(1)
  await expect(page.getByText('Петров Пётр Сергеевич')).toBeVisible()
  expect(api.calls.filter((call) => call.path === '/admin/teachers').at(-1)?.query.search).toBe(
    'Петров',
  )

  await page.getByRole('combobox', { name: 'Статус' }).click()
  await page.getByRole('option', { name: 'Заблокированные' }).click()
  await expect(page).toHaveURL(/isActive=false/)
  expect(api.calls.filter((call) => call.path === '/admin/teachers').at(-1)?.query.isActive).toBe(
    'false',
  )

  await page.getByRole('button', { name: 'Сбросить' }).click()
  await expect(page).toHaveURL(/\/space\/admin\/teachers$/)
  await expect(page.locator('table tbody tr')).toHaveCount(2)
  await page.getByRole('button', { name: 'Вперёд' }).click()
  await expect(page).toHaveURL(/page=2/)
  await expect(page.getByText('Сидоров Сидор')).toBeVisible()
})

test('admin creates a teacher and sees a one-time password only in the modal', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  const api = await seedAdmin(page)
  const created = teacherView({
    id: '55555555-5555-4555-8555-555555555555',
    email: 'new@example.test',
    firstName: 'Алексей',
    lastName: 'Новиков',
    middleName: null,
    teacherProfile: {
      department: 'Кафедра математики',
      position: 'Ассистент',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  })
  api.on('GET', '/admin/teachers', () => ({
    body: { items: [], page: 1, limit: 20, total: 0, totalPages: 0 },
  }))
  api.on('POST', '/admin/teachers', () => ({
    status: 201,
    body: { user: created, temporaryPassword: 'Temp-Password-123' },
  }))
  await page.goto('/space/admin/teachers')

  await expect(page.getByText('Преподаватели не найдены')).toBeVisible()
  await page.getByRole('button', { name: 'Добавить преподавателя' }).click()
  const form = page.getByRole('dialog')
  await expect(form.getByRole('heading', { name: 'Новый преподаватель' })).toBeVisible()
  await form.getByRole('button', { name: 'Создать' }).click()
  await expect(form.getByText('Введите фамилию')).toBeVisible()
  await expect(form.getByText('Введите имя')).toBeVisible()
  await expect(form.getByText('Введите электронную почту')).toBeVisible()

  await form.getByRole('textbox', { name: 'Фамилия' }).fill('Новиков')
  await form.getByRole('textbox', { name: 'Имя' }).fill('Алексей')
  await form.getByRole('textbox', { name: 'Электронная почта' }).fill('new@example.test')
  await form.getByRole('textbox', { name: 'Подразделение' }).fill('Кафедра математики')
  await form.getByRole('textbox', { name: 'Должность' }).fill('Ассистент')
  await form.getByRole('button', { name: 'Создать' }).click()

  const passwordDialog = page.getByRole('dialog')
  await expect(passwordDialog.getByRole('heading', { name: 'Временный пароль' })).toBeVisible()
  await expect(passwordDialog.getByText('Temp-Password-123')).toBeVisible()
  expect(
    await page.evaluate(() =>
      Object.values(localStorage).some((value) => value?.includes('Temp-')),
    ),
  ).toBe(false)
  await passwordDialog.getByRole('button', { name: 'Скопировать' }).click()
  await expect(passwordDialog.getByText('Пароль скопирован.')).toBeVisible()
  await passwordDialog.getByRole('button', { name: 'Готово' }).click()
  await expect(page.getByText('Temp-Password-123')).toHaveCount(0)
  await expect(page.locator('.hk-notice')).toContainText('Преподаватель создан')
  const post = api.calls.find((call) => call.method === 'POST' && call.path === '/admin/teachers')
  expect(post?.body).toMatchObject({
    email: 'new@example.test',
    firstName: 'Алексей',
    lastName: 'Новиков',
    middleName: null,
    department: 'Кафедра математики',
    position: 'Ассистент',
  })
})

test('admin edits, blocks, activates and resets a teacher with confirmations', async ({ page }) => {
  const api = await seedAdmin(page)
  let current = teacherView()
  api.on('GET', '/admin/teachers', () => ({
    body: { items: [current], page: 1, limit: 20, total: 1, totalPages: 1 },
  }))
  api.on('GET', `/admin/teachers/${TEACHER_ID}`, () => ({ body: current }))
  api.on('PATCH', `/admin/teachers/${TEACHER_ID}`, (request) => {
    current = { ...current, ...(request.body as Record<string, unknown>) }
    return { body: current }
  })
  api.on('PATCH', `/admin/teachers/${TEACHER_ID}/status`, (request) => {
    const { isActive } = request.body as { isActive: boolean }
    current = { ...current, isActive }
    return { body: current }
  })
  api.on('POST', `/admin/teachers/${TEACHER_ID}/reset-password`, () => ({
    status: 201,
    body: { temporaryPassword: 'Reset-Password-456' },
  }))
  await page.goto('/space/admin/teachers')

  await expect(page.getByText('Иванов Иван Петрович')).toBeVisible()
  await page.getByRole('button', { name: 'Действия — Иванов Иван Петрович' }).click()
  await page.getByRole('menuitem', { name: 'Редактировать' }).click()
  const form = page.getByRole('dialog')
  await expect(form.getByRole('heading', { name: 'Преподаватель' })).toBeVisible()
  await expect(form.getByRole('textbox', { name: 'Имя' })).toHaveValue('Иван')
  await form.getByRole('textbox', { name: 'Имя' }).fill('Иван Великий')
  await form.getByRole('button', { name: 'Сохранить' }).click()
  await expect(form).toHaveCount(0)
  await expect(page.getByText('Иванов Иван Великий Петрович')).toBeVisible()
  await expect(page.locator('.hk-notice')).toContainText('Изменения сохранены')

  await page.getByRole('button', { name: 'Действия — Иванов Иван Великий Петрович' }).click()
  await page.getByRole('menuitem', { name: 'Заблокировать' }).click()
  const confirmBlock = page.getByRole('dialog')
  await expect(
    confirmBlock.getByRole('heading', { name: 'Заблокировать преподавателя?' }),
  ).toBeVisible()
  await confirmBlock.getByRole('button', { name: 'Заблокировать' }).click()
  await expect(confirmBlock).toHaveCount(0)
  await expect(page.getByText('Заблокирован', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Действия — Иванов Иван Великий Петрович' }).click()
  await page.getByRole('menuitem', { name: 'Активировать' }).click()
  await expect(page.getByText('Активен', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Действия — Иванов Иван Великий Петрович' }).click()
  await page.getByRole('menuitem', { name: 'Сбросить пароль' }).click()
  const confirmReset = page.getByRole('dialog')
  await expect(confirmReset.getByRole('heading', { name: 'Сбросить пароль?' })).toBeVisible()
  await confirmReset.getByRole('button', { name: 'Сбросить пароль' }).click()
  await expect(page.getByRole('heading', { name: 'Временный пароль' })).toBeVisible()
  await expect(page.getByText('Reset-Password-456')).toBeVisible()
  await page.getByRole('button', { name: 'Готово' }).click()
  await expect(page.getByText('Reset-Password-456')).toHaveCount(0)
  expect(api.calls.filter((call) => call.path.endsWith('/reset-password')).length).toBeGreaterThan(
    0,
  )
})

test('open menus and selects stay anchored to their triggers while the page scrolls', async ({
  page,
}) => {
  const api = await seedAdmin(page)
  const roster = Array.from({ length: 20 }, (_, index) =>
    teacherView({
      id: `22222222-2222-4222-8222-${String(index + 1).padStart(12, '0')}`,
      email: `teacher${index + 1}@example.test`,
      firstName: `Имя${index + 1}`,
      lastName: `Фамилия${index + 1}`,
      middleName: null,
    }),
  )
  api.on('GET', '/admin/teachers', () => ({
    body: { items: roster, page: 1, limit: 20, total: 20, totalPages: 1 },
  }))
  await page.goto('/space/admin/teachers')
  await expect(page.locator('table tbody tr')).toHaveCount(20)

  const boxes = async (trigger: Locator, content: Locator) => {
    const [triggerBox, contentBox] = await Promise.all([
      trigger.boundingBox(),
      content.boundingBox(),
    ])
    if (!triggerBox || !contentBox)
      throw new Error('Expected the trigger and surface to be visible')
    return {
      triggerTop: triggerBox.y,
      contentTop: contentBox.y,
      gap: contentBox.y - (triggerBox.y + triggerBox.height),
      right: triggerBox.x + triggerBox.width - (contentBox.x + contentBox.width),
    }
  }

  const assertTracksScroll = async (trigger: Locator, content: Locator) => {
    const sidebar = page.locator('aside[aria-label="Боковая навигация"]')
    const initialSidebar = await sidebar.boundingBox()
    expect(initialSidebar?.height).toBe(
      await page.evaluate(() => innerHeight - document.querySelector('header')!.offsetHeight),
    )
    const before = await boxes(trigger, content)
    await page.evaluate(() => window.scrollBy(0, 100))
    await expect
      .poll(async () => Math.round(before.triggerTop - (await boxes(trigger, content)).triggerTop))
      .toBeGreaterThan(50)
    expect(await sidebar.boundingBox()).toEqual(initialSidebar)
    await expect
      .poll(async () => {
        const after = await boxes(trigger, content)
        return Math.max(
          Math.abs(after.contentTop - before.contentTop - (after.triggerTop - before.triggerTop)),
          Math.abs(after.gap - before.gap),
          Math.abs(after.right),
        )
      })
      .toBeLessThanOrEqual(1)
  }

  const status = page.locator('form button[role="combobox"]')
  await status.click()
  const listbox = page.getByRole('listbox')
  await expect(listbox).toBeVisible()
  await assertTracksScroll(status, listbox)
  await page.keyboard.press('Escape')
  await expect(listbox).toHaveCount(0)

  const action = page.getByRole('button', { name: 'Действия — Фамилия5 Имя5' })
  await action.evaluate((element) => {
    const top = element.getBoundingClientRect().top + window.scrollY
    window.scrollTo(0, top - 300)
  })
  await action.click()
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  await assertTracksScroll(action, menu)
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)

  const account = page.getByRole('button', { name: 'Меню аккаунта' })
  await account.click()
  const accountMenu = page.getByRole('menu')
  await expect(accountMenu).toBeVisible()
  const headerBefore = await boxes(account, accountMenu)
  const scrollBefore = await page.evaluate(() => window.scrollY)
  await page.evaluate(() => window.scrollBy(0, 100))
  await expect
    .poll(async () => Math.round(await page.evaluate(() => window.scrollY)))
    .toBeGreaterThan(scrollBefore + 50)
  const headerAfter = await boxes(account, accountMenu)
  expect(Math.abs(headerAfter.gap - headerBefore.gap)).toBeLessThanOrEqual(1)
  expect(Math.abs(headerAfter.contentTop - headerBefore.contentTop)).toBeLessThanOrEqual(1)
})

test('teachers page animates immediately and shows a list skeleton with the logo loader', async ({
  page,
}) => {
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
  const api = await seedAdmin(page)
  let release!: (reply: Reply) => void
  const pending = new Promise<Reply>((resolve) => {
    release = resolve
  })
  api.on('GET', '/admin/teachers', () => pending)
  await page.goto('/space/admin')
  await expect(page.getByRole('heading', { level: 1, name: 'Администрирование' })).toBeVisible()
  await page.waitForTimeout(300)
  const before = await page.evaluate(
    () => (window as Window & { __pageAnimations?: number }).__pageAnimations ?? 0,
  )
  await page
    .locator('aside')
    .getByRole('link', { name: /Преподаватели/ })
    .click()
  await expect(page).toHaveURL(/\/space\/admin\/teachers$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Преподаватели' })).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(() => (window as Window & { __pageAnimations?: number }).__pageAnimations ?? 0),
    )
    .toBeGreaterThan(before)

  const status = page.getByRole('status').filter({ hasText: 'Загружаем преподавателей…' })
  await expect(status).toBeVisible()
  await expect(status.locator('.hk-loader .hk-leaf')).toHaveCount(7)
  const skeleton = page.locator('table.teacher-skeleton')
  await expect(skeleton).toBeVisible()
  await expect(skeleton.locator('tbody tr')).toHaveCount(6)
  await expect(page.locator('[aria-hidden="true"] table.teacher-skeleton')).toHaveCount(1)

  release({ body: { items: [teacherView()], page: 1, limit: 20, total: 1, totalPages: 1 } })
  await expect(page.locator('table.teachers-table tbody tr')).toHaveCount(1)
  await expect(status).toHaveCount(0)
  await expect(skeleton).toHaveCount(0)
})

test('overlays layer above the sticky header and its menus above the header', async ({ page }) => {
  const api = await seedAdmin(page)
  api.on('GET', '/admin/teachers', () => ({
    body: { items: [teacherView()], page: 1, limit: 20, total: 1, totalPages: 1 },
  }))
  await page.goto('/space/admin/teachers')
  await expect(page.locator('table tbody tr')).toHaveCount(1)

  const header = page.locator('header').first()
  const headerBox = await header.boundingBox()
  if (!headerBox) throw new Error('Expected the header to be visible')
  const account = page.getByRole('button', { name: 'Меню аккаунта' })
  await account.click()
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  const menuBox = await menu.boundingBox()
  if (!menuBox) throw new Error('Expected the account menu to be visible')
  expect(menuBox.y).toBeLessThan(headerBox.y + headerBox.height)
  expect(
    await page.evaluate(
      ([x, y]) => document.elementFromPoint(x!, y!)?.closest('[role="menu"]') !== null,
      [menuBox.x + menuBox.width / 2, menuBox.y + 2] as const,
    ),
  ).toBe(true)
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)

  await page.getByRole('button', { name: 'Добавить преподавателя' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  const veil = page.locator('.hk-veil')
  await expect(veil).toBeVisible()
  const headerPoint = { x: 120, y: 32 }
  await expect
    .poll(() =>
      page.evaluate(
        ([x, y]) => document.elementFromPoint(x!, y!)?.classList.contains('hk-veil') ?? false,
        [headerPoint.x, headerPoint.y] as const,
      ),
    )
    .toBe(true)
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))
  await veil.click({ position: headerPoint })
  await expect(dialog).toHaveCount(0)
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

test('appearance combines borders and flowers, switches motion and survives reload', async ({
  page,
}) => {
  await seedAdmin(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/space/admin')
  await page.locator('aside').getByRole('link', { name: 'Настройки' }).click()
  await expect(page).toHaveURL(/admin\/settings$/)
  const main = page.getByRole('main')
  const radio = (name: string) => main.getByRole('radio', { name })
  const motion = main.getByRole('switch', { name: 'Движение элементов' })
  const replay = main.getByRole('button', { name: 'Повторить анимацию' })
  await expect(radio('Плетёнка')).toBeChecked()
  await expect(radio('Розетка')).toBeChecked()
  await expect(motion).not.toBeChecked()
  await expect(replay).toBeDisabled()
  await page.evaluate(() => document.fonts.ready)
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
    for (const theme of ['Бумага', 'Ночь']) {
      await radio(theme).check()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      )
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  await motion.click()
  for (const [label, pattern] of [
    ['Плетёнка', 'braid'],
    ['Ромбовая вязь', 'diamonds'],
    ['Вьющийся побег', 'vine'],
  ] as const) {
    await radio(label).check()
    await expect(page.locator('header > .band,aside > .band')).toHaveCount(2)
    await expect(page.locator('aside > .band')).toHaveAttribute('data-pattern', pattern)
    for (const [name, flower] of [
      ['Розетка', 'rosette'],
      ['Пальметта', 'palmette'],
      ['Ветка с бутоном', 'bud'],
    ] as const) {
      await radio(name).check()
      const current = page.locator('main header + .rule [data-flower]')
      await expect(current).toHaveAttribute('data-flower', flower)
      await replay.click()
      await expect(current).toHaveAttribute('data-blooming', 'true')
    }
  }
  await motion.click()
  await expect(page.locator('[data-blooming]')).toHaveCount(0)
  await page.reload()
  await expect(radio('Вьющийся побег')).toBeChecked()
  await expect(radio('Ветка с бутоном')).toBeChecked()
  await expect(radio('Ночь')).toBeChecked()
  await expect(motion).not.toBeChecked()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/space/admin')
  await page.getByRole('button', { name: 'Открыть меню' }).click()
  await page.getByRole('dialog').getByRole('link', { name: 'Настройки' }).click()
  await expect(main.getByRole('heading', { name: 'Настройки' })).toBeVisible()
})

test('idle blooms are staggered and motion cancels the next cycle', async ({ page }) => {
  await seedAdmin(page)
  await page.clock.install()
  await page.goto('/space/admin/settings')
  const header = page.locator('header .ornament [data-flower]')
  const divider = page.locator('main header + .rule [data-flower]')
  await expect(divider).toBeVisible()
  await page.clock.fastForward(240000)
  await expect(header).toHaveAttribute('data-blooming', 'true')
  await expect(divider).not.toHaveAttribute('data-blooming', 'true')
  await page.clock.fastForward(60000)
  await expect(header).not.toHaveAttribute('data-blooming', 'true')
  await expect(divider).toHaveAttribute('data-blooming', 'true')
  await page.getByRole('main').getByRole('switch').click()
  await page.clock.fastForward(270000)
  await expect(page.locator('[data-blooming]')).toHaveCount(0)
})

test('navigation keeps the bloom clock and hover leaves the stem fixed', async ({ page }) => {
  await seedAdmin(page)
  await page.evaluate(() => localStorage.setItem('hikma.flower', 'bud'))
  await page.clock.install()
  await page.goto('/space/admin/settings')
  const divider = page.locator('main header + .rule [data-flower]')
  await expect(divider).toHaveAttribute('data-blooming', 'true')
  await page.clock.fastForward(120000)
  const sidebar = page.locator('aside')
  await sidebar.getByRole('link', { name: 'Обзор' }).click()
  await expect(divider).toHaveCount(0)
  await sidebar.getByRole('link', { name: 'Настройки' }).click()
  await expect(divider).toBeVisible()
  await expect(page.locator('[data-blooming]')).toHaveCount(0)
  const stem = divider.locator(':scope > path').first()
  const leaf = divider.locator('g path').first()
  await page.clock.fastForward(1000)
  await page.evaluate(() => window.scrollTo(0, 0))
  const base = await stem.boundingBox()
  const resting = await leaf.getAttribute('transform')
  await divider.locator('..').hover()
  await page.clock.runFor(200)
  expect(await leaf.getAttribute('transform')).not.toBe(resting)
  expect(await stem.boundingBox()).toEqual(base)
  await page.clock.runFor(900)
  expect(await leaf.getAttribute('transform')).toBe(resting)
  await page.clock.fastForward(118000)
  await expect(page.locator('header .ornament [data-flower]')).toHaveAttribute(
    'data-blooming',
    'true',
  )
  await page.clock.fastForward(60000)
  await expect(divider).toHaveAttribute('data-blooming', 'true')
})

test('workspace icons respond to keyboard focus and respect motion and contrast preferences', async ({
  page,
}) => {
  const api = await mockApi(page)
  api.on('GET', '/auth/me', () => ({ body: identity({ mustChangePassword: false }) }))
  await page.addInitScript((key) => localStorage.setItem(key, 'fixture'), TOKEN_KEY)
  await page.goto('/space/teacher')
  const sidebar = page.locator('aside')
  const overview = sidebar.getByRole('link', { name: 'Обзор', exact: true })
  const calendar = sidebar.getByRole('link', { name: 'Календарь', exact: true })
  const date = calendar.locator('.move').first()
  await expect(overview).toHaveAttribute('aria-current', 'page')
  const resting = await date.evaluate((el) => getComputedStyle(el).transform)
  await overview.focus()
  await page.keyboard.press('Tab')
  await expect(calendar).toBeFocused()
  await expect(date).not.toHaveCSS('transform', resting)
  await page.keyboard.press('Shift+Tab')
  await expect(date).toHaveCSS('transform', resting)
  const motion = page.locator('header').getByRole('switch', { name: 'Движение' })
  await motion.click()
  await calendar.hover()
  await expect(date).toHaveCSS('transition-duration', '0s')
  await expect(date).toHaveCSS('transform', resting)
  await motion.click()
  for (const media of [
    { forcedColors: 'active' },
    { forcedColors: 'none', reducedMotion: 'reduce' },
  ] as const) {
    await page.emulateMedia(media)
    await calendar.hover()
    await expect(date).toHaveCSS('transition-duration', '0s')
    await expect(date).toHaveCSS('transform', resting)
  }
})
