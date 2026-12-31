import { test, expect, type Page } from '@playwright/test'
import example from '../../docs/api/lesson-v2.example.json' with { type: 'json' }
const origin = process.env.VITE_API_BASE_URL || 'http://127.0.0.1:3100'
const route = '/space/teacher/courses?course=c&materials=1&section=s&lesson=l'
async function setup(page: Page, fresh = false) {
  let revisionId = 'r1',
    title = 'Функции',
    document: unknown = example,
    publication: unknown,
    fail = false,
    student = false
  const section = () => ({
    id: 's',
    title: 'Программирование',
    description: null,
    revisionId,
    lessons: [{ id: 'l', title }],
  })
  const draft = () => ({ id: 'l', title, revisionId, document, files: [] })
  const cors = {
    'Access-Control-Allow-Origin': 'http://127.0.0.1:4173',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, Range',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
  }
  await page.addInitScript(() => localStorage.setItem('hikma.accessToken', 'test'))
  await page.route(origin + '/**', async (r) => {
    const req = r.request(),
      path = new URL(req.url()).pathname
    const send = (json: unknown, status = 200) => r.fulfill({ status, headers: cors, json })
    if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors })
    if (path === '/auth/me')
      return send({
        id: student ? 'student' : 'teacher',
        roles: [student ? 'STUDENT' : 'TEACHER'],
        firstName: 'Анна',
        lastName: 'Тестова',
        email: 'fiction@example.test',
        isActive: true,
        mustChangePassword: false,
      })
    if (path === '/courses/c') return send({ id: 'c', title: 'Информатика', status: 'ACTIVE' })
    if (path.endsWith('/offerings'))
      return send({
        items: [{ id: 'o', title: 'Поток 1', status: 'ACTIVE', academicTerm: { name: 'Весна' } }],
        totalPages: 1,
      })
    if (path.endsWith('/library')) return send({ items: [], totalPages: 1 })
    if (path.endsWith('/sections')) {
      if (req.method() === 'POST') {
        expect(req.postDataJSON()).toEqual({ title: 'Программирование' })
        return send({ ...section(), lessons: [] }, 201)
      }
      return send(fresh ? [] : [section()])
    }
    if (path.endsWith('/sections/s/lessons') && req.method() === 'POST') {
      title = req.postDataJSON().title
      return send(section(), 201)
    }
    if (path.endsWith('/publications')) {
      if (req.method() === 'GET') return send([])
      expect(req.postDataJSON()).toEqual({ revisionId, offeringIds: ['o'] })
      publication = { ...draft(), publicationId: 'p', readOnly: false, completed: false }
      return send([], 201)
    }
    if (path.endsWith('/outline')) return send({ sections: [section()] })
    if (path.endsWith('/lessons/l')) {
      if (student) return send(publication)
      if (req.method() === 'GET') return send(draft())
      if (fail) return send({ statusCode: 413, code: 'LESSON_BODY_TOO_LARGE' }, 413)
      const body = req.postDataJSON()
      expect(body.expectedRevisionId).toBe(revisionId)
      title = body.title
      document = body.document
      revisionId += 'x'
      return send(section())
    }
    return send({}, 404)
  })
  return {
    student: () => (student = true),
    fail: () => (fail = true),
    empty: () => (document = { schemaVersion: 1, blocks: [] }),
    draft,
  }
}
test('publication stays pinned while the author edits', async ({ page }) => {
  const model = await setup(page)
  await page.goto(route)
  await page.getByRole('button', { name: 'Опубликовать раздел' }).click()
  await page.getByRole('combobox', { name: 'Поток' }).click()
  await page.getByRole('option', { name: /Поток 1/ }).click()
  await page.getByRole('button', { name: 'Опубликовать', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByLabel('Название урока').fill('Новая редакция')
  await page.keyboard.press('Control+s')
  await expect.poll(() => model.draft().title).toBe('Новая редакция')
  model.student()
  await page.goto('/space/student/courses?materials=1&enrollment=e&section=s&lesson=l')
  await expect(page.getByRole('heading', { name: 'Функции' })).toBeVisible()
  await page.getByText('main.mjs', { exact: true }).click()
  await expect(page.locator('.code-line').filter({ hasText: 'console.log' })).toHaveClass(
    /highlighted/,
  )
})
test('empty v1, slash menu, autosave and failed save recovery', async ({ page }) => {
  const model = await setup(page)
  model.empty()
  await page.goto(route)
  const text = page.getByRole('textbox', { name: 'Текст блока' }).first()
  await text.click()
  await page.keyboard.press('/')
  await page.getByLabel('Найти блок').fill('Заголовок')
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Уровень заголовка')).toBeVisible()
  await text.fill('Пример')
  await expect
    .poll(() => model.draft().document)
    .toMatchObject({
      schemaVersion: 2,
      blocks: [{ type: 'heading', content: [{ text: 'Пример' }] }],
    })
  await text.click()
  await page.getByText('＋ Добавить блок', { exact: true }).click()
  await expect(page.getByRole('button', { name: 'Файл', exact: true })).toBeVisible()
  await page.getByLabel('Найти блок').press('Escape')
  model.fail()
  await page.getByLabel('Название урока').fill('Моя копия')
  await page.keyboard.press('Control+s')
  await expect(page.getByRole('alert')).toContainText('размер')
  await page.reload()
  await page.getByText('Восстановить копию').click()
  await expect(page.getByLabel('Название урока')).toHaveValue('Моя копия')
})
test('private playback forwards byte ranges and drops the handle when leaving', async ({
  page,
}) => {
  await setup(page)
  const file = {
    id: 'v',
    fileId: 'f',
    version: 1,
    category: 'AUDIO',
    name: 'example.wav',
    mediaType: 'audio/wav',
    bytes: 16044,
  }
  const headers = {
    'Access-Control-Allow-Origin': 'http://127.0.0.1:4173',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, Range',
    'Access-Control-Expose-Headers': 'Content-Range, Accept-Ranges',
  }
  const bytes = Buffer.alloc(file.bytes)
  bytes.write('RIFF')
  bytes.writeUInt32LE(bytes.length - 8, 4)
  bytes.write('WAVEfmt ', 8)
  bytes.writeUInt32LE(16, 16)
  bytes.writeUInt16LE(1, 20)
  bytes.writeUInt16LE(1, 22)
  bytes.writeUInt32LE(8000, 24)
  bytes.writeUInt32LE(16000, 28)
  bytes.writeUInt16LE(2, 32)
  bytes.writeUInt16LE(16, 34)
  bytes.write('data', 36)
  bytes.writeUInt32LE(16000, 40)
  const ranges: string[] = []
  await page.route(origin + '/courses/c/library**', async (r) => {
    const req = r.request()
    if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers })
    if (new URL(req.url()).pathname.endsWith('/library'))
      return r.fulfill({ headers, json: { items: [file], totalPages: 1 } })
    const range = req.headers().range
    if (!req.headers().authorization || !range) return r.fulfill({ status: 403, headers })
    ranges.push(range)
    const start = Number(range.slice(6).split('-')[0])
    return r.fulfill({
      status: 206,
      headers: {
        ...headers,
        'Content-Type': 'audio/wav',
        'Accept-Ranges': 'bytes',
        'Content-Range': 'bytes ' + start + '-' + (bytes.length - 1) + '/' + bytes.length,
      },
      body: bytes.subarray(start),
    })
  })
  await page.goto(route)
  await page.getByRole('button', { name: 'Библиотека', exact: true }).click()
  await page.getByRole('button', { name: 'Открыть', exact: true }).click()
  const audio = page.locator('audio')
  await expect(audio).toHaveAttribute('src', /\/__lesson_media__\/[\da-f-]+$/)
  await expect.poll(() => audio.evaluate((a) => (a as HTMLAudioElement).duration)).toBe(1)
  expect(ranges.length).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Скрыть', exact: true }).click()
  await expect(audio).toHaveCount(0)
})
test('Back dismisses active layers before leaving the lesson', async ({ page }) => {
  const model = await setup(page)
  model.empty()
  await page.goto(route)
  const text = page.getByRole('textbox', { name: 'Текст блока' })
  await text.fill('ПерваяВторая')
  await text.press('End')
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Enter')
  await expect(text).toHaveCount(2)
  await expect(text.last()).toHaveText('Вторая')
  await page.keyboard.press('Backspace')
  await expect(text).toHaveText('ПерваяВторая')
  await page.getByText('＋ Добавить блок', { exact: true }).click()
  await expect(page.getByLabel('Найти блок')).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByText('Предпросмотр', { exact: true }).click()
  await page.getByRole('button', { name: 'Библиотека', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('К редактированию')).toBeVisible()
  await page.goBack()
  await expect(text).toHaveText('ПерваяВторая')
})
test('create a section, add a lesson, save before Back and return with Forward', async ({
  page,
}) => {
  const model = await setup(page, true)
  model.empty()
  await page.goto('/space/teacher/courses?course=c&materials=1')
  await page.getByText('Создать раздел', { exact: true }).click()
  await page.getByRole('textbox', { name: 'Название' }).fill('Программирование')
  await page.getByRole('button', { name: 'Создать', exact: true }).click()
  await page.getByText('Добавить урок', { exact: true }).click()
  await page.getByRole('textbox', { name: 'Название' }).fill('Новый урок')
  await page.getByRole('textbox', { name: 'Название' }).press('Enter')
  await expect(page.getByLabel('Название урока')).toHaveValue('Новый урок')
  const text = page.getByRole('textbox', { name: 'Текст блока' })
  await text.fill('Первый абзац')
  await page.goBack()
  await expect(page.getByText('Добавить урок', { exact: true })).toBeVisible()
  expect(model.draft().document).toMatchObject({
    blocks: [{ content: [{ text: 'Первый абзац' }] }],
  })
  await page.goForward()
  await expect(text).toHaveText('Первый абзац')
  for (const width of [1440, 1366, 1920, 1024, 768, 390, 360]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    if (process.env.LEARNING_SHOTS)
      await page.screenshot({ path: '/tmp/workspace-' + width + '.png' })
  }
})
test('choose the correct file version from a block and save it', async ({ page }) => {
  const model = await setup(page)
  model.empty()
  await page.route(origin + '/courses/c/library**', async (r) => {
    const headers = {
      'Access-Control-Allow-Origin': 'http://127.0.0.1:4173',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    }
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers })
    return r.fulfill({
      headers,
      json: {
        totalPages: 1,
        items: [1, 2].map((version) => ({
          id: 'v' + version,
          fileId: 'f',
          version,
          category: 'AUDIO',
          name: 'Аудио ' + version,
          mediaType: 'audio/wav',
          bytes: 24000,
        })),
      },
    })
  })
  await page.goto(route)
  await page.getByRole('textbox', { name: 'Текст блока' }).press('/')
  await page.getByRole('button', { name: 'Аудио', exact: true }).click()
  await page.getByText('Выбрать в библиотеке').click()
  await page.getByLabel('Найти файл').fill('Аудио 2')
  await page.getByText('Вставить в урок').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.keyboard.press('Control+s')
  await expect
    .poll(() => model.draft().document)
    .toMatchObject({ blocks: [{ type: 'audio', fileVersionId: 'v2' }] })
})
