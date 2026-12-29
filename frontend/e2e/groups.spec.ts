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

const GROUP_ID = '11111111-1111-4111-8111-111111111111'
const SECOND_GROUP_ID = '22222222-2222-4222-8222-222222222222'
const YEAR_ACTIVE_ID = '33333333-3333-4333-8333-333333333333'
const YEAR_NEXT_ID = '44444444-4444-4444-8444-444444444444'
const YEAR_CLOSED_ID = '55555555-5555-4555-8555-555555555555'
const STATE_ACTIVE_ID = '66666666-6666-4666-8666-666666666666'
const STATE_NEXT_ID = '77777777-7777-4777-8777-777777777777'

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
  year(YEAR_ACTIVE_ID, '2026/2027', 'ACTIVE', '2026-09-01', '2027-06-30'),
  year(YEAR_NEXT_ID, '2027/2028', 'PLANNED', '2027-09-01', '2028-06-30'),
  year(YEAR_CLOSED_ID, '2025/2026', 'CLOSED', '2025-09-01', '2026-06-30'),
]

function stateView(overrides: Record<string, unknown> = {}) {
  return {
    id: STATE_ACTIVE_ID,
    academicYearId: YEAR_ACTIVE_ID,
    studyYear: 2,
    status: 'ACTIVE',
    academicYear: { id: YEAR_ACTIVE_ID, name: '2026/2027', status: 'ACTIVE' },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function groupView(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: GROUP_ID,
    code: 'ИВТ-24',
    name: 'Информатика 24',
    admissionYear: 2024,
    description: 'Основная группа направления',
    status: 'ACTIVE',
    currentAcademicYear: stateView(),
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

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

function registerYears(api: Awaited<ReturnType<typeof mockApi>>) {
  api.on('GET', '/academic-years', (request) => {
    const pageNumber = Number(request.query.page ?? '1')
    return {
      body: { items: years, page: pageNumber, limit: 100, total: years.length, totalPages: 1 },
    }
  })
}

test('group directory supports search, status, year, course, pagination and deep links', async ({
  page,
}) => {
  const api = await seedTeacher(page)
  registerYears(api)
  const secondGroup = groupView({
    id: SECOND_GROUP_ID,
    code: 'ПИ-23',
    name: 'Прикладная информатика 23',
    admissionYear: 2023,
    currentAcademicYear: null,
  })
  api.on('GET', '/teacher/groups', (request) => {
    if (request.query.page === '2') {
      return {
        body: { items: [secondGroup], page: 2, limit: 20, total: 25, totalPages: 2 },
      }
    }
    if (request.query.search === 'ПИ') {
      return { body: { items: [secondGroup], page: 1, limit: 20, total: 1, totalPages: 1 } }
    }
    if (request.query.status === 'ARCHIVED') {
      return {
        body: {
          items: [groupView({ status: 'ARCHIVED', currentAcademicYear: null })],
          page: 1,
          limit: 20,
          total: 1,
          totalPages: 1,
        },
      }
    }
    return {
      body: {
        items: [groupView(), secondGroup],
        page: 1,
        limit: 20,
        total: 25,
        totalPages: 2,
      },
    }
  })
  await page.goto('/space/teacher/groups')

  await expect(page.getByRole('heading', { level: 1, name: 'Группы' })).toBeVisible()
  await expect(page.locator('aside nav').getByRole('link', { name: /Группы/ })).not.toContainText(
    'Скоро',
  )
  await expect(page.locator('table tbody tr')).toHaveCount(2)
  await expect(page.getByText('Информатика 24')).toBeVisible()
  await expect(page.getByText('2 курс · 2026/2027')).toBeVisible()
  await expect(page.getByText('Страница 1 из 2 · всего 25')).toBeVisible()
  expect(api.calls.filter((call) => call.path === '/teacher/groups').at(-1)?.query).toMatchObject({
    page: '1',
    limit: '20',
    status: 'ACTIVE',
  })

  await page.getByRole('searchbox', { name: 'Поиск' }).fill('ПИ')
  await page.getByRole('searchbox', { name: 'Поиск' }).press('Enter')
  await expect(page).toHaveURL(/search=/)
  await expect(page.locator('table tbody tr')).toHaveCount(1)
  await expect(page.getByText('Прикладная информатика 23')).toBeVisible()
  expect(api.calls.filter((call) => call.path === '/teacher/groups').at(-1)?.query.search).toBe(
    'ПИ',
  )

  await page.getByRole('combobox', { name: 'Статус группы' }).click()
  await page.getByRole('option', { name: 'Архивная' }).click()
  await expect(page).toHaveURL(/status=ARCHIVED/)
  expect(api.calls.filter((call) => call.path === '/teacher/groups').at(-1)?.query.status).toBe(
    'ARCHIVED',
  )
  await expect(page.locator('table tbody tr')).toHaveCount(1)

  const toggle = page.getByRole('button', { name: 'Фильтры' })
  const panel = page.locator('#extra-filters')
  await expect(panel).toBeHidden()
  await toggle.click()
  await expect(panel).toBeVisible()
  await toggle.click()
  await expect(panel).toHaveAttribute('inert', '')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await page.getByRole('combobox', { name: 'Учебный год' }).click()
  await page.getByRole('option', { name: '2026/2027' }).click()
  await expect(page).toHaveURL(new RegExp(`academicYearId=${YEAR_ACTIVE_ID}`))
  expect(
    api.calls.filter((call) => call.path === '/teacher/groups').at(-1)?.query.academicYearId,
  ).toBe(YEAR_ACTIVE_ID)

  await page.getByRole('textbox', { name: 'Курс' }).fill('2')
  await expect(page).toHaveURL(/studyYear=2/)
  await expect
    .poll(() => api.calls.filter((call) => call.path === '/teacher/groups').at(-1)?.query.studyYear)
    .toBe('2')

  await page.getByRole('button', { name: 'Сбросить' }).click()
  await expect(page).toHaveURL(/\/space\/teacher\/groups$/)
  await expect(page.getByRole('textbox', { name: 'Курс' })).toHaveValue('')
  const resetRequest = api.calls.filter((call) => call.path === '/teacher/groups').at(-1)
  expect(resetRequest?.query).toMatchObject({ page: '1', status: 'ACTIVE' })
  expect(resetRequest?.query.search).toBeUndefined()

  await page.getByRole('button', { name: 'Вперёд' }).click()
  await expect(page).toHaveURL(/page=2/)
  await expect(page.getByText('Прикладная информатика 23')).toBeVisible()

  await page.goto(
    `/space/teacher/groups?search=ПИ&status=ARCHIVED&academicYearId=${YEAR_ACTIVE_ID}&studyYear=2&page=2`,
  )
  await expect(page.getByRole('searchbox', { name: 'Поиск' })).toHaveValue('ПИ')
  await expect(page.getByRole('textbox', { name: 'Курс' })).toHaveValue('2')
  await expect
    .poll(() => api.calls.filter((call) => call.path === '/teacher/groups').at(-1)?.query.studyYear)
    .toBe('2')
  expect(api.calls.filter((call) => call.path === '/teacher/groups').at(-1)?.query).toMatchObject({
    search: 'ПИ',
    status: 'ARCHIVED',
    academicYearId: YEAR_ACTIVE_ID,
    studyYear: '2',
    page: '2',
  })
})

test('teacher creates a group together with its first annual state', async ({ page }) => {
  const api = await seedTeacher(page)
  registerYears(api)
  const groups: ReturnType<typeof groupView>[] = []
  api.on('GET', '/teacher/groups', () => ({
    body: {
      items: groups,
      page: 1,
      limit: 20,
      total: groups.length,
      totalPages: groups.length ? 1 : 0,
    },
  }))
  api.on('POST', '/teacher/groups', (request) => {
    const body = request.body as Record<string, unknown>
    const created = groupView({
      id: '88888888-8888-4888-8888-888888888888',
      code: String(body.code).toUpperCase(),
      name: body.name,
      description: body.description,
      admissionYear: body.admissionYear,
      currentAcademicYear: stateView({ studyYear: body.studyYear }),
    })
    groups.push(created)
    return { status: 201, body: { ...created, initialAcademicYear: created.currentAcademicYear } }
  })
  await page.goto('/space/teacher/groups')

  await expect(page.getByText('Группы не найдены')).toBeVisible()
  await page.getByRole('button', { name: 'Добавить группу' }).click()
  const form = page.getByRole('dialog')
  await expect(form.getByRole('heading', { name: 'Новая группа' })).toBeVisible()
  const code = await form.getByRole('textbox', { name: 'Код' }).boundingBox()
  const name = await form.getByRole('textbox', { name: 'Название' }).boundingBox()
  expect(name?.height).toBe(code?.height)
  expect(name?.y).toBe(code?.y)
  await form.getByRole('button', { name: 'Создать' }).click()
  await expect(form.getByText('Введите код группы')).toBeVisible()
  await expect(form.getByText('Введите название группы')).toBeVisible()
  await expect(form.getByText('Укажите год целым числом')).toBeVisible()
  await expect(form.getByText('Выберите учебный год')).toBeVisible()

  await form.getByRole('textbox', { name: 'Код' }).fill('ивт-24-1')
  await form.getByRole('textbox', { name: 'Название' }).fill('Информатика 24-1')
  await form.getByRole('textbox', { name: 'Описание' }).fill('Первая группа')
  await form.getByRole('textbox', { name: 'Год поступления' }).fill('2024')

  await form.getByRole('combobox', { name: 'Учебный год первого состава' }).click()
  await expect(page.getByRole('option', { name: /2025\/2026/ })).toHaveCount(0)
  await expect(page.getByRole('option', { name: /2026\/2027/ })).toBeVisible()
  await expect(page.getByRole('option', { name: /2027\/2028/ })).toBeVisible()
  await page.getByRole('option', { name: /2026\/2027/ }).click()
  await form.getByRole('textbox', { name: 'Курс' }).fill('1')
  await form.getByRole('button', { name: 'Создать' }).click()

  await expect(form).toHaveCount(0)
  await expect(page.locator('.hk-notice').filter({ hasText: 'Группа создана' })).toBeVisible()
  await expect(page.getByText('Информатика 24-1')).toBeVisible()
  const post = api.calls.find((call) => call.method === 'POST' && call.path === '/teacher/groups')
  expect(post?.body).toMatchObject({
    code: 'ивт-24-1',
    name: 'Информатика 24-1',
    description: 'Первая группа',
    admissionYear: 2024,
    academicYearId: YEAR_ACTIVE_ID,
    studyYear: 1,
  })
})

test('group details support editing and archived groups stay read-only', async ({ page }) => {
  const api = await seedTeacher(page)
  registerYears(api)
  let current = groupView()
  api.on('GET', '/teacher/groups', () => ({
    body: { items: [current], page: 1, limit: 20, total: 1, totalPages: 1 },
  }))
  api.on('GET', `/teacher/groups/${GROUP_ID}`, () => ({ body: current }))
  api.on('GET', `/teacher/groups/${GROUP_ID}/academic-years`, () => ({
    body: [
      stateView(),
      stateView({
        id: STATE_NEXT_ID,
        academicYearId: YEAR_CLOSED_ID,
        status: 'ACTIVE',
        studyYear: 1,
        academicYear: { id: YEAR_CLOSED_ID, name: '2025/2026', status: 'CLOSED' },
      }),
    ],
  }))
  api.on('PATCH', `/teacher/groups/${GROUP_ID}`, (request) => {
    current = { ...current, ...(request.body as Record<string, unknown>) }
    return { body: current }
  })
  api.on('PATCH', `/teacher/groups/${GROUP_ID}/archive`, () => {
    current = { ...current, status: 'ARCHIVED', currentAcademicYear: null }
    return { body: current }
  })
  await page.goto('/space/teacher/groups')

  await page.getByRole('button', { name: 'Информатика 24', exact: true }).click()
  const detail = page.getByRole('dialog')
  await expect(detail.getByRole('heading', { name: 'Группа' })).toBeVisible()
  await expect(detail.getByText('ИВТ-24', { exact: true }).first()).toBeVisible()
  await expect(detail.getByText('Основная группа направления')).toBeVisible()
  await expect(detail.getByRole('heading', { name: 'Учебные годы' })).toBeVisible()
  await expect(detail.getByText('2026/2027')).toBeVisible()
  await expect(detail.getByText('2025/2026')).toBeVisible()
  await expect(detail.getByRole('button', { name: 'Изменить курс' })).toHaveCount(1)
  await expect(detail.getByRole('link', { name: 'Открыть состав' }).first()).toHaveAttribute(
    'href',
    new RegExp(`group=${GROUP_ID}.*state=${STATE_ACTIVE_ID}`),
  )
  await expect(detail.getByRole('button', { name: 'Другие действия с группой' })).toBeVisible()

  await detail.getByRole('button', { name: 'Редактировать' }).click()
  const form = page.getByRole('dialog')
  await expect(form.getByRole('heading', { name: 'Редактировать группу' })).toBeVisible()
  await expect(form.getByRole('textbox', { name: 'Код' })).toHaveValue('ИВТ-24')
  await expect(form.getByRole('textbox', { name: 'Название' })).toHaveValue('Информатика 24')
  await expect(form.getByRole('combobox', { name: 'Учебный год первого состава' })).toHaveCount(0)
  await form.getByRole('textbox', { name: 'Название' }).fill('Информатика 24 обновлённая')
  await form.getByRole('button', { name: 'Сохранить' }).click()
  await expect(form.getByRole('heading', { name: 'Редактировать группу' })).toHaveCount(0)
  const detailAgain = page.getByRole('dialog')
  await expect(detailAgain.getByRole('heading', { name: 'Группа' })).toBeVisible()
  await expect(detailAgain.getByText('Информатика 24 обновлённая')).toBeVisible()
  await expect(page.locator('.hk-notice').filter({ hasText: 'Изменения сохранены' })).toBeVisible()
  const patch = api.calls.find(
    (call) => call.method === 'PATCH' && call.path === `/teacher/groups/${GROUP_ID}`,
  )
  expect(patch?.body).toMatchObject({
    code: 'ИВТ-24',
    name: 'Информатика 24 обновлённая',
    admissionYear: 2024,
  })

  await detailAgain.getByRole('button', { name: 'Закрыть', exact: true }).click()
  await expect(detailAgain).toHaveCount(0)
  await page.getByRole('button', { name: 'Действия — Информатика 24 обновлённая' }).click()
  await page.getByRole('menuitem', { name: 'Архивировать' }).click()
  const confirm = page.getByRole('dialog')
  await expect(confirm.getByRole('heading', { name: 'Архивировать группу?' })).toBeVisible()
  await expect(confirm.getByText('Восстановить группу нельзя.')).toBeVisible()
  await confirm.getByRole('button', { name: 'Архивировать' }).click()
  await expect(confirm).toHaveCount(0)
  await expect(page.locator('.hk-notice').filter({ hasText: 'Группа архивирована' })).toBeVisible()
  await expect(page.getByText('Архивная', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Действия — Информатика 24 обновлённая' }).click()
  await expect(page.getByRole('menuitem', { name: 'Редактировать' })).toHaveAttribute(
    'data-disabled',
    '',
  )
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Информатика 24 обновлённая', exact: true }).click()
  const archivedDetail = page.getByRole('dialog')
  await expect(
    archivedDetail.getByText(
      'Группа архивная: история и годовые составы доступны только для чтения.',
    ),
  ).toBeVisible()
  await expect(archivedDetail.getByRole('button', { name: 'Редактировать' })).toHaveCount(0)
  await expect(archivedDetail.getByRole('button', { name: 'Архивировать' })).toHaveCount(0)
})

test('teacher adds, edits and archives annual states with conflict feedback', async ({ page }) => {
  const api = await seedTeacher(page)
  registerYears(api)
  const current = groupView()
  let states = [stateView()]
  let updateAttempts = 0
  let archiveAttempts = 0
  api.on('GET', '/teacher/groups', () => ({
    body: { items: [current], page: 1, limit: 20, total: 1, totalPages: 1 },
  }))
  api.on('GET', `/teacher/groups/${GROUP_ID}`, () => ({ body: current }))
  api.on('GET', `/teacher/groups/${GROUP_ID}/academic-years`, () => ({ body: states }))
  api.on('POST', `/teacher/groups/${GROUP_ID}/academic-years`, (request) => {
    const body = request.body as { academicYearId: string; studyYear: number }
    const created = stateView({
      id: STATE_NEXT_ID,
      academicYearId: body.academicYearId,
      studyYear: body.studyYear,
      academicYear: { id: YEAR_NEXT_ID, name: '2027/2028', status: 'PLANNED' },
    })
    states = [...states, created]
    return { status: 201, body: created }
  })
  api.on('PATCH', `/teacher/groups/${GROUP_ID}/academic-years/${STATE_NEXT_ID}`, (request) => {
    updateAttempts++
    const { studyYear } = request.body as { studyYear: number }
    if (updateAttempts > 1) {
      return {
        status: 409,
        body: {
          statusCode: 409,
          code: 'GROUP_ACADEMIC_YEAR_HAS_MEMBERSHIPS',
          message: 'Conflict',
        },
      }
    }
    states = states.map((state) => (state.id === STATE_NEXT_ID ? { ...state, studyYear } : state))
    return { body: states.find((state) => state.id === STATE_NEXT_ID) }
  })
  api.on('PATCH', `/teacher/groups/${GROUP_ID}/academic-years/${STATE_NEXT_ID}/archive`, () => {
    archiveAttempts++
    if (archiveAttempts === 1) {
      return {
        status: 409,
        body: {
          statusCode: 409,
          code: 'GROUP_ACADEMIC_YEAR_HAS_OPEN_MEMBERSHIPS',
          message: 'Conflict',
        },
      }
    }
    states = states.map((state) =>
      state.id === STATE_NEXT_ID ? { ...state, status: 'ARCHIVED' } : state,
    )
    return { body: states.find((state) => state.id === STATE_NEXT_ID) }
  })
  await page.goto('/space/teacher/groups')

  await page.getByRole('button', { name: 'Информатика 24', exact: true }).click()
  const detail = page.getByRole('dialog')
  await expect(detail.getByRole('heading', { name: 'Учебные годы' })).toBeVisible()
  await detail.getByRole('button', { name: 'Добавить годовой состав' }).click()
  const form = page.getByRole('dialog')
  await expect(form.getByRole('heading', { name: 'Добавить годовой состав' })).toBeVisible()
  await form.getByRole('combobox', { name: 'Учебный год' }).click()
  await expect(page.getByRole('option', { name: /2026\/2027/ })).toHaveCount(0)
  await expect(page.getByRole('option', { name: /2025\/2026/ })).toHaveCount(0)
  await page.getByRole('option', { name: /2027\/2028/ }).click()
  await form.getByRole('textbox', { name: 'Курс' }).fill('3')
  await form.getByRole('button', { name: 'Добавить' }).click()
  await expect(form.getByRole('heading', { name: 'Добавить годовой состав' })).toHaveCount(0)
  await expect(
    page.locator('.hk-notice').filter({ hasText: 'Годовой состав добавлен' }),
  ).toBeVisible()
  const reopened = page.getByRole('dialog')
  await expect(reopened.getByRole('heading', { name: 'Группа' })).toBeVisible()
  await expect(reopened.getByText('2027/2028')).toBeVisible()
  await expect(reopened.getByText('3 курс')).toBeVisible()
  const postState = api.calls.find(
    (call) => call.method === 'POST' && call.path === `/teacher/groups/${GROUP_ID}/academic-years`,
  )
  expect(postState?.body).toEqual({ academicYearId: YEAR_NEXT_ID, studyYear: 3 })

  const nextCard = reopened.locator('li', { hasText: '2027/2028' })
  await nextCard.getByRole('button', { name: 'Изменить курс' }).click()
  const editForm = page.getByRole('dialog')
  await expect(editForm.getByRole('heading', { name: 'Изменить курс' })).toBeVisible()
  await editForm.getByRole('textbox', { name: 'Курс' }).fill('4')
  await editForm.getByRole('button', { name: 'Сохранить' }).click()
  await expect(editForm.getByRole('heading', { name: 'Изменить курс' })).toHaveCount(0)
  const reopenedAfterEdit = page.getByRole('dialog')
  await expect(reopenedAfterEdit.getByRole('heading', { name: 'Группа' })).toBeVisible()
  await expect(reopenedAfterEdit.getByText('4 курс')).toBeVisible()
  await expect(page.locator('.hk-notice').filter({ hasText: 'Курс изменён' })).toBeVisible()

  const editCard = reopenedAfterEdit.locator('li', { hasText: '2027/2028' })
  await editCard.getByRole('button', { name: 'Изменить курс' }).click()
  const conflictForm = page.getByRole('dialog')
  await conflictForm.getByRole('textbox', { name: 'Курс' }).fill('5')
  await conflictForm.getByRole('button', { name: 'Сохранить' }).click()
  await expect(
    conflictForm.getByText(
      'Курс нельзя изменить: в этом годовом составе уже есть записи студентов.',
    ),
  ).toBeVisible()
  await conflictForm.getByRole('button', { name: 'Отмена' }).click()
  await expect(conflictForm).toHaveCount(0)

  await page.getByRole('button', { name: 'Информатика 24', exact: true }).click()
  const reopenedForArchive = page.getByRole('dialog')
  await expect(reopenedForArchive.getByRole('heading', { name: 'Группа' })).toBeVisible()
  const archiveCard = reopenedForArchive.locator('li', { hasText: '2027/2028' })
  await archiveCard.getByRole('button', { name: /Действия для состава/ }).click()
  await page.getByRole('menuitem', { name: 'Архивировать состав 2027/2028' }).click()
  const confirm = page.getByRole('dialog')
  await expect(confirm.getByRole('heading', { name: 'Архивировать годовой состав?' })).toBeVisible()
  await confirm.getByRole('button', { name: 'Архивировать' }).click()
  await expect(
    confirm.getByText(
      'Годовой состав нельзя архивировать: сначала закройте или переведите студентов с открытыми периодами.',
    ),
  ).toBeVisible()
  await confirm.getByRole('button', { name: 'Архивировать' }).click()
  await expect(confirm.getByRole('heading', { name: 'Архивировать годовой состав?' })).toHaveCount(
    0,
  )
  await expect(
    page.locator('.hk-notice').filter({ hasText: 'Годовой состав архивирован' }),
  ).toBeVisible()
  const finalDetail = page.getByRole('dialog')
  await expect(finalDetail.getByRole('heading', { name: 'Группа' })).toBeVisible()
  const archivedCard = finalDetail.locator('li', { hasText: '2027/2028' })
  await expect(archivedCard.getByText('Состав архивный')).toBeVisible()
  await expect(archivedCard.getByRole('button', { name: 'Изменить курс' })).toHaveCount(0)
  await expect(archivedCard.getByRole('button', { name: 'Архивировать' })).toHaveCount(0)
})

test('groups page animates immediately and shows a list skeleton with the logo loader', async ({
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
  registerYears(api)
  let release!: (reply: Reply) => void
  const pending = new Promise<Reply>((resolve) => {
    release = resolve
  })
  api.on('GET', '/teacher/groups', () => pending)
  await page.goto('/space/teacher')
  await expect(page.getByRole('heading', { level: 1, name: 'Преподавание' })).toBeVisible()
  await page.waitForTimeout(300)
  const before = await page.evaluate(
    () => (window as Window & { __pageAnimations?: number }).__pageAnimations ?? 0,
  )
  await page
    .locator('aside')
    .getByRole('link', { name: /Группы/ })
    .click()
  await expect(page).toHaveURL(/\/space\/teacher\/groups$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Группы' })).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(() => (window as Window & { __pageAnimations?: number }).__pageAnimations ?? 0),
    )
    .toBeGreaterThan(before)

  const status = page.getByRole('status').filter({ hasText: 'Загружаем группы…' })
  await expect(status).toBeVisible()
  await expect(status.locator('.hk-loader .hk-leaf')).toHaveCount(7)
  const skeleton = page.locator('table.group-skeleton')
  await expect(skeleton).toBeVisible()
  await expect(skeleton.locator('tbody tr')).toHaveCount(6)
  await expect(page.locator('[aria-hidden="true"] table.group-skeleton')).toHaveCount(1)

  release({ body: { items: [groupView()], page: 1, limit: 20, total: 1, totalPages: 1 } })
  await expect(page.locator('table.groups-table tbody tr')).toHaveCount(1)
  await expect(status).toHaveCount(0)
  await expect(skeleton).toHaveCount(0)
})

test('a fast response keeps the loading region steady through the handoff to the table', async ({
  page,
}) => {
  const api = await seedTeacher(page)
  registerYears(api)
  api.on('GET', '/teacher/groups', () => ({
    body: { items: [groupView()], page: 1, limit: 20, total: 1, totalPages: 1 },
  }))
  await page.goto('/space/teacher')
  await expect(page.getByRole('heading', { name: 'Преподавание', level: 1 })).toBeVisible()
  const handoff = page.evaluate(
    () =>
      new Promise<{ elapsed: number; shift: number; before: number[]; after: number[] }>(
        (resolve) => {
          let start: number | undefined
          let top = 0
          let before: number[] = []
          const columns = (table: HTMLElement) =>
            [...table.querySelectorAll('thead th')].map((th) =>
              Math.round(th.getBoundingClientRect().left),
            )
          const observer = new MutationObserver(() => {
            const skeleton = document.querySelector<HTMLElement>('table.group-skeleton')
            if (skeleton && start === undefined) {
              start = performance.now()
              before = columns(skeleton)
              top =
                skeleton.getBoundingClientRect().top -
                document.querySelector('main h1')!.getBoundingClientRect().top
            }
            const table = document.querySelector<HTMLElement>('table.groups-table')
            if (!table) return
            observer.disconnect()
            const current =
              table.getBoundingClientRect().top -
              document.querySelector('main h1')!.getBoundingClientRect().top
            resolve({
              elapsed: start === undefined ? 0 : performance.now() - start,
              shift: Math.abs(top - current),
              before,
              after: columns(table),
            })
          })
          observer.observe(document.querySelector('main')!, { subtree: true, childList: true })
        },
      ),
  )
  await page.locator('aside').getByRole('link', { name: 'Группы' }).click()
  const result = await handoff
  expect(result.elapsed).toBeGreaterThanOrEqual(350)
  expect(result.shift).toBeLessThan(2)
  expect(result.after).toEqual(result.before)
  await expect(page.getByRole('button', { name: 'Информатика 24', exact: true })).toBeVisible()
})
