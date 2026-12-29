import { expect, test, type Page } from '@playwright/test'

const API = process.env.VITE_API_BASE_URL || 'http://127.0.0.1:3100'
const TOKEN_KEY = 'hikma.accessToken'

const identity = (roles: string[]) => ({
  id: '11111111-1111-4111-8111-111111111111',
  email: 'teacher@example.test',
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

const GROUP_A = '11111111-1111-4111-8111-111111111111'
const GROUP_B = '22222222-2222-4222-8222-222222222222'
const GROUP_C = '33333333-3333-4333-8333-333333333333'
const YEAR_OLD = '44444444-4444-4444-8444-444444444444'
const YEAR_CURRENT = '55555555-5555-4555-8555-555555555555'
const YEAR_NEXT = '66666666-6666-4666-8666-666666666666'
const STATE_OLD = '77777777-7777-4777-8777-777777777777'
const STATE_CURRENT = '88888888-8888-4888-8888-888888888888'
const STATE_B = '99999999-9999-4999-8999-999999999999'
const STATE_C = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const STATE_NEXT = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const MEMBERSHIP_1 = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
const MEMBERSHIP_2 = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
const MEMBERSHIP_3 = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'

function year(
  id: string,
  name: string,
  status: 'PLANNED' | 'ACTIVE' | 'CLOSED',
  startDate: string,
  endDate: string,
) {
  return {
    id,
    name,
    status,
    startDate,
    endDate,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
}

const years = [
  year(YEAR_CURRENT, '2026/2027', 'ACTIVE', '2026-09-01', '2027-06-30'),
  year(YEAR_NEXT, '2027/2028', 'PLANNED', '2027-09-01', '2028-06-30'),
  year(YEAR_OLD, '2025/2026', 'CLOSED', '2025-09-01', '2026-06-30'),
]

function group(
  id: string,
  code: string,
  name: string,
  status: 'ACTIVE' | 'ARCHIVED' | 'GRADUATED' = 'ACTIVE',
) {
  return {
    id,
    code,
    name,
    admissionYear: 2024,
    description: null,
    status,
    currentAcademicYear: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
}

function state(
  id: string,
  academicYearId: string,
  yearName: string,
  yearStatus: 'PLANNED' | 'ACTIVE' | 'CLOSED',
  studyYear: number,
  status: 'ACTIVE' | 'ARCHIVED' | 'GRADUATED' = 'ACTIVE',
) {
  return {
    id,
    academicYearId,
    studyYear,
    status,
    academicYear: { id: academicYearId, name: yearName, status: yearStatus },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
}

function student(
  id: string,
  lastName: string,
  firstName: string,
  middleName: string | null,
  email: string,
  isActive = true,
) {
  return { id, email, firstName, lastName, middleName, isActive }
}

function membership(
  id: string,
  studentData: ReturnType<typeof student>,
  overrides: Record<string, unknown> = {},
): {
  membershipId: string
  student: ReturnType<typeof student>
  status: string
  joinedAt: string
  leftAt: string | null
} {
  return {
    membershipId: id,
    student: studentData,
    status: 'ACTIVE',
    joinedAt: '2026-09-01T08:00:00.000Z',
    leftAt: null,
    ...overrides,
  }
}

const ivanov = student(
  '11111111-1111-4111-8111-111111111112',
  'Иванов',
  'Иван',
  'Петрович',
  'ivanov@example.test',
)
const petrova = student(
  '21111111-1111-4111-8111-111111111112',
  'Петрова',
  'Мария',
  'Сергеевна',
  'petrova@example.test',
)
const sidorov = student(
  '31111111-1111-4111-8111-111111111112',
  'Сидоров',
  'Сидор',
  null,
  'sidorov@example.test',
)

async function seedTeacher(page: Page) {
  const api = await mockApi(page)
  api.on('GET', '/auth/me', () => ({ body: identity(['TEACHER']) }))
  await page.goto('/')
  await page.evaluate(
    ([key, token]) => window.localStorage.setItem(key!, token!),
    [TOKEN_KEY, 'teacher-token'],
  )
  return api
}

interface ContextConfig {
  groups: ReturnType<typeof group>[]
  states: Record<string, ReturnType<typeof state>[]>
}

function registerContext(api: Awaited<ReturnType<typeof mockApi>>, config: ContextConfig) {
  api.on('GET', '/teacher/groups', (request) => {
    const items = config.groups.filter((item) => item.status === request.query.status)
    return {
      body: { items, page: 1, limit: 100, total: items.length, totalPages: items.length ? 1 : 0 },
    }
  })
  api.onPattern('GET', /^\/teacher\/groups\/[0-9a-f-]+\/academic-years$/, (request) => {
    const groupId = request.path.split('/')[3]!
    return { body: config.states[groupId] ?? [] }
  })
  api.on('GET', '/academic-years', () => ({
    body: { items: years, page: 1, limit: 100, total: years.length, totalPages: 1 },
  }))
}

function defaultConfig(): ContextConfig {
  return {
    groups: [
      group(GROUP_A, 'ИВТ-24', 'Информатика 24'),
      group(GROUP_B, 'ПИ-24', 'Прикладная информатика 24'),
    ],
    states: {
      [GROUP_A]: [
        state(STATE_OLD, YEAR_OLD, '2025/2026', 'CLOSED', 1, 'ARCHIVED'),
        state(STATE_CURRENT, YEAR_CURRENT, '2026/2027', 'ACTIVE', 2),
      ],
      [GROUP_B]: [state(STATE_B, YEAR_CURRENT, '2026/2027', 'ACTIVE', 2)],
    },
  }
}

test('membership workspace selects context, filters roster and keeps deep links', async ({
  page,
}) => {
  const api = await seedTeacher(page)
  registerContext(api, defaultConfig())
  api.onPattern(
    'GET',
    /^\/teacher\/groups\/[0-9a-f-]+\/academic-years\/[0-9a-f-]+\/students$/,
    (request) => {
      if (request.query.page === '2') {
        return {
          body: {
            items: [membership(MEMBERSHIP_3, sidorov)],
            page: 2,
            limit: 20,
            total: 25,
            totalPages: 2,
          },
        }
      }
      if (request.query.status === 'EXPELLED') {
        return {
          body: {
            items: [membership(MEMBERSHIP_2, petrova, { status: 'EXPELLED' })],
            page: 1,
            limit: 20,
            total: 1,
            totalPages: 1,
          },
        }
      }
      if (request.query.search === 'Петрова') {
        return {
          body: {
            items: [membership(MEMBERSHIP_2, petrova)],
            page: 1,
            limit: 20,
            total: 1,
            totalPages: 1,
          },
        }
      }
      return {
        body: {
          items: [
            membership(MEMBERSHIP_1, ivanov),
            membership(MEMBERSHIP_2, { ...petrova, isActive: false }),
          ],
          page: 1,
          limit: 20,
          total: 25,
          totalPages: 2,
        },
      }
    },
  )
  await page.goto('/space/teacher/memberships')

  await expect(page.getByRole('heading', { level: 1, name: 'Состав групп' })).toBeVisible()
  await expect(
    page.locator('aside nav').getByRole('link', { name: /Состав групп/ }),
  ).not.toContainText('Скоро')
  await expect(page).toHaveURL(new RegExp(`group=${GROUP_A}.*state=${STATE_CURRENT}`))
  await expect(page.getByRole('combobox', { name: 'Учебный год и курс' })).toContainText(
    '2026/2027 · 2 курс',
  )
  await expect(page.getByText('Состав активен')).toHaveCount(0)
  await expect(page.getByText('Вход заблокирован')).toBeVisible()
  expect(api.calls.some((c) => c.path === `/teacher/groups/${GROUP_B}/academic-years`)).toBe(false)
  const search = page.getByRole('searchbox')
  await search.fill('ё')
  await search.clear()
  await page.waitForTimeout(400)
  await expect(search).toHaveValue('')
  await expect(page).not.toHaveURL(/search=/)
  await expect(page.locator('table tbody tr')).toHaveCount(2)
  await expect(page.getByText('Иванов Иван Петрович')).toBeVisible()
  await expect(page.getByText('Страница 1 из 2 · всего 25')).toBeVisible()
  expect(
    api.calls.filter((call) => call.path.endsWith('/students') && call.method === 'GET').at(-1)
      ?.query,
  ).toMatchObject({ page: '1', limit: '20', status: 'ACTIVE' })

  await page.getByRole('searchbox', { name: 'Поиск' }).fill('Петрова')
  await page.getByRole('searchbox', { name: 'Поиск' }).press('Enter')
  await expect(page).toHaveURL(/search=/)
  await expect(page.locator('table tbody tr')).toHaveCount(1)
  expect(
    api.calls.filter((call) => call.path.endsWith('/students') && call.method === 'GET').at(-1)
      ?.query.search,
  ).toBe('Петрова')

  await page.getByRole('combobox', { name: 'Статус обучения' }).click()
  await page.getByRole('option', { name: 'Отчислен' }).click()
  await expect(page).toHaveURL(/status=EXPELLED/)
  expect(
    api.calls.filter((call) => call.path.endsWith('/students') && call.method === 'GET').at(-1)
      ?.query.status,
  ).toBe('EXPELLED')

  await page.getByRole('button', { name: 'Сбросить' }).click()
  await expect(page).toHaveURL(new RegExp(`group=${GROUP_A}.*state=${STATE_CURRENT}$`))
  await expect(page.locator('table tbody tr')).toHaveCount(2)
  expect(
    api.calls.filter((call) => call.path.endsWith('/students') && call.method === 'GET').at(-1)
      ?.query,
  ).toMatchObject({ page: '1', status: 'ACTIVE' })

  await page.getByRole('button', { name: 'Вперёд' }).click()
  await expect(page).toHaveURL(/page=2/)
  await expect(page.getByText('Сидоров Сидор')).toBeVisible()

  await page.getByRole('combobox', { name: 'Учебный год и курс' }).click()
  await page.getByRole('option', { name: /2025\/2026 · 1 курс · архивный состав/ }).click()
  await expect(page).toHaveURL(new RegExp(`state=${STATE_OLD}`))
  await expect(page.getByRole('button', { name: 'Зачислить' })).toBeDisabled()
  await expect(
    page.getByText(
      'Годовой состав неактивен: новые зачисления, переводы и восстановление недоступны. Закрыть открытые периоды можно.',
    ),
  ).toBeVisible()

  await page.goto(
    `/space/teacher/memberships?group=${GROUP_A}&state=${STATE_CURRENT}&search=Петрова&status=EXPELLED&page=2`,
  )
  await expect(page.getByRole('searchbox', { name: 'Поиск' })).toHaveValue('Петрова')
  await expect
    .poll(
      () =>
        api.calls.filter((call) => call.path.endsWith('/students') && call.method === 'GET').at(-1)
          ?.query.page,
    )
    .toBe('2')
  expect(
    api.calls.filter((call) => call.path.endsWith('/students') && call.method === 'GET').at(-1)
      ?.query,
  ).toMatchObject({
    page: '2',
    limit: '20',
    search: 'Петрова',
    status: 'EXPELLED',
  })
})

test('teacher enrolls a new student with one-time password and an existing account explicitly', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  const api = await seedTeacher(page)
  registerContext(api, defaultConfig())
  const createdStudent = {
    ...student(
      '41111111-1111-4111-8111-111111111112',
      'Новиков',
      'Алексей',
      null,
      'new@example.test',
    ),
  }
  let existingConflict = false
  api.onPattern(
    'GET',
    /^\/teacher\/groups\/[0-9a-f-]+\/academic-years\/[0-9a-f-]+\/students$/,
    () => ({
      body: { items: [], page: 1, limit: 20, total: 0, totalPages: 0 },
    }),
  )
  api.onPattern(
    'POST',
    /^\/teacher\/groups\/[0-9a-f-]+\/academic-years\/[0-9a-f-]+\/students$/,
    (request) => {
      const body = request.body as Record<string, unknown>
      if (body.mode === 'EXISTING') {
        if (existingConflict) {
          return {
            status: 409,
            body: {
              statusCode: 409,
              code: 'STUDENT_ACCOUNT_UNAVAILABLE',
              message: 'Unavailable',
            },
          }
        }
        return {
          status: 201,
          body: {
            accountCreated: false,
            student: petrova,
            membership: {
              id: 'f1111111-1111-4111-8111-111111111111',
              groupAcademicYearId: STATE_CURRENT,
              status: 'ACTIVE',
              joinedAt: '2026-09-01T08:00:00.000Z',
              leftAt: null,
            },
          },
        }
      }
      return {
        status: 201,
        body: {
          accountCreated: true,
          temporaryPassword: 'Temp-Member-123',
          student: createdStudent,
          membership: {
            id: 'f2222222-2222-4222-8222-222222222222',
            groupAcademicYearId: STATE_CURRENT,
            status: 'ACTIVE',
            joinedAt: '2026-09-01T08:00:00.000Z',
            leftAt: null,
          },
        },
      }
    },
  )
  await page.goto(`/space/teacher/memberships?group=${GROUP_A}&state=${STATE_CURRENT}`)

  await expect(page.getByText('Студенты не найдены')).toBeVisible()
  await page
    .getByRole('region', { name: 'Контекст состава' })
    .getByRole('button', { name: 'Зачислить' })
    .click()
  const form = page.getByRole('dialog')
  await expect(form.getByRole('heading', { name: 'Зачислить студента' })).toBeVisible()
  await form.getByText('Создать аккаунт', { exact: true }).click()
  await form.getByRole('button', { name: 'Создать и зачислить' }).click()
  await expect(form.getByText('Введите фамилию')).toBeVisible()
  await expect(form.getByText('Введите имя')).toBeVisible()
  await expect(form.getByText('Введите электронную почту')).toBeVisible()

  await form.getByRole('textbox', { name: 'Фамилия' }).fill('Новиков')
  await form.getByRole('textbox', { name: 'Имя' }).fill('Алексей')
  await form.getByRole('textbox', { name: 'Электронная почта' }).fill('new@example.test')
  await form.getByRole('textbox', { name: 'Номер студента' }).fill('20260099')
  await form.getByRole('button', { name: 'Создать и зачислить' }).click()

  const passwordDialog = page.getByRole('dialog')
  await expect(passwordDialog.getByRole('heading', { name: 'Временный пароль' })).toBeVisible()
  await expect(passwordDialog.getByText('Temp-Member-123')).toBeVisible()
  expect(
    await page.evaluate(() =>
      Object.values(localStorage).some((value) => value?.includes('Temp-')),
    ),
  ).toBe(false)
  await passwordDialog.getByRole('button', { name: 'Скопировать' }).click()
  await expect(passwordDialog.getByText('Пароль скопирован.')).toBeVisible()
  await passwordDialog.getByRole('button', { name: 'Готово' }).click()
  await expect(page.getByText('Temp-Member-123')).toHaveCount(0)
  await expect(page.locator('.hk-notice').filter({ hasText: 'Студент зачислен' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const createPost = api.calls.find(
    (call) => call.method === 'POST' && call.path.endsWith('/students'),
  )
  expect(createPost?.body).toMatchObject({
    mode: 'CREATE_NEW',
    email: 'new@example.test',
    firstName: 'Алексей',
    lastName: 'Новиков',
    middleName: null,
    studentNumber: '20260099',
  })

  await page
    .getByRole('region', { name: 'Контекст состава' })
    .getByRole('button', { name: 'Зачислить' })
    .click()
  const existingForm = page.getByRole('dialog')
  await expect(existingForm.getByRole('radio', { name: 'Уже есть аккаунт' })).toBeChecked()
  await expect(existingForm.getByRole('textbox', { name: 'Фамилия' })).toHaveCount(0)
  await existingForm
    .getByRole('textbox', { name: 'Электронная почта' })
    .fill('petrova@example.test')
  const postsBefore = api.calls.filter(
    (call) => call.method === 'POST' && call.path.endsWith('/students'),
  ).length
  await existingForm.getByRole('button', { name: 'Зачислить' }).click()
  await expect(page.getByRole('heading', { name: 'Временный пароль' })).toHaveCount(0)
  await expect(
    page.locator('.hk-notice').filter({ hasText: 'Студент зачислен' }).last(),
  ).toBeVisible()
  const existingPost = api.calls
    .filter((call) => call.method === 'POST' && call.path.endsWith('/students'))
    .at(-1)
  expect(existingPost?.body).toEqual({ mode: 'EXISTING', email: 'petrova@example.test' })
  expect(
    api.calls.filter((call) => call.method === 'POST' && call.path.endsWith('/students')).length,
  ).toBe(postsBefore + 1)

  await expect(page.getByRole('dialog')).toHaveCount(0)
  existingConflict = true
  await page
    .getByRole('region', { name: 'Контекст состава' })
    .getByRole('button', { name: 'Зачислить' })
    .click()
  const conflictForm = page.getByRole('dialog')
  await expect(conflictForm.getByRole('radio', { name: 'Уже есть аккаунт' })).toBeChecked()
  await conflictForm
    .getByRole('textbox', { name: 'Электронная почта' })
    .fill('unknown@example.test')
  const postsBeforeConflict = api.calls.filter(
    (call) => call.method === 'POST' && call.path.endsWith('/students'),
  ).length
  await conflictForm.getByRole('button', { name: 'Зачислить' }).click()
  await expect(
    conflictForm.getByText(
      'Аккаунт с таким email недоступен для выбранного режима зачисления. Проверьте режим и данные студента.',
    ),
  ).toBeVisible()
  expect(
    api.calls.filter((call) => call.method === 'POST' && call.path.endsWith('/students')).length,
  ).toBe(postsBeforeConflict + 1)
  await conflictForm.getByText('Создать аккаунт', { exact: true }).click()
  await expect(conflictForm.getByRole('alert')).toHaveCount(0)
  await expect(conflictForm.getByRole('textbox', { name: 'Электронная почта' })).toHaveValue(
    'unknown@example.test',
  )
})

test('teacher closes and restores a membership through details and confirmations', async ({
  page,
}) => {
  const api = await seedTeacher(page)
  registerContext(api, defaultConfig())
  const items = [
    membership(MEMBERSHIP_1, ivanov),
    membership(MEMBERSHIP_2, petrova, {
      status: 'COMPLETED',
      leftAt: '2026-06-30T12:00:00.000Z',
    }),
  ]
  api.onPattern(
    'GET',
    /^\/teacher\/groups\/[0-9a-f-]+\/academic-years\/[0-9a-f-]+\/students$/,
    (request) => {
      const filtered = items.filter((item) => item.status === request.query.status)
      return {
        body: {
          items: filtered,
          page: 1,
          limit: 20,
          total: filtered.length,
          totalPages: filtered.length ? 1 : 0,
        },
      }
    },
  )
  api.onPattern(
    'GET',
    /^\/teacher\/groups\/[0-9a-f-]+\/academic-years\/[0-9a-f-]+\/memberships\/[0-9a-f-]+$/,
    (request) => {
      const membershipId = request.path.split('/').at(-1)!
      const item = items.find((entry) => entry.membershipId === membershipId)!
      return {
        body: {
          id: item.membershipId,
          groupAcademicYearId: STATE_CURRENT,
          status: item.status,
          joinedAt: item.joinedAt,
          leftAt: item.leftAt,
          student: { ...item.student, studentNumber: '20260001' },
        },
      }
    },
  )
  api.onPattern(
    'POST',
    /^\/teacher\/groups\/[0-9a-f-]+\/academic-years\/[0-9a-f-]+\/memberships\/[0-9a-f-]+\/close$/,
    (request) => {
      const membershipId = request.path.split('/').at(-2)!
      const body = request.body as { status: string }
      const item = items.find((entry) => entry.membershipId === membershipId)!
      item.status = body.status
      item.leftAt = '2026-12-25T10:00:00.000Z'
      return {
        status: 201,
        body: {
          id: membershipId,
          groupAcademicYearId: STATE_CURRENT,
          ...body,
          joinedAt: item.joinedAt,
          leftAt: item.leftAt,
        },
      }
    },
  )
  api.onPattern(
    'POST',
    /^\/teacher\/groups\/[0-9a-f-]+\/academic-years\/[0-9a-f-]+\/memberships\/[0-9a-f-]+\/restore$/,
    (request) => {
      const membershipId = request.path.split('/').at(-2)!
      const item = items.find((entry) => entry.membershipId === membershipId)!
      const restored = membership(MEMBERSHIP_3, item.student)
      items.push(restored)
      return {
        status: 201,
        body: {
          id: MEMBERSHIP_3,
          groupAcademicYearId: STATE_CURRENT,
          status: 'ACTIVE',
          joinedAt: '2026-12-25T10:00:00.000Z',
          leftAt: null,
        },
      }
    },
  )
  await page.goto(`/space/teacher/memberships?group=${GROUP_A}&state=${STATE_CURRENT}`)

  await expect(page.locator('table tbody tr')).toHaveCount(1)
  await page.getByRole('button', { name: 'Иванов Иван Петрович', exact: true }).click()
  const detail = page.getByRole('dialog')
  await expect(detail.getByRole('heading', { name: 'Период обучения' })).toBeVisible()
  await expect(detail.getByText('ivanov@example.test')).toBeVisible()
  await expect(detail.getByText('Аккаунт активен')).toBeVisible()
  await detail.getByRole('button', { name: 'Завершить обучение' }).click()
  const closeDialog = page.getByRole('dialog')
  await expect(
    closeDialog.getByRole('heading', { name: 'Завершить обучение в группе?' }),
  ).toBeVisible()
  await closeDialog.getByRole('button', { name: 'Завершить обучение' }).click()
  await expect(closeDialog.getByText('Выберите статус закрытия')).toBeVisible()
  await closeDialog.getByRole('combobox', { name: 'Причина завершения' }).click()
  await page.getByRole('option', { name: 'Отчислен' }).click()
  await closeDialog.getByRole('button', { name: 'Завершить обучение' }).click()
  await expect(closeDialog).toHaveCount(0)
  await expect(page.locator('.hk-notice').filter({ hasText: 'Период закрыт' })).toBeVisible()
  const closePost = api.calls.find((call) => call.method === 'POST' && call.path.endsWith('/close'))
  expect(closePost?.body).toEqual({ status: 'EXPELLED' })
  await expect(page.getByText('В этой группе пока никто не учится в выбранном году.')).toBeVisible()

  await page.getByRole('combobox', { name: 'Статус обучения' }).click()
  await page.getByRole('option', { name: 'Отчислен' }).click()
  await expect(page.locator('table tbody tr')).toHaveCount(1)
  await page.getByRole('button', { name: 'Действия — Иванов Иван Петрович' }).click()
  await page.getByRole('menuitem', { name: 'Восстановить' }).click()
  const restoreDialog = page.getByRole('dialog')
  await expect(restoreDialog.getByRole('heading', { name: 'Восстановить студента?' })).toBeVisible()
  await expect(restoreDialog.getByText('Закрытый период сохранится в истории.')).toBeVisible()
  await restoreDialog.getByRole('button', { name: 'Восстановить' }).click()
  await expect(restoreDialog).toHaveCount(0)
  await expect(
    page.locator('.hk-notice').filter({ hasText: 'Студент снова в группе' }),
  ).toBeVisible()
  const restorePost = api.calls.find(
    (call) => call.method === 'POST' && call.path.endsWith('/restore'),
  )
  expect(restorePost).toBeTruthy()
})

test('teacher transfers a student only to an active own group in the same academic year', async ({
  page,
}) => {
  const api = await seedTeacher(page)
  const config = defaultConfig()
  config.groups.push(group(GROUP_C, 'ЭК-24', 'Экономика 24'))
  config.states[GROUP_C] = [state(STATE_C, YEAR_OLD, '2025/2026', 'CLOSED', 1)]
  registerContext(api, config)
  api.onPattern(
    'GET',
    /^\/teacher\/groups\/[0-9a-f-]+\/academic-years\/[0-9a-f-]+\/students$/,
    (request) => ({
      body: {
        items:
          request.path.includes(`/${GROUP_A}/`) && request.path.includes(`/${STATE_CURRENT}/`)
            ? [membership(MEMBERSHIP_1, ivanov)]
            : [],
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      },
    }),
  )
  api.onPattern(
    'POST',
    /^\/teacher\/groups\/[0-9a-f-]+\/academic-years\/[0-9a-f-]+\/memberships\/[0-9a-f-]+\/transfer$/,
    () => ({
      status: 201,
      body: {
        previousMembership: {
          id: MEMBERSHIP_1,
          groupAcademicYearId: STATE_CURRENT,
          status: 'TRANSFERRED',
          joinedAt: '2026-09-01T08:00:00.000Z',
          leftAt: '2026-12-25T10:00:00.000Z',
        },
        newMembership: {
          id: MEMBERSHIP_3,
          groupAcademicYearId: STATE_B,
          status: 'ACTIVE',
          joinedAt: '2026-12-25T10:00:00.000Z',
          leftAt: null,
        },
      },
    }),
  )
  await page.goto(`/space/teacher/memberships?group=${GROUP_A}&state=${STATE_CURRENT}`)

  await page.getByRole('button', { name: 'Действия — Иванов Иван Петрович' }).click()
  await page.getByRole('menuitem', { name: 'Перевести' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: 'Перевести в другую группу' })).toBeVisible()
  await dialog.getByRole('combobox', { name: 'Куда переводим' }).click()
  await expect(
    page.getByRole('option', { name: /ПИ-24 — Прикладная информатика 24/ }),
  ).toBeVisible()
  await expect(page.getByRole('option', { name: /ЭК-24/ })).toHaveCount(0)
  await expect(page.getByRole('option', { name: /ИВТ-24/ })).toHaveCount(0)
  await page.getByRole('option', { name: /ПИ-24 — Прикладная информатика 24/ }).click()
  await dialog.getByRole('button', { name: 'Перевести' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Открыть новый состав' })).toHaveAttribute(
    'href',
    new RegExp(`group=${GROUP_B}.*state=${STATE_B}`),
  )
  const post = api.calls.find((call) => call.method === 'POST' && call.path.endsWith('/transfer'))
  expect(post?.body).toEqual({ targetGroupId: GROUP_B, targetGroupAcademicYearId: STATE_B })
})

function rolloverContext() {
  const config: ContextConfig = {
    groups: [group(GROUP_A, 'ИВТ-24', 'Информатика 24')],
    states: {
      [GROUP_A]: [
        state(STATE_OLD, YEAR_OLD, '2025/2026', 'CLOSED', 1),
        state(STATE_NEXT, YEAR_NEXT, '2027/2028', 'PLANNED', 2),
      ],
    },
  }
  return config
}

test('rollover preview is blocked until the source academic year is closed', async ({ page }) => {
  const api = await seedTeacher(page)
  registerContext(api, rolloverContext())
  api.on('GET', '/academic-years', () => ({
    body: {
      items: [years[2]!, years[1]!],
      page: 1,
      limit: 100,
      total: 2,
      totalPages: 1,
    },
  }))
  api.onPattern(
    'GET',
    /^\/teacher\/groups\/[0-9a-f-]+\/academic-years\/[0-9a-f-]+\/rollover-preview$/,
    () => ({
      body: {
        source: {
          groupAcademicYearId: STATE_OLD,
          academicYear: '2025/2026',
          academicYearStatus: 'ACTIVE',
          studyYear: 1,
        },
        target: {
          groupAcademicYearId: STATE_NEXT,
          academicYear: '2027/2028',
          academicYearStatus: 'PLANNED',
          studyYear: 2,
        },
        canExecute: false,
        blockingReasons: ['SOURCE_ACADEMIC_YEAR_NOT_CLOSED'],
        summary: {
          totalActiveMemberships: 2,
          eligible: 1,
          alreadyEnrolled: 1,
          inactiveAccounts: 0,
        },
        items: [
          { membershipId: MEMBERSHIP_1, student: ivanov, eligible: true, reason: null },
          {
            membershipId: MEMBERSHIP_2,
            student: petrova,
            eligible: false,
            reason: 'TARGET_MEMBERSHIP_ALREADY_EXISTS',
          },
        ],
      },
    }),
  )
  await page.goto(
    `/space/teacher/memberships?group=${GROUP_A}&state=${STATE_OLD}&panel=rollover&target=${STATE_NEXT}`,
  )
  await expect(
    page.getByRole('heading', { level: 2, name: 'Перевод на следующий год' }),
  ).toBeVisible()
  await expect(page.getByText('Перевод пока недоступен')).toBeVisible()
  await expect(page.getByText('Исходный учебный год ещё не закрыт.')).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /Иванов Иван Петрович/ })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Перевести выбранных' })).toBeDisabled()
  await expect(page.getByText('Уже есть активный период в целевом составе')).toBeVisible()
})

test('rollover confirms selected candidates, refreshes preview on conflict and completes', async ({
  page,
}) => {
  const api = await seedTeacher(page)
  registerContext(api, rolloverContext())
  api.on('GET', '/academic-years', () => ({
    body: {
      items: [years[2]!, years[1]!],
      page: 1,
      limit: 100,
      total: 2,
      totalPages: 1,
    },
  }))
  let previewCalls = 0
  let executeCalls = 0
  api.onPattern(
    'GET',
    /^\/teacher\/groups\/[0-9a-f-]+\/academic-years\/[0-9a-f-]+\/rollover-preview$/,
    () => {
      previewCalls++
      const conflicted = previewCalls > 1
      return {
        body: {
          source: {
            groupAcademicYearId: STATE_OLD,
            academicYear: '2025/2026',
            academicYearStatus: 'CLOSED',
            studyYear: 1,
          },
          target: {
            groupAcademicYearId: STATE_NEXT,
            academicYear: '2027/2028',
            academicYearStatus: 'PLANNED',
            studyYear: 2,
          },
          canExecute: true,
          blockingReasons: [],
          summary: {
            totalActiveMemberships: 3,
            eligible: conflicted ? 1 : 2,
            alreadyEnrolled: conflicted ? 1 : 0,
            inactiveAccounts: 1,
          },
          items: [
            {
              membershipId: MEMBERSHIP_1,
              student: ivanov,
              eligible: !conflicted,
              reason: conflicted ? 'TARGET_MEMBERSHIP_ALREADY_EXISTS' : null,
            },
            { membershipId: MEMBERSHIP_2, student: petrova, eligible: true, reason: null },
            {
              membershipId: MEMBERSHIP_3,
              student: sidorov,
              eligible: false,
              reason: 'STUDENT_ACCOUNT_INACTIVE',
            },
          ],
        },
      }
    },
  )
  api.onPattern(
    'POST',
    /^\/teacher\/groups\/[0-9a-f-]+\/academic-years\/[0-9a-f-]+\/rollover$/,
    (request) => {
      executeCalls++
      if (executeCalls === 1) {
        return {
          status: 409,
          body: {
            statusCode: 409,
            code: 'ROLLOVER_MEMBERSHIP_CONFLICT',
            message: 'Refresh the preview and review selected memberships',
            conflicts: [{ membershipId: MEMBERSHIP_1, reason: 'TARGET_MEMBERSHIP_ALREADY_EXISTS' }],
          },
        }
      }
      const body = request.body as { membershipIds: string[] }
      return {
        status: 201,
        body: {
          sourceGroupAcademicYearId: STATE_OLD,
          targetGroupAcademicYearId: STATE_NEXT,
          transferredCount: body.membershipIds.length,
          completedAt: '2026-12-25T11:30:00.000Z',
          items: body.membershipIds.map((membershipId, index) => ({
            studentId: index === 0 ? ivanov.id : petrova.id,
            previousMembershipId: membershipId,
            newMembershipId: `f0000000-0000-4000-8000-00000000000${index}`,
          })),
        },
      }
    },
  )
  await page.goto(
    `/space/teacher/memberships?group=${GROUP_A}&state=${STATE_OLD}&panel=rollover&target=${STATE_NEXT}`,
  )
  const panel = page.locator('section[aria-labelledby="rollover-title"]')
  await expect(panel.getByText('Студенты (3)')).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Перевести выбранных' })).toBeDisabled()
  await panel.getByRole('button', { name: 'Выбрать доступных' }).click()
  await expect(panel.getByRole('checkbox', { name: /Иванов Иван Петрович/ })).toBeChecked()
  await expect(panel.getByRole('checkbox', { name: /Петрова Мария Сергеевна/ })).toBeChecked()
  await expect(panel.getByRole('checkbox', { name: /Сидоров Сидор/ })).toBeDisabled()
  await expect(panel.getByText('Выбрано: 2.')).toBeVisible()
  await panel.getByRole('checkbox', { name: /Петрова Мария Сергеевна/ }).uncheck()
  await expect(panel.getByText('Выбрано: 1.')).toBeVisible()

  await panel.getByRole('button', { name: 'Перевести выбранных' }).click()
  const firstConfirm = page.getByRole('dialog')
  await expect(
    firstConfirm.getByRole('heading', { name: 'Перевести студентов на следующий год?' }),
  ).toBeVisible()
  await expect(firstConfirm.getByText('Перевести 1 студента')).toBeVisible()
  await expect(firstConfirm.getByText(/Иванов Иван Петрович/)).toBeVisible()
  await expect(firstConfirm.getByText(/Петрова Мария/)).toHaveCount(0)
  await firstConfirm.getByRole('button', { name: 'Перевести' }).click()
  await expect(firstConfirm).toHaveCount(0)
  const conflictNote = page.getByRole('alert').filter({ hasText: 'Проверьте перевод' })
  await expect(conflictNote).toBeVisible()
  await expect(
    conflictNote.getByText('Список изменился, проверьте выбор перед повтором.'),
  ).toBeVisible()
  await expect(
    conflictNote.getByText('Иванов Иван Петрович — Уже есть активный период в целевом составе'),
  ).toBeVisible()
  await expect(panel.getByRole('checkbox', { name: /Иванов Иван Петрович/ })).toBeDisabled()
  await expect(panel.getByRole('checkbox', { name: /Петрова Мария Сергеевна/ })).not.toBeChecked()
  await expect(panel.getByText('Выбрано: 0.')).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Перевести выбранных' })).toBeDisabled()
  await panel.getByRole('checkbox', { name: /Петрова Мария Сергеевна/ }).check()
  expect(previewCalls).toBeGreaterThanOrEqual(2)

  await panel.getByRole('button', { name: 'Перевести выбранных' }).click()
  const secondConfirm = page.getByRole('dialog')
  await expect(secondConfirm.getByText('Перевести 1 студента')).toBeVisible()
  await secondConfirm.getByRole('button', { name: 'Перевести' }).click()
  await expect(secondConfirm).toHaveCount(0)
  await expect(page.getByRole('status').filter({ hasText: 'Перевод выполнен' })).toBeVisible()
  await expect(page.getByText('Переведено студентов: 1.')).toBeVisible()
  await expect(
    page.locator('.hk-notice').filter({ hasText: 'Переведено студентов: 1' }),
  ).toBeVisible()
  const executePosts = api.calls.filter(
    (call) => call.method === 'POST' && call.path.endsWith('/rollover'),
  )
  expect(executePosts).toHaveLength(2)
  expect(executePosts[0]?.body).toEqual({
    targetGroupAcademicYearId: STATE_NEXT,
    membershipIds: [MEMBERSHIP_1],
    confirm: true,
  })
  expect(executePosts[1]?.body).toEqual({
    targetGroupAcademicYearId: STATE_NEXT,
    membershipIds: [MEMBERSHIP_2],
    confirm: true,
  })
})

test('memberships page animates and shows context and roster skeletons while pending', async ({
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
  const api = await seedTeacher(page)
  let releaseGroups!: (reply: Reply) => void
  const groupsPending = new Promise<Reply>((resolve) => {
    releaseGroups = resolve
  })
  let releaseRoster!: (reply: Reply) => void
  const rosterPending = new Promise<Reply>((resolve) => {
    releaseRoster = resolve
  })
  api.on('GET', '/teacher/groups', (request) => {
    if (request.query.status !== 'ACTIVE') {
      return { body: { items: [], page: 1, limit: 100, total: 0, totalPages: 0 } }
    }
    return groupsPending
  })
  api.onPattern('GET', /^\/teacher\/groups\/[0-9a-f-]+\/academic-years$/, () => ({
    body: [state(STATE_CURRENT, YEAR_CURRENT, '2026/2027', 'ACTIVE', 2)],
  }))
  api.on('GET', '/academic-years', () => ({
    body: { items: years, page: 1, limit: 100, total: years.length, totalPages: 1 },
  }))
  api.onPattern(
    'GET',
    /^\/teacher\/groups\/[0-9a-f-]+\/academic-years\/[0-9a-f-]+\/students$/,
    () => rosterPending,
  )

  await page.goto('/space/teacher')
  await expect(page.getByRole('heading', { level: 1, name: 'Преподавание' })).toBeVisible()
  await page.waitForTimeout(300)
  const before = await page.evaluate(
    () => (window as Window & { __pageAnimations?: number }).__pageAnimations ?? 0,
  )
  await page
    .locator('aside')
    .getByRole('link', { name: /Состав групп/ })
    .click()
  await expect(page).toHaveURL(/\/space\/teacher\/memberships/)
  await expect(page.getByRole('heading', { level: 1, name: 'Состав групп' })).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(() => (window as Window & { __pageAnimations?: number }).__pageAnimations ?? 0),
    )
    .toBeGreaterThan(before)
  const contextStatus = page
    .getByRole('status')
    .filter({ hasText: 'Загружаем группы и годовые составы…' })
  await expect(contextStatus).toBeVisible()
  await expect(contextStatus.locator('.hk-loader .hk-leaf')).toHaveCount(7)

  releaseGroups({
    body: {
      items: [group(GROUP_A, 'ИВТ-24', 'Информатика 24')],
      page: 1,
      limit: 100,
      total: 1,
      totalPages: 1,
    },
  })
  const rosterStatus = page.getByRole('status').filter({ hasText: 'Загружаем студентов состава…' })
  await expect(rosterStatus).toBeVisible()
  await expect(rosterStatus.locator('.hk-loader .hk-leaf')).toHaveCount(7)
  const skeleton = page.locator('table.membership-skeleton')
  await expect(skeleton).toBeVisible()
  await expect(skeleton.locator('tbody tr')).toHaveCount(6)
  await expect(page.locator('[aria-hidden="true"] table.membership-skeleton')).toHaveCount(1)

  releaseRoster({
    body: {
      items: [membership(MEMBERSHIP_1, ivanov)],
      page: 1,
      limit: 20,
      total: 1,
      totalPages: 1,
    },
  })
  await expect(page.locator('table.memberships-table tbody tr')).toHaveCount(1)
  await expect(rosterStatus).toHaveCount(0)
  await expect(skeleton).toHaveCount(0)
})

test('a group link resolves the requested roster on later pages and never substitutes another year', async ({
  page,
}) => {
  const api = await seedTeacher(page)
  const config = defaultConfig()
  registerContext(api, config)
  api.on('GET', '/teacher/groups', ({ query }) => ({
    body:
      query.status === 'ACTIVE'
        ? {
            items: [config.groups[Number(query.page) - 1]],
            page: Number(query.page),
            limit: 100,
            total: 101,
            totalPages: 2,
          }
        : { items: [], page: 1, limit: 100, total: 0, totalPages: 0 },
  }))
  api.on('GET', `/teacher/groups/${GROUP_B}/academic-years/${STATE_B}/students`, () => ({
    body: {
      items: [membership(MEMBERSHIP_1, ivanov)],
      page: 1,
      limit: 20,
      total: 1,
      totalPages: 1,
    },
  }))
  await page.goto(`/space/teacher/memberships?group=${GROUP_B}&state=${STATE_B}`)
  await expect(page.getByText('Иванов Иван Петрович')).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Группа' })).toContainText('ПИ-24')
  await expect(page.getByRole('button', { name: 'Вперёд' })).toHaveCount(0)
  await page.goto(`/space/teacher/memberships?group=${GROUP_B}&state=${STATE_CURRENT}`)
  await expect(page.getByText('Состав недоступен')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Зачислить студента' })).toHaveCount(0)
  expect(api.calls.filter((c) => c.path.endsWith('/students'))).toHaveLength(1)
})

test('rollover enforces the batch limit before confirmation', async ({ page }) => {
  const api = await seedTeacher(page)
  registerContext(api, rolloverContext())
  api.on('GET', '/academic-years', () => ({
    body: { items: [years[2], years[1]], page: 1, limit: 100, total: 2, totalPages: 1 },
  }))
  const items = Array.from({ length: 501 }, (_, i) => ({
    membershipId: `cccccccc-cccc-4ccc-8ccc-${String(i).padStart(12, '0')}`,
    eligible: true,
    student: { ...ivanov, lastName: 'Пример ' + i },
    reason: null,
  }))
  api.on('GET', `/teacher/groups/${GROUP_A}/academic-years/${STATE_OLD}/rollover-preview`, () => ({
    body: {
      source: { academicYear: '2025/2026', studyYear: 1 },
      target: { academicYear: '2027/2028', studyYear: 2 },
      canExecute: true,
      blockingReasons: [],
      summary: {
        totalActiveMemberships: 501,
        eligible: 501,
        inactiveAccounts: 0,
        alreadyEnrolled: 0,
      },
      items,
    },
  }))
  await page.goto(
    `/space/teacher/memberships?group=${GROUP_A}&state=${STATE_OLD}&panel=rollover&target=${STATE_NEXT}`,
  )
  await page.getByRole('button', { name: 'Выбрать первые 500' }).click()
  await expect(page.getByText('Выбрано: 500.')).toBeVisible()
  const boxes = page.getByRole('main').getByRole('checkbox')
  await expect(boxes.last()).toBeDisabled()
  await boxes.first().uncheck()
  await expect(boxes.last()).toBeEnabled()
  await page.getByRole('button', { name: 'Снять выбор' }).click()
  await expect(page.getByText('Выбрано: 0.')).toBeVisible()
})
