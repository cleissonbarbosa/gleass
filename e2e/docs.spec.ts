import { expect, test, type Page } from '@playwright/test'

// The documentation site: every page opens from the navigation, its examples
// run the code they show, and nothing goes wrong on the way.

/** Every error the page throws or logs, and every request that fails, from here on. */
function errorsOf(page: Page) {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) errors.push(message.text())
  })
  page.on('response', response => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`)
  })
  return errors
}

/** The glass hosts on screen, and how many have drawn. */
function onScreen(page: Page) {
  return page.evaluate(() => {
    const hosts = [...document.querySelectorAll('[data-glass-host]')].filter(host => {
      const box = host.getBoundingClientRect()
      return box.width > 0 && box.bottom > 0 && box.top < innerHeight && host.checkVisibility()
    })
    return { hosts: hosts.length, ready: hosts.filter(host => host.hasAttribute('data-glass-ready')).length }
  })
}

test('every page opens from the navigation, and nothing goes wrong', async ({ page }) => {
  const errors = errorsOf(page)
  await page.goto('./')
  await expect(page.locator('h1')).toHaveText('Liquid glass for Lustre')

  // The hero's glass draws.
  await expect
    .poll(async () => {
      const { hosts, ready } = await onScreen(page)
      return hosts > 0 && hosts === ready
    })
    .toBe(true)

  const links = page.locator('#site-nav a')
  const pages = await links.evaluateAll(anchors =>
    anchors.map(anchor => ({ href: anchor.getAttribute('href')!, title: anchor.textContent!.trim() })),
  )
  expect(pages.length).toBeGreaterThan(25)

  for (const { href, title } of pages) {
    await page.locator(`#site-nav a[href="${href}"]`).click()
    await expect(page).toHaveURL(new RegExp(`${href.replace(/[/#-]/g, '\\$&')}$`))
    await expect(page.locator('h1')).toHaveText(title)
    await expect(page).toHaveTitle(`gleass · ${title}`)
    await expect(page.locator(`#site-nav a[href="${href}"]`)).toHaveAttribute('aria-current', 'page')
    // A component's page has its API, read from the package's interface.
    if (href.startsWith('#/components/')) expect(await page.locator('.api-item').count()).toBeGreaterThan(0)
  }

  await page.waitForTimeout(500)
  expect(errors).toEqual([])
})

test('an example runs the code it shows', async ({ page }) => {
  const errors = errorsOf(page)
  await page.goto('#/components/button')
  const example = page.locator('.demo').first()
  await expect(example.locator('.demo-code')).toContainText('button.on_press(UserPressed)')

  await example.getByRole('button', { name: /Pressed 0×/ }).click()
  await expect(example).toContainText('Pressed 1×')
  expect(errors).toEqual([])
})

test('the theme toggles, and is kept', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('./')
  const html = page.locator('html')
  await expect(html).not.toHaveClass(/\bdark\b/)

  await page.getByRole('button', { name: 'Use the dark theme' }).click()
  await expect(html).toHaveClass(/\bdark\b/)

  await page.reload()
  await expect(html).toHaveClass(/\bdark\b/)
  await expect(page.getByRole('button', { name: 'Use the light theme' })).toBeVisible()
})

test('the menu opens on a phone, and closes on the way to a page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('./')
  const menu = page.getByRole('button', { name: 'Menu' })
  const nav = page.locator('#site-nav')
  await expect(nav).toBeHidden()

  await menu.click()
  await expect(menu).toHaveAttribute('aria-expanded', 'true')
  await nav.getByRole('link', { name: 'Switch' }).click()
  await expect(page.locator('h1')).toHaveText('Switch')
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
  await expect(nav).toBeHidden()
})

test('an address that leads nowhere says so', async ({ page }) => {
  await page.goto('#/components/nothing')
  await expect(page.locator('h1')).toHaveText('Nothing here')
})
