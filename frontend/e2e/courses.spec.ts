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

const SUBJECT_MATH_ID = '11111111-1111-4111-8111-111111111111'
const SUBJECT_PHYSICS_ID = '22222222-2222-4222-8222-222222222222'
const COURSE_ALGEBRA_ID = '33333333-3333-4333-8333-333333333333'
const COURSE_PHYSICS_ID = '44444444-4444-4444-8444-444444444444'
const COURSE_NEW_ID = '55555555-5555-4555-8555-555555555555'
const YEAR_ID = '66666666-6666-4666-8666-666666666666'
const TERM_ID = '77777777-7777-4777-8777-777777777777'
const TERM_NEXT_ID = '77777777-7777-4777-8777-888888888888'
const OWNER_ID = '88888888-8888-4888-8888-888888888888'
const ENROLLMENT_ID = '99999999-9999-4999-8999-999999999999'
const OFFERING_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const OFFERING_NEW_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const OFFERING_OTHER_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
const STUDENT_IVANOV_ID = 'd1111111-1111-4111-8111-111111111111'
const STUDENT_PETROVA_ID = 'd2222222-2222-4222-8222-222222222222'
const STUDENT_SIDOROV_ID = 'd3333333-3333-4333-8333-333333333333'
const GROUP_A_ID = 'e1111111-1111-4111-8111-111111111111'
const GROUP_B_ID = 'e2222222-2222-4222-8222-222222222222'
const STATE_A_ID = 'f1111111-1111-4111-8111-111111111111'
const STATE_B_ID = 'f2222222-2222-4222-8222-222222222222'
const LINK_A_ID = 'a1111111-1111-4111-8111-111111111111'
const LINK_B_ID = 'a2222222-2222-4222-8222-222222222222'
const ENROLLMENT_1_ID = 'b1111111-1111-4111-8111-111111111111'
const ENROLLMENT_2_ID = 'b2222222-2222-4222-8222-222222222222'
const ENROLLMENT_3_ID = 'b3333333-3333-4333-8333-333333333333'

function subjectView(overrides: Record<string, unknown> = {}) {
  return {
    id: SUBJECT_MATH_ID,
    name: 'Математика',
    code: 'MATH',
    description: 'Основы математического анализа и алгебры.',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

const physicsSubject = () =>
  subjectView({
    id: SUBJECT_PHYSICS_ID,
    name: 'Физика',
    code: 'PHYS',
    description: 'Механика, электричество и оптика.',
  })

function courseView(overrides: Record<string, unknown> = {}) {
  return {
    id: COURSE_ALGEBRA_ID,
    subjectId: SUBJECT_MATH_ID,
    ownerId: OWNER_ID,
    ownerName: 'Петров Пётр',
    openOfferings: [],
    createdById: OWNER_ID,
    title: 'Алгебра',
    description: 'Базовый курс алгебры для первого семестра.',
    coverId: 'cover-algorithms-grid',
    color: 'ocean',
    status: 'ACTIVE',
    archivedAt: null as string | null,
    subject: { id: SUBJECT_MATH_ID, name: 'Математика', code: 'MATH' },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T10:00:00.000Z',
    ...overrides,
  }
}

const physicsCourse = () =>
  courseView({
    id: COURSE_PHYSICS_ID,
    subjectId: SUBJECT_PHYSICS_ID,
    title: 'Физика',
    description: 'Вводный курс физики.',
    coverId: 'cover-physics-orbits',
    color: 'crimson',
    status: 'DRAFT',
    subject: { id: SUBJECT_PHYSICS_ID, name: 'Физика', code: 'PHYS' },
  })

function termView(overrides: Record<string, unknown> = {}) {
  return {
    id: TERM_ID,
    academicYearId: YEAR_ID,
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

function offeringView(overrides: Record<string, unknown> = {}) {
  return {
    id: OFFERING_ID,
    courseId: COURSE_ALGEBRA_ID,
    academicTermId: TERM_ID,
    title: 'Алгебра — осенний поток',
    code: 'ALG-1',
    academicHours: 72,
    credits: 4,
    assessmentTypes: ['EXAM'],
    status: 'DRAFT',
    archivedAt: null as string | null,
    academicTerm: {
      id: TERM_ID,
      academicYearId: YEAR_ID,
      number: 1,
      name: 'Осенний семестр',
      startDate: '2026-09-01',
      endDate: '2027-01-31',
      closedAt: null as string | null,
    },
    createdAt: '2026-02-01T00:00:00.000Z',
    updatedAt: '2026-02-01T00:00:00.000Z',
    ...overrides,
  }
}

function registerOfferingsBase(api: Awaited<ReturnType<typeof mockApi>>) {
  api.on('GET', '/academic-years', () => ({
    body: {
      items: [
        {
          id: YEAR_ID,
          name: '2026/2027',
          status: 'ACTIVE',
          startDate: '2026-09-01',
          endDate: '2027-06-30',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      page: 1,
      limit: 100,
      total: 1,
      totalPages: 1,
    },
  }))
  api.on('GET', `/academic-years/${YEAR_ID}/terms`, () => ({
    body: [termView()],
  }))
  api.onPattern('GET', /^\/courses\/[0-9a-f-]+\/offerings$/, () => ({
    body: { items: [], page: 1, limit: 10, total: 0, totalPages: 0 },
  }))
}

const studentIvanov = () => ({
  id: STUDENT_IVANOV_ID,
  email: 'ivanov@example.test',
  firstName: 'Иван',
  lastName: 'Иванов',
  middleName: 'Петрович',
  isActive: true,
  studentNumber: '20260001',
})
const studentPetrova = () => ({
  id: STUDENT_PETROVA_ID,
  email: 'petrova@example.test',
  firstName: 'Мария',
  lastName: 'Петрова',
  middleName: 'Сергеевна',
  isActive: true,
  studentNumber: '20260002',
})
const studentSidorov = () => ({
  id: STUDENT_SIDOROV_ID,
  email: 'sidorov@example.test',
  firstName: 'Сидор',
  lastName: 'Сидоров',
  middleName: null,
  isActive: true,
  studentNumber: '20260003',
})

function enrollmentView(overrides: Record<string, unknown> = {}) {
  return {
    id: ENROLLMENT_1_ID,
    courseOfferingId: OFFERING_ID,
    student: studentIvanov(),
    status: 'ACTIVE',
    statusChangedAt: '2026-09-02T10:00:00.000Z',
    manualOverride: 'INCLUDE' as 'INCLUDE' | 'EXCLUDE' | 'CLEAR' | null,
    createdAt: '2026-09-01T08:00:00.000Z',
    updatedAt: '2026-09-02T10:00:00.000Z',
    ...overrides,
  }
}

function teacherGroup(id: string, code: string, name: string) {
  return {
    id,
    code,
    name,
    admissionYear: 2024,
    description: null,
    status: 'ACTIVE',
    currentAcademicYear: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
}

function groupState(id: string, groupId: string, studyYear: number) {
  return {
    id,
    groupId,
    academicYearId: YEAR_ID,
    studyYear,
    status: 'ACTIVE',
    academicYear: { id: YEAR_ID, name: '2026/2027', status: 'ACTIVE' },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
}

function offeringGroupView(overrides: Record<string, unknown> = {}) {
  return {
    id: LINK_A_ID,
    courseOfferingId: OFFERING_ID,
    groupAcademicYearId: STATE_A_ID,
    groupId: GROUP_A_ID,
    groupCode: 'ИВТ-24',
    groupName: 'Информатика 24',
    academicYearId: YEAR_ID,
    studyYear: 2,
    assignedAt: '2026-09-01T09:00:00.000Z',
    assignedByUserId: OWNER_ID,
    endedAt: null as string | null,
    endedByUserId: null as string | null,
    endReason: null as string | null,
    createdAt: '2026-09-01T09:00:00.000Z',
    updatedAt: '2026-09-01T09:00:00.000Z',
    ...overrides,
  }
}

function registerOfferingWorkspace(
  api: Awaited<ReturnType<typeof mockApi>>,
  offering = offeringView({ status: 'ACTIVE' }),
) {
  registerSubjectsLookup(api)
  registerOfferingsBase(api)
  const course = courseView()
  api.on('GET', '/courses', () => ({
    body: { items: [course], page: 1, limit: 20, total: 1, totalPages: 1 },
  }))
  api.on('GET', `/courses/${COURSE_ALGEBRA_ID}/offerings/${offering.id}`, () => ({
    body: offering,
  }))
}

function studentCourseView(overrides: Record<string, unknown> = {}) {
  return {
    enrollmentId: ENROLLMENT_ID,
    status: 'ACTIVE',
    statusChangedAt: '2026-09-02T10:00:00.000Z',
    course: {
      id: COURSE_ALGEBRA_ID,
      title: 'Алгебра',
      coverId: 'cover-algorithms-grid',
      color: 'ocean',
    },
    subject: { id: SUBJECT_MATH_ID, name: 'Математика', code: 'MATH' },
    offeringId: OFFERING_ID,
    offeringTitle: 'Алгебра — осенний поток',
    offeringCode: 'ALG-1',
    offeringStatus: 'ACTIVE',
    academicHours: 72,
    credits: 4,
    assessmentTypes: ['EXAM', 'COURSE_WORK'],
    academicTerm: {
      id: TERM_ID,
      academicYearId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      number: 1,
      name: 'Осенний семестр',
      startDate: '2026-09-01',
      endDate: '2027-01-31',
      closedAt: null,
    },
    ...overrides,
  }
}

async function seed(page: Page, roles: string[]) {
  const api = await mockApi(page)
  api.onPattern('GET', /^\/courses\/[0-9a-f-]+\/offerings\/[0-9a-f-]+\/groups$/, () => ({
    body: [],
  }))
  api.onPattern('GET', /^\/courses\/[0-9a-f-]+\/offerings\/[0-9a-f-]+\/enrollment-diff$/, () => ({
    body: {
      items: [],
      summary: { add: 0, remove: 0, none: 0 },
      generatedAt: '2026-09-01T10:00:00Z',
    },
  }))
  api.on('GET', '/auth/me', () => ({ body: identity(roles) }))
  await page.goto('/')
  await page.evaluate(
    ([key, token]) => window.localStorage.setItem(key!, token!),
    [
      TOKEN_KEY,
      roles.includes('ADMIN')
        ? 'admin-token'
        : roles.includes('TEACHER')
          ? 'teacher-token'
          : 'student-token',
    ],
  )
  return api
}

function registerSubjectsLookup(
  api: Awaited<ReturnType<typeof mockApi>>,
  items: Record<string, unknown>[] = [subjectView(), physicsSubject()],
) {
  api.on('GET', '/subjects', () => ({
    body: {
      items,
      page: 1,
      limit: 100,
      total: items.length,
      totalPages: 1,
    },
  }))
}

test('admin subjects directory supports search, pagination, deep links, creation and editing', async ({
  page,
}) => {
  const api = await seed(page, ['ADMIN'])
  const subjects = [subjectView(), physicsSubject()]
  api.on('GET', '/admin/subjects', (request) => {
    if (request.query.page === '2') {
      return {
        body: { items: [physicsSubject()], page: 2, limit: 20, total: 25, totalPages: 2 },
      }
    }
    if (request.query.search === 'Физ') {
      return {
        body: { items: [physicsSubject()], page: 1, limit: 20, total: 1, totalPages: 1 },
      }
    }
    return {
      body: { items: subjects, page: 1, limit: 20, total: 25, totalPages: 2 },
    }
  })
  api.on('POST', '/admin/subjects', (request) => {
    const body = request.body as {
      name: string
      code: string | null
      description: string | null
    }
    const created = subjectView({
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      name: body.name,
      code: body.code,
      description: body.description,
    })
    subjects.push(created)
    return { status: 201, body: created }
  })
  api.on('PATCH', `/admin/subjects/${SUBJECT_MATH_ID}`, (request) => {
    const body = request.body as Record<string, unknown>
    const updated = { ...subjectView(), ...body, updatedAt: '2026-02-01T00:00:00.000Z' }
    return { body: updated }
  })

  await page.goto('/space/admin/subjects')
  await expect(page.getByRole('heading', { level: 1, name: 'Дисциплины' })).toBeVisible()
  await expect(
    page.locator('aside nav').getByRole('link', { name: /Дисциплины/ }),
  ).not.toContainText('Скоро')
  await expect(page.locator('table.subjects-table tbody tr')).toHaveCount(2)
  await expect(page.getByText('Страница 1 из 2 · всего 25')).toBeVisible()

  await page.getByRole('button', { name: 'Вперёд' }).click()
  await expect(page).toHaveURL(/\/space\/admin\/subjects\?page=2$/)
  await expect(page.getByText('Страница 2 из 2 · всего 25')).toBeVisible()
  await expect(page.locator('table.subjects-table tbody tr')).toHaveCount(1)
  expect(api.calls.filter((call) => call.path === '/admin/subjects').at(-1)?.query.page).toBe('2')

  await page.goto('/space/admin/subjects')
  await page.getByRole('searchbox', { name: 'Поиск' }).fill('Физ')
  await expect(page).toHaveURL(/\/space\/admin\/subjects\?search=%D0%A4%D0%B8%D0%B7$/)
  await expect(page.locator('table.subjects-table tbody tr')).toHaveCount(1)
  expect(api.calls.filter((call) => call.path === '/admin/subjects').at(-1)?.query.search).toBe(
    'Физ',
  )

  await page.getByRole('button', { name: 'Сбросить' }).click()
  await expect(page).toHaveURL(/\/space\/admin\/subjects$/)
  await page.getByRole('button', { name: 'Математика', exact: true }).click()
  const edit = page.getByRole('dialog')
  await expect(edit.getByRole('heading', { name: 'Редактировать дисциплину' })).toBeVisible()
  await expect(edit.getByRole('textbox', { name: 'Название' })).toHaveValue('Математика')
  await edit.getByRole('textbox', { name: 'Описание' }).fill('Обновлённое описание дисциплины.')
  await edit.getByRole('button', { name: 'Сохранить изменения' }).click()
  await expect(edit).toHaveCount(0)
  const patch = api.calls.find(
    (call) => call.method === 'PATCH' && call.path === `/admin/subjects/${SUBJECT_MATH_ID}`,
  )
  expect(patch?.body).toMatchObject({
    name: 'Математика',
    code: 'MATH',
    description: 'Обновлённое описание дисциплины.',
  })
  await expect(
    page.locator('.hk-notice').filter({ hasText: 'Изменения дисциплины сохранены' }),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Добавить дисциплину' }).click()
  const create = page.getByRole('dialog')
  await expect(create.getByRole('heading', { name: 'Новая дисциплина' })).toBeVisible()
  await create.getByRole('button', { name: 'Создать дисциплину' }).click()
  await expect(create.getByText('Введите название дисциплины')).toBeVisible()
  await create.getByRole('textbox', { name: 'Название' }).fill('Химия')
  await create.getByRole('textbox', { name: 'Код' }).fill('chem')
  await create.getByRole('textbox', { name: 'Описание' }).fill('Общая химия.')
  await create.getByRole('button', { name: 'Создать дисциплину' }).click()
  await expect(create).toHaveCount(0)
  await expect(page.locator('.hk-notice').filter({ hasText: 'Дисциплина создана' })).toBeVisible()
  const post = api.calls.find((call) => call.method === 'POST' && call.path === '/admin/subjects')
  expect(post?.body).toEqual({ name: 'Химия', code: 'chem', description: 'Общая химия.' })
})

test('teacher courses directory supports filters, deep links and the course lifecycle', async ({
  page,
}) => {
  test.setTimeout(60000)
  const api = await seed(page, ['TEACHER'])
  registerSubjectsLookup(api)
  registerOfferingsBase(api)
  const algebra = courseView()
  const physics = physicsCourse()
  let created = false
  let currentNew = courseView({
    id: COURSE_NEW_ID,
    title: 'Геометрия',
    status: 'DRAFT',
    createdAt: '2026-02-20T00:00:00.000Z',
    updatedAt: '2026-02-20T00:00:00.000Z',
  })

  api.on('GET', '/courses', (request) => {
    let items = [algebra, physics]
    if (created) items = [currentNew, ...items]
    if (request.query.status === 'ACTIVE') items = items.filter((item) => item.status === 'ACTIVE')
    if (request.query.status === 'DRAFT') items = items.filter((item) => item.status === 'DRAFT')
    if (request.query.subjectId === SUBJECT_PHYSICS_ID)
      items = items.filter((item) => item.subjectId === SUBJECT_PHYSICS_ID)
    if (request.query.search === 'Алг') items = items.filter((item) => item.title.includes('Алг'))
    return {
      body: {
        items,
        page: Number(request.query.page ?? '1'),
        limit: 20,
        total: items.length,
        totalPages: 1,
      },
    }
  })
  api.on('GET', `/courses/${COURSE_PHYSICS_ID}`, () => ({ body: physics }))
  api.on('POST', '/courses', (request) => {
    const body = request.body as Record<string, unknown>
    created = true
    currentNew = courseView({
      id: COURSE_NEW_ID,
      subjectId: body.subjectId,
      title: body.title,
      description: body.description,
      coverId: body.coverId,
      color: body.color,
      status: 'DRAFT',
      subject: { id: SUBJECT_MATH_ID, name: 'Математика', code: 'MATH' },
      createdAt: '2026-02-20T00:00:00.000Z',
      updatedAt: '2026-02-20T00:00:00.000Z',
    })
    return { status: 201, body: currentNew }
  })
  api.on('PATCH', `/courses/${COURSE_NEW_ID}`, (request) => {
    const body = request.body as Record<string, unknown>
    currentNew = {
      ...currentNew,
      ...body,
      updatedAt: '2026-03-01T00:00:00.000Z',
    }
    return { body: currentNew }
  })
  api.on('PATCH', `/courses/${COURSE_NEW_ID}/activate`, () => {
    currentNew = { ...currentNew, status: 'ACTIVE', archivedAt: null }
    return { body: currentNew }
  })
  api.on('PATCH', `/courses/${COURSE_NEW_ID}/archive`, () => {
    currentNew = {
      ...currentNew,
      status: 'ARCHIVED',
      archivedAt: '2026-03-02T00:00:00.000Z',
    }
    return { body: currentNew }
  })
  api.on('PATCH', `/courses/${COURSE_NEW_ID}/restore`, () => {
    currentNew = { ...currentNew, status: 'DRAFT', archivedAt: null }
    return { body: currentNew }
  })

  await page.goto('/space/teacher/courses')
  await expect(page.getByRole('heading', { level: 1, name: 'Курсы' })).toBeVisible()
  await expect(
    page.locator('aside nav').getByRole('link', { name: 'Курсы', exact: true }),
  ).not.toContainText('Скоро')
  await expect(page.locator('table.courses-table tbody tr')).toHaveCount(2)
  await expect(page.getByText('Алгебра', { exact: true }).first()).toBeVisible()
  const courseLink = page.locator('table.courses-table th button.text-link').first()
  const initialBox = await courseLink.boundingBox()
  await courseLink.hover()
  expect(await courseLink.boundingBox()).toEqual(initialBox)
  const alignment = await courseLink.evaluate((link) => {
    const title = document.createRange()
    title.selectNodeContents(link)
    return {
      text: title.getBoundingClientRect().left,
      caption: link.nextElementSibling?.getBoundingClientRect().left,
      highlight: link.getBoundingClientRect().left,
    }
  })
  expect(alignment.text).toBe(alignment.caption)
  expect(alignment.text).toBeGreaterThan(alignment.highlight)
  await expect(courseLink).toHaveCSS('cursor', 'pointer')
  await expect(courseLink).toHaveCSS('text-decoration-thickness', '2px')

  await page.getByRole('button', { name: 'Черновики' }).click()
  await expect(page).toHaveURL(/status=DRAFT/)
  await expect(page.locator('table.courses-table tbody tr')).toHaveCount(1)
  expect(api.calls.filter((call) => call.path === '/courses').at(-1)?.query.status).toBe('DRAFT')

  await page.getByRole('button', { name: 'Сбросить' }).click()
  await page.getByRole('combobox', { name: 'Дисциплина' }).click()
  await page.getByRole('option', { name: 'Физика (PHYS)' }).click()
  await expect(page).toHaveURL(new RegExp(`subjectId=${SUBJECT_PHYSICS_ID}`))
  await expect(page.locator('table.courses-table tbody tr')).toHaveCount(1)
  expect(api.calls.filter((call) => call.path === '/courses').at(-1)?.query.subjectId).toBe(
    SUBJECT_PHYSICS_ID,
  )

  await page.goto(`/space/teacher/courses?status=ACTIVE&course=${COURSE_PHYSICS_ID}`)
  const detail = page.getByRole('complementary', { name: 'Курс' })
  await expect(detail.getByRole('heading', { level: 2, name: 'Физика' })).toBeVisible()
  await expect(detail.getByText('Черновик', { exact: true })).toBeVisible()
  expect(
    api.calls.some(
      (call) => call.method === 'GET' && call.path === `/courses/${COURSE_PHYSICS_ID}`,
    ),
  ).toBe(true)

  await page.goto('/space/teacher/courses')
  await page.getByRole('button', { name: 'Добавить курс' }).click()
  const form = page.getByRole('dialog')
  await expect(form.getByRole('heading', { name: 'Новый курс' })).toBeVisible()
  await form.getByRole('button', { name: 'Создать курс' }).click()
  await expect(form.getByRole('alert').filter({ hasText: 'Выберите дисциплину' })).toBeVisible()
  await expect(form.getByRole('alert').filter({ hasText: 'Введите название курса' })).toBeVisible()
  await form.getByRole('textbox', { name: 'Название курса' }).fill('Геометрия')
  await form.getByRole('combobox', { name: 'Дисциплина' }).click()
  await page.getByRole('option', { name: 'Математика (MATH)' }).click()
  await form.getByRole('radio', { name: 'Сетка алгоритмов' }).check()
  await form.getByRole('radio', { name: 'Океан' }).check()
  await form.getByRole('button', { name: 'Создать курс' }).click()
  await expect(form).toHaveCount(0)
  await expect(page).toHaveURL(new RegExp(`course=${COURSE_NEW_ID}`))
  await expect(page.locator('.hk-notice').filter({ hasText: 'Курс создан' })).toBeVisible()
  const post = api.calls.find((call) => call.method === 'POST' && call.path === '/courses')
  expect(post?.body).toEqual({
    subjectId: SUBJECT_MATH_ID,
    title: 'Геометрия',
    description: null,
    coverId: 'cover-algorithms-grid',
    color: 'ocean',
  })

  const newDetail = page.getByRole('complementary', { name: 'Курс' })
  await expect(newDetail.getByRole('heading', { level: 2, name: 'Геометрия' })).toBeVisible()
  await newDetail.getByRole('button', { name: 'Управление курсом' }).click()
  await page.getByRole('menuitem', { name: 'Редактировать' }).click()
  const editForm = page.getByRole('dialog')
  await expect(editForm.getByRole('heading', { name: 'Редактировать курс' })).toBeVisible()
  await editForm.getByRole('textbox', { name: 'Название курса' }).fill('Геометрия 2')
  await editForm.getByRole('button', { name: 'Сохранить изменения' }).click()
  await expect(editForm).toHaveCount(0)
  await expect(newDetail.getByRole('heading', { level: 2, name: 'Геометрия 2' })).toBeVisible()
  expect(
    api.calls.find((call) => call.method === 'PATCH' && call.path === `/courses/${COURSE_NEW_ID}`)
      ?.body,
  ).toMatchObject({ title: 'Геометрия 2' })

  await newDetail.getByRole('button', { name: 'Активировать' }).click()
  const activate = page.getByRole('dialog')
  await expect(activate.getByRole('heading', { name: 'Активировать курс?' })).toBeVisible()
  await activate.getByRole('button', { name: 'Активировать' }).click()
  await expect(activate).toHaveCount(0)
  await expect(newDetail.getByText('Активный', { exact: true })).toBeVisible()
  await expect(page.locator('.hk-notice').filter({ hasText: 'Курс активирован' })).toBeVisible()

  await newDetail.getByRole('button', { name: 'Управление курсом' }).click()
  await page.getByRole('menuitem', { name: 'Архивировать' }).click()
  const archive = page.getByRole('dialog')
  await expect(archive.getByRole('heading', { name: 'Архивировать курс?' })).toBeVisible()
  await archive.getByRole('button', { name: 'Архивировать' }).click()
  await expect(archive).toHaveCount(0)
  await expect(newDetail.getByText('В архиве', { exact: true })).toBeVisible()
  await expect(
    newDetail.getByText('Курс в архиве и доступен только для просмотра.', { exact: false }),
  ).toBeVisible()
  await expect(newDetail.getByRole('button', { name: 'Редактировать' })).toHaveCount(0)

  await newDetail.getByRole('button', { name: 'Восстановить' }).click()
  const restore = page.getByRole('dialog')
  await expect(restore.getByRole('heading', { name: 'Восстановить курс?' })).toBeVisible()
  await restore.getByRole('button', { name: 'Восстановить' }).click()
  await expect(restore).toHaveCount(0)
  await expect(newDetail.getByText('Черновик', { exact: true })).toBeVisible()
  await expect(page.locator('.hk-notice').filter({ hasText: 'Курс восстановлен' })).toBeVisible()
})

test('teacher manages course offerings, filters and offering lifecycle', async ({ page }) => {
  test.setTimeout(60000)
  const api = await seed(page, ['TEACHER'])
  registerSubjectsLookup(api)
  registerOfferingsBase(api)
  const course = courseView()
  const firstTerm = termView()
  const secondTerm = termView({
    id: TERM_NEXT_ID,
    number: 2,
    name: 'Весенний семестр',
    startDate: '2027-02-01',
    endDate: '2027-06-30',
    isCurrent: false,
  })
  api.on('GET', `/academic-years/${YEAR_ID}/terms`, () => ({
    body: [firstTerm, secondTerm],
  }))
  api.on('GET', '/courses', () => ({
    body: { items: [course], page: 1, limit: 20, total: 1, totalPages: 1 },
  }))
  const initialOfferings = [
    offeringView(),
    offeringView({
      id: OFFERING_OTHER_ID,
      title: 'Алгебра — весенний поток',
      code: 'ALG-2',
      status: 'COMPLETED',
      academicTermId: TERM_NEXT_ID,
      academicTerm: {
        id: TERM_NEXT_ID,
        academicYearId: YEAR_ID,
        number: 2,
        name: 'Весенний семестр',
        startDate: '2027-02-01',
        endDate: '2027-06-30',
        closedAt: null,
      },
    }),
  ]
  let offerings = initialOfferings
  const currentOffering = (id: string) => offerings.find((item) => item.id === id)
  api.on('GET', `/courses/${COURSE_ALGEBRA_ID}/offerings`, (request) => {
    if (request.query.page === '2') {
      return {
        body: {
          items: [currentOffering(OFFERING_OTHER_ID)!],
          page: 2,
          limit: 10,
          total: 25,
          totalPages: 2,
        },
      }
    }
    const filtered = !!(request.query.status || request.query.academicTermId)
    let items = offerings
    if (request.query.status) items = items.filter((item) => item.status === request.query.status)
    if (request.query.academicTermId)
      items = items.filter((item) => item.academicTermId === request.query.academicTermId)
    return {
      body: {
        items,
        page: 1,
        limit: 10,
        total: filtered ? items.length : 25,
        totalPages: filtered ? 1 : 2,
      },
    }
  })
  api.onPattern('GET', /^\/courses\/[0-9a-f-]+\/offerings\/[0-9a-f-]+$/, (request) => {
    const offering = currentOffering(request.path.split('/').at(-1)!)
    if (!offering)
      return {
        status: 404,
        body: { statusCode: 404, message: 'Not found', code: 'COURSE_OFFERING_NOT_FOUND' },
      }
    return { body: offering }
  })
  api.onPattern('GET', /^\/courses\/[0-9a-f-]+\/offerings\/[0-9a-f-]+\/enrollments$/, () => ({
    body: { items: [], page: 1, limit: 20, total: 0, totalPages: 0 },
  }))
  api.on('POST', `/courses/${COURSE_ALGEBRA_ID}/offerings`, (request) => {
    const body = request.body as {
      academicTermId: string
      title: string | null
      code: string | null
      academicHours: number | null
      credits: number | null
      assessmentTypes: string[]
    }
    const term = body.academicTermId === TERM_NEXT_ID ? secondTerm : firstTerm
    const created = offeringView({
      id: OFFERING_NEW_ID,
      title: body.title,
      code: body.code ? body.code.toUpperCase() : null,
      academicHours: body.academicHours,
      credits: body.credits,
      assessmentTypes: body.assessmentTypes,
      academicTermId: body.academicTermId,
      academicTerm: {
        id: term.id,
        academicYearId: YEAR_ID,
        number: term.number,
        name: term.name,
        startDate: term.startDate,
        endDate: term.endDate,
        closedAt: null,
      },
    })
    offerings = [...offerings, created]
    return { status: 201, body: created }
  })
  api.on('PATCH', `/courses/${COURSE_ALGEBRA_ID}/offerings/${OFFERING_NEW_ID}`, (request) => {
    const current = currentOffering(OFFERING_NEW_ID)!
    const updated = { ...current, ...(request.body as Record<string, unknown>) }
    offerings = offerings.map((item) => (item.id === OFFERING_NEW_ID ? updated : item))
    return { body: updated }
  })
  for (const [suffix, status] of [
    ['activate', 'ACTIVE'],
    ['complete', 'COMPLETED'],
    ['reopen', 'ACTIVE'],
    ['archive', 'ARCHIVED'],
  ] as const) {
    api.on('PATCH', `/courses/${COURSE_ALGEBRA_ID}/offerings/${OFFERING_NEW_ID}/${suffix}`, () => {
      const current = currentOffering(OFFERING_NEW_ID)!
      const updated = {
        ...current,
        status,
        archivedAt: status === 'ARCHIVED' ? '2026-03-05T00:00:00.000Z' : null,
      }
      offerings = offerings.map((item) => (item.id === OFFERING_NEW_ID ? updated : item))
      return { body: updated }
    })
  }

  await page.goto(`/space/teacher/courses?course=${COURSE_ALGEBRA_ID}`)
  await expect(page.getByRole('heading', { level: 2, name: 'Потоки' })).toBeVisible()
  await expect(page.locator('table.offerings-table tbody tr')).toHaveCount(2)
  await expect(page.getByText('Алгебра — осенний поток')).toBeVisible()

  await page.getByRole('combobox', { name: 'Статус потока' }).click()
  await page.getByRole('option', { name: 'Завершён' }).click()
  await expect(page).toHaveURL(/offeringStatus=COMPLETED/)
  await expect(page.locator('table.offerings-table tbody tr')).toHaveCount(1)
  expect(
    api.calls.filter((call) => call.path === `/courses/${COURSE_ALGEBRA_ID}/offerings`).at(-1)
      ?.query.status,
  ).toBe('COMPLETED')

  await page.getByRole('button', { name: 'Сбросить' }).click()
  await page.getByRole('combobox', { name: 'Семестр' }).click()
  await page.getByRole('option', { name: '2026/2027 · Семестр 2 · Весенний семестр' }).click()
  await expect(page).toHaveURL(new RegExp(`offeringTermId=${TERM_NEXT_ID}`))
  await expect(page.locator('table.offerings-table tbody tr')).toHaveCount(1)
  expect(
    api.calls.filter((call) => call.path === `/courses/${COURSE_ALGEBRA_ID}/offerings`).at(-1)
      ?.query.academicTermId,
  ).toBe(TERM_NEXT_ID)

  await page.getByRole('button', { name: 'Сбросить' }).click()
  await page.getByRole('button', { name: 'Вперёд' }).click()
  await expect(page).toHaveURL(/offeringPage=2/)
  await expect(page.getByText('Страница 2 из 2 · всего 25')).toBeVisible()
  await page.getByRole('button', { name: 'Назад' }).click()

  await page.goto(
    `/space/teacher/courses?course=${COURSE_ALGEBRA_ID}&offering=${OFFERING_OTHER_ID}&offeringStatus=DRAFT`,
  )
  const deepDetail = page.getByRole('region', { name: 'Поток' })
  await expect(
    deepDetail.getByRole('heading', { level: 2, name: 'Алгебра — весенний поток' }),
  ).toBeVisible()
  await expect(deepDetail.getByText('Завершён', { exact: true })).toBeVisible()

  await page.goto(`/space/teacher/courses?course=${COURSE_ALGEBRA_ID}`)
  await page.getByRole('button', { name: 'Создать поток' }).click()
  const form = page.getByRole('dialog')
  await expect(form.getByRole('heading', { name: 'Новый поток' })).toBeVisible()
  await form.getByRole('button', { name: 'Создать поток' }).click()
  await expect(form.getByRole('alert').filter({ hasText: 'Выберите семестр' })).toBeVisible()
  await form.getByRole('combobox', { name: 'Семестр' }).click()
  await expect(
    page.getByRole('option', { name: '2026/2027 · Семестр 2 · Весенний семестр' }),
  ).toBeVisible()
  await page.getByRole('option', { name: '2026/2027 · Семестр 1 · Осенний семестр' }).click()
  await form.getByRole('textbox', { name: 'Название потока' }).fill('Геометрия — поток')
  await form.getByRole('textbox', { name: 'Код потока' }).fill('geo-1')
  await form.getByRole('textbox', { name: 'Академические часы' }).fill('72')
  await form.getByRole('textbox', { name: 'Кредиты' }).fill('4,5')
  await form.getByRole('checkbox', { name: 'Экзамен' }).check()
  await form.getByRole('button', { name: 'Создать поток' }).click()
  await expect(form).toHaveCount(0)
  await expect(page).toHaveURL(new RegExp(`offering=${OFFERING_NEW_ID}`))
  await expect(page.locator('.hk-notice').filter({ hasText: 'Поток создан' })).toBeVisible()
  const post = api.calls.find(
    (call) => call.method === 'POST' && call.path === `/courses/${COURSE_ALGEBRA_ID}/offerings`,
  )
  expect(post?.body).toEqual({
    academicTermId: TERM_ID,
    title: 'Геометрия — поток',
    code: 'geo-1',
    academicHours: 72,
    credits: 4.5,
    assessmentTypes: ['EXAM'],
  })

  const detail = page.getByRole('region', { name: 'Поток' })
  await expect(detail.getByRole('heading', { level: 2, name: 'Геометрия — поток' })).toBeVisible()
  await detail.getByRole('button', { name: 'Управление потоком' }).click()
  await page.getByRole('menuitem', { name: 'Редактировать' }).click()
  const edit = page.getByRole('dialog')
  await expect(edit.getByRole('heading', { name: 'Редактировать поток' })).toBeVisible()
  await edit.getByRole('textbox', { name: 'Название потока' }).fill('Геометрия — поток 2')
  await edit.getByRole('button', { name: 'Сохранить изменения' }).click()
  await expect(edit).toHaveCount(0)
  const patch = api.calls.find(
    (call) =>
      call.method === 'PATCH' &&
      call.path === `/courses/${COURSE_ALGEBRA_ID}/offerings/${OFFERING_NEW_ID}`,
  )
  expect(patch?.body).toMatchObject({
    title: 'Геометрия — поток 2',
    code: 'GEO-1',
    academicHours: 72,
    credits: 4.5,
    assessmentTypes: ['EXAM'],
  })
  expect(patch?.body).not.toHaveProperty('academicTermId')

  await detail.getByRole('button', { name: 'Открыть поток' }).click()
  const activate = page.getByRole('dialog')
  await expect(activate.getByRole('heading', { name: 'Открыть поток?' })).toBeVisible()
  await activate.getByRole('button', { name: 'Открыть поток' }).click()
  await expect(activate).toHaveCount(0)
  await expect(detail.getByText('Активный', { exact: true })).toBeVisible()

  await detail.getByRole('button', { name: 'Управление потоком' }).click()
  await page.getByRole('menuitem', { name: 'Завершить' }).click()
  const complete = page.getByRole('dialog')
  await expect(complete.getByRole('heading', { name: 'Завершить поток?' })).toBeVisible()
  await complete.getByRole('button', { name: 'Завершить' }).click()
  await expect(complete).toHaveCount(0)
  await expect(detail.getByText('Завершён', { exact: true })).toBeVisible()

  await detail.getByRole('button', { name: 'Управление потоком' }).click()
  await page.getByRole('menuitem', { name: 'Возобновить' }).click()
  const reopen = page.getByRole('dialog')
  await expect(reopen.getByRole('heading', { name: 'Возобновить поток?' })).toBeVisible()
  await reopen.getByRole('button', { name: 'Возобновить' }).click()
  await expect(reopen).toHaveCount(0)
  await expect(detail.getByText('Активный', { exact: true })).toBeVisible()

  await detail.getByRole('button', { name: 'Управление потоком' }).click()
  await page.getByRole('menuitem', { name: 'Завершить' }).click()
  const completeAgain = page.getByRole('dialog')
  await expect(completeAgain.getByRole('heading', { name: 'Завершить поток?' })).toBeVisible()
  await completeAgain.getByRole('button', { name: 'Завершить' }).click()
  await expect(completeAgain).toHaveCount(0)
  await detail.getByRole('button', { name: 'Управление потоком' }).click()
  await page.getByRole('menuitem', { name: 'Архивировать' }).click()
  const archive = page.getByRole('dialog')
  await expect(archive.getByRole('heading', { name: 'Архивировать поток?' })).toBeVisible()
  await archive.getByRole('button', { name: 'Архивировать' }).click()
  await expect(archive).toHaveCount(0)
  await expect(detail.getByText('В архиве', { exact: true })).toBeVisible()
  await expect(detail.getByText('Поток в архиве и доступен только для просмотра.')).toBeVisible()
  await expect(detail.getByRole('button', { name: 'Управление потоком' })).toHaveCount(0)
  await expect(page.locator('.hk-notice').filter({ hasText: 'Поток архивирован' })).toBeVisible()

  await page
    .getByRole('navigation', { name: 'Навигационная цепочка' })
    .getByRole('button', { name: 'Алгебра' })
    .click()
  await expect(page.getByRole('heading', { level: 2, name: 'Потоки' })).toBeVisible()
})

test('groups panel assigns, ends and deletes offering group links', async ({ page }) => {
  const api = await seed(page, ['TEACHER'])
  const offering = offeringView({ status: 'ACTIVE' })
  registerOfferingWorkspace(api, offering)
  const groupA = teacherGroup(GROUP_A_ID, 'ИВТ-24', 'Информатика 24')
  const groupB = teacherGroup(GROUP_B_ID, 'ПИ-23', 'Прикладная информатика 23')
  api.on('GET', '/teacher/groups', () => ({
    body: { items: [groupA, groupB], page: 1, limit: 100, total: 2, totalPages: 1 },
  }))
  api.on('GET', `/teacher/groups/${GROUP_A_ID}/academic-years`, () => ({
    body: [groupState(STATE_A_ID, GROUP_A_ID, 2)],
  }))
  api.on('GET', `/teacher/groups/${GROUP_B_ID}/academic-years`, () => ({
    body: [groupState(STATE_B_ID, GROUP_B_ID, 1)],
  }))
  let links = [offeringGroupView()]
  api.on('GET', `/courses/${COURSE_ALGEBRA_ID}/offerings/${OFFERING_ID}/groups`, () => ({
    body: links,
  }))
  api.on('POST', `/courses/${COURSE_ALGEBRA_ID}/offerings/${OFFERING_ID}/groups`, (request) => {
    const body = request.body as { groupAcademicYearId: string }
    expect(body).toEqual({ groupAcademicYearId: STATE_B_ID })
    const created = offeringGroupView({
      id: LINK_B_ID,
      groupAcademicYearId: STATE_B_ID,
      groupId: GROUP_B_ID,
      groupCode: 'ПИ-23',
      groupName: 'Прикладная информатика 23',
      studyYear: 1,
      assignedAt: '2026-09-03T09:00:00.000Z',
    })
    links = [...links, created]
    return { status: 201, body: { ...created, enrolledCount: 2 } }
  })
  api.on(
    'PATCH',
    `/courses/${COURSE_ALGEBRA_ID}/offerings/${OFFERING_ID}/groups/${LINK_B_ID}/end`,
    (request) => {
      const body = request.body as { reason?: string }
      expect(body).toEqual({ reason: 'Группа переведена' })
      const updated = {
        ...links.find((link) => link.id === LINK_B_ID)!,
        endedAt: '2026-09-04T09:00:00.000Z',
        endedByUserId: OWNER_ID,
        endReason: 'Группа переведена',
      }
      links = links.map((link) => (link.id === LINK_B_ID ? updated : link))
      return { body: updated }
    },
  )
  api.on(
    'DELETE',
    `/courses/${COURSE_ALGEBRA_ID}/offerings/${OFFERING_ID}/groups/${LINK_B_ID}`,
    () => {
      links = links.filter((link) => link.id !== LINK_B_ID)
      return { body: { id: LINK_B_ID, deleted: true } }
    },
  )

  await page.goto(
    `/space/teacher/courses?course=${COURSE_ALGEBRA_ID}&offering=${OFFERING_ID}&panel=groups`,
  )
  await expect(page.getByRole('region', { name: 'Поток' })).toBeVisible()
  const tabs = page.getByRole('navigation', { name: 'Разделы потока' })
  await expect(tabs.getByRole('link', { name: 'Группы' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('heading', { level: 3, name: 'Группы потока' })).toBeVisible()
  await expect(page.getByText('Информатика 24')).toBeVisible()
  await expect(page.getByText('Активна', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Добавить группу' }).click()
  const assign = page.getByRole('dialog')
  await expect(assign.getByRole('heading', { name: 'Добавить группу' })).toBeVisible()
  await assign.getByRole('combobox', { name: 'Группа' }).click()
  await expect(page.getByRole('option', { name: /Информатика 24/ })).toHaveCount(0)
  await page.getByRole('option', { name: 'ПИ-23 — Прикладная информатика 23 · 1 курс' }).click()
  await assign.getByRole('button', { name: 'Добавить группу' }).click()
  await expect(assign).toHaveCount(0)
  await expect(
    page.locator('.hk-notice').filter({ hasText: 'Группа добавлена · автоматически зачислено: 2' }),
  ).toBeVisible()
  await expect(page.getByText('Прикладная информатика 23')).toBeVisible()

  await page.getByRole('button', { name: 'Действия с группой — Прикладная информатика 23' }).click()
  await page.getByRole('menuitem', { name: 'Отключить группу' }).click()
  const end = page.getByRole('dialog')
  await expect(end.getByRole('heading', { name: 'Отключить группу?' })).toBeVisible()
  await end.getByRole('textbox', { name: 'Причина завершения' }).fill('Группа переведена')
  await end.getByRole('button', { name: 'Отключить группу' }).click()
  await expect(end).toHaveCount(0)
  await expect(page.locator('.hk-notice').filter({ hasText: 'Группа отключена' })).toBeVisible()
  await expect(page.getByText('Завершена', { exact: true })).toBeVisible()
  await expect(page.getByText('Причина:')).toBeVisible()
  await expect(page.getByText('Группа переведена')).toBeVisible()

  await page.getByRole('button', { name: 'Действия с группой — Прикладная информатика 23' }).click()
  await page.getByRole('menuitem', { name: 'Убрать из истории' }).click()
  const remove = page.getByRole('dialog')
  await expect(
    remove.getByRole('heading', { name: 'Убрать группу из истории потока?' }),
  ).toBeVisible()
  await remove.getByRole('button', { name: 'Убрать из истории' }).click()
  await expect(remove).toHaveCount(0)
  await expect(
    page.locator('.hk-notice').filter({ hasText: 'Группа убрана из истории потока' }),
  ).toBeVisible()
  await expect(page.getByText('Прикладная информатика 23')).toHaveCount(0)
  await expect(page.getByText('Информатика 24')).toBeVisible()
})

test('enrollments panel filters, manually enrolls, changes status and clears overrides', async ({
  page,
}) => {
  test.setTimeout(60000)
  const api = await seed(page, ['TEACHER'])
  const offering = offeringView({ status: 'ACTIVE' })
  registerOfferingWorkspace(api, offering)
  const enrollment1 = enrollmentView()
  const enrollment2 = enrollmentView({
    id: ENROLLMENT_2_ID,
    student: studentPetrova(),
    status: 'WITHDRAWN',
    statusChangedAt: '2026-10-01T10:00:00.000Z',
    manualOverride: 'EXCLUDE',
  })
  let enrollments = [enrollment1, enrollment2]
  api.on('GET', `/courses/${COURSE_ALGEBRA_ID}/offerings/${OFFERING_ID}/enrollments`, (request) => {
    if (request.query.page === '2') {
      return {
        body: { items: [enrollment2], page: 2, limit: 20, total: 25, totalPages: 2 },
      }
    }
    let items = enrollments
    if (request.query.search === 'Петр')
      items = items.filter((item) => item.student.lastName.includes('Петр'))
    if (request.query.status) items = items.filter((item) => item.status === request.query.status)
    return {
      body: { items, page: 1, limit: 20, total: items.length, totalPages: 1 },
    }
  })
  api.on('GET', '/teacher/students', (request) => {
    const item = studentSidorov()
    const student = {
      id: item.id,
      email: item.email,
      firstName: item.firstName,
      lastName: item.lastName,
      middleName: item.middleName,
      isActive: item.isActive,
      studentNumber: item.studentNumber,
    }
    const items = !request.query.search || request.query.search === 'Сид' ? [student] : []
    return {
      body: { items, page: 1, limit: 20, total: items.length, totalPages: items.length ? 1 : 0 },
    }
  })
  api.on(
    'POST',
    `/courses/${COURSE_ALGEBRA_ID}/offerings/${OFFERING_ID}/enrollments`,
    (request) => {
      const body = request.body as { studentId: string; reason: string }
      expect(body).toEqual({
        studentId: STUDENT_SIDOROV_ID,
        reason: 'Перевод из другой группы',
      })
      const created = enrollmentView({
        id: ENROLLMENT_3_ID,
        student: studentSidorov(),
        manualOverride: 'INCLUDE',
      })
      enrollments = [...enrollments, created]
      return { status: 201, body: created }
    },
  )
  api.on(
    'PATCH',
    `/courses/${COURSE_ALGEBRA_ID}/offerings/${OFFERING_ID}/enrollments/${ENROLLMENT_1_ID}/status`,
    (request) => {
      const body = request.body as { status: string; reason: string }
      expect(body).toEqual({ status: 'COMPLETED', reason: 'Курс завершён' })
      const updated = {
        ...enrollments.find((item) => item.id === ENROLLMENT_1_ID)!,
        status: body.status,
        manualOverride: 'EXCLUDE' as const,
        statusChangedAt: '2026-11-01T10:00:00.000Z',
      }
      enrollments = enrollments.map((item) => (item.id === ENROLLMENT_1_ID ? updated : item))
      return { body: updated }
    },
  )
  api.on(
    'DELETE',
    `/courses/${COURSE_ALGEBRA_ID}/offerings/${OFFERING_ID}/enrollments/${ENROLLMENT_1_ID}/override`,
    (request) => {
      const body = request.body as { reason: string }
      expect(body).toEqual({ reason: 'Вернуть синхронизации' })
      const updated = {
        ...enrollments.find((item) => item.id === ENROLLMENT_1_ID)!,
        manualOverride: null,
      }
      enrollments = enrollments.map((item) => (item.id === ENROLLMENT_1_ID ? updated : item))
      return { body: updated }
    },
  )

  await page.goto(`/space/teacher/courses?course=${COURSE_ALGEBRA_ID}&offering=${OFFERING_ID}`)
  await expect(page.getByRole('heading', { level: 3, name: 'Студенты потока' })).toBeVisible()
  await expect(page.locator('table.enrollments-table tbody tr')).toHaveCount(2)
  await expect(page.getByText('Иванов Иван Петрович')).toBeVisible()
  await expect(page.getByText('Включён вручную')).toBeVisible()

  await page.getByRole('searchbox', { name: 'Поиск' }).fill('Петр')
  await expect(page).toHaveURL(/enrollmentSearch=%D0%9F%D0%B5%D1%82%D1%80/)
  await expect(page.locator('table.enrollments-table tbody tr')).toHaveCount(1)
  expect(
    api.calls
      .filter(
        (call) =>
          call.path === `/courses/${COURSE_ALGEBRA_ID}/offerings/${OFFERING_ID}/enrollments`,
      )
      .at(-1)?.query.search,
  ).toBe('Петр')
  await page.getByRole('button', { name: 'Сбросить' }).click()
  await page.getByRole('combobox', { name: 'Статус зачисления' }).click()
  await page.getByRole('option', { name: 'Выбыл' }).click()
  await expect(page).toHaveURL(/enrollmentStatus=WITHDRAWN/)
  await expect(page.locator('table.enrollments-table tbody tr')).toHaveCount(1)
  expect(
    api.calls
      .filter(
        (call) =>
          call.path === `/courses/${COURSE_ALGEBRA_ID}/offerings/${OFFERING_ID}/enrollments`,
      )
      .at(-1)?.query.status,
  ).toBe('WITHDRAWN')
  await page.getByRole('button', { name: 'Сбросить' }).click()

  await page.getByRole('button', { name: 'Зачислить студента' }).click()
  const manual = page.getByRole('dialog')
  await expect(manual.getByRole('heading', { name: 'Зачислить студента вручную' })).toBeVisible()
  await manual.getByRole('searchbox', { name: 'Поиск студента' }).fill('Сид')
  await expect
    .poll(() =>
      api.calls.some((call) => call.path === '/teacher/students' && call.query.search === 'Сид'),
    )
    .toBe(true)
  await manual.getByRole('combobox', { name: 'Студент' }).click()
  await page.getByRole('option', { name: 'Сидоров Сидор · sidorov@example.test' }).click()
  await manual.getByRole('textbox', { name: 'Причина' }).fill('Перевод из другой группы')
  await manual.getByRole('button', { name: 'Зачислить' }).click()
  await expect(manual).toHaveCount(0)
  await expect(page.locator('.hk-notice').filter({ hasText: 'Студент зачислен' })).toBeVisible()
  await expect(page.getByText('Сидоров Сидор')).toBeVisible()

  await page.getByRole('button', { name: 'Действия с зачислением — Иванов Иван Петрович' }).click()
  await page.getByRole('menuitem', { name: 'Изменить статус' }).click()
  const statusDialog = page.getByRole('dialog')
  await expect(
    statusDialog.getByRole('heading', { name: 'Изменить статус зачисления' }),
  ).toBeVisible()
  await statusDialog.getByRole('combobox', { name: 'Новый статус' }).click()
  await page.getByRole('option', { name: 'Завершено' }).click()
  await statusDialog.getByRole('textbox', { name: 'Причина' }).fill('Курс завершён')
  await statusDialog.getByRole('button', { name: 'Изменить статус' }).click()
  await expect(statusDialog).toHaveCount(0)
  await expect(
    page.locator('.hk-notice').filter({ hasText: 'Статус зачисления изменён' }),
  ).toBeVisible()
  const ivanovRow = page.locator('table.enrollments-table tbody tr', { hasText: 'Иванов' })
  await expect(ivanovRow.getByText('Завершено', { exact: true })).toBeVisible()
  await expect(ivanovRow.getByText('Исключён вручную')).toBeVisible()

  await page.getByRole('button', { name: 'Действия с зачислением — Иванов Иван Петрович' }).click()
  await page.getByRole('menuitem', { name: 'Учитывать состав группы' }).click()
  const clear = page.getByRole('dialog')
  await expect(clear.getByRole('heading', { name: 'Учитывать состав группы?' })).toBeVisible()
  await clear.getByRole('textbox', { name: 'Причина' }).fill('Вернуть синхронизации')
  await clear.getByRole('button', { name: 'Учитывать состав группы' }).click()
  await expect(clear).toHaveCount(0)
  await expect(
    page.locator('.hk-notice').filter({ hasText: 'Теперь учитывается состав группы' }),
  ).toBeVisible()
  await expect(ivanovRow.getByText('Исключён вручную')).toHaveCount(0)
  await expect(ivanovRow.getByText('Включён вручную')).toHaveCount(0)
})

test('sync panel confirms selection, shows conflict details and refreshes preview', async ({
  page,
}) => {
  const api = await seed(page, ['TEACHER'])
  const offering = offeringView({ status: 'ACTIVE' })
  registerOfferingWorkspace(api, offering)
  const diffItem = (
    student: {
      id: string
      email: string
      firstName: string
      lastName: string
      middleName: string | null
      isActive: boolean
    },
    overrides: Record<string, unknown> = {},
  ) => ({
    student: {
      id: student.id,
      email: student.email,
      firstName: student.firstName,
      lastName: student.lastName,
      middleName: student.middleName,
      isActive: student.isActive,
    },
    enrollmentId: null,
    currentStatus: null,
    statusChangedAt: null,
    grounds: [],
    manualOverride: null,
    proposedAction: 'NONE',
    reason: null,
    ...overrides,
  })
  const diffOne = {
    offeringId: OFFERING_ID,
    generatedAt: '2026-09-05T10:00:00.000Z',
    summary: { add: 1, remove: 1, none: 1 },
    items: [
      diffItem(studentIvanov(), {
        proposedAction: 'ADD',
        grounds: [
          {
            courseOfferingGroupId: LINK_A_ID,
            groupAcademicYearId: STATE_A_ID,
            groupId: GROUP_A_ID,
            groupCode: 'ИВТ-24',
            groupName: 'Информатика 24',
          },
        ],
      }),
      diffItem(studentPetrova(), {
        enrollmentId: ENROLLMENT_2_ID,
        currentStatus: 'ACTIVE',
        statusChangedAt: '2026-09-02T10:00:00.000Z',
        manualOverride: 'EXCLUDE',
        proposedAction: 'REMOVE',
        reason: 'MANUAL_OVERRIDE',
      }),
      diffItem(studentSidorov(), { proposedAction: 'NONE', reason: 'NO_GROUNDS' }),
    ],
  }
  const diffTwo = {
    ...diffOne,
    generatedAt: '2026-09-05T10:05:00.000Z',
    summary: { add: 0, remove: 1, none: 2 },
    items: [
      diffItem(studentIvanov(), { proposedAction: 'NONE', reason: 'MANUAL_OVERRIDE' }),
      diffItem(studentPetrova(), {
        enrollmentId: ENROLLMENT_2_ID,
        currentStatus: 'ACTIVE',
        statusChangedAt: '2026-09-02T10:00:00.000Z',
        manualOverride: 'EXCLUDE',
        proposedAction: 'REMOVE',
        reason: 'MANUAL_OVERRIDE',
      }),
      diffItem(studentSidorov(), { proposedAction: 'NONE', reason: 'NO_GROUNDS' }),
    ],
  }
  let currentDiff = diffOne
  let diffCalls = 0
  let syncCalls = 0
  api.on('GET', `/courses/${COURSE_ALGEBRA_ID}/offerings/${OFFERING_ID}/enrollment-diff`, () => {
    diffCalls++
    return { body: currentDiff }
  })
  api.on(
    'POST',
    `/courses/${COURSE_ALGEBRA_ID}/offerings/${OFFERING_ID}/enrollment-sync`,
    (request) => {
      syncCalls++
      const body = request.body as {
        items: { studentId: string; action: string }[]
        reason?: string
        confirm: boolean
      }
      if (syncCalls === 1) {
        expect(body).toEqual({
          items: [{ studentId: STUDENT_IVANOV_ID, action: 'ADD' }],
          confirm: true,
        })
        currentDiff = diffTwo
        return {
          status: 409,
          body: {
            statusCode: 409,
            code: 'ENROLLMENT_SYNC_CONFLICT',
            message: 'enrollment sync conflict',
            conflicts: [
              {
                studentId: STUDENT_IVANOV_ID,
                requestedAction: 'ADD',
                proposedAction: 'NONE',
                reason: 'MANUAL_OVERRIDE',
              },
            ],
          },
        }
      }
      expect(body).toEqual({
        items: [{ studentId: STUDENT_PETROVA_ID, action: 'REMOVE' }],
        reason: 'Плановая синхронизация',
        confirm: true,
      })
      return {
        body: {
          offeringId: OFFERING_ID,
          applied: 1,
          items: [
            {
              studentId: STUDENT_PETROVA_ID,
              action: 'REMOVE',
              enrollmentId: ENROLLMENT_2_ID,
              status: 'WITHDRAWN',
            },
          ],
        },
      }
    },
  )

  await page.goto(
    `/space/teacher/courses?course=${COURSE_ALGEBRA_ID}&offering=${OFFERING_ID}&panel=sync`,
  )
  await expect(page.getByRole('heading', { level: 3, name: 'Обновление состава' })).toBeVisible()
  await expect(page.getByText('Добавить: 1')).toBeVisible()
  await expect(page.getByText('Исключить: 1')).toBeVisible()
  await expect(page.getByText('Без изменений: 1')).toBeVisible()
  await page.getByRole('checkbox', { name: 'Иванов Иван Петрович' }).check()
  await page.getByRole('button', { name: /Применить изменения \(1\)/ }).click()
  const confirm = page.getByRole('dialog')
  await expect(confirm.getByRole('heading', { name: 'Применить изменения?' })).toBeVisible()
  await expect(confirm.getByText('Иванов Иван Петрович — Добавить')).toBeVisible()
  await confirm.getByRole('button', { name: 'Подтвердить' }).click()
  await expect(confirm).toHaveCount(0)
  const conflict = page.locator('.hk-note').filter({ hasText: 'Состав изменился' })
  await expect(conflict).toBeVisible()
  await expect(conflict.getByText('Для студента действует индивидуальное правило.')).toBeVisible()
  await expect.poll(() => diffCalls).toBeGreaterThanOrEqual(2)
  await expect(page.getByRole('checkbox', { name: 'Иванов Иван Петрович' })).toHaveCount(0)

  await page.getByRole('checkbox', { name: 'Петрова Мария Сергеевна' }).check()
  await page
    .getByRole('textbox', { name: 'Комментарий к изменениям' })
    .fill('Плановая синхронизация')
  await page.getByRole('button', { name: /Применить изменения \(1\)/ }).click()
  const finalConfirm = page.getByRole('dialog')
  await expect(finalConfirm.getByText('Петрова Мария Сергеевна — Исключить')).toBeVisible()
  await finalConfirm.getByRole('button', { name: 'Подтвердить' }).click()
  await expect(finalConfirm).toHaveCount(0)
  await expect(
    page.locator('.hk-notice').filter({ hasText: 'Применено изменений: 1' }),
  ).toBeVisible()
  await expect(page.locator('.hk-note').filter({ hasText: 'Состав изменился' })).toHaveCount(0)
})

test('admin-only workspace can manage existing courses but cannot create them', async ({
  page,
}) => {
  const api = await seed(page, ['ADMIN'])
  registerOfferingsBase(api)
  api.on('GET', '/subjects', () => ({
    body: { items: [subjectView()], page: 1, limit: 100, total: 1, totalPages: 1 },
  }))
  api.on('GET', '/courses', () => ({
    body: { items: [courseView()], page: 1, limit: 20, total: 1, totalPages: 1 },
  }))
  await page.goto('/space/admin/courses')
  await expect(page.getByText('Петров Пётр')).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'Курсы' })).toBeVisible()
  await expect(
    page.getByText('Создавать курсы может только пользователь с ролью преподавателя.', {
      exact: false,
    }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Добавить курс' })).toHaveCount(0)
  await expect(page.locator('aside nav').getByRole('link', { name: /Курсы/ })).toBeVisible()
  await expect(page.locator('table.courses-table tbody tr')).toHaveCount(1)
  await page.getByRole('button', { name: 'Алгебра', exact: true }).click()
  const detail = page.getByRole('complementary', { name: 'Курс' })
  await detail.getByRole('button', { name: 'Управление курсом' }).click()
  await expect(page.getByRole('menuitem', { name: 'Редактировать' })).toBeVisible()
})

test('student courses show loading skeleton, status filters, pagination and deep links', async ({
  page,
}) => {
  const api = await seed(page, ['STUDENT'])
  let release!: (reply: Reply) => void
  let pending: Promise<Reply> | null = new Promise<Reply>((resolve) => {
    release = resolve
  })
  const activeCourse = studentCourseView()
  const completedCourse = studentCourseView({
    enrollmentId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    status: 'COMPLETED',
    statusChangedAt: '2027-02-01T10:00:00.000Z',
    course: {
      id: COURSE_PHYSICS_ID,
      title: 'Физика',
      coverId: 'cover-physics-orbits',
      color: 'crimson',
    },
    subject: { id: SUBJECT_PHYSICS_ID, name: 'Физика', code: 'PHYS' },
    offeringId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    offeringTitle: 'Физика — весенний поток',
    offeringCode: 'PHYS-1',
    offeringStatus: 'COMPLETED',
    assessmentTypes: ['CREDIT'],
  })
  api.on('GET', '/student/courses', async (request) => {
    if (request.query.page === '2') {
      return {
        body: {
          items: [completedCourse],
          page: 2,
          limit: 20,
          total: 25,
          totalPages: 2,
        },
      }
    }
    if (request.query.status === 'COMPLETED') {
      return {
        body: { items: [completedCourse], page: 1, limit: 20, total: 1, totalPages: 1 },
      }
    }
    if (pending) {
      const reply = await pending
      pending = null
      return reply
    }
    return {
      body: {
        items: [activeCourse, completedCourse],
        page: 1,
        limit: 20,
        total: 25,
        totalPages: 2,
      },
    }
  })

  await page.goto('/space/student/courses')
  await expect(page.getByRole('heading', { level: 1, name: 'Мои курсы' })).toBeVisible()
  const loader = page.getByRole('status').filter({ hasText: 'Загружаем ваши курсы…' })
  await expect(loader).toBeVisible()
  await expect(loader.locator('.hk-loader .hk-leaf')).toHaveCount(7)
  await expect(page.locator('.student-course')).toHaveCount(0)
  release({
    body: {
      items: [activeCourse],
      page: 1,
      limit: 20,
      total: 25,
      totalPages: 2,
    },
  })
  await expect(page.locator('article.student-course')).toHaveCount(1)
  await expect(loader).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 2, name: 'Алгебра' })).toBeVisible()
  await expect(
    page.getByText('Семестр 1 · Осенний семестр · 01.09.2026 — 31.01.2027'),
  ).toBeVisible()
  await expect(page.getByText('Часов:')).toBeVisible()
  await expect(page.getByText('Кредитов:')).toBeVisible()
  await expect(page.getByText('Экзамен', { exact: true })).toBeVisible()
  await expect(page.getByText('Курсовая работа', { exact: true })).toBeVisible()

  await page.getByRole('combobox', { name: 'Статус зачисления' }).click()
  await page.getByRole('option', { name: 'Завершено' }).click()
  await expect(page).toHaveURL(/status=COMPLETED/)
  await expect(page.locator('article.student-course')).toHaveCount(1)
  await expect(page.getByRole('heading', { level: 2, name: 'Физика' })).toBeVisible()
  await expect(page.locator('.hk-notice')).toHaveCount(0)
  expect(api.calls.filter((call) => call.path === '/student/courses').at(-1)?.query.status).toBe(
    'COMPLETED',
  )

  await page.getByRole('button', { name: 'Сбросить' }).click()
  await expect(page).toHaveURL(/\/space\/student\/courses$/)
  await page.getByRole('button', { name: 'Вперёд' }).click()
  await expect(page).toHaveURL(/page=2/)
  await expect(page.locator('article.student-course')).toHaveCount(1)
  expect(api.calls.filter((call) => call.path === '/student/courses').at(-1)?.query.page).toBe('2')

  await page.goto('/space/student/courses?status=COMPLETED&page=2')
  await expect(page.locator('article.student-course')).toHaveCount(1)
  await expect(page.getByRole('combobox', { name: 'Статус зачисления' })).toContainText('Завершено')
  expect(api.calls.filter((call) => call.path === '/student/courses').at(-1)?.query).toMatchObject({
    page: '2',
    status: 'COMPLETED',
  })

  await page.getByRole('button', { name: 'Предстоящие' }).click()
  await expect(page).toHaveURL(/courses\?period=upcoming$/)
  await expect
    .poll(() => api.calls.filter((c) => c.path === '/student/courses').at(-1)?.query.period)
    .toBe('upcoming')
})
test('mobile course shortcut opens the roster and previews changes without applying them', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  const api = await seed(page, ['TEACHER'])
  registerOfferingWorkspace(api)
  api.on('GET', '/courses', () => ({
    body: {
      items: [courseView({ openOfferings: [{ id: OFFERING_ID, name: 'Осень', students: 1 }] })],
      page: 1,
      total: 1,
      totalPages: 1,
      limit: 20,
    },
  }))
  const path = `/courses/${COURSE_ALGEBRA_ID}/offerings/${OFFERING_ID}`
  api.on('GET', path + '/enrollments', () => ({
    body: { items: [], total: 0, page: 1, limit: 20, totalPages: 1 },
  }))
  api.on('GET', path + '/enrollment-diff', () => ({
    body: {
      summary: { add: 1, remove: 0, none: 0 },
      items: [],
      generatedAt: '2026-09-01T10:00:00Z',
    },
  }))
  await page.goto('/space/teacher/courses')
  await page.getByRole('button', { name: /Осень/ }).click()
  await expect(page).toHaveURL(new RegExp('offering=' + OFFERING_ID))
  const alert = page.getByRole('link', { name: /Проверить изменения/ })
  await expect(alert).toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  await alert.click()
  await expect(page).toHaveURL(/panel=sync/)
  expect(api.calls.some((c) => c.method === 'POST')).toBe(false)
})
