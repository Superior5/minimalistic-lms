import { expect, test, type Page } from '@playwright/test'

const API = process.env.VITE_API_BASE_URL || 'http://127.0.0.1:3100'
const TOKEN_KEY = 'hikma.accessToken'

const identity = (roles: string[]) => ({
  id: '11111111-1111-4111-8111-111111111111',
  email: 'admin@example.test',
  firstName: 'Анна',
  lastName: 'Волкова',
  middleName: null,
  roles,
  mustChangePassword: false,
  isActive: true,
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
  const patterns: { method: string; pattern: RegExp; handler: ApiHandler }[] = []
  const calls: ApiRequest[] = []
  const cors = {
    'Access-Control-Allow-Origin': 'http://127.0.0.1:4173',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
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
      const handler =
        handlers.get(entry.method + ' ' + entry.path) ??
        patterns.find((item) => item.method === entry.method && item.pattern.test(entry.path))
          ?.handler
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
    onPattern(method: string, pattern: RegExp, handler: ApiHandler) {
      patterns.push({ method, pattern, handler })
    },
  }
}

const STUDENT_ID = '44444444-4444-4444-8444-444444444444'
const OTHER_STUDENT_ID = '55555555-5555-4555-8555-555555555555'
const THIRD_STUDENT_ID = '66666666-6666-4666-8666-666666666666'
const GROUP_ID = '77777777-7777-4777-8777-777777777777'
const YEAR_ID = '88888888-8888-4888-8888-888888888888'
const STATE_ID = '99999999-9999-4999-8999-999999999999'

function adminStudent(overrides: Record<string, unknown> = {}) {
  return {
    id: STUDENT_ID,
    email: 'ivanov@example.test',
    firstName: 'Иван',
    lastName: 'Иванов',
    middleName: 'Петрович',
    isActive: true,
    studentNumber: '20260001',
    mustChangePassword: false,
    lastLoginAt: '2026-09-15T10:30:00.000Z',
    createdAt: '2026-09-01T08:00:00.000Z',
    updatedAt: '2026-09-10T09:00:00.000Z',
    ...overrides,
  }
}

const otherStudent = () =>
  adminStudent({
    id: OTHER_STUDENT_ID,
    email: 'petrova@example.test',
    firstName: 'Мария',
    lastName: 'Петрова',
    middleName: 'Сергеевна',
    isActive: false,
    studentNumber: '20260002',
    mustChangePassword: true,
    lastLoginAt: null,
  })

const thirdStudent = () =>
  adminStudent({
    id: THIRD_STUDENT_ID,
    email: 'sidorov@example.test',
    firstName: 'Сидор',
    lastName: 'Сидоров',
    middleName: null,
    studentNumber: null,
  })

function teacherStudent(overrides: Record<string, unknown> = {}) {
  return {
    id: STUDENT_ID,
    email: 'ivanov@example.test',
    firstName: 'Иван',
    lastName: 'Иванов',
    middleName: 'Петрович',
    isActive: true,
    studentNumber: '20260001',
    ...overrides,
  }
}

function historyRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    groupAcademicYearId: STATE_ID,
    status: 'ACTIVE',
    joinedAt: '2026-09-01T08:00:00.000Z',
    leftAt: null,
    groupId: GROUP_ID,
    groupCode: 'ИВТ-24',
    academicYearId: YEAR_ID,
    studyYear: 2,
    ...overrides,
  }
}

async function seed(page: Page, roles: string[] = ['ADMIN']) {
  const api = await mockApi(page)
  api.on('GET', '/auth/me', () => ({ body: identity(roles) }))
  await page.goto('/')
  await page.evaluate(
    ([key, token]) => window.localStorage.setItem(key!, token!),
    [TOKEN_KEY, roles.includes('ADMIN') ? 'admin-token' : 'teacher-token'],
  )
  return api
}

function registerGroupOptions(api: Awaited<ReturnType<typeof mockApi>>) {
  api.on('GET', '/teacher/groups', (request) => {
    if (request.query.status !== 'ACTIVE') {
      return { body: { items: [], page: 1, limit: 100, total: 0, totalPages: 0 } }
    }
    return {
      body: {
        items: [
          {
            id: GROUP_ID,
            name: 'Информатика 24',
            code: 'ИВТ-24',
            admissionYear: 2024,
            description: null,
            status: 'ACTIVE',
            currentAcademicYear: null,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
        page: 1,
        limit: 100,
        total: 1,
        totalPages: 1,
      },
    }
  })
  api.on('GET', `/teacher/groups/${GROUP_ID}/academic-years`, () => ({
    body: [
      {
        id: STATE_ID,
        groupId: GROUP_ID,
        academicYearId: YEAR_ID,
        studyYear: 2,
        status: 'ACTIVE',
        academicYear: { id: YEAR_ID, name: '2026/2027', status: 'ACTIVE' },
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
  }))
}

test('admin student directory supports search, status filter, pagination and deep links', async ({
  page,
}) => {
  const api = await seed(page)
  api.on('GET', '/admin/students', (request) => {
    if (request.query.page === '2') {
      return {
        body: {
          items: [thirdStudent()],
          page: 2,
          limit: 20,
          total: 25,
          totalPages: 2,
        },
      }
    }
    if (request.query.search === 'Петрова') {
      return {
        body: { items: [otherStudent()], page: 1, limit: 20, total: 1, totalPages: 1 },
      }
    }
    if (request.query.isActive === 'false') {
      return {
        body: { items: [otherStudent()], page: 1, limit: 20, total: 1, totalPages: 1 },
      }
    }
    return {
      body: {
        items: [adminStudent(), otherStudent()],
        page: 1,
        limit: 20,
        total: 25,
        totalPages: 2,
      },
    }
  })
  await page.goto('/space/admin/students')

  await expect(page.getByRole('heading', { level: 1, name: 'Студенты' })).toBeVisible()
  await expect(page.locator('table tbody tr')).toHaveCount(2)
  await expect(page.getByText('Иванов Иван Петрович')).toBeVisible()
  await expect(page.locator('aside nav').getByRole('link', { name: /Студенты/ })).not.toContainText(
    'Скоро',
  )
  await expect(page.getByText('Страница 1 из 2 · всего 25')).toBeVisible()

  await page.getByRole('searchbox', { name: 'Поиск' }).fill('Петрова')
  await page.getByRole('searchbox', { name: 'Поиск' }).press('Enter')
  await expect(page).toHaveURL(/\/space\/admin\/students\?search=/)
  await expect(page.locator('table tbody tr')).toHaveCount(1)
  await expect(page.getByText('Петрова Мария Сергеевна')).toBeVisible()
  expect(api.calls.filter((call) => call.path === '/admin/students').at(-1)?.query.search).toBe(
    'Петрова',
  )

  await page.getByRole('combobox', { name: 'Доступ' }).click()
  await page.getByRole('option', { name: 'Заблокированные' }).click()
  await expect(page).toHaveURL(/isActive=false/)
  expect(api.calls.filter((call) => call.path === '/admin/students').at(-1)?.query.isActive).toBe(
    'false',
  )

  await page.getByRole('button', { name: 'Сбросить' }).click()
  await expect(page).toHaveURL(/\/space\/admin\/students$/)
  await expect(page.locator('table tbody tr')).toHaveCount(2)
  await page.getByRole('button', { name: 'Вперёд' }).click()
  await expect(page).toHaveURL(/page=2/)
  await expect(page.getByText('Сидоров Сидор')).toBeVisible()

  await page.goto(`/space/admin/students?search=Петрова&isActive=false&page=2`)
  await expect(page.getByRole('searchbox', { name: 'Поиск' })).toHaveValue('Петрова')
  const last = api.calls.filter((call) => call.path === '/admin/students').at(-1)
  expect(last?.query).toMatchObject({
    search: 'Петрова',
    isActive: 'false',
    page: '2',
    limit: '20',
  })
})

test('admin creates a student and sees a one-time password only in the modal', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  const api = await seed(page)
  const created = adminStudent({
    id: 'aaaaaaaa-1111-4111-8111-111111111111',
    email: 'new@example.test',
    firstName: 'Алексей',
    lastName: 'Новиков',
    middleName: null,
    studentNumber: '20260099',
    mustChangePassword: true,
  })
  api.on('GET', '/admin/students', () => ({
    body: { items: [], page: 1, limit: 20, total: 0, totalPages: 0 },
  }))
  api.on('POST', '/admin/students', () => ({
    status: 201,
    body: { student: created, temporaryPassword: 'Temp-Student-123' },
  }))
  await page.goto('/space/admin/students')

  await expect(page.getByText('Студенты не найдены')).toBeVisible()
  await page.getByRole('button', { name: 'Создать аккаунт студента' }).click()
  const form = page.getByRole('dialog')
  await expect(form.getByRole('heading', { name: 'Новый студент' })).toBeVisible()
  await form.getByRole('button', { name: 'Создать' }).click()
  await expect(form.getByText('Введите фамилию')).toBeVisible()
  await expect(form.getByText('Введите имя')).toBeVisible()
  await expect(form.getByText('Введите электронную почту')).toBeVisible()

  await form.getByRole('textbox', { name: 'Фамилия' }).fill('Новиков')
  await form.getByRole('textbox', { name: 'Имя' }).fill('Алексей')
  await form.getByRole('textbox', { name: 'Электронная почта' }).fill('new@example.test')
  await form.getByRole('textbox', { name: 'Номер студента' }).fill('20260099')
  await form.getByRole('button', { name: 'Создать' }).click()

  const passwordDialog = page.getByRole('dialog')
  await expect(passwordDialog.getByRole('heading', { name: 'Временный пароль' })).toBeVisible()
  await expect(passwordDialog.getByText('Temp-Student-123')).toBeVisible()
  expect(
    await page.evaluate(() =>
      Object.values(localStorage).some((value) => value?.includes('Temp-')),
    ),
  ).toBe(false)
  await page.keyboard.press('Escape')
  await expect(passwordDialog.getByText(/Вы сохранили пароль/)).toBeVisible()
  await passwordDialog.getByRole('button', { name: 'Скопировать' }).click()
  await expect(passwordDialog.getByText('Пароль скопирован.')).toBeVisible()
  await passwordDialog.getByRole('button', { name: 'Готово' }).click()
  await expect(page.getByText('Temp-Student-123')).toHaveCount(0)
  await expect(page.locator('.hk-notice')).toContainText('Студент создан')
  const post = api.calls.find((call) => call.method === 'POST' && call.path === '/admin/students')
  expect(post?.body).toMatchObject({
    email: 'new@example.test',
    firstName: 'Алексей',
    lastName: 'Новиков',
    middleName: null,
    studentNumber: '20260099',
  })
})

test('admin views details, edits, blocks, activates and resets a student', async ({ page }) => {
  const api = await seed(page)
  let current = adminStudent()
  api.on('GET', '/admin/students', () => ({
    body: { items: [current], page: 1, limit: 20, total: 1, totalPages: 1 },
  }))
  api.on('GET', `/admin/students/${STUDENT_ID}`, () => ({ body: current }))
  api.on('PATCH', `/admin/students/${STUDENT_ID}`, (request) => {
    current = { ...current, ...(request.body as Record<string, unknown>) }
    return { body: current }
  })
  api.on('PATCH', `/admin/students/${STUDENT_ID}/status`, (request) => {
    const { isActive } = request.body as { isActive: boolean }
    current = { ...current, isActive }
    return { body: current }
  })
  api.on('POST', `/admin/students/${STUDENT_ID}/reset-password`, () => ({
    status: 201,
    body: {
      studentId: STUDENT_ID,
      temporaryPassword: 'Reset-Student-456',
      mustChangePassword: true,
    },
  }))
  await page.goto('/space/admin/students')

  await expect(page.getByText('Иванов Иван Петрович')).toBeVisible()
  await page.getByRole('button', { name: 'Иванов Иван Петрович', exact: true }).click()
  const detail = page.getByRole('dialog')
  await expect(detail.getByRole('heading', { name: 'Иванов Иван Петрович' })).toBeVisible()
  await expect(detail.getByText('ivanov@example.test')).toBeVisible()
  await expect(detail.getByText('20260001')).toBeVisible()
  await expect(detail.getByText('15.09.2026, 13:30')).toBeVisible()

  await detail.getByRole('button', { name: 'Редактировать' }).click()
  const form = page.getByRole('dialog')
  await expect(form.getByRole('heading', { name: 'Редактировать студента' })).toBeVisible()
  await expect(form.getByRole('textbox', { name: 'Имя' })).toHaveValue('Иван')
  await form.getByRole('textbox', { name: 'Фамилия' }).fill('Иванов-Смирнов')
  await form.getByRole('button', { name: 'Сохранить' }).click()
  await expect(form).toHaveCount(0)
  await expect(page.getByText('Иванов-Смирнов Иван Петрович')).toBeVisible()
  await expect(page.locator('.hk-notice')).toContainText('Изменения сохранены')

  await page.getByRole('button', { name: 'Действия — Иванов-Смирнов Иван Петрович' }).click()
  await page.getByRole('menuitem', { name: 'Заблокировать' }).click()
  const confirmBlock = page.getByRole('dialog')
  await expect(confirmBlock.getByRole('heading', { name: 'Заблокировать студента?' })).toBeVisible()
  await expect(confirmBlock.getByText('Записи в группах сохранятся.')).toBeVisible()
  await confirmBlock.getByRole('button', { name: 'Заблокировать' }).click()
  await expect(confirmBlock).toHaveCount(0)
  await expect(page.getByText('Заблокирован', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Действия — Иванов-Смирнов Иван Петрович' }).click()
  await page.getByRole('menuitem', { name: 'Активировать' }).click()
  await expect(page.getByText('Активен', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Иванов-Смирнов Иван Петрович', exact: true }).click()
  const detailAgain = page.getByRole('dialog')
  await expect(
    detailAgain.getByRole('heading', { name: 'Иванов-Смирнов Иван Петрович' }),
  ).toBeVisible()
  await detailAgain.getByRole('button', { name: 'Управление доступом' }).click()
  await page.getByRole('menuitem', { name: 'Сбросить пароль' }).click()
  const confirmReset = page.getByRole('dialog')
  await expect(confirmReset.getByRole('heading', { name: 'Сбросить пароль?' })).toBeVisible()
  await confirmReset.getByRole('button', { name: 'Сбросить пароль' }).click()
  const passwordDialog = page.getByRole('dialog')
  await expect(passwordDialog.getByRole('heading', { name: 'Временный пароль' })).toBeVisible()
  await expect(passwordDialog.getByText('Reset-Student-456')).toBeVisible()
  await passwordDialog.getByRole('button', { name: 'Готово' }).click()
  await expect(page.getByText('Reset-Student-456')).toHaveCount(0)
  expect(
    api.calls.filter((call) => call.path === `/admin/students/${STUDENT_ID}`).length,
  ).toBeGreaterThan(1)
})

test('students page animates immediately and shows a list skeleton with the logo loader', async ({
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
  const api = await seed(page)
  let release!: (reply: Reply) => void
  const pending = new Promise<Reply>((resolve) => {
    release = resolve
  })
  api.on('GET', '/admin/students', () => pending)
  await page.goto('/space/admin')
  await expect(page.getByRole('heading', { level: 1, name: 'Администрирование' })).toBeVisible()
  await page.waitForTimeout(300)
  const before = await page.evaluate(
    () => (window as Window & { __pageAnimations?: number }).__pageAnimations ?? 0,
  )
  await page
    .locator('aside')
    .getByRole('link', { name: /Студенты/ })
    .click()
  await expect(page).toHaveURL(/\/space\/admin\/students$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Студенты' })).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(() => (window as Window & { __pageAnimations?: number }).__pageAnimations ?? 0),
    )
    .toBeGreaterThan(before)

  const status = page.getByRole('status').filter({ hasText: 'Загружаем студентов…' })
  await expect(status).toBeVisible()
  await expect(status.locator('.hk-loader .hk-leaf')).toHaveCount(7)
  const skeleton = page.locator('table.student-skeleton')
  await expect(skeleton).toBeVisible()
  await expect(skeleton.locator('tbody tr')).toHaveCount(6)
  await expect(page.locator('[aria-hidden="true"] table.student-skeleton')).toHaveCount(1)

  release({
    body: { items: [adminStudent()], page: 1, limit: 20, total: 1, totalPages: 1 },
  })
  await expect(page.locator('table.students-table tbody tr')).toHaveCount(1)
  await expect(status).toHaveCount(0)
  await expect(skeleton).toHaveCount(0)
})

test('teacher student directory filters by owned groups, years and membership status', async ({
  page,
}) => {
  const api = await seed(page, ['TEACHER'])
  registerGroupOptions(api)
  api.on('GET', '/teacher/students', (request) => {
    if (request.query.page === '2') {
      return {
        body: {
          items: [
            teacherStudent({
              id: OTHER_STUDENT_ID,
              lastName: 'Петрова',
              firstName: 'Мария',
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
    return {
      body: {
        items: [teacherStudent()],
        page: 1,
        limit: 20,
        total: 25,
        totalPages: 2,
      },
    }
  })
  await page.goto('/space/teacher/students')

  await expect(page.getByRole('heading', { level: 1, name: 'Студенты' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Создать аккаунт студента' })).toHaveCount(0)
  await expect(page.getByText('Иванов Иван Петрович')).toBeVisible()
  const initialRequest = api.calls.filter((call) => call.path === '/teacher/students').at(-1)
  expect(initialRequest?.query).toMatchObject({
    page: '1',
    limit: '20',
    membershipStatus: 'ACTIVE',
  })

  await page.getByRole('button', { name: 'Фильтры' }).click()
  await page.getByRole('combobox', { name: 'Статус аккаунта' }).click()
  await page.getByRole('option', { name: 'Заблокированные' }).click()
  await expect(page).toHaveURL(/isActive=false/)
  expect(api.calls.filter((call) => call.path === '/teacher/students').at(-1)?.query.isActive).toBe(
    'false',
  )

  await page.getByRole('combobox', { name: 'Группа', exact: true }).click()
  await page.getByRole('option', { name: 'ИВТ-24 — Информатика 24' }).click()
  await expect(page).toHaveURL(new RegExp(`groupId=${GROUP_ID}`))
  expect(api.calls.filter((call) => call.path === '/teacher/students').at(-1)?.query.groupId).toBe(
    GROUP_ID,
  )

  await page.getByRole('combobox', { name: 'Статус обучения' }).click()
  await page.getByRole('option', { name: 'Переведён' }).click()
  await expect(page).toHaveURL(/membershipStatus=TRANSFERRED/)
  expect(
    api.calls.filter((call) => call.path === '/teacher/students').at(-1)?.query.membershipStatus,
  ).toBe('TRANSFERRED')

  await page.getByRole('combobox', { name: 'Учебный год' }).click()
  await page.getByRole('option', { name: '2026/2027' }).click()
  await expect(page).toHaveURL(new RegExp(`academicYearId=${YEAR_ID}`))
  expect(
    api.calls.filter((call) => call.path === '/teacher/students').at(-1)?.query.academicYearId,
  ).toBe(YEAR_ID)

  await page.getByRole('button', { name: 'Сбросить' }).click()
  await expect(page).toHaveURL(/\/space\/teacher\/students$/)
  const resetRequest = api.calls.filter((call) => call.path === '/teacher/students').at(-1)
  expect(resetRequest?.query).toMatchObject({ page: '1', membershipStatus: 'ACTIVE' })
  expect(resetRequest?.query.groupId).toBeUndefined()

  await page.getByRole('button', { name: 'Вперёд' }).click()
  await expect(page).toHaveURL(/page=2/)
  await expect(page.getByText('Петрова Мария')).toBeVisible()

  await page.goto(
    `/space/teacher/students?search=Петрова&isActive=true&groupId=${GROUP_ID}&academicYearId=${YEAR_ID}&membershipStatus=EXPELLED&page=2`,
  )
  await expect(page.getByRole('searchbox', { name: 'Поиск' })).toHaveValue('Петрова')
  const deepLinkRequest = api.calls.filter((call) => call.path === '/teacher/students').at(-1)
  expect(deepLinkRequest?.query).toMatchObject({
    search: 'Петрова',
    isActive: 'true',
    groupId: GROUP_ID,
    academicYearId: YEAR_ID,
    membershipStatus: 'EXPELLED',
    page: '2',
    limit: '20',
  })
})

test('teacher student details show read-only membership history with filters and pagination', async ({
  page,
}) => {
  const api = await seed(page, ['TEACHER'])
  registerGroupOptions(api)
  api.on('GET', '/teacher/students', () => ({
    body: { items: [teacherStudent()], page: 1, limit: 20, total: 1, totalPages: 1 },
  }))
  api.on('GET', `/teacher/students/${STUDENT_ID}`, () => ({ body: teacherStudent() }))
  api.on('GET', `/teacher/students/${STUDENT_ID}/memberships`, (request) => {
    if (request.query.page === '2') {
      return {
        body: {
          items: [
            historyRecord({
              id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
              status: 'EXPELLED',
              groupCode: 'ПИ-23',
              leftAt: '2026-06-30T12:00:00.000Z',
              studyYear: 1,
            }),
          ],
          page: 2,
          limit: 10,
          total: 11,
          totalPages: 2,
        },
      }
    }
    if (request.query.status === 'EXPELLED') {
      return {
        body: {
          items: [
            historyRecord({
              id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
              status: 'EXPELLED',
              groupCode: 'ПИ-23',
              leftAt: '2026-06-30T12:00:00.000Z',
              studyYear: 1,
            }),
          ],
          page: 1,
          limit: 10,
          total: 1,
          totalPages: 1,
        },
      }
    }
    return {
      body: {
        items: [
          historyRecord(),
          historyRecord({
            id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
            status: 'TRANSFERRED',
            groupCode: 'ИВТ-23',
            joinedAt: '2025-09-01T08:00:00.000Z',
            leftAt: '2026-06-30T12:00:00.000Z',
            studyYear: 1,
          }),
        ],
        page: 1,
        limit: 10,
        total: 11,
        totalPages: 2,
      },
    }
  })
  await page.goto('/space/teacher/students')

  await page.getByRole('button', { name: 'Иванов Иван Петрович' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: 'Иванов Иван Петрович' })).toBeVisible()
  await expect(dialog.getByRole('heading', { name: 'История обучения' })).toBeVisible()
  await expect(dialog.getByText('ivanov@example.test')).toBeVisible()
  await expect(dialog.getByText('Группа ИВТ-24 · 2 курс')).toBeVisible()
  await expect(dialog.getByText('Группа ИВТ-23 · 1 курс')).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Редактировать' })).toHaveCount(0)
  const initialHistory = api.calls
    .filter((call) => call.path === `/teacher/students/${STUDENT_ID}/memberships`)
    .at(-1)
  expect(initialHistory?.query).toEqual({ page: '1', limit: '10' })

  await expect(dialog.getByRole('link', { name: 'Группа ИВТ-24 · 2 курс' })).toHaveAttribute(
    'href',
    new RegExp(`group=${GROUP_ID}.*state=${STATE_ID}`),
  )
  await dialog.getByRole('button', { name: 'Фильтры истории' }).click()
  await dialog.getByRole('combobox', { name: 'Статус обучения' }).click()
  await page.getByRole('option', { name: 'Отчислен' }).click()
  await expect
    .poll(
      () =>
        api.calls
          .filter((call) => call.path === `/teacher/students/${STUDENT_ID}/memberships`)
          .at(-1)?.query.status,
    )
    .toBe('EXPELLED')
  await expect(dialog.getByText('Группа ПИ-23 · 1 курс')).toBeVisible()
  await expect(dialog.getByText('Группа ИВТ-24 · 2 курс')).toHaveCount(0)

  await dialog.getByRole('button', { name: 'Сбросить фильтры' }).click()
  await dialog.getByRole('button', { name: 'Вперёд' }).click()
  await expect
    .poll(
      () =>
        api.calls
          .filter((call) => call.path === `/teacher/students/${STUDENT_ID}/memberships`)
          .at(-1)?.query.page,
    )
    .toBe('2')
  await expect(dialog.getByText('Страница 2 из 2 · всего 11')).toBeVisible()
  await expect(dialog.getByText('30.06.2026, 15:00')).toBeVisible()

  await dialog.getByRole('button', { name: 'Закрыть', exact: true }).click()
  await expect(dialog).toHaveCount(0)
})
