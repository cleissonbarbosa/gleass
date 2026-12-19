import { expect, test } from '@playwright/test'

test('select adds classes and links a hint to the combobox', async ({ page }) => {
  await page.goto('/')
  const picker = page.locator('#role-picker')
  await expect(picker).toHaveRole('combobox')
  await expect(picker).toHaveAccessibleDescription('Escolha a permissão de acesso.')
  await expect(picker).toHaveCSS('width', '192px')
  await expect(page.locator('#demo-select ui-select')).toHaveJSProperty('required', true)
})

test('a date can start empty, receive a value and clear again', async ({ page }) => {
  await page.goto('/')
  const input = page.locator('#optional-date')
  const day = input.locator('[data-reel=day]')
  await expect(input).toHaveJSProperty('value', null)
  await expect(day.locator('input')).toHaveValue('')
  await expect(day.locator('[data-reel-window]')).toBeHidden()
  await page.locator('#set-date').click()
  await expect(input).toHaveJSProperty('value', '2026-06-12')
  await expect(day.locator('input')).toHaveAttribute('aria-valuenow', '12')
  await expect(day.locator('[data-reel-window]')).toBeVisible()
  await page.locator('#clear-date').click()
  await expect(input).toHaveJSProperty('value', null)
  await expect(day.locator('input')).toHaveValue('')
  await expect(day.locator('[data-reel-window]')).toBeHidden()

  // A model update can clear the date while the pressed input still has focus.
  await day.click()
  await expect(day.locator('input')).toBeFocused()
  await expect(input).toHaveAttribute('value', /\d{4}-\d{2}-\d{2}/)
  await expect(day.locator('[data-reel-window]')).toBeVisible()
  await page.locator('#clear-date').dispatchEvent('click')
  await expect(input).toHaveJSProperty('value', null)
  await expect(day.locator('input')).toHaveValue('')
  await expect(day.locator('[data-reel-window]')).toBeHidden()
})

test('a disabled panel value falls back to the first enabled tab and its highlight', async ({ page }) => {
  await page.goto('/')
  const tabs = page.locator('#demo-tab-panels ui-tabs')
  await tabs.getByRole('tab', { name: 'Notas' }).click()
  await expect(tabs).toHaveJSProperty('value', 'notes')
  // Simulate a stale selection reaching the model, e.g. from a saved view.
  await tabs.evaluate(el => el.dispatchEvent(new CustomEvent('valuechange', {
    detail: { value: 'loans', reason: 'imperative' },
  })))
  await expect(page.locator('#forms-status')).toContainText('aba: loans')
  await expect(tabs).toHaveJSProperty('value', 'overview')
  const selected = tabs.getByRole('tab', { name: 'Resumo', selected: true })
  await expect(selected.locator('[data-glass-highlight]')).toHaveCount(1)
  await expect(tabs.getByRole('tabpanel', { name: 'Resumo' })).toBeVisible()
})
