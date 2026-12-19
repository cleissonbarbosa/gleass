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

/**
 * The glass hosts on screen, and how many have drawn: but the slides', whose glass is their own,
 * and the lenses', which draw only while they move (at rest, the tab's highlight is CSS).
 */
function onScreen(page: Page) {
  return page.evaluate(() => {
    const hosts = [...document.querySelectorAll('[data-glass-host]:not([data-glass-slide-root])')].filter(host => {
      if (host.querySelector(':scope > canvas[data-glass-lens]')) return false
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

test('switch and checkbox hints describe the control and remain clickable', async ({ page }) => {
  await open(page)
  const toggle = page.locator('#glass-switch')
  await expect(toggle).toHaveAccessibleName('Notificações')
  await expect(toggle).toHaveAccessibleDescription('Avisos de novos cartões')
  await page.getByText('Avisos de novos cartões').click()
  await expect(toggle).not.toBeChecked()

  const checkbox = page.locator('#glass-checkbox')
  await expect(checkbox).toHaveAccessibleName('Lembrar este aparelho')
  await expect(checkbox).toHaveAccessibleDescription('Somente em dispositivos pessoais')
  await page.getByText('Somente em dispositivos pessoais').click()
  await expect(checkbox).toBeChecked()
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

test('a form dialog ignores outside presses but Escape closes it', async ({ page }) => {
  await open(page)
  const dialog = page.locator('#glass-dialog')
  await expect(dialog).toBeHidden()

  await page.locator('#open-dialog').click()
  await expect(dialog).toBeVisible()
  await expect(page.locator('#surfaces-status')).not.toContainText('diálogo: fechado')

  const root = page.locator('ui-dialog')
  await root.evaluate(el => el.addEventListener('dismissattempt', event => {
    el.setAttribute('data-attempt', (event as CustomEvent).detail.reason)
  }, { once: true }))
  await page.mouse.click(10, 10)
  await expect(root).toHaveAttribute('data-attempt', 'outside-press')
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

test('the clear button empties the input and notifies the model', async ({ page }) => {
  await open(page)
  const email = page.locator('#glass-input')
  await email.fill('name@example.com')
  await expect(page.locator('#email-status')).toContainText('email: name@example.com')
  await page.getByRole('button', { name: 'Limpar email' }).click()
  await expect(email).toHaveValue('')
  await expect(page.locator('#email-status')).toContainText('email: · enviado:')
})

test('a text area keeps its lines, and what was typed when a check fails', async ({ page }) => {
  await open(page)
  const area = page.locator('#glass-textarea')
  const status = page.locator('#forms-status')
  await area.scrollIntoViewIfNeeded()

  const missing = page.locator('#note-form ui-field-error[match="valueMissing"]')
  const short = page.locator('#note-form ui-field-error[match="tooShort"]')
  await expect(missing).toBeHidden()
  await expect(short).toBeHidden()

  // Empty: the browser stops the submit, and the field says so.
  await page.locator('#note-submit').click()
  await expect(area).toHaveAttribute('aria-invalid', 'true')
  await expect(missing).toBeVisible()
  await expect(area).toHaveAccessibleDescription('Escreva uma nota.')
  await expect(short).toBeHidden()
  const below = await missing.evaluate(el =>
    el.getBoundingClientRect().bottom <= document.querySelector('#note-submit')!.getBoundingClientRect().top)
  expect(below).toBe(true)
  await expect(status).toContainText('nota: nada')

  // Enter is a new line, not a submit; too short, the text stays as it was.
  await area.click()
  await page.keyboard.type('Oi')
  await page.keyboard.press('Enter')
  await page.keyboard.type('tu')
  await page.locator('#note-submit').click()
  await expect(status).toContainText('nota: nada')
  await expect(area).toHaveValue('Oi\ntu')
  await expect(missing).toBeHidden()
  await expect(short).toBeVisible()
  await expect(area).toHaveAccessibleDescription('Mais algumas palavras.')

  await area.click()
  await page.keyboard.type(' e mais texto')
  await expect(short).toBeHidden()
  await expect(area).not.toHaveAttribute('aria-invalid', 'true')
  await expect(area).toHaveAccessibleDescription('')
  await page.locator('#note-submit').click()
  await expect(status).toContainText('nota: Oi⏎tu e mais texto')
  await expect(area).toHaveValue('')
})

test('tab panels follow the arrow keys, and keep the focus and a draft', async ({ page }) => {
  await open(page)
  const root = page.locator('#demo-tab-panels')
  const status = page.locator('#forms-status')
  const overview = root.getByRole('tab', { name: 'Resumo' })
  const notes = root.getByRole('tab', { name: 'Notas' })
  await overview.scrollIntoViewIfNeeded()

  await expect(root.getByRole('tablist', { name: 'O Pomar de Vidro' })).toBeVisible()
  await expect(overview).toHaveAttribute('aria-selected', 'true')
  // Each tab controls its panel, and each panel is named by its tab.
  const panel = root.getByRole('tabpanel', { name: 'Resumo' })
  await expect(panel).toBeVisible()
  await expect(overview).toHaveAttribute('aria-controls', (await panel.getAttribute('id'))!)

  await overview.focus()
  await page.keyboard.press('ArrowRight')
  await expect(notes).toHaveAttribute('aria-selected', 'true')
  await expect(status).toContainText('aba: notes')
  // The model changed what is on the page; the focus stayed on the tab.
  await expect(notes).toBeFocused()

  await root.locator('#item-note').fill('Um rascunho')
  await notes.focus()
  // A disabled tab takes the focus, so a screen reader finds it, but is never chosen.
  await page.keyboard.press('ArrowRight')
  const loans = root.getByRole('tab', { name: 'Empréstimos' })
  await expect(loans).toBeFocused()
  await expect(loans).toHaveAttribute('aria-disabled', 'true')
  await expect(status).toContainText('aba: notes')
  await page.keyboard.press('ArrowRight')
  await expect(root.getByRole('tab', { name: 'Histórico' })).toBeFocused()
  await expect(status).toContainText('aba: history')
  // Home and End go to the ends.
  await page.keyboard.press('Home')
  await expect(overview).toBeFocused()
  await page.keyboard.press('End')
  await expect(root.getByRole('tab', { name: 'Histórico' })).toBeFocused()

  await notes.click()
  await expect(root.locator('#item-note')).toHaveValue('Um rascunho')
})

test('a menu turns opaque while it is open, and keeps its item and the focus', async ({ page }) => {
  await open(page)
  const root = page.locator('#demo-menu-solid')
  const trigger = root.getByRole('button', { name: 'Ajustes' })
  await trigger.scrollIntoViewIfNeeded()

  await trigger.focus()
  await page.keyboard.press('Enter')
  const item = root.getByRole('menuitemcheckbox', { name: 'Menus opacos' })
  await expect(item).toBeFocused()
  const surface = root.locator('[data-glass-popup]').first()
  await expect(surface).not.toHaveAttribute('data-glass-solid', '')

  await page.keyboard.press('Enter')
  await expect(page.locator('#popups-status')).toContainText('opaco: sim')
  await expect(item).toHaveAttribute('aria-checked', 'true')
  await expect(item).toBeFocused()
  await expect(root.getByRole('menu')).toBeVisible()
  await expect(surface).toHaveAttribute('data-glass-solid', '')

  // The keys are the same: down to the next item, and back.
  await page.keyboard.press('ArrowDown')
  await expect(root.getByRole('menuitem', { name: 'Conta' })).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Enter')
  await expect(page.locator('#popups-status')).toContainText('opaco: não')
  await expect(item).toBeFocused()
  await expect(surface).not.toHaveAttribute('data-glass-solid', '')

  await page.keyboard.press('Escape')
  await expect(root.getByRole('menu')).toBeHidden()
  await expect(trigger).toBeFocused()
})

/** A one-pixel PNG. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)

test('a file picker takes an image, shows it, and gives it back', async ({ page }) => {
  await open(page)
  const root = page.locator('#demo-file-picker')
  const input = root.locator('input[type="file"]')
  const status = page.locator('#forms-status')
  const trigger = root.getByRole('button', { name: 'Foto de perfil Escolher imagem' })
  await trigger.scrollIntoViewIfNeeded()

  // The native input is out of sight and out of the Tab order: the button is what is reached.
  await expect(input).toHaveAttribute('tabindex', '-1')
  await expect(input).toHaveAttribute('accept', 'image/png,image/jpeg')

  await input.setInputFiles({ name: 'perfil.png', mimeType: 'image/png', buffer: PNG })
  await expect(status).toContainText('foto: perfil.png')
  await expect(page.locator('#avatar-preview')).toHaveAttribute('src', /^blob:/)

  // Removed from the keyboard: the focus goes back to the picker's button.
  await root.getByRole('button', { name: 'Remover perfil.png' }).focus()
  await page.keyboard.press('Enter')
  await expect(status).toContainText('foto: nenhuma')
  await expect(trigger).toBeFocused()

  // A file the picker turns down never joins; the field says why.
  await input.setInputFiles({ name: 'notas.txt', mimeType: 'text/plain', buffer: Buffer.from('oi') })
  await expect(status).toContainText('recusado: notas.txt (tipo)')
  await expect(status).toContainText('foto: nenhuma')
  await expect(root.locator('ui-field-error', { hasText: 'notas.txt' })).toBeAttached()

  await input.setInputFiles({ name: 'outra.png', mimeType: 'image/png', buffer: PNG })
  await expect(status).toContainText('foto: outra.png')
  await expect(status).toContainText('recusado: nenhum')
})

test('a drop zone takes dropped files, up to its limit', async ({ page }) => {
  await open(page)
  const root = page.locator('#demo-file-drop')
  const status = page.locator('#forms-status')
  const zone = root.locator('ui-file-input-dropzone')
  await zone.scrollIntoViewIfNeeded()

  const files = await page.evaluateHandle(() => {
    const data = new DataTransfer()
    for (const name of ['a.txt', 'b.txt', 'c.txt', 'd.txt']) data.items.add(new File(['xyz'], name, { type: 'text/plain' }))
    return data
  })
  await zone.dispatchEvent('dragenter', { dataTransfer: files })
  await zone.dispatchEvent('dragover', { dataTransfer: files })
  await zone.dispatchEvent('drop', { dataTransfer: files })

  await expect(status).toContainText('anexos: 3')
  await expect(root.getByRole('listitem')).toHaveCount(3)

  // The middle one, removed from the keyboard: the focus goes on to the next.
  await root.getByRole('button', { name: 'Remove b.txt' }).focus()
  await page.keyboard.press('Space')
  await expect(status).toContainText('anexos: 2')
  await expect(root.getByRole('button', { name: 'Remove c.txt' })).toBeFocused()
})

/** The number a counter's drums show once they are still: each column's digit in front, and what lies between. */
function drums(page: Page, selector: string) {
  return page.locator(selector).evaluate(reel =>
    [...reel.children]
      .map(part => {
        if (part.classList.contains('t-reel-sep')) return part.textContent
        const front = [...part.querySelectorAll<HTMLElement>('.t-reel-digit')].filter(cell => cell.style.opacity === '1')
        return front.length === 1 ? front[0].textContent : '?'
      })
      .join(''),
  )
}

/** For each reel, the digit nearest the front right now (a counter of one column), and whether its drum is still. */
function fronts(page: Page, selectors: string[]) {
  return page.evaluate(
    selectors =>
      selectors.map(selector => {
        let digit = ''
        let z = -Infinity
        let still = true
        for (const cell of document.querySelectorAll<HTMLElement>(`${selector} .t-reel-digit`)) {
          // A turning drum stacks its digits by z-index; a still one shows only its own.
          if (cell.style.zIndex) still = false
          const at = cell.style.zIndex ? Number(cell.style.zIndex) : cell.style.opacity === '1' ? 1000 : -Infinity
          if (at > z) [z, digit] = [at, cell.textContent ?? '']
        }
        return { digit, still }
      }),
    selectors,
  )
}

test('a counter rolls to its new number, onward or the way it went', async ({ page }) => {
  const errors = errorsOf(page)
  // Install before the engine starts so its springs always use the same clock.
  // Leave more than the test timeout before pausing, even on a slow CI worker.
  const start = Date.UTC(2026, 0, 1)
  await page.clock.install({ time: start })
  await open(page)
  const onward = '#demo-counter [data-glass-counter]'
  const follows = '#demo-counter-follow [data-glass-counter]'
  await page.locator('#demo-counter').scrollIntoViewIfNeeded()
  await expect.poll(() => drums(page, onward)).toBe('7')
  await expect(page.locator('#demo-counter .sr-only')).toHaveText('7')
  // (Intl writes a no-break space after the sign.)
  await expect.poll(() => drums(page, '#demo-counter-price [data-glass-counter]')).toBe('R$\u00a0139,93')

  // One down: the counter goes onward, through 8, 9, 0 and on, the other straight back to 6. The
  // page's clock is stopped and moved on by hand, a frame 100 ms at a time, and the digit nearest
  // the front is read after each one, until the one that follows has landed (about 1 s; the onward
  // one has gone most of the way round by then). On the real clock, where WebGL is drawn in
  // software (CI), frames come up to a second apart and the click can take two to come back,
  // while the onward digits are in front for under one: none of them was sure to be seen.
  await page.clock.pauseAt(start + 60_000)
  await page.getByRole('button', { name: 'Um a menos' }).click()
  const seen = [new Set<string>(), new Set<string>()]
  let moved = false
  for (let frame = 0; frame < 30; frame++) {
    // Each frame callback that is waiting runs once, at the new time.
    await page.clock.fastForward(100)
    const reels = await fronts(page, [onward, follows])
    reels.forEach((reel, i) => seen[i].add(reel.digit))
    moved ||= reels.some(reel => !reel.still)
    if (moved && reels[1].still) break
  }
  await page.clock.resume()
  const [ahead, back] = seen.map(digits => [...digits].sort())
  expect(moved).toBe(true)
  expect(ahead.filter(digit => digit !== '6' && digit !== '7')).not.toEqual([])
  expect(back.filter(digit => digit !== '6' && digit !== '7')).toEqual([])

  await expect.poll(() => drums(page, onward)).toBe('6')
  await expect.poll(() => drums(page, follows)).toBe('6')
  await expect(page.locator('#demo-counter .sr-only')).toHaveText('6')

  // A second column comes in, and the screen reader's text stays one number.
  await page.getByRole('button', { name: 'Mais 25' }).click()
  await expect.poll(() => drums(page, onward)).toBe('31')
  await expect(page.locator('#demo-counter .sr-only')).toHaveText('31')
  expect(errors).toEqual([])
})

test('a slider named by its thumb has no empty field label hiding that name', async ({ page }) => {
  await open(page)
  const input = page.getByRole('slider', { name: 'Volume secundário' })
  await expect(input).toHaveAttribute('type', 'range')
  await expect(page.locator('#glass-range input')).toHaveAccessibleName('Volume')
})

test('a slider shows its value on drums, and UI SDK still writes it for screen readers', async ({ page }) => {
  await open(page)
  const slider = page.locator('#glass-range')
  const reel = '#glass-range [data-glass-counter]'
  await slider.scrollIntoViewIfNeeded()
  await expect.poll(() => drums(page, reel)).toBe('40')
  await expect(slider.locator('ui-slider-value')).toHaveText('40')

  await slider.getByRole('slider').focus()
  await page.keyboard.press('ArrowRight')

  await expect(slider.locator('ui-slider-value')).toHaveText('41')
  await expect.poll(() => drums(page, reel)).toBe('41')
  await expect(page.locator('#controls-status')).toContainText('volume: 41')
})
