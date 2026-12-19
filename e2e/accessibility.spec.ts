import { expect, test } from '@playwright/test'

test('each focusable gallery control has an accessible name', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('#status')).toBeVisible()
  const controls = page.locator('button, input, textarea, select, a[href], [tabindex], [contenteditable=true]')
  // Include roving controls (tabindex=-1). Hidden inputs and unmounted
  // affordances such as a clear button on an empty field are not exposed.
  const indexes = await controls.evaluateAll(nodes => nodes.flatMap((element, index) => {
    if (element.matches(':disabled') || element.closest('[hidden], [inert]') || !element.checkVisibility()) return []
    if (element.tabIndex < 0 && element.closest('[aria-hidden=true]')) return []
    return [index]
  }))
  expect(indexes.length).toBeGreaterThan(0)
  for (const index of indexes) await expect(controls.nth(index)).toHaveAccessibleName(/\S/)
})
