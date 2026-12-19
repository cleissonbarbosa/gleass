import { expect, test } from '@playwright/test'

// These assertions concern UI SDK state and also exercise the CSS fallback.
test.use({ launchOptions: { args: ['--disable-webgl'] } })

test.beforeEach(async ({ page }) => {
  await page.goto('/?model-checks')
  await expect(page.locator('#requests')).toHaveText('0')
})

test('non-default model values reach UI SDK properties', async ({ page }) => {
  await expect(page.locator('ui-input')).toHaveJSProperty('value', 'fixed')
  await expect(page.locator('ui-textarea')).toHaveJSProperty('value', 'draft')
  await expect(page.locator('ui-select')).toHaveJSProperty('value', 'l')
  await expect(page.locator('ui-accordion')).toHaveJSProperty('value', ['b'])
  await expect(page.locator('ui-carousel')).toHaveJSProperty('page', 2)
  await expect(page.locator('ui-carousel')).toHaveJSProperty('playing', true)
  await expect(page.locator('ui-command')).toHaveJSProperty('query', 'find')
})

test('typing cannot replace a value the model kept', async ({ page }) => {
  await page.locator('ui-input input').fill('new')
  await expect(page.locator('#requests')).toHaveText('1')
  await expect(page.locator('ui-input input')).toHaveValue('fixed')
  await expect(page.locator('ui-input')).toHaveJSProperty('value', 'fixed')
  await page.locator('ui-textarea textarea').fill('new')
  await expect(page.locator('#requests')).toHaveText('2')
  await expect(page.locator('ui-textarea textarea')).toHaveValue('draft')
  await expect(page.locator('ui-textarea')).toHaveJSProperty('value', 'draft')
})

test('a refused file is removed from the picker', async ({ page }) => {
  await page.locator('input[type=file]').setInputFiles({
    name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('hello'),
  })
  await expect(page.locator('#requests')).toHaveText('1')
  await expect(page.locator('ui-file-input')).toHaveJSProperty('value', [])
})

test('a refused select and accordion keep their original choices', async ({ page }) => {
  await page.locator('ui-select-trigger button').click()
  await page.getByRole('option', { name: 'Small' }).click()
  await expect(page.locator('#requests')).toHaveText('1')
  await expect(page.locator('ui-select')).toHaveJSProperty('value', 'l')
  await page.keyboard.press('Escape')
  await page.locator('ui-accordion-trigger button').first().click()
  await expect(page.locator('#requests')).toHaveText('2')
  await expect(page.locator('ui-accordion')).toHaveJSProperty('value', ['b'])
})

test('search keeps the model query after a refused edit', async ({ page }) => {
  await page.locator('ui-command input').fill('new')
  await expect(page.locator('#requests')).toHaveText('1')
  await expect(page.locator('ui-command')).toHaveJSProperty('query', 'find')
  await expect(page.locator('ui-command input')).toHaveValue('find')
})

test('the carousel can refuse page and playback changes', async ({ page }) => {
  const carousel = page.locator('ui-carousel')
  await expect(carousel).toHaveJSProperty('page', 2)
  await carousel.locator('ui-carousel-play-toggle button').click()
  await expect(page.locator('#requests')).not.toHaveText('0')
  await expect(carousel).toHaveJSProperty('playing', true)
  const count = await page.locator('#requests').innerText()
  await carousel.locator('ui-carousel-next button').click()
  await expect(page.locator('#requests')).not.toHaveText(count)
  await expect(carousel).toHaveJSProperty('page', 2)
})

test('a refused tab selection keeps the first panel open', async ({ page }) => {
  await page.locator('ui-tabs').getByRole('tab', { name: 'Second' }).click()
  await expect(page.locator('#requests')).toHaveText('1')
  await expect(page.locator('ui-tabs')).toHaveJSProperty('value', 'first')
  await expect(page.getByRole('tabpanel')).toHaveText('One')
})

test('the date reel can refuse a key step', async ({ page }) => {
  await page.locator('ui-date-input [data-reel=day] input').press('ArrowUp')
  await expect(page.locator('#requests')).toHaveText('1')
  await expect(page.locator('ui-date-input')).toHaveJSProperty('value', '2026-08-05')
})

test('a refused wheel turn restores the visible day as well as the input', async ({ page }) => {
  const day = page.locator('ui-date-input [data-reel=day]')
  const shown = () => day.locator('[data-reel-window]').evaluate(band => {
    const { top, height } = band.getBoundingClientRect()
    const middle = top + height / 2
    return [...band.children].find(row => {
      const box = row.getBoundingClientRect()
      return box.top < middle && box.bottom > middle
    })?.textContent
  })
  await day.hover()
  await expect.poll(shown).toBe('5')
  await page.mouse.wheel(0, 105)
  await expect(page.locator('#requests')).toHaveText('1')
  await expect(page.locator('ui-date-input')).toHaveJSProperty('value', '2026-08-05')
  await expect(day.locator('input')).toHaveAttribute('aria-valuenow', '5')
  await expect.poll(shown).toBe('5')
})

test('closed popups can refuse an opening', async ({ page }) => {
  const popups = ['ui-dialog', 'ui-popover', 'ui-menu', 'ui-menu']
  const labels = ['Open dialog', 'Open popover', 'Open menu', 'Open dropdown']
  for (const [index, selector] of popups.entries()) {
    const popup = page.locator(selector).filter({ hasText: labels[index] })
    await popup.locator(selector + '-trigger button').click()
    await expect(page.locator('#requests')).toHaveText(String(index + 1))
    await expect(popup).toHaveJSProperty('open', false)
  }
})
