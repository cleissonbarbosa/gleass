import { expect, test, type Page } from '@playwright/test'

// A setting can change while a field has focus or a modal dialog is open.
// Send the toggle's action without moving focus to the settings button.
async function toggle(page: Page, solid: boolean) {
  const button = page.locator('#reduce-glass')
  await button.locator('..').dispatchEvent('action')
  await expect(button).toHaveAttribute('aria-pressed', String(solid))
}

test('switching to opaque fields and back preserves focus and drafts', async ({ page }) => {
  await page.goto('/')
  for (const id of ['glass-input', 'glass-textarea']) {
    const field = page.locator('#' + id)
    const host = page.locator('[data-glass-input]').filter({ has: field })
    await field.fill('my draft')
    await expect(host).toHaveAttribute('data-glass-ready', '')
    await toggle(page, true)
    await expect(host).not.toHaveAttribute('data-glass-ready', '')
    await expect(host).toHaveCSS('background-color', 'rgb(255, 255, 255)')
    await expect(field).toBeFocused()
    await expect(field).toHaveValue('my draft')

    await toggle(page, false)
    await expect(host).toHaveAttribute('data-glass-ready', '')
    await expect(field).toBeFocused()
    await expect(field).toHaveValue('my draft')
  }
})

test('opaque strips release the lens and keep the selected highlight', async ({ page }) => {
  await page.goto('/')
  for (const [strip, selected] of [
    [page.getByRole('radiogroup', { name: 'Intervalo' }), '[aria-checked="true"]'],
    [page.locator('#demo-tab-panels ui-tabs-list'), '[aria-selected="true"]'],
  ] as const) {
    await strip.scrollIntoViewIfNeeded()
    const item = strip.locator(selected)
    await item.focus()
    const label = await item.textContent()
    await expect(strip).toHaveCSS('touch-action', 'pan-y')
    await toggle(page, true)
    // The lens sets touch-action while attached, and restores it on detach.
    await expect(strip).toHaveCSS('touch-action', 'auto')
    await expect(item).toBeFocused()
    await expect(item).toHaveText(label!)
    await expect(item.locator('[data-glass-highlight]')).toHaveCSS('opacity', '1')
    await page.keyboard.press('ArrowRight')
    await expect(item).not.toHaveText(label!)
    const next = await item.textContent()
    await toggle(page, false)
    await expect(strip).toHaveCSS('touch-action', 'pan-y')
    await expect(item).toHaveText(next!)
    await expect(item).toBeFocused()
  }
})

test('a dialog and its buttons can change surfaces while open', async ({ page }) => {
  await page.goto('/')
  const trigger = page.locator('#open-dialog')
  const pane = page.locator('#glass-dialog')
  const button = page.locator('#reduce-glass')
  await trigger.scrollIntoViewIfNeeded()
  await expect(button).toHaveAttribute('data-glass-ready', '')
  await trigger.click()
  await expect(pane).toHaveAttribute('data-glass-ready', '')
  const cancel = pane.getByRole('button', { name: 'Cancelar' })
  await cancel.focus()
  await toggle(page, true)
  for (const host of [pane, trigger, button]) {
    await expect(host).not.toHaveAttribute('data-glass-ready', '')
  }
  await expect(pane).toBeVisible()
  await expect(cancel).toBeFocused()
  await toggle(page, false)
  await expect(pane).toHaveAttribute('data-glass-ready', '')
  await expect(cancel).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
})
