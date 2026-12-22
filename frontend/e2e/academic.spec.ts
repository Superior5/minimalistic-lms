import { expect, test, type Locator, type Page } from '@playwright/test'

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

const YEAR_PLANNED_ID = 'a1111111-1111-4111-8111-111111111111'
const YEAR_ACTIVE_ID = 'b1111111-1111-4111-8111-111111111111'
const YEAR_CLOSED_ID = 'c1111111-1111-4111-8111-111111111111'
const NEW_YEAR_ID = 'a2222222-2222-4222-8222-222222222222'
const TERM_CURRENT_ID = 'd1111111-1111-4111-8111-111111111111'
const TERM_SPRING_ID = 'e1111111-1111-4111-8111-111111111111'
const NEW_TERM_ID = 'e2222222-2222-4222-8222-222222222222'

type YearStatus = 'PLANNED' | 'ACTIVE' | 'CLOSED'

function year(overrides: Record<string, unknown> = {}) {
  return {
    id: YEAR_ACTIVE_ID,
    name: '2026/2027',
    startDate: '2026-09-01',
    endDate: '2027-06-30',
    status: 'ACTIVE' as YearStatus,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

const plannedYear = () =>
  year({
    id: YEAR_PLANNED_ID,
    name: '2027/2028',
    startDate: '2027-09-01',
    endDate: '2028-06-30',
    status: 'PLANNED',
  })
const activeYear = () => year()
const closedYear = () =>
  year({
    id: YEAR_CLOSED_ID,
    name: '2025/2026',
    startDate: '2025-09-01',
    endDate: '2026-06-30',
    status: 'CLOSED',
  })

function term(overrides: Record<string, unknown> = {}) {
  return {
    id: TERM_CURRENT_ID,
    academicYearId: YEAR_ACTIVE_ID,
    number: 1,
    name: 'Осенний семестр',
    startDate: '2026-09-01',
    endDate: '2027-01-31',
    isCurrent: true,
    closedAt: null as string | null,
    closedById: null as string | null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

const currentTerm = () => term()
const springTerm = () =>
  term({
    id: TERM_SPRING_ID,
    number: 2,
    name: 'Весенний семестр',
    startDate: '2027-02-01',
    endDate: '2027-06-30',
    isCurrent: false,
  })

interface CalendarState {
  years: ReturnType<typeof year>[]
  terms: Record<string, ReturnType<typeof term>[]>
}

function defaultState(): CalendarState {
  return {
    years: [plannedYear(), activeYear(), closedYear()],
    terms: {
      [YEAR_ACTIVE_ID]: [currentTerm(), springTerm()],
      [YEAR_PLANNED_ID]: [],
      [YEAR_CLOSED_ID]: [],
    },
  }
}

function registerCalendar(api: Awaited<ReturnType<typeof mockApi>>, state: CalendarState) {
  api.on('GET', '/academic-years', (request) => {
    const pageNumber = Number(request.query.page ?? '1')
    const status = request.query.status
    let items = [...state.years].sort((left, right) =>
      right.startDate.localeCompare(left.startDate),
    )
    if (status) items = items.filter((item) => item.status === status)
    const limit = 10
    const totalPages = Math.ceil(items.length / limit)
    return {
      body: {
        items: items.slice((pageNumber - 1) * limit, pageNumber * limit),
        page: pageNumber,
        limit,
        total: items.length,
        totalPages,
      },
    }
  })
  api.on('GET', '/academic-years/active', () => {
    const active = state.years.find((item) => item.status === 'ACTIVE')
    if (!active)
      return {
        status: 404,
        body: { statusCode: 404, code: 'ACADEMIC_YEAR_NOT_FOUND', message: 'Not found' },
      }
    return { body: active }
  })
  api.onPattern('GET', /^\/academic-years\/[0-9a-f-]+\/terms$/, (request) => {
    const yearId = request.path.split('/')[2]!
    if (!state.years.some((item) => item.id === yearId))
      return {
        status: 404,
        body: { statusCode: 404, code: 'ACADEMIC_YEAR_NOT_FOUND', message: 'Not found' },
      }
    return { body: state.terms[yearId] ?? [] }
  })
  api.onPattern('GET', /^\/academic-years\/[0-9a-f-]+$/, (request) => {
    const id = request.path.split('/')[2]!
    const found = state.years.find((item) => item.id === id)
    if (!found)
      return {
        status: 404,
        body: { statusCode: 404, code: 'ACADEMIC_YEAR_NOT_FOUND', message: 'Not found' },
      }
    return { body: found }
  })
}

function findTerm(state: CalendarState, id: string) {
  for (const terms of Object.values(state.terms)) {
    const found = terms.find((item) => item.id === id)
    if (found) return found
  }
  return undefined
}

const russianMonths = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
]

async function pickDate(page: Page, trigger: Locator, isoDate: string) {
  await trigger.click()
  const calendar = page.locator('.hk-datepicker')
  await expect(calendar).toBeVisible()
  const [targetYear, targetMonth] = isoDate.split('-').map(Number) as [number, number]
  for (let step = 0; step < 120; step++) {
    const heading = (await calendar.locator('.date-heading').innerText()).trim()
    const match = /^(\S+)\s+(\d{4})$/.exec(heading)
    const currentMonth = match ? russianMonths.indexOf(match[1]!) + 1 : 0
    const currentYear = match ? Number(match[2]) : 0
    if (currentYear === targetYear && currentMonth === targetMonth) break
    const forward =
      currentYear < targetYear || (currentYear === targetYear && currentMonth < targetMonth)
    await calendar
      .getByRole('button', { name: forward ? 'Следующий месяц' : 'Предыдущий месяц' })
      .click()
  }
  await calendar.locator(`[data-value="${isoDate}"]`).click()
  await expect(calendar).toHaveCount(0)
}

async function seedSession(page: Page, api: Awaited<ReturnType<typeof mockApi>>, roles: string[]) {
  api.on('GET', '/auth/me', () => ({ body: identity(roles) }))
  await page.goto('/')
  await page.evaluate(
    ([key, token]) => window.localStorage.setItem(key!, token!),
    [TOKEN_KEY, 'calendar-token'],
  )
}

test('admin calendar shows active year, filters, pagination and deep links', async ({ page }) => {
  const api = await mockApi(page)
  const state = defaultState()
  registerCalendar(api, state)
  api.on('GET', '/academic-years', (request) => {
    if (request.query.page === '2') {
      return {
        body: { items: [closedYear()], page: 2, limit: 10, total: 12, totalPages: 2 },
      }
    }
    if (request.query.status === 'PLANNED') {
      return {
        body: { items: [plannedYear()], page: 1, limit: 10, total: 1, totalPages: 1 },
      }
    }
    if (request.query.status === 'CLOSED') {
      return {
        body: { items: [closedYear()], page: 1, limit: 10, total: 1, totalPages: 1 },
      }
    }
    return {
      body: {
        items: [plannedYear(), activeYear(), closedYear()],
        page: 1,
        limit: 10,
        total: 12,
        totalPages: 2,
      },
    }
  })
  await seedSession(page, api, ['ADMIN'])
  await page.goto('/space/admin/academic')

  await expect(page.getByRole('heading', { level: 1, name: 'Календарь' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Администрирование' })).toBeVisible()
  await expect(page.getByText('Активный учебный год', { exact: true })).toBeVisible()
  await expect(page.locator('#year-detail-title')).toHaveText('2026/2027')
  await expect(page.getByText('Текущий семестр', { exact: true })).toBeVisible()
  await expect(page.getByText('Страница 1 из 2 · всего 12')).toBeVisible()
  await expect(
    page.locator('aside nav').getByRole('link', { name: /Календарь/ }),
  ).not.toContainText('Скоро')

  await page.getByRole('button', { name: 'Вперёд' }).click()
  await expect(page).toHaveURL(/\/space\/admin\/academic\?page=2$/)
  await expect(page.getByText('Страница 2 из 2 · всего 12')).toBeVisible()
  await expect(page.getByText('2025/2026')).toBeVisible()

  await page.getByRole('button', { name: 'Сбросить' }).click()
  await expect(page).toHaveURL(/\/space\/admin\/academic$/)

  await page.getByRole('combobox', { name: 'Статус' }).click()
  await page.getByRole('option', { name: 'Запланированные' }).click()
  await expect(page).toHaveURL(/\/space\/admin\/academic\?status=PLANNED$/)
  await expect(page.getByText('2027/2028', { exact: true })).toBeVisible()

  await page.goto(`/space/admin/academic?status=CLOSED&year=${YEAR_PLANNED_ID}`)
  await expect(page.locator('#year-detail-title')).toHaveText('2027/2028')
  await expect(page.getByText('Запланирован', { exact: true }).last()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Активировать' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Перейти к 2026/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Вперёд' })).toHaveCount(0)
  await expect(page.getByText('Семестров пока нет', { exact: true })).toBeVisible()
  expect(
    api.calls.some(
      (call) => call.method === 'GET' && call.path === `/academic-years/${YEAR_PLANNED_ID}`,
    ),
  ).toBe(true)
})

test('admin creates, edits, activates and closes a year', async ({ page }) => {
  test.setTimeout(60000)
  const api = await mockApi(page)
  const state: CalendarState = {
    years: [plannedYear()],
    terms: { [YEAR_PLANNED_ID]: [] },
  }
  registerCalendar(api, state)
  api.on('POST', '/admin/academic-years', (request) => {
    const body = request.body as { name: string; startDate: string; endDate: string }
    const created = year({
      id: NEW_YEAR_ID,
      name: body.name,
      startDate: body.startDate,
      endDate: body.endDate,
      status: 'PLANNED',
    })
    state.years.push(created)
    state.terms[created.id] = []
    return { status: 201, body: created }
  })
  api.onPattern('PATCH', /^\/admin\/academic-years\/[0-9a-f-]+$/, (request) => {
    const id = request.path.split('/')[3]!
    const current = state.years.find((item) => item.id === id)
    if (!current) return { status: 404, body: { statusCode: 404, message: 'Not found' } }
    const updated = { ...current, ...(request.body as Record<string, unknown>) }
    state.years = state.years.map((item) => (item.id === id ? updated : item))
    return { body: updated }
  })
  api.onPattern('PATCH', /^\/admin\/academic-years\/[0-9a-f-]+\/activate$/, (request) => {
    const id = request.path.split('/')[3]!
    const current = state.years.find((item) => item.id === id)!
    const updated = { ...current, status: 'ACTIVE' as YearStatus }
    state.years = state.years.map((item) => (item.id === id ? updated : item))
    return { body: updated }
  })
  api.onPattern('PATCH', /^\/admin\/academic-years\/[0-9a-f-]+\/close$/, (request) => {
    const id = request.path.split('/')[3]!
    const current = state.years.find((item) => item.id === id)!
    const updated = { ...current, status: 'CLOSED' as YearStatus }
    state.years = state.years.map((item) => (item.id === id ? updated : item))
    return { body: updated }
  })
  await seedSession(page, api, ['ADMIN'])
  await page.goto('/space/admin/academic')

  await expect(page.getByText('Активный учебный год не выбран', { exact: true })).toBeVisible()
  await expect(page.locator('#year-detail-title')).toHaveText('2027/2028')

  await page.getByRole('button', { name: 'Добавить учебный год' }).click()
  const form = page.getByRole('dialog')
  await expect(form.getByRole('heading', { name: 'Новый учебный год' })).toBeVisible()
  await form.getByRole('button', { name: 'Создать' }).click()
  await expect(form.getByText('Введите название учебного года')).toBeVisible()
  await expect(form.getByText('Укажите дату начала')).toBeVisible()
  await expect(form.getByText('Укажите дату окончания')).toBeVisible()
  await form.getByRole('button', { name: /Следующий год по образцу/ }).click()
  await expect(form.getByRole('textbox', { name: 'Название' })).toHaveValue('2028/2029')
  await expect(form.getByRole('button', { name: /Дата начала/ })).toContainText('01.09.2028')
  await form.getByRole('textbox', { name: 'Название' }).fill('2028/2029')
  await pickDate(page, form.getByRole('button', { name: /Дата начала/ }), '2028-09-01')
  await pickDate(page, form.getByRole('button', { name: /Дата окончания/ }), '2029-06-30')
  await form.getByRole('button', { name: 'Создать' }).click()
  await expect(form).toHaveCount(0)
  await expect(page.locator('#year-detail-title')).toHaveText('2028/2029')
  await expect(page.locator('.hk-notice').filter({ hasText: 'Учебный год создан' })).toBeVisible()
  expect(
    api.calls.find((call) => call.method === 'POST' && call.path === '/admin/academic-years')?.body,
  ).toEqual({ name: '2028/2029', startDate: '2028-09-01', endDate: '2029-06-30' })

  await page.getByRole('button', { name: 'Редактировать' }).click()
  const editForm = page.getByRole('dialog')
  await expect(editForm.getByRole('heading', { name: 'Учебный год' })).toBeVisible()
  await expect(editForm.getByRole('textbox', { name: 'Название' })).toHaveValue('2028/2029')
  await editForm.getByRole('textbox', { name: 'Название' }).fill('2028/2029 (план)')
  await editForm.getByRole('button', { name: 'Сохранить' }).click()
  await expect(editForm).toHaveCount(0)
  await expect(page.locator('#year-detail-title')).toHaveText('2028/2029 (план)')
  await expect(page.locator('.hk-notice').filter({ hasText: 'Изменения сохранены' })).toBeVisible()

  await page.getByRole('button', { name: 'Активировать' }).click()
  const activateDialog = page.getByRole('dialog')
  await expect(
    activateDialog.getByRole('heading', { name: 'Активировать учебный год?' }),
  ).toBeVisible()
  await activateDialog.getByRole('button', { name: 'Активировать' }).click()
  await expect(activateDialog).toHaveCount(0)
  await expect(page.getByText('Активный учебный год', { exact: true })).toBeVisible()
  await expect(page.locator('#year-detail-title')).toHaveText('2028/2029 (план)')
  await expect(
    page.locator('.hk-notice').filter({ hasText: 'Учебный год активирован' }),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Переименовать' }).click()
  const renameForm = page.getByRole('dialog')
  await expect(renameForm.getByRole('heading', { name: 'Переименовать учебный год' })).toBeVisible()
  await expect(renameForm.getByRole('button', { name: /Дата начала/ })).toBeDisabled()
  await renameForm.getByRole('button', { name: 'Отмена' }).click()
  await expect(renameForm).toHaveCount(0)

  await page.getByRole('button', { name: 'Закрыть год' }).click()
  const closeDialog = page.getByRole('dialog')
  await expect(closeDialog.getByRole('heading', { name: 'Закрыть учебный год?' })).toBeVisible()
  await closeDialog.getByRole('button', { name: 'Закрыть год' }).click()
  await expect(closeDialog).toHaveCount(0)
  await expect(page.getByText('Закрыт', { exact: true }).last()).toBeVisible()
  await expect(
    page.getByText('Учебный год закрыт. Календарь доступен только для просмотра.'),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Редактировать' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Закрыть год' })).toHaveCount(0)
  await expect(
    api.calls.filter((call) => call.method === 'PATCH' && call.path.endsWith('/close')),
  ).toHaveLength(1)
})

test('admin manages terms, blockers and reopen reasons', async ({ page }) => {
  const api = await mockApi(page)
  const state: CalendarState = {
    years: [activeYear()],
    terms: { [YEAR_ACTIVE_ID]: [currentTerm(), { ...springTerm(), endDate: '2027-05-31' }] },
  }
  registerCalendar(api, state)
  api.onPattern('POST', /^\/admin\/academic-years\/[0-9a-f-]+\/terms$/, (request) => {
    const yearId = request.path.split('/')[3]!
    const body = request.body as {
      number: number
      name: string
      startDate: string
      endDate: string
    }
    const created = term({
      ...body,
      id: NEW_TERM_ID,
      academicYearId: yearId,
      isCurrent: false,
      closedAt: null,
      closedById: null,
    })
    state.terms[yearId]!.push(created)
    return { status: 201, body: created }
  })
  api.onPattern('PATCH', /^\/admin\/academic-terms\/[0-9a-f-]+$/, (request) => {
    const id = request.path.split('/')[3]!
    const current = findTerm(state, id)
    if (!current) return { status: 404, body: { statusCode: 404, message: 'Not found' } }
    const updated = { ...current, ...(request.body as Record<string, unknown>) }
    for (const terms of Object.values(state.terms)) {
      const index = terms.findIndex((item) => item.id === id)
      if (index >= 0) terms[index] = updated
    }
    return { body: updated }
  })
  api.onPattern('PATCH', /^\/admin\/academic-terms\/[0-9a-f-]+\/close$/, (request) => {
    const id = request.path.split('/')[3]!
    if (id === TERM_CURRENT_ID) {
      return {
        status: 409,
        body: {
          statusCode: 409,
          code: 'ACADEMIC_TERM_HAS_OFFERINGS',
          message: 'academic term has offerings',
          blockingOfferings: [
            {
              id: '99999999-9999-4999-8999-999999999999',
              courseId: '88888888-8888-4888-8888-888888888888',
              title: 'Математический анализ',
              code: 'MATH-101',
              status: 'ACTIVE',
            },
          ],
        },
      }
    }
    const current = findTerm(state, id)!
    const updated = { ...current, closedAt: '2027-06-30T12:00:00.000Z' }
    for (const terms of Object.values(state.terms)) {
      const index = terms.findIndex((item) => item.id === id)
      if (index >= 0) terms[index] = updated
    }
    return { body: updated }
  })
  api.onPattern('PATCH', /^\/admin\/academic-terms\/[0-9a-f-]+\/reopen$/, (request) => {
    const id = request.path.split('/')[3]!
    const current = findTerm(state, id)!
    const updated = { ...current, closedAt: null, closedById: null }
    for (const terms of Object.values(state.terms)) {
      const index = terms.findIndex((item) => item.id === id)
      if (index >= 0) terms[index] = updated
    }
    return { body: updated }
  })
  await seedSession(page, api, ['ADMIN'])
  await page.goto('/space/admin/academic')

  await page.getByRole('button', { name: 'Добавить семестр' }).click()
  const createForm = page.getByRole('dialog')
  await expect(createForm.getByRole('heading', { name: 'Новый семестр' })).toBeVisible()
  await expect(createForm.getByLabel('Номер')).toHaveValue('3')
  await createForm.getByRole('button', { name: 'Создать' }).click()
  await expect(createForm.getByText('Введите название семестра')).toBeVisible()
  await pickDate(page, createForm.getByRole('button', { name: /Дата окончания/ }), '2027-06-30')
  await pickDate(page, createForm.getByRole('button', { name: /Дата начала/ }), '2027-05-31')
  await expect(createForm.getByText(/Даты пересекаются/)).toBeVisible()
  await pickDate(page, createForm.getByRole('button', { name: /Дата начала/ }), '2027-06-01')
  await expect(createForm.getByText(/Продолжительность в днях — 30/)).toBeVisible()
  await createForm.getByRole('textbox', { name: 'Название' }).fill('Летний семестр')
  await expect(createForm.getByRole('button', { name: /Дата начала/ })).toContainText('01.06.2027')
  await pickDate(page, createForm.getByRole('button', { name: /Дата окончания/ }), '2027-06-30')
  await createForm.getByRole('button', { name: /Дата окончания/ }).click()
  const bounded = page.locator('.hk-datepicker')
  await expect(bounded).toBeVisible()
  await expect(bounded.locator('[data-value="2027-07-01"]')).toHaveAttribute(
    'aria-disabled',
    'true',
  )
  await page.keyboard.press('Escape')
  await expect(bounded).toHaveCount(0)
  await createForm.getByRole('button', { name: 'Создать' }).click()
  await expect(createForm).toHaveCount(0)
  await expect(page.getByText('Летний семестр', { exact: true })).toBeVisible()
  await expect(page.locator('.hk-notice').filter({ hasText: 'Семестр создан' })).toBeVisible()
  expect(
    api.calls.find(
      (call) =>
        call.method === 'POST' && call.path === `/admin/academic-years/${YEAR_ACTIVE_ID}/terms`,
    )?.body,
  ).toEqual({
    number: 3,
    name: 'Летний семестр',
    startDate: '2027-06-01',
    endDate: '2027-06-30',
  })

  const springCard = page.locator('li').filter({ hasText: 'Весенний семестр' })
  await springCard.getByRole('button', { name: 'Редактировать' }).click()
  const editForm = page.getByRole('dialog')
  await expect(editForm.getByRole('heading', { name: 'Семестр' })).toBeVisible()
  await editForm.getByRole('textbox', { name: 'Название' }).fill('Весенний семестр (обновлён)')
  await editForm.getByRole('button', { name: 'Сохранить' }).click()
  await expect(editForm).toHaveCount(0)
  await expect(page.getByText('Весенний семестр (обновлён)', { exact: true })).toBeVisible()
  await expect(
    page.locator('.hk-notice').filter({ hasText: 'Изменения семестра сохранены' }),
  ).toBeVisible()

  const currentCard = page.locator('li').filter({ hasText: 'Осенний семестр' })
  await currentCard.getByRole('button', { name: /Действия с семестром/ }).click()
  await page.getByRole('menuitem', { name: 'Закрыть семестр' }).click()
  const blockedDialog = page.getByRole('dialog')
  await expect(blockedDialog.getByRole('heading', { name: 'Закрыть семестр?' })).toBeVisible()
  await blockedDialog.getByRole('button', { name: 'Закрыть семестр' }).click()
  await expect(
    blockedDialog.getByText(
      'Нельзя закрыть семестр, пока в нём есть черновики или активные предложения курсов.',
    ),
  ).toBeVisible()
  await expect(
    blockedDialog.getByText('Мешают открытые предложения курсов', { exact: true }),
  ).toBeVisible()
  await expect(blockedDialog.getByText('Математический анализ (MATH-101) — Активен')).toBeVisible()
  await blockedDialog.getByRole('button', { name: 'Отмена' }).click()
  await expect(blockedDialog).toHaveCount(0)

  const updatedSpringCard = page.locator('li').filter({ hasText: 'Весенний семестр (обновлён)' })
  await updatedSpringCard.getByRole('button', { name: /Действия с семестром/ }).click()
  await page.getByRole('menuitem', { name: 'Закрыть семестр' }).click()
  const closeDialog = page.getByRole('dialog')
  await closeDialog.getByLabel('Причина закрытия').fill('Завершение семестра')
  await closeDialog.getByRole('button', { name: 'Закрыть семестр' }).click()
  await expect(closeDialog).toHaveCount(0)
  await expect(updatedSpringCard.getByText('Закрыт', { exact: true })).toBeVisible()
  await expect(page.locator('.hk-notice').filter({ hasText: 'Семестр закрыт' })).toBeVisible()
  expect(
    api.calls.find(
      (call) =>
        call.method === 'PATCH' && call.path === `/admin/academic-terms/${TERM_SPRING_ID}/close`,
    )?.body,
  ).toEqual({ reason: 'Завершение семестра' })

  await updatedSpringCard.getByRole('button', { name: 'Переоткрыть' }).click()
  const reopenDialog = page.getByRole('dialog')
  await expect(reopenDialog.getByRole('heading', { name: 'Переоткрыть семестр?' })).toBeVisible()
  await reopenDialog.getByRole('button', { name: 'Переоткрыть' }).click()
  await expect(reopenDialog.getByText('Укажите причину')).toBeVisible()
  await reopenDialog.getByLabel('Причина переоткрытия').fill('Уточнение расписания')
  await reopenDialog.getByRole('button', { name: 'Переоткрыть' }).click()
  await expect(reopenDialog).toHaveCount(0)
  await expect(updatedSpringCard.getByText('Закрыт', { exact: true })).toHaveCount(0)
  await expect(page.locator('.hk-notice').filter({ hasText: 'Семестр переоткрыт' })).toBeVisible()
  expect(
    api.calls.find(
      (call) =>
        call.method === 'PATCH' && call.path === `/admin/academic-terms/${TERM_SPRING_ID}/reopen`,
    )?.body,
  ).toEqual({ reason: 'Уточнение расписания' })
})

test('teacher workspace is read-only even for a multi-role account', async ({ page }) => {
  const api = await mockApi(page)
  const state = defaultState()
  registerCalendar(api, state)
  await seedSession(page, api, ['ADMIN', 'TEACHER'])
  await page.goto('/space/teacher/academic')

  await expect(page.getByRole('heading', { level: 1, name: 'Календарь' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Преподавание' })).toBeVisible()
  await expect(page.locator('#year-detail-title')).toHaveText('2026/2027')
  await expect(page.getByText('Текущий семестр', { exact: true })).toBeVisible()
  await expect(
    page.locator('aside nav').getByRole('link', { name: /Календарь/ }),
  ).not.toContainText('Скоро')
  for (const action of [
    'Добавить учебный год',
    'Добавить семестр',
    'Редактировать',
    'Переименовать',
    'Активировать',
    'Закрыть год',
    'Закрыть семестр',
    'Переоткрыть',
  ]) {
    await expect(page.getByRole('button', { name: action })).toHaveCount(0)
  }

  await page.goto('/space/admin/academic')
  await expect(page.getByRole('button', { name: 'Добавить учебный год' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Добавить семестр' })).toBeVisible()
})

test('academic page shows calendar skeletons while the year list is pending', async ({ page }) => {
  const api = await mockApi(page)
  const state = defaultState()
  registerCalendar(api, state)
  let release!: (reply: Reply) => void
  const pending = new Promise<Reply>((resolve) => {
    release = resolve
  })
  api.on('GET', '/academic-years', () => pending)
  await seedSession(page, api, ['ADMIN'])
  await page.goto('/space/admin')
  await expect(page.getByRole('heading', { level: 1, name: 'Администрирование' })).toBeVisible()

  await page
    .locator('aside')
    .getByRole('link', { name: /Календарь/ })
    .click()
  await expect(page).toHaveURL(/\/space\/admin\/academic$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Календарь' })).toBeVisible()
  const status = page.getByRole('status').filter({ hasText: 'Загружаем учебные годы…' })
  await expect(status).toBeVisible()
  await expect(status.locator('.hk-loader .hk-leaf')).toHaveCount(7)
  const skeleton = page.locator('.academic-year-skeleton-rows > div')
  await expect(skeleton).toHaveCount(3)

  release({
    body: {
      items: [plannedYear(), activeYear(), closedYear()],
      page: 1,
      limit: 10,
      total: 3,
      totalPages: 1,
    },
  })
  await expect(page.locator('#year-detail-title')).toHaveText('2026/2027')
  await expect(page.getByText('2027/2028', { exact: true })).toBeVisible()
  await expect(status).toHaveCount(0)
})
test('calendar responsive selection and both themes', async ({ page }) => {
  const api = await mockApi(page)
  const state = defaultState()
  registerCalendar(api, state)
  await seedSession(page, api, ['ADMIN'])
  await page.clock.setFixedTime(new Date('2026-12-22T09:00:00Z'))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/space/admin/academic')
  await expect(page.getByRole('group', { name: 'Распределение семестров' })).toBeVisible()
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
    for (const theme of ['paper', 'night']) {
      await page.locator('html').evaluate((el, value) => (el.dataset.theme = value), theme)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      )
    }
  }
  const toggle = page.getByRole('button', { name: /Учебные годы ·/ })
  await toggle.click()
  await page.getByRole('button', { name: /2027\/2028 Запланирован/ }).press('Enter')
  await expect(toggle).toBeFocused()
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('#year-detail-title')).toHaveText('2027/2028')
  await page.getByRole('button', { name: /Перейти к 2026/ }).click()
  await expect(page.locator('#year-detail-title')).toHaveText('2026/2027')
})

test('the first divider blooms after entering through the overview, once across sections', async ({
  page,
}) => {
  const api = await mockApi(page)
  registerCalendar(api, defaultState())
  api.on('GET', '/admin/teachers', () => ({
    body: { items: [], page: 1, limit: 10, total: 0, totalPages: 0 },
  }))
  await seedSession(page, api, ['ADMIN'])
  await page.clock.install()
  await page.goto('/space')
  await expect(page.locator('header .ornament [data-flower]')).toHaveAttribute(
    'data-blooming',
    'true',
  )
  await page.clock.fastForward(60000)
  const sidebar = page.locator('aside')
  const divider = page.locator('main .rule [data-flower]')
  await sidebar.getByRole('link', { name: /Преподаватели/ }).click()
  await expect(divider).toHaveAttribute('data-blooming', 'true')
  await page.clock.fastForward(3000)
  await sidebar.getByRole('link', { name: /Календарь/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Календарь' })).toBeVisible()
  await expect(divider).toBeVisible()
  await expect(divider).not.toHaveAttribute('data-blooming', 'true')
  await page.clock.fastForward(177000)
  await page.clock.fastForward(60000)
  await expect(divider).toHaveAttribute('data-blooming', 'true')
})
