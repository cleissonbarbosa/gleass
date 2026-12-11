import { expect, test, type Page } from '@playwright/test'

// The gallery shows every component of the kit, and each section writes what
// its model holds in a status line: these tests use the components as a person
// would, with the pointer and the keyboard, and read the model back from there.

/** Every error the page throws or logs, and every request that fails, from here on. */
function errorsOf(page: Page) {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    // A failed request is told by its response, with its address.
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) errors.push(message.text())
  })
  page.on('response', response => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`)
  })
  return errors
}

async function open(page: Page) {
  await page.goto('/')
  await expect(page.locator('#status')).toHaveText('toques: 0 · último: nenhum')
}

/** The glass hosts on screen (but the slides', whose glass is their own), and how many have drawn. */
function onScreen(page: Page) {
  return page.evaluate(() => {
    const hosts = [...document.querySelectorAll('[data-glass-host]:not([data-glass-slide-root])')].filter(host => {
      const box = host.getBoundingClientRect()
      return box.width > 0 && box.bottom > 0 && box.top < innerHeight && host.checkVisibility()
    })
    return { hosts: hosts.length, ready: hosts.filter(host => host.hasAttribute('data-glass-ready')).length }
  })
}

test('the glass draws, and nothing goes wrong on the way', async ({ page }) => {
  const errors = errorsOf(page)
  await open(page)

  // A host is ready once the engine has drawn its canvas (until then it wears
  // the CSS fallback), and the engine draws what is on screen.
  await expect.poll(() => onScreen(page)).toEqual({ hosts: 8, ready: 8 })
  const canvas = await page.locator('#glass-clear > canvas[data-glass-layer]').evaluate(c => {
    const { width, height } = c as HTMLCanvasElement
    return { width, height }
  })
  expect(canvas.width).toBeGreaterThan(0)
  expect(canvas.height).toBeGreaterThan(0)

  await page.locator('#demo-sweep').scrollIntoViewIfNeeded()
  await expect
    .poll(async () => {
      const { hosts, ready } = await onScreen(page)
      return hosts > 0 && hosts === ready
    })
    .toBe(true)

  await page.waitForTimeout(1000)
  expect(errors).toEqual([])
})

test('a switch answers the space bar, and the model hears it', async ({ page }) => {
  await open(page)
  const control = page.locator('#glass-switch')
  await expect(page.locator('#controls-status')).toContainText('notificações: sim')

  await control.focus()
  await page.keyboard.press('Space')

  await expect(control).toHaveAttribute('aria-checked', 'false')
  await expect(page.locator('#controls-status')).toContainText('notificações: não')
})

test('tabs move with the arrow keys', async ({ page }) => {
  await open(page)
  const tabs = page.locator('ui-segmented-control[aria-label="Intervalo"]')

  await tabs.locator('[value="week"]').focus()
  await page.keyboard.press('ArrowRight')

  await expect(tabs.locator('[value="month"]')).toHaveAttribute('aria-checked', 'true')
  await expect(tabs.locator('[value="month"]')).toBeFocused()
  await expect(page.locator('#surfaces-status')).toContainText('intervalo: month')
})

test('a dialog opens from its button and Escape closes it', async ({ page }) => {
  await open(page)
  const dialog = page.locator('#glass-dialog')
  await expect(dialog).toBeHidden()

  await page.locator('#open-dialog').click()
  await expect(dialog).toBeVisible()
  await expect(page.locator('#surfaces-status')).not.toContainText('diálogo: fechado')

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(page.locator('#surfaces-status')).toContainText('diálogo: fechado')
  await expect(page.locator('#open-dialog')).toBeFocused()
})

test('a select opens and picks with the keyboard', async ({ page }) => {
  await open(page)
  const trigger = page.locator('#demo-select [role="combobox"]')

  await trigger.focus()
  await page.keyboard.press('Enter')
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('#demo-select [role="listbox"]')).toBeVisible()

  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('#popups-status')).not.toContainText('função: nenhuma')
})

test('a pill opens into its card, and Escape hands it back', async ({ page }) => {
  await open(page)
  const status = page.locator('#heavy-status')

  await page.locator('#demo-accordion ui-accordion-trigger button', { hasText: 'Café' }).click()
  await expect(status).toContainText(/aberto: \S/)

  await page.keyboard.press('Escape')
  await expect(status).toContainText('aberto:  ·')
})

test('the search field ranks what it is given', async ({ page }) => {
  await open(page)
  const field = page.locator('#demo-search input')

  await field.click()
  await field.pressSequentially('not')

  await expect(page.locator('#heavy-status')).toContainText('busca: not')
  await expect(page.locator('#demo-search [role="option"]', { hasText: 'Notas' }).first()).toBeVisible()
})

test('a toast arrives and is counted', async ({ page }) => {
  await open(page)

  await page.locator('#demo-toast button').first().click()

  await expect(page.locator('#toast-status')).toContainText('toasts: 1')
  await expect(page.locator('ui-toast').first()).toBeVisible()
})

test('the carousel steps on, and says when it has come to rest', async ({ page }) => {
  await open(page)
  const status = page.locator('#carousel-status')

  await page.locator('#demo-carousel ui-carousel-next button').click()

  await expect(status).toContainText('slide: 2')
  await expect(status).toContainText('repouso: 2')
})

test('a signed page turns behind the sweep', async ({ page }) => {
  await open(page)
  const sign = page.locator('#demo-sweep-sign')

  await sign.click()
  await expect(sign).toHaveAttribute('data-state', 'pending')

  await expect(page.locator('#sweep-status')).toHaveText('páginas viradas: 1', { timeout: 15_000 })
  await expect(sign).toHaveAttribute('data-state', 'success')
  await expect(page.locator('html')).not.toHaveAttribute('data-sweep', /./, { timeout: 15_000 })
})
