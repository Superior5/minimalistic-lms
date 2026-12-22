// @vitest-environment jsdom
import { DOMWrapper } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest'
import { createApplication } from './index'
import { AUTH_TOKEN_KEY } from '@/modules/auth'

const API = 'http://api.test'
const server = setupServer()

const identity = () => ({
  id: '11111111-1111-4111-8111-111111111111',
  email: 'teacher@example.test',
  firstName: 'Тимур',
  lastName: 'Орлов',
  middleName: null,
  roles: ['TEACHER'],
  mustChangePassword: true,
  isActive: true,
})

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  window.localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
  server.resetHandlers()
})
afterAll(() => server.close())

async function mount(path: string, options: Parameters<typeof createApplication>[1]) {
  const application = createApplication(createMemoryHistory(), options)
  const root = document.body.appendChild(document.createElement('div'))
  await application.router.push(path)
  application.app.mount(root)
  await application.router.isReady()
  return {
    ...application,
    root,
    dispose() {
      application.app.unmount()
      application.dispose()
      root.remove()
    },
  }
}

it('shows an explicit API-not-configured state instead of a login form', async () => {
  const mounted = await mount('/login', { apiBaseUrl: undefined })
  try {
    expect(mounted.router.currentRoute.value.name).toBe('login')
    expect(new DOMWrapper(mounted.root).text()).toContain('API не настроен')
    expect(new DOMWrapper(mounted.root).find('form').exists()).toBe(false)
  } finally {
    mounted.dispose()
  }
})

it('redirects an anonymous change-password visit to login', async () => {
  const mounted = await mount('/change-password', { apiBaseUrl: undefined })
  try {
    expect(mounted.router.currentRoute.value.name).toBe('login')
  } finally {
    mounted.dispose()
  }
})

it('restricts a temporary-password session to change-password across direct navigation', async () => {
  window.localStorage.setItem(AUTH_TOKEN_KEY, 'restricted-token')
  server.use(http.get(API + '/auth/me', () => HttpResponse.json(identity())))
  const mounted = await mount('/', { apiBaseUrl: API })
  try {
    expect(mounted.router.currentRoute.value.name).toBe('change-password')
    expect(new DOMWrapper(mounted.root).text()).toContain('teacher@example.test')
    for (const path of ['/login', '/', '/space', '/space/teacher/groups']) {
      await mounted.router.push(path)
      expect(mounted.router.currentRoute.value.name).toBe('change-password')
    }
  } finally {
    mounted.dispose()
  }
})

it('redirects an authenticated session from login to its workspace overview', async () => {
  window.localStorage.setItem(AUTH_TOKEN_KEY, 'stored-token')
  server.use(
    http.get(API + '/auth/me', () =>
      HttpResponse.json({ ...identity(), mustChangePassword: false }),
    ),
  )
  const mounted = await mount('/login', { apiBaseUrl: API })
  try {
    expect(mounted.router.currentRoute.value.name).toBe('space-teacher')
    expect(mounted.router.currentRoute.value.path).toBe('/space/teacher')
    const text = new DOMWrapper(mounted.root).text()
    expect(text).toContain('Преподавание')
    expect(text).toContain('Тимур Орлов')
    expect(text).toContain('Преподаватель')
    expect(window.localStorage.getItem('hikma.workspace')).toBe('teacher')
  } finally {
    mounted.dispose()
  }
})

it('keeps the public home available for authenticated users and links to space', async () => {
  window.localStorage.setItem(AUTH_TOKEN_KEY, 'stored-token')
  server.use(
    http.get(API + '/auth/me', () =>
      HttpResponse.json({ ...identity(), mustChangePassword: false }),
    ),
  )
  const mounted = await mount('/', { apiBaseUrl: API })
  try {
    expect(mounted.router.currentRoute.value.name).toBe('home')
    const page = new DOMWrapper(mounted.root)
    expect(page.get('h1').text()).toBe('Хикма')
    const enter = Array.from(mounted.root.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === 'Перейти к работе',
    )
    expect(enter).toBeDefined()
    enter?.click()
    await vi.waitFor(() => expect(mounted.router.currentRoute.value.name).toBe('space-teacher'))
    expect(new DOMWrapper(mounted.root).text()).toContain('Преподавание')
  } finally {
    mounted.dispose()
  }
})

it('returns an anonymous protected deep link to login with its redirect', async () => {
  const mounted = await mount('/space/admin/teachers', { apiBaseUrl: API })
  try {
    expect(mounted.router.currentRoute.value.name).toBe('login')
    expect(mounted.router.currentRoute.value.query.redirect).toBe('/space/admin/teachers')
  } finally {
    mounted.dispose()
  }
})

it('returns to the requested workspace section after login', async () => {
  server.use(
    http.post(API + '/auth/login', () =>
      HttpResponse.json(
        {
          accessToken: 'fixture',
          user: { ...identity(), roles: ['ADMIN'], mustChangePassword: false },
        },
        { status: 201 },
      ),
    ),
    http.get(API + '/admin/teachers', () =>
      HttpResponse.json({ items: [], page: 1, limit: 20, total: 0, totalPages: 0 }),
    ),
  )
  const mounted = await mount('/space/admin/teachers', { apiBaseUrl: API })
  try {
    expect(mounted.router.currentRoute.value.name).toBe('login')
    const page = new DOMWrapper(mounted.root)
    await page.get('input[name=email]').setValue('teacher@example.test')
    await page.get('input[name=password]').setValue('test-input')
    await page.get('form').trigger('submit')
    await vi.waitFor(() =>
      expect(mounted.router.currentRoute.value.name).toBe('space-admin-teachers'),
    )
    expect(new DOMWrapper(mounted.root).text()).toContain('Преподаватели')
    expect(window.localStorage.getItem('hikma.workspace')).toBe('admin')
  } finally {
    mounted.dispose()
  }
})

it('redirects a role-forbidden workspace to the available workspace with a notice', async () => {
  window.localStorage.setItem(AUTH_TOKEN_KEY, 'stored-token')
  server.use(
    http.get(API + '/auth/me', () =>
      HttpResponse.json({ ...identity(), mustChangePassword: false }),
    ),
  )
  const mounted = await mount('/space/admin/teachers', { apiBaseUrl: API })
  try {
    expect(mounted.router.currentRoute.value.name).toBe('space-teacher')
    expect(mounted.router.currentRoute.value.query.denied).toBe('1')
    expect(new DOMWrapper(mounted.root).text()).toContain(
      'Недостаточно прав для выбранного раздела.',
    )
  } finally {
    mounted.dispose()
  }
})

it('restores the last workspace for a multi-role account with role priority fallback', async () => {
  window.localStorage.setItem(AUTH_TOKEN_KEY, 'stored-token')
  window.localStorage.setItem('hikma.workspace', 'teacher')
  server.use(
    http.get(API + '/auth/me', () =>
      HttpResponse.json({
        ...identity(),
        roles: ['ADMIN', 'TEACHER'],
        mustChangePassword: false,
      }),
    ),
  )
  const mounted = await mount('/space', { apiBaseUrl: API })
  try {
    expect(mounted.router.currentRoute.value.name).toBe('space-teacher')
    expect(new DOMWrapper(mounted.root).text()).toContain('Преподавание')

    window.localStorage.setItem('hikma.workspace', 'student')
    await mounted.router.push('/space')
    expect(mounted.router.currentRoute.value.name).toBe('space-admin')
    expect(new DOMWrapper(mounted.root).text()).toContain('Администрирование')
  } finally {
    mounted.dispose()
  }
})

it('redirects an unknown section inside an allowed workspace to its overview', async () => {
  window.localStorage.setItem(AUTH_TOKEN_KEY, 'stored-token')
  server.use(
    http.get(API + '/auth/me', () =>
      HttpResponse.json({ ...identity(), mustChangePassword: false }),
    ),
  )
  const mounted = await mount('/space/teacher/unknown', { apiBaseUrl: API })
  try {
    expect(mounted.router.currentRoute.value.name).toBe('space-teacher')
    expect(window.localStorage.getItem('hikma.workspace')).toBe('teacher')
  } finally {
    mounted.dispose()
  }
})

it('redirects a successful form submission once without browser animation support', async () => {
  server.use(
    http.post(API + '/auth/login', () =>
      HttpResponse.json(
        {
          accessToken: 'fixture',
          user: { ...identity(), mustChangePassword: false },
        },
        { status: 201 },
      ),
    ),
  )
  const mounted = await mount('/login', { apiBaseUrl: API })
  try {
    const page = new DOMWrapper(mounted.root)
    const replace = vi.spyOn(mounted.router, 'replace')
    await page.get('input[name=email]').setValue('teacher@example.test')
    await page.get('input[name=password]').setValue('test-input')
    await page.get('form').trigger('submit')
    await vi.waitFor(() => expect(mounted.router.currentRoute.value.name).toBe('space-teacher'))
    expect(replace).toHaveBeenCalledTimes(1)
    expect(page.find('.login-cover').exists()).toBe(false)
    expect(page.find('form').exists()).toBe(false)
  } finally {
    mounted.dispose()
  }
})
