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
})
