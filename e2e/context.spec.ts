import { expect, test, type Page } from '@playwright/test'

declare global {
  interface Window {
    contexts: WEBGL_lose_context[]
    contextLost: boolean
    observers: Set<MutationObserver>
  }
}

// Isolate the built engine from the gallery's other renderers, so every context,
// page observer and window listener can be accounted for across repeated losses.
async function renderer(page: Page, mode: 'layers' | 'link failure' | 'early control loss') {
  await page.addInitScript(mode => {
    window.contexts = []
    window.contextLost = false
    window.observers = new Set()
    const canvases = new Set<HTMLCanvasElement>()
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: Parameters<typeof getContext>) {
      const ctx = getContext.apply(this, args)
      if (ctx instanceof WebGL2RenderingContext && !canvases.has(this)) {
        canvases.add(this)
        this.addEventListener('webglcontextlost', () => { window.contextLost = true })
        window.contexts.push(ctx.getExtension('WEBGL_lose_context')!)
      }
      return ctx
    } as typeof getContext
    window.MutationObserver = class extends MutationObserver {
      observe(node: Node, options: MutationObserverInit) {
        if (node === document.body || node === document.documentElement) window.observers.add(this)
        super.observe(node, options)
      }
      disconnect() {
        window.observers.delete(this)
        super.disconnect()
      }
    }
    if (mode === 'link failure') {
      const parameter = WebGL2RenderingContext.prototype.getProgramParameter
      WebGL2RenderingContext.prototype.getProgramParameter = function (program, name) {
        return name === this.LINK_STATUS ? false : parameter.call(this, program, name)
      }
    }
    if (mode === 'early control loss') {
      const link = WebGL2RenderingContext.prototype.linkProgram
      WebGL2RenderingContext.prototype.linkProgram = function (program) {
        link.call(this, program)
        WebGL2RenderingContext.prototype.linkProgram = link
        window.contexts[0].loseContext()
      }
    }
  }, mode)
  const markup = mode === 'early control loss'
    ? '<ui-switch><canvas data-glass-switch></canvas></ui-switch>'
    : '<button data-glass-host><canvas data-glass-layer></canvas>Click</button>'.repeat(4)
  await page.route('**/glass_core.mjs', route => route.fulfill({ path: 'src/gleass/glass_core.mjs', contentType: 'text/javascript' }))
  await page.route('**/context.html', route => route.fulfill({
    contentType: 'text/html',
    body: `<!doctype html><body>${markup}<script type="module">
      import { startGlass } from "./glass_core.mjs"
      startGlass()
    </script>`,
  }))
  await page.goto('/context.html')
}

test('a restored context draws surviving and new hosts without accumulating listeners', async ({ page }) => {
  await renderer(page, 'layers')
  const ready = page.locator('[data-glass-ready]')
  await expect(ready).toHaveCount(4)
  const cdp = await page.context().newCDPSession(page)
  const { result } = await cdp.send('Runtime.evaluate', { expression: 'window' })
  const resources = async () => {
    const { listeners } = await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId! })
    return { listeners: listeners.length, ...await page.evaluate(() => ({ observers: window.observers.size, contexts: window.contexts.length })) }
  }
  const first = await resources()
  for (let n = 0; n < 2; n++) {
    await page.evaluate(() => window.contexts[0].loseContext())
    await expect(ready).toHaveCount(0)
    const lost = await resources()
    expect(lost.listeners).toBeLessThan(first.listeners)
    expect(lost.observers).toBeLessThan(first.observers)
    await page.evaluate(() => {
      document.querySelector('button')!.remove()
      document.body.insertAdjacentHTML('beforeend', '<button data-glass-host><canvas data-glass-layer></canvas>New</button>')
    })
    await page.evaluate(() => window.contexts[0].restoreContext())
    await expect(ready).toHaveCount(4)
    expect(await resources()).toEqual(first)
  }
})

test('a failed shader link stays on CSS for later hosts too', async ({ page }) => {
  await renderer(page, 'link failure')
  // Only the bridge's own document observer survives the failed link.
  await expect.poll(() => page.evaluate(() => window.observers.size)).toBe(1)
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => {
      document.body.appendChild(document.querySelector('button')!.cloneNode(true))
      return new Promise<void>(done => requestAnimationFrame(() => done()))
    })
  }
  expect(await page.evaluate(() => window.contexts.length)).toBe(1)
  await expect(page.locator('[data-glass-ready]')).toHaveCount(0)
})

test('a control can recover a context lost during the first link', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await renderer(page, 'early control loss')
  await expect.poll(() => page.evaluate(() => window.contextLost)).toBe(true)
  await page.evaluate(() => window.contexts[0].restoreContext())
  await expect.poll(() => page.locator('canvas').evaluate(canvas =>
    canvas instanceof HTMLCanvasElement && canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data.some(value => value !== 0)
  )).toBe(true)
  expect(errors).toEqual([])
})

test('bent carousels share a context and copy both ends to 2D canvases', async ({ page }) => {
  await page.goto('/')
  const bend = page.locator('#demo-carousel-bend')
  await bend.scrollIntoViewIfNeeded()
  await expect(bend.locator('[data-glass-carousel-frame]')).toHaveAttribute('data-glass-carousel-bent')
  const ends = bend.locator('canvas[data-glass-carousel-glass]')
  await expect(ends).toHaveCount(2)
  await expect.poll(() => ends.evaluateAll(canvases => canvases.every(el => {
    const canvas = el as HTMLCanvasElement
    return !!canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data.some(value => value !== 0)
  }))).toBe(true)
  await bend.evaluate(el => {
    const original = HTMLCanvasElement.prototype.getContext
    window.contexts = []
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: Parameters<typeof original>) {
      const ctx = original.apply(this, args)
      if (ctx instanceof WebGL2RenderingContext) window.contexts.push(ctx.getExtension('WEBGL_lose_context')!)
      return ctx
    } as typeof original
    const another = el.cloneNode(true) as HTMLElement
    another.id = 'another'
    another.querySelector('[data-glass-carousel-frame]')!.removeAttribute('data-glass-carousel-bent')
    el.after(another)
  })
  await expect(page.locator('#another [data-glass-carousel-frame]')).toHaveAttribute('data-glass-carousel-bent')
  expect(await page.evaluate(() => window.contexts.length)).toBe(0)
})
