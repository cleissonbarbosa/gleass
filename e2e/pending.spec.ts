import { test, expect, type Page } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  // Let the page load, then stop the clock before any action or toast timer starts.
  await page.clock.install({ time: '2026-01-01T00:00:00Z' })
  await page.goto('/')
  await page.locator('#demo-search input').waitFor()
  await page.clock.pauseAt('2026-01-01T00:01:00Z')
})

async function showToast(page: Page, kind: string) {
  await page.locator(`#demo-toast [data-kind="${kind}"]`).click()
  await page.clock.fastForward(100)
  return page.locator('ui-toast[toast="sync"]')
}

test('only the search result doing work waits and refuses another press', async ({ page }) => {
  // Each clock jump also renders the gallery in software on CI. Allow time
  // for the whole interaction without relaxing any individual assertion.
  test.setTimeout(60_000)
  const field = page.locator('#demo-search input')
  await field.fill('mus')
  await page.clock.fastForward(100)
  const row = page.locator('ui-command-item[value="apps:musica"]')
  await expect(row).toBeVisible()
  const search = page.locator('#demo-search ui-command')
  await search.evaluate(el => el.addEventListener('action', () => {
    el.setAttribute('data-attempts', String(Number(el.getAttribute('data-attempts')) + 1))
  }))
  await field.press('Enter')
  await page.clock.fastForward(100)
  await expect(row).toHaveAttribute('data-pending', '')
  await expect(row).toHaveAttribute('aria-busy', 'true')
  await expect(row).toHaveCSS('opacity', '0.6')
  await expect(row).toHaveAttribute('aria-disabled', 'true')
  await expect(field).toBeFocused()

  // The request outlives the result's DOM node when the query changes.
  await field.fill('not')
  await page.clock.fastForward(100)
  await expect(row).toHaveCount(0)
  await page.clock.fastForward(100)
  await field.fill('mus')
  await page.clock.fastForward(100)
  await expect(row).toHaveAttribute('data-pending', '')
  await expect(row).toHaveAttribute('aria-busy', 'true')
  await expect(row).toHaveCSS('opacity', '0.6')
  await page.clock.fastForward(900)
  await row.dispatchEvent('click')
  await expect(search).toHaveAttribute('data-attempts', '1')
  await page.clock.fastForward(700)
  await page.clock.fastForward(100)
  await page.clock.resume()
  await expect(page.locator('#heavy-status')).toContainText('resultado: apps:musica')
  // Check all three states on the same live row in a single browser read.
  const ready = page.locator(':not([aria-busy="true"], [aria-disabled="true"], [data-pending])')
  await expect(row.and(ready)).toBeVisible()
})

test('a toast action stays pending until replaced and the new toast stays open', async ({ page }) => {
  const toast = await showToast(page, 'Atenção')
  const action = toast.getByRole('button', { name: 'Tentar novamente' })
  await expect(action).toBeVisible()
  await action.focus()
  await page.keyboard.press('Enter')
  await page.clock.fastForward(100)
  await expect(action).toHaveAttribute('aria-busy', 'true')
  await expect(action).toHaveAttribute('aria-disabled', 'true')
  await expect(action).toBeFocused()
  await expect(page.locator('#toast-status')).toContainText('sincronizando')

  await page.clock.fastForward(1200)
  await page.keyboard.press('Enter')
  await expect(toast).toBeVisible()
  await page.clock.fastForward(700)
  await page.clock.fastForward(100)
  await page.clock.resume()
  await expect(toast).toContainText('Sincronizado')
  await expect(action).toBeHidden()
  await expect(toast).not.toHaveAttribute('data-ending-style', '')
})

test('a delayed update leaves a dismissed toast closed', async ({ page }) => {
  const toast = await showToast(page, 'Atenção')
  const action = toast.getByRole('button', { name: 'Tentar novamente' })
  await expect(action).toBeVisible()
  await action.focus()
  await page.keyboard.press('Enter')
  await page.clock.fastForward(100)
  await expect(action).toHaveAttribute('aria-busy', 'true')
  await toast.getByRole('button', { name: 'Fechar' }).dispatchEvent('click')
  await page.clock.fastForward(2000)
  await page.clock.fastForward(100)
  await page.clock.resume()
  await expect(page.locator('#toast-status')).toContainText('sincronizado')
  await expect(toast).toHaveCount(0)
})

test('one toast can switch between a link, a pending button and no action', async ({ page }) => {
  const toast = await showToast(page, 'Sucesso')
  const link = toast.getByRole('link', { name: 'Ver detalhes' })
  const retry = toast.getByRole('button', { name: 'Tentar novamente' })
  await expect(link).toHaveAttribute('href', '#toast-status')

  await showToast(page, 'Atenção')
  await expect(link).toHaveCount(0)
  await retry.focus()
  await page.keyboard.press('Enter')
  await page.clock.fastForward(100)
  await expect(retry).toHaveAttribute('aria-busy', 'true')

  await showToast(page, 'Sucesso')
  await expect(link).toHaveAttribute('href', '#toast-status')
  await expect(link).not.toHaveAttribute('aria-busy', 'true')
  await page.clock.fastForward(2000)
  await page.clock.fastForward(100)
  await expect(toast).toContainText('Sincronizado')
  await expect(toast.locator('ui-toast-action')).toHaveAttribute('hidden', '')
  await expect(toast.locator('a')).toHaveCount(0)

  // Replacing a persistent success with a default success restores its timer.
  await page.clock.fastForward(6000)
  await page.clock.resume()
  await expect(toast).toHaveCount(0)
})
