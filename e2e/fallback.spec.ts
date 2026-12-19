import { expect, test, type Locator, type Page } from '@playwright/test'

const mark = (control: Locator) => control.evaluate(el => {
  const style = getComputedStyle(el, '::after')
  return { content: style.content, display: style.display, left: parseFloat(style.left), width: parseFloat(style.width) }
})

async function checkControls(page: Page) {
  const toggle = page.locator('#glass-switch')
  const box = page.locator('#glass-checkbox')
  const thumb = page.locator('#glass-range ui-slider-thumb')
  await expect(toggle).toHaveAttribute('data-checked')
  await expect(toggle.locator('canvas')).toHaveCSS('visibility', 'hidden')
  await expect(box.locator('canvas')).toHaveCSS('visibility', 'hidden')
  await expect(page.locator('#glass-range canvas')).toHaveCSS('visibility', 'hidden')

  const on = await mark(toggle)
  expect(on.display).not.toBe('none')
  expect(on.width).toBeGreaterThan(10)
  await toggle.press('Space')
  await expect(toggle).not.toHaveAttribute('data-checked')
  expect((await mark(toggle)).left).toBeLessThan(on.left)

  await expect(box).not.toHaveAttribute('data-checked')
  expect((await mark(box)).content).toBe('none')
  await box.press('Space')
  await expect(box).toHaveAttribute('data-checked')
  expect((await mark(box)).content).toBe('""')
  expect((await mark(box)).display).not.toBe('none')

  expect((await mark(thumb)).width).toBeGreaterThan(10)
  await thumb.locator('input').press('Home')
  await expect(thumb).toHaveCSS('--slider-thumb-position', '0%')
}

test('without WebGL2 CSS shows the switch, checkbox and slider as they change', async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: Parameters<typeof getContext>) {
      return args[0] === 'webgl2' ? null : getContext.apply(this, args)
    } as typeof getContext
  })
  const warnings: string[] = []
  page.on('console', m => { if (m.text().includes('renderer unavailable')) warnings.push(m.text()) })
  await page.goto('/')
  await checkControls(page)
  expect(warnings).toHaveLength(1)
})

test('forced colours replace painted glass without changing focus or state', async ({ page }) => {
  await page.goto('/')
  const toggle = page.locator('#glass-switch')
  await toggle.scrollIntoViewIfNeeded()
  await expect(toggle.locator('canvas')).toHaveAttribute('data-glass-painted')
  expect((await mark(toggle)).display).toBe('none')
  await toggle.focus()
  await page.emulateMedia({ forcedColors: 'active' })
  await expect(toggle).toBeFocused()
  await expect(page.locator('#glass-clear > canvas')).toHaveCSS('visibility', 'hidden')
  await expect(page.locator('#glass-clear')).toHaveCSS('border-top-style', 'solid')
  await checkControls(page)
  await page.emulateMedia({ forcedColors: 'none' })
  await expect(toggle.locator('canvas')).toHaveCSS('visibility', 'visible')
  await expect(toggle).not.toHaveAttribute('data-checked')
  expect((await mark(toggle)).display).toBe('none')
})

test('forced colours keep keyboard focus visible without box shadows', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' })
  await page.goto('/')
  await page.keyboard.press('Tab')
  for (const control of [
    page.locator('#glass-clear'),
    page.locator('#demo-tab-panels ui-tabs-tab button').first(),
  ]) {
    await control.focus()
    await expect(control).toBeFocused()
    expect(await control.evaluate(el => el.matches(':focus-visible'))).toBe(true)
    await expect(control).toHaveCSS('outline-style', 'solid')
    await expect(control).toHaveCSS('outline-width', '2px')
  }
})

test('forced colours show the carousel edges when its glass is hidden', async ({ page }) => {
  await page.goto('/')
  const viewport = page.locator('[data-glass-carousel-window]').first()
  await viewport.scrollIntoViewIfNeeded()
  await expect(viewport).toHaveCSS('mask-image', /linear-gradient/)
  await page.emulateMedia({ forcedColors: 'active' })
  await expect(viewport).toHaveCSS('mask-image', 'none')
  await page.emulateMedia({ forcedColors: 'none' })
  await expect(viewport).toHaveCSS('mask-image', /linear-gradient/)
})
