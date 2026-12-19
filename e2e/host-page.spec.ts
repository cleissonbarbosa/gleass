import { expect, test } from '@playwright/test'

test('glass leaves the page’s cascade order and focus rings intact', async ({ page }) => {
  await page.goto('/')
  await page.addStyleTag({ content: `
    @layer base, components;
    @layer base { #status { color: red } }
    @layer components { #status { color: green } }
    #glass-clear:focus { box-shadow: 0 0 0 3px blue }
  ` })
  await expect(page.locator('#status')).toHaveCSS('color', 'rgb(0, 128, 0)')
  const host = page.locator('#glass-clear')
  await expect(host).toHaveAttribute('data-glass-ready')
  await host.focus()
  await expect(host).toHaveCSS('box-shadow', /rgb\(0, 0, 255\)/)
})

test('the sweep turns with the host’s frame scheduler left alone', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    Object.defineProperty(window, 'requestAnimationFrame', { value: window.requestAnimationFrame, writable: false })
  })
  await page.locator('#demo-sweep-sign').click()
  await expect(page.locator('#sweep-status')).toHaveText('páginas viradas: 1', { timeout: 15_000 })
  await expect(page.locator('html')).not.toHaveAttribute('data-sweep', { timeout: 15_000 })
})
