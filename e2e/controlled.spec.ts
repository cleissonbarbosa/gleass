import { expect, test } from '@playwright/test'

// The gallery counts the messages to distinguish a refused change from a
// control that never sent one. Read the state back from UI SDK after update.
test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('#refused-count')).toHaveText('0')
})

test('a refused checkbox stays unchecked', async ({ page }) => {
  const box = page.locator('#refused ui-checkbox')
  await box.click()
  await expect(page.locator('#refused-count')).toHaveText('1')
  await expect(box).not.toBeChecked()
  await expect(box).toHaveJSProperty('checked', false)

  const accepted = page.locator('#glass-checkbox')
  await accepted.click()
  await expect(accepted).toBeChecked()
  await accepted.press('Space')
  await expect(accepted).not.toBeChecked()
  await accepted.press('Space')
  await expect(accepted).toBeChecked()
})

test('a refused pointer toggle leaves the switch on', async ({ page }) => {
  const toggle = page.locator('#refused ui-switch')
  await toggle.click()
  await expect(page.locator('#refused-count')).toHaveText('1')
  await expect(toggle).toBeChecked()
  await expect(toggle).toHaveJSProperty('checked', true)

  const local = page.getByRole('switch', { name: 'Grande, verde' })
  await local.press('Space')
  await expect(local).not.toBeChecked()
})

test('a refused tab keeps the selected radio and its highlight together', async ({ page }) => {
  const tabs = page.locator('#refused ui-segmented-control')
  await tabs.getByRole('radio', { name: 'Mês' }).click()
  await expect(page.locator('#refused-count')).toHaveText('1')
  const selected = tabs.getByRole('radio', { name: 'Dia' })
  await expect(selected).toBeChecked()
  await expect(selected.locator('[data-glass-highlight]')).toHaveCount(1)
  await expect(tabs).toHaveJSProperty('value', 'day')
})

test('a refused slider leaves the value and native input in sync', async ({ page }) => {
  const slider = page.locator('#refused ui-slider')
  const thumb = slider.getByRole('slider')
  await thumb.press('ArrowRight')
  await expect(page.locator('#refused-count')).toHaveText('1')
  await expect(thumb).toHaveValue('50')
  await expect(slider.locator('ui-slider-value')).toHaveText('50')
  await expect(slider).toHaveJSProperty('value', 50)

  // A screen reader can also change the native input directly.
  await thumb.evaluate(element => {
    const input = element as HTMLInputElement
    input.value = '60'
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await expect(page.locator('#refused-count')).toHaveText('2')
  await expect(thumb).toHaveValue('50')
})
