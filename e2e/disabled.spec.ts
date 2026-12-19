import { expect, test } from '@playwright/test'

test('a dialog shortcut follows the disabled state of its trigger', async ({ page }) => {
  await page.goto('/')
  const trigger = page.locator('#open-alert')
  const alert = page.locator('#glass-alert')
  await expect(trigger).toBeEnabled()
  await page.keyboard.press('ControlOrMeta+k')
  await expect(alert).toBeVisible()
  await alert.getByRole('button', { name: 'Apagar' }).click()
  await expect(alert).toBeHidden()
  await expect(trigger).toBeDisabled()

  await page.keyboard.press('ControlOrMeta+k')
  await expect(page.locator('ui-alert-dialog')).toHaveJSProperty('open', false)
  await expect(alert).toBeHidden()

  await page.locator('#open-dialog').click()
  await page.locator('#glass-dialog').getByRole('button', { name: 'Salvar' }).click()
  await expect(page.locator('#glass-dialog')).toBeHidden()
  await expect(trigger).toBeEnabled()
  await page.keyboard.press('ControlOrMeta+k')
  await expect(alert).toBeVisible()
})
