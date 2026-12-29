import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
async function story(page: Page, id: string, theme = 'paper') {
  await page.goto('/iframe.html?viewMode=story&id=components--' + id + '&globals=theme:' + theme)
  await expect(page.locator('main h1')).toBeVisible()
  await page.evaluate(async () => {
    await document.fonts.ready
  })
}
test('Enter отправляет один раз, вспомогательные кнопки не отправляют', async ({ page }) => {
  await story(page, 'form-field')
  const score = page.getByLabel('Баллы', { exact: false }).first()
  const top = (await score.boundingBox())?.y
  await score.fill('85')
  expect((await score.boundingBox())?.y).toBe(top)
  await score.press('Enter')
  await page.getByLabel('Пароль', { exact: true }).focus()
  await page.getByRole('button', { name: 'Показать пароль' }).click()
  await expect(page.getByLabel('Пароль', { exact: true })).toBeFocused()
  await page.getByRole('button', { name: 'Очистить баллы' }).click()
  await expect(page.getByRole('status')).toHaveText('Отправок — 1')
})
test('загрузка сохраняет геометрию', async ({ page }) => {
  await story(page, 'button')
  const buttons = page.getByRole('button', { name: 'Добавить' })
  await expect(buttons).toHaveCount(5)
  await expect(buttons.last()).toBeDisabled()
  await expect(buttons.last()).toHaveAttribute('aria-busy', 'true')
  const sizes = await buttons.evaluateAll((nodes) =>
    nodes.map((el) => [el.clientWidth, el.getBoundingClientRect().height]),
  )
  expect(sizes.slice(0, 3).map((s) => s[1])).toEqual([32, 40, 48])
  expect(sizes[3]).toEqual(sizes[4])
})
test('выбор с клавиатуры и отмена', async ({ page }) => {
  await story(page, 'select')
  const trigger = page.getByRole('combobox', { name: /Тема/ })
  await trigger.press('Enter')
  await expect(page.getByRole('option', { name: 'Поиск' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('option', { name: 'Сортировка' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(trigger).toHaveText('Сортировка')
  await expect(trigger).toBeFocused()
  await trigger.press('Enter')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await expect(trigger).toHaveText('Сортировка')
})
test('календарь: выбор даты, стрелки, Escape, границы и очистка', async ({ page }) => {
  await story(page, 'date-picker')
  const trigger = page.getByRole('button', { name: /Дата начала/ })
  await expect(trigger).toContainText('01.09.2026')
  await trigger.focus()
  await page.keyboard.press('Enter')
  const calendar = page.locator('.hk-datepicker')
  await expect(calendar).toBeVisible()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(calendar.locator('.date-heading')).toHaveText('Сентябрь 2026')
  await expect(calendar.locator('.date-weekday')).toHaveCount(7)
  await expect(calendar.locator('[data-value="2026-09-01"]')).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(calendar.locator('[data-value="2026-09-02"]')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(calendar).toHaveCount(0)
  await expect(trigger).toContainText('02.09.2026')
  await expect(trigger).toBeFocused()
  await expect(page.getByRole('status')).toContainText('Начало: 2026-09-02')

  await page.keyboard.press('Enter')
  const reopened = page.locator('.hk-datepicker')
  await expect(reopened).toBeVisible()
  await expect(reopened.locator('[data-value="2026-09-02"]')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(reopened.locator('[data-value="2026-09-09"]')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(reopened).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await expect(trigger).toContainText('02.09.2026')

  await page.keyboard.press('Delete')
  await expect(trigger).toContainText('дд.мм.гггг')
  await expect(page.getByRole('status')).toContainText('Начало: —')

  const endTrigger = page.getByRole('button', { name: /Дата окончания/ })
  await endTrigger.click()
  const bounded = page.locator('.hk-datepicker')
  await expect(bounded).toBeVisible()
  const early = bounded.locator('[data-value="2026-08-31"]')
  await expect(early).toHaveAttribute('aria-disabled', 'true')
  await early.click({ force: true })
  await expect(bounded).toBeVisible()
  await bounded.locator('[data-value="2026-09-15"]').click()
  await expect(bounded).toHaveCount(0)
  await expect(endTrigger).toContainText('15.09.2026')
  await expect(endTrigger).toBeFocused()

  const disabledTrigger = page.getByRole('button', { name: /Архивная дата/ })
  await expect(disabledTrigger).toBeDisabled()
  await expect(disabledTrigger).toContainText('30.06.2026')
})

test('подписи, смешанное состояние и пробел', async ({ page }) => {
  await story(page, 'checkbox')
  const all = page.getByRole('checkbox', { name: 'Все главы' })
  await expect(all).toBeChecked({ indeterminate: true })
  await page.getByText('Все главы', { exact: true }).click()
  await expect(all).toBeChecked()
  await all.press('Space')
  await expect(all).not.toBeChecked()
  await story(page, 'switch')
  const toggle = page.getByRole('switch', { name: 'Показывать номера строк' })
  await toggle.press('Space')
  await expect(toggle).not.toBeChecked()
})
test('диалог, два Escape, выбор и сохранение с клавиатуры', async ({ page }) => {
  await story(page, 'dialog')
  const trigger = page.getByRole('button', { name: 'Выбрать тему' })
  const dialog = page.getByRole('dialog')
  const select = page.getByRole('combobox')
  await trigger.press('Enter')
  await expect(select).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('listbox')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(select).toBeFocused()
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await expect(page.getByText('Тема сохранена')).toHaveCount(0)
  await page.keyboard.press('Enter')
  await expect(select).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('option', { name: 'Поиск' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('option', { name: 'Сортировка' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(select).toHaveText('Сортировка')
  await expect(select).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Сохранить' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('li.hk-notice')).toHaveText('Тема сохранена')
  await expect(trigger).toBeFocused()
  await expect(page.locator('.veil')).toHaveCount(0)
  await expect(page.locator('body')).not.toHaveCSS('pointer-events', 'none')
  await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden')
})
test('команды пропускают недоступный пункт и возвращают фокус', async ({ page }) => {
  await story(page, 'dropdown-menu')
  const trigger = page.getByRole('button', { name: 'Действия' })
  await trigger.press('Enter')
  await expect(page.getByRole('menuitem', { name: 'Создать копию' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('menuitem', { name: 'Удалить' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await trigger.press('Enter')
  await expect(page.getByRole('menuitem', { name: 'Создать копию' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status')).toContainText('Создать копию')
  await expect(trigger).toBeFocused()
})
test('подсказка закрывается по Escape', async ({ page }) => {
  await story(page, 'tooltip')
  const button = page.getByRole('button', { name: 'Закладка' })
  await button.focus()
  await expect(page.getByRole('tooltip')).toBeAttached()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('tooltip')).toHaveCount(0)
  await expect(button).toBeFocused()
  await button.hover()
  await expect(page.getByRole('tooltip')).toBeAttached()
})
test('очередь, пауза по наведению и фокусу, закрытие', async ({ page }) => {
  await story(page, 'toast')
  const save = page.getByRole('button', { name: 'Сохранить черновик' })
  await save.click()
  await expect(save).toBeFocused()
  const notice = page.locator('li.hk-notice')
  await expect(notice).toHaveText('Черновик сохранён')
  await page.getByRole('button', { name: 'Скопировать ссылку' }).click()
  await expect(notice).toHaveCount(2)
  await notice.first().hover()
  await page.waitForTimeout(5100)
  await expect(notice).toHaveText(['Черновик сохранён', 'Ссылка скопирована'])
  await page.getByRole('button', { name: 'Закрыть уведомление' }).first().click()
  await expect(notice).toHaveCount(1)
  await expect(notice).toHaveText('Ссылка скопирована')
  await page.getByRole('button', { name: 'Закрыть уведомление' }).focus()
  await page.mouse.move(1, 1)
  await page.waitForTimeout(5100)
  await expect(notice).toBeVisible()
  await save.focus()
  await expect(notice).toHaveCount(0, { timeout: 6500 })
})

const examples = [
  'accordion',
  'button',
  'icon-button',
  'input',
  'password-input',
  'textarea',
  'form-field',
  'checkbox',
  'switch',
  'select',
  'date-picker',
  'badge',
  'note',
  'skeleton',
  'dialog',
  'dropdown-menu',
  'tooltip',
  'toast',
]
async function reveal(page: Page, id: string) {
  if (id === 'dialog') await page.getByRole('button', { name: 'Выбрать тему' }).click()
  else if (id === 'dropdown-menu') await page.getByRole('button', { name: 'Действия' }).click()
  else if (id === 'select') await page.getByRole('combobox').first().click()
  else if (id === 'date-picker') await page.getByRole('button', { name: /Дата начала/ }).click()
  else if (id === 'tooltip') await page.getByRole('button', { name: 'Закладка' }).hover()
  else if (id === 'toast') await page.getByRole('button', { name: 'Сохранить черновик' }).click()
  else return false
  await expect(page.locator('.hk-flyout').first()).toBeVisible()
  await page
    .locator('.hk-flyout')
    .first()
    .evaluate(async (el) => {
      await Promise.all(el.getAnimations().map((anim) => anim.finished))
    })
  return true
}
for (const theme of ['paper', 'night']) {
  test('axe ' + theme, async ({ page }) => {
    test.setTimeout(90000)
    async function audit(id: string, open = false) {
      // Reka hides the page landmarks under modal lists. Scan the entire document
      // for WCAG rules in that state, and the portalled widget for all rules.
      const scan = new AxeBuilder({ page })
      const { violations } = await (
        open ? scan.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']) : scan
      ).analyze()
      if (open) {
        const widget = await new AxeBuilder({ page }).include('.hk-flyout').analyze()
        expect
          .soft(
            widget.violations.map((v) => v.id),
            id,
          )
          .toEqual([])
      }
      expect
        .soft(
          violations.map((v) => [v.id, v.nodes[0]?.target, v.nodes[0]?.failureSummary]),
          id,
        )
        .toEqual([])
    }
    for (const id of examples) {
      await story(page, id, theme)
      // Measure settled text contrast. Only the host entrance finishes, the leaves loop.
      if (id === 'skeleton') {
        await page.locator('.hk-loading-region').evaluate(async (el) => {
          await Promise.all(el.getAnimations().map((animation) => animation.finished))
        })
      }
      await audit(id)
      if (await reveal(page, id)) await audit(id + ' open', true)
    }
  })
  test('локальная тема порталов ' + theme, async ({ page }) => {
    const local = theme === 'paper' ? 'night' : 'paper'
    for (const id of ['dialog', 'dropdown-menu', 'tooltip', 'toast', 'date-picker']) {
      await story(page, id, theme)
      await page
        .getByRole('button', { name: local === 'night' ? 'Ночь' : 'Бумага', exact: true })
        .click()
      await reveal(page, id)
      const portal = page.locator('.hk-flyout').first()
      await expect(portal).toHaveAttribute('data-theme', local)
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      await expect(portal).toHaveCSS('color-scheme', local === 'night' ? 'dark' : 'light')
      const expected = await page
        .locator('main [data-theme]')
        .first()
        .evaluate((el) => {
          const probe = document.createElement('span')
          probe.style.cssText =
            'color:var(--hk-text-primary);background:var(--hk-bg-surface);outline-color:var(--hk-focus-ring)'
          el.append(probe)
          const css = getComputedStyle(probe)
          const values = { color: css.color, bg: css.backgroundColor, ring: css.outlineColor }
          probe.remove()
          return values
        })
      await expect(portal).toHaveCSS('color', expected.color)
      await expect(portal).toHaveCSS('background-color', expected.bg)
      if (id === 'dialog') {
        await page.getByRole('combobox').press('Enter')
        const option = page.getByRole('option', { name: 'Поиск' })
        await expect(option).toBeFocused()
        await expect(option).toHaveCSS('outline-color', expected.ring)
        const list = page.getByRole('listbox')
        await expect(list).toHaveAttribute('data-theme', local)
        await page
          .locator('main [data-theme]')
          .first()
          .evaluate((el, value) => el.setAttribute('data-theme', value), theme)
        await expect(list).toHaveAttribute('data-theme', theme)
        await expect(portal).toHaveAttribute('data-theme', theme)
      }
    }
  })
}
for (const [width, height] of [
  [390, 844],
  [1366, 768],
  [1440, 900],
] as const) {
  test('размеры и раскрытые элементы ' + width, async ({ page }) => {
    test.setTimeout(60000)
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const errors: string[] = []
    page.on('pageerror', (err) => errors.push(err.message))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })
    for (const theme of ['paper', 'night']) {
      for (const id of examples) {
        await story(page, id, theme)
        await reveal(page, id)
        if (id === 'dialog') {
          await page.getByRole('combobox').click()
          await page.getByRole('option', { name: /Динамическое/ }).click()
          await expect(page.getByRole('combobox')).toContainText('последовательности')
        }
        const issues = await page.evaluate(() => {
          const nodes = [
            document.documentElement,
            ...document.querySelectorAll<HTMLElement>('main *, .hk-flyout, .hk-flyout *'),
          ]
          return nodes
            .filter((el) => {
              if (!el.clientWidth || el.clientWidth <= 1 || el.closest('svg')) return false
              const rect = el.getBoundingClientRect()
              const style = getComputedStyle(el)
              return (
                (el.scrollWidth > el.clientWidth + 1 &&
                  !(
                    el.matches('.hk-entry.trigger > .hk-select-label') &&
                    style.whiteSpace === 'nowrap' &&
                    style.overflowX === 'hidden' &&
                    style.textOverflow === 'ellipsis'
                  )) ||
                (style.overflowY === 'hidden' && el.scrollHeight > el.clientHeight + 1) ||
                (el.matches('.hk-flyout') &&
                  (rect.left < 0 ||
                    rect.right > innerWidth ||
                    rect.top < 0 ||
                    rect.bottom > innerHeight))
              )
            })
            .map((el) => el.tagName + '.' + el.className)
        })
        expect.soft(issues, id + ' ' + theme).toEqual([])
        expect.soft(errors.splice(0), id).toEqual([])
      }
    }
  })
}

test('короткий экран, длинное значение, отмена и явное закрытие', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 260 })
  await story(page, 'dialog')
  const trigger = page.getByRole('button', { name: 'Выбрать тему' })
  await trigger.click()
  const dialog = page.getByRole('dialog')
  await page.getByRole('combobox').click()
  await page.getByRole('option', { name: /Динамическое/ }).click()
  await page.getByRole('button', { name: 'Отмена' }).click()
  await expect(trigger).toBeFocused()
  await expect(page.locator('li.hk-notice')).toHaveCount(0)
  await trigger.click()
  await expect(page.getByRole('combobox')).toHaveText('Выберите вариант')
  await page.keyboard.press('Shift+Tab')
  await expect(dialog.locator(':focus')).toHaveCount(1)
  await page.getByRole('button', { name: 'Закрыть диалог' }).click()
  await expect(trigger).toBeFocused()
})
test('контраст реальных границ, подписей и фокуса', async ({ page }) => {
  for (const theme of ['paper', 'night']) {
    await story(page, 'input', theme)
    const field = page.getByRole('textbox').first()
    await field.evaluate(
      (el) => (el.parentElement!.style.backgroundColor = 'var(--hk-bg-selected)'),
    )
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const check = async () =>
      field.evaluate((el) => {
        // Composite actual CSS colors on the adjacent surface, including alpha.
        const ctx = document.createElement('canvas').getContext('2d')!
        function luminance(...layers: string[]) {
          ctx.clearRect(0, 0, 1, 1)
          for (const color of layers) {
            ctx.fillStyle = color
            ctx.fillRect(0, 0, 1, 1)
          }
          const data = ctx.getImageData(0, 0, 1, 1).data
          if (data[3] !== 255) throw new Error('Unresolved surface')
          return [0.2126, 0.7152, 0.0722].reduce((sum, w, i) => {
            const x = data[i]! / 255
            return sum + w * (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
          }, 0)
        }
        const style = getComputedStyle(el)
        const surface = getComputedStyle(el.parentElement!).backgroundColor
        function ratio(a: number, b: number) {
          return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
        }
        return {
          border: ratio(
            luminance(surface),
            luminance(surface, style.backgroundColor, style.borderColor),
          ),
          text: ratio(
            luminance(surface, style.backgroundColor),
            luminance(surface, style.backgroundColor, style.color),
          ),
          ring: ratio(luminance(surface), luminance(surface, style.outlineColor)),
        }
      })
    const initial = await check()
    expect(initial.border).toBeGreaterThanOrEqual(3)
    expect(initial.text).toBeGreaterThanOrEqual(4.5)
    await page.keyboard.press('Tab')
    await expect(field).toBeFocused()
    await expect(field).toHaveCSS('outline-style', 'solid')
    expect((await check()).ring).toBeGreaterThanOrEqual(3)
  }
})
test('ограничение движения и системные цвета', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'active' })
  await story(page, 'skeleton')
  await expect(page.locator('main [aria-hidden=true] > div').first()).toHaveCSS(
    'animation-name',
    'none',
  )
  await story(page, 'switch')
  await page.keyboard.press('Tab')
  await expect(page.locator('.track').first()).toHaveCSS('outline-style', 'solid')
  await expect(page.locator('.track').first()).toHaveCSS('border-top-style', 'solid')
  await page.keyboard.press('Space')
  await expect(page.getByRole('switch').first()).not.toBeChecked()
})

test('смена темы в открытом диалоге и размонтирование story', async ({ page }) => {
  await page.goto('/?path=/story/components--dialog')
  const preview = page.frameLocator('#storybook-preview-iframe')
  await preview.getByRole('button', { name: 'Выбрать тему' }).click()
  const modal = preview.getByRole('dialog')
  await expect(modal).toHaveAttribute('data-theme', 'paper')
  const before = await modal.evaluate((el) => getComputedStyle(el).backgroundColor)
  await page.getByText('Бумага', { exact: true }).first().click()
  await page.getByText('Ночь', { exact: true }).first().click()
  await expect(modal).toHaveAttribute('data-theme', 'night')
  await expect(modal).not.toHaveCSS('background-color', before)
  await preview.getByRole('combobox').click()
  await expect(preview.getByRole('listbox')).toBeVisible()
  await page.getByText('Текстовое поле', { exact: true }).first().click()
  await expect(preview.getByRole('textbox').first()).toBeVisible()
  await expect(preview.locator('.veil,.hk-flyout')).toHaveCount(0)
  await expect(preview.locator('body')).not.toHaveCSS('pointer-events', 'none')
  await expect(preview.locator('body')).not.toHaveCSS('overflow', 'hidden')
  await preview.getByRole('textbox').first().click()
  await expect(preview.getByRole('textbox').first()).toBeFocused()
})
test('сенсорные цели и ввод с новой строки', async ({ browser, baseURL }) => {
  const page = await browser.newPage({
    baseURL,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  })
  try {
    await story(page, 'icon-button')
    for (const button of await page.locator('main button').all()) {
      const box = await button.boundingBox()
      expect(box?.width).toBeGreaterThanOrEqual(44)
      expect(box?.width).toBe(box?.height)
    }
    await story(page, 'textarea')
    const field = page.getByRole('textbox').first()
    await expect(field).toHaveCSS('font-size', '16px')
    await field.fill('Ёж')
    await field.press('Enter')
    await expect(field).toHaveValue('Ёж\n')
  } finally {
    await page.close()
  }
})

for (const theme of ['paper', 'night']) {
  test('переходы полей и обратимое движение глаза ' + theme, async ({ page }) => {
    for (const id of ['input', 'textarea', 'select', 'password-input']) {
      await story(page, id, theme)
      const field = page.locator('.hk-entry:enabled').first()
      const box = await field.boundingBox()
      const clear = 'rgba(0, 0, 0, 0)'
      await expect(field).toHaveCSS('transition-duration', '0.18s')
      for (const focused of [true, false]) {
        const transitions = await field.evaluate((el, focus) => {
          if (focus) (el as HTMLElement).focus()
          else (el as HTMLElement).blur()
          return el.getAnimations().map((a) => (a as CSSTransition).transitionProperty)
        }, focused)
        expect(transitions).toEqual(expect.arrayContaining(['outline-color', 'border-top-color']))
        await field.evaluate((el) => Promise.allSettled(el.getAnimations().map((a) => a.finished)))
        expect(await field.boundingBox()).toEqual(box)
        expect(
          await field.evaluate((el) => getComputedStyle(el).outlineColor === 'rgba(0, 0, 0, 0)'),
        ).toBe(!focused)
      }
      if (id !== 'password-input') continue
      const eye = page.locator('button.toggle:enabled').first()
      await eye.hover()
      await expect(eye).toHaveCSS('background-color', clear)
      await expect
        .poll(() =>
          eye.evaluate((el) => {
            const bg = getComputedStyle(el, '::before')
            return [bg.inset, bg.backgroundColor !== 'rgba(0, 0, 0, 0)']
          }),
        )
        .toEqual(['4px', true])
      const line = eye.locator('svg .slash')
      await expect(line).toHaveCSS('transition-duration', '0.24s')
      const original = await line.elementHandle()
      for (const type of ['text', 'password', 'text']) {
        await eye.click()
        await expect(field).toHaveAttribute('type', type)
      }
      expect(await original.evaluate((el) => el.isConnected)).toBe(true)
      await expect(line).toHaveCSS('stroke-dashoffset', '0px')
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await eye.click()
      await expect(line).toHaveCSS('transition-duration', '0s')
      await expect(line).toHaveCSS('stroke-dashoffset', '1.1px')
      expect(await field.boundingBox()).toEqual(box)
    }
  })
  test('указатель и клавиатура в Select ' + theme, async ({ page }) => {
    for (const id of ['select', 'dialog']) {
      await story(page, id, theme)
      if (id === 'dialog') await page.getByRole('button', { name: 'Выбрать тему' }).click()
      const trigger = page.getByRole('combobox').first()
      const option = (name: string) => page.getByRole('option', { name })
      const selected = option('Поиск')
      const neighbor = option('Сортировка')
      const disabled = option('Графы')
      await trigger.click()
      await selected.click()
      await expect(page.getByRole('listbox')).toHaveCount(0)
      await trigger.click()
      await expect(selected).toBeFocused()
      await expect(selected).toHaveCSS('outline-style', 'none')
      await expect(selected.locator('svg')).toBeVisible()
      const [bg, ink, subtle] = await selected.evaluate((el) => {
        const probe = document.createElement('span')
        el.append(probe)
        const colors = ['bg-selected', 'brand-ink', 'bg-subtle'].map((token) => {
          probe.style.color = 'var(--hk-' + token + ')'
          return getComputedStyle(probe).color
        })
        probe.remove()
        return colors as [string, string, string]
      })
      const clear = 'rgba(0, 0, 0, 0)'
      await disabled.hover()
      await expect(disabled).toHaveCSS('background-color', clear)
      await neighbor.hover()
      await expect(neighbor).toHaveCSS('background-color', subtle)
      await expect(selected).toHaveCSS('background-color', bg)
      await expect(selected).toHaveCSS('color', ink)
      await expect(selected).toHaveCSS('font-weight', '500')
      await page.keyboard.press('ArrowDown')
      const next = option('Динамическое')
      await expect(next).toBeFocused()
      await expect(next).toHaveCSS('outline-style', 'solid')
      await expect(neighbor).toHaveCSS('background-color', clear)
      await selected.hover()
      await expect(selected).toHaveCSS('outline-style', 'none')
      await expect(selected).toHaveCSS('background-color', bg)
    }
  })
  test('стек из восьми уведомлений ' + theme, async ({ page }) => {
    await page.setViewportSize(
      theme === 'night' ? { width: 390, height: 844 } : { width: 1366, height: 768 },
    )
    await story(page, 'toast', theme)
    await page.getByRole('button', { name: 'Показать 8 уведомлений' }).click()
    const rows = page.locator('li.hk-notice')
    const ids = () =>
      rows.evaluateAll((els) => els.map((el) => Number(el.getAttribute('data-notice'))))
    const fits = () =>
      rows.evaluateAll((els) => {
        const boxes = els.map((el) => el.getBoundingClientRect())
        return boxes.every(
          (box, i) =>
            box.top >= 0 &&
            box.bottom <= innerHeight &&
            (!i || box.top - (boxes[i - 1]?.bottom ?? 0) >= 7.5),
        )
      })
    await expect.poll(ids).toEqual([1, 2, 3, 4])
    await expect.poll(fits).toBe(true)
    await page.keyboard.press('F8')
    await expect(page.locator('.hk-viewport')).toBeFocused()
    // Isolate the close movement from the initial four entry animations.
    await rows.evaluateAll((els) =>
      Promise.all(els.flatMap((el) => el.getAnimations().map((a) => a.finished))),
    )
    const motion = await rows.nth(1).evaluate(async (el) => {
      const neighbor = el.nextElementSibling as HTMLElement
      const top = neighbor.getBoundingClientRect().top
      el.querySelector('button')!.click()
      for (let frame = 0; frame < 60; frame++) {
        await new Promise(requestAnimationFrame)
        const animation = neighbor.getAnimations().find((a) => a.id === 'hk-stack')
        if (animation) {
          await animation.finished
          return [
            animation.effect?.getTiming().duration,
            neighbor.getBoundingClientRect().top < top,
          ]
        }
      }
      return []
    })
    expect(motion).toEqual([180, true])
    await expect.poll(ids).toEqual([1, 3, 4, 5])
    await expect.poll(fits).toBe(true)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (const last of [6, 7, 8]) {
      await rows.first().getByRole('button').click()
      await expect(rows.last()).toHaveAttribute('data-notice', String(last))
      expect(await fits()).toBe(true)
      expect(await rows.evaluateAll((els) => els.flatMap((el) => el.getAnimations()).length)).toBe(
        0,
      )
    }
    await page.setViewportSize({ width: 360, height: 210 })
    await expect.poll(() => rows.count()).toBeLessThan(4)
    await expect(rows.first()).toHaveAttribute('data-notice', '5')
    await expect.poll(fits).toBe(true)
  })
}

test('десять быстрых вызовов без наложений и с таймером от показа', async ({ page }) => {
  await story(page, 'toast')
  const rows = page.locator('li.hk-notice')
  const gaps = await page
    .getByRole('button', { name: 'Сохранить черновик' })
    .evaluate(async (button) => {
      const distances: number[] = []
      for (let i = 0; i < 30; i++) {
        if (i < 10) (button as HTMLButtonElement).click()
        await new Promise(requestAnimationFrame)
        const boxes = Array.from(document.querySelectorAll('li.hk-notice'), (el) =>
          el.getBoundingClientRect(),
        )
        boxes.forEach((rect, index) => {
          const previous = boxes[index - 1]
          if (previous) distances.push(rect.top - previous.bottom)
        })
      }
      return distances
    })
  expect(gaps.length).toBeGreaterThan(0)
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(7)
  await expect(rows).toHaveCount(4)
  await expect
    .poll(
      () =>
        rows.evaluateAll((els) =>
          els
            .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
            .map((el) => Number(el.getAttribute('data-notice'))),
        ),
      { timeout: 6500 },
    )
    .toEqual([5, 6, 7, 8])
})

test('загрузка разворачивает затухание при повторном запросе и плавно меняет высоту', async ({
  page,
}) => {
  await story(page, 'skeleton')
  const box = page.locator('.hk-loading-region')
  const button = page.getByRole('button', { name: 'Завершить загрузку' })
  await expect(box.getByRole('status')).toBeVisible()
  const original = await box.boundingBox()
  await box.evaluate((el) => {
    const animate = el.animate.bind(el)
    el.animate = (frames, options) => {
      const animation = animate(frames, options)
      if (Array.isArray(frames) && frames[1]?.opacity === 0) {
        animation.playbackRate = 0.05
      }
      return animation
    }
  })
  await button.click()
  await expect
    .poll(() => box.evaluate((el) => el.getAnimations().some((a) => a.playbackRate === 0.05)))
    .toBe(true)
  await page.getByRole('button', { name: 'Повторить загрузку' }).press('Enter')
  await expect(box.getByRole('status')).toHaveText('Загружаем главу…')
  await expect(box).toHaveCSS('opacity', '1')
  expect(await box.boundingBox()).toEqual(original)
  await box.evaluate((el) => {
    Reflect.deleteProperty(el, 'animate')
  })
  await button.press('Enter')
  await expect(box.getByRole('status')).toHaveText('Глава доступна')
  await expect.poll(() => box.evaluate((el) => el.getAnimations().length)).toBe(0)
  expect((await box.boundingBox())!.height).toBeLessThan(original!.height)
  await expect(page.getByRole('button', { name: 'Повторить загрузку' })).toBeFocused()
})

test('длинный выбор остаётся однострочным и доступен целиком', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await story(page, 'select')
  const trigger = page.getByRole('combobox').first()
  const height = await trigger.evaluate((el) => el.clientHeight)
  await trigger.click()
  const option = page.getByRole('option', { name: /Динамическое/ })
  const label = await option.innerText()
  await option.click()
  await expect(page.getByRole('listbox')).toHaveCount(0)
  await expect(trigger).not.toBeFocused()
  await trigger.hover()
  await expect(trigger).toHaveAttribute('title', label)
  expect(await trigger.evaluate((el) => el.clientHeight)).toBe(height)
  await expect(trigger).toHaveText(label)
})
test('описание оставляет строку в запасе, растёт и сокращается', async ({ page }) => {
  await story(page, 'textarea')
  const field = page.locator('textarea:enabled').first()
  const height = () => field.evaluate((el) => el.clientHeight)
  const initial = await height()
  const line = await field.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight))
  await expect(field).toHaveCSS('resize', 'none')
  await field.fill('1\n2\n3')
  expect(await height()).toBe(initial)
  await field.fill('1\n2\n3\n4')
  await expect.poll(height).toBeGreaterThanOrEqual(initial + line - 1)
  await field.fill('')
  await expect.poll(height).toBe(initial)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await field.fill('1\n2\n3\n4\n5')
  expect(await height()).toBeGreaterThanOrEqual(initial + line * 2 - 1)
})

test('аккордеон управляется с клавиатуры и учитывает сокращение движения', async ({ page }) => {
  await story(page, 'accordion')
  const trigger = page.getByRole('button', { name: 'Параметры потока' })
  const panel = page.locator('.hk-collapse')
  await trigger.press('Enter')
  await expect(panel).toBeVisible()
  await expect(panel).toHaveCSS('transition-property', /grid-template-rows/)
  await trigger.press('Space')
  await expect(panel).toBeHidden()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await trigger.click()
  await expect(panel).toHaveCSS('transition-duration', '0s')
  await expect(panel).toBeVisible()
})

test('повторный клик закрывает Select без возврата фокуса, Escape возвращает фокус', async ({
  page,
}) => {
  await story(page, 'select')
  const trigger = page.getByRole('combobox').first()
  await reveal(page, 'select')
  // The modal list intercepts clicks outside, including the trigger's position.
  const box = await page.locator('.hk-entry.trigger').first().boundingBox()
  if (!box) throw new Error('Нет кнопки выбора')
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(page.getByRole('listbox')).toHaveCount(0)
  await expect(trigger).not.toBeFocused()
  await trigger.click()
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  expect(
    await trigger.evaluate(
      (el) =>
        parseFloat(getComputedStyle(el).outlineOffset) +
        parseFloat(getComputedStyle(el).outlineWidth),
    ),
  ).toBeLessThanOrEqual(0)
})
