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
    await mounted.router.push('/login')
    expect(mounted.router.currentRoute.value.name).toBe('change-password')
    await mounted.router.push('/')
    expect(mounted.router.currentRoute.value.name).toBe('change-password')
  } finally {
    mounted.dispose()
  }
})

it('redirects an authenticated session from login to home and can log out', async () => {
  window.localStorage.setItem(AUTH_TOKEN_KEY, 'stored-token')
  server.use(
    http.get(API + '/auth/me', () =>
      HttpResponse.json({ ...identity(), mustChangePassword: false }),
    ),
  )
  const mounted = await mount('/login', { apiBaseUrl: API })
  try {
    expect(mounted.router.currentRoute.value.name).toBe('home')
    expect(new DOMWrapper(mounted.root).text()).toContain('Вы вошли как Тимур Орлов.')
    const buttons = Array.from(mounted.root.querySelectorAll('button'))
    const logoutButton = buttons.find((button) => button.textContent?.trim() === 'Выйти')
    expect(logoutButton).toBeDefined()
    logoutButton?.click()
    await Promise.resolve()
    expect(window.localStorage.getItem(AUTH_TOKEN_KEY)).toBeNull()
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
    await vi.waitFor(() => expect(mounted.router.currentRoute.value.name).toBe('home'))
    expect(replace).toHaveBeenCalledTimes(1)
    expect(page.find('.login-cover').exists()).toBe(false)
    expect(page.find('form').exists()).toBe(false)
  } finally {
    mounted.dispose()
  }
})
