// Attaches glass to every `<canvas data-glass-layer>` on the page, whoever rendered it.
//
// The engine takes a glass's host to be its canvas's parent, so the canvas has to be the host's
// own first child: a custom element wrapped around it would become the host. Lustre (or plain
// HTML) renders the canvas itself; this module watches the document and calls `attachLayer`
// when one comes in, `detach` when it leaves, and passes on changes to its `data-layer-*`
// attributes the way GlassLayer's props were passed on in React:
//
//   - shape (material, backdrop, live, slack, except, trigger, disabled, swell, pull): read
//     once; a change detaches and attaches again, as the effect's dependencies did.
//   - tune (droplet, tint, blur, optics, rest-height, pulse-hold): read on every frame; a
//     change redraws. A droplet that goes from `apart` to `merged` or back also nods.
//   - pulse: any change of its value plays a pulse, never the value it was attached with.
//
// Leave `style`, `width` and `height` of the canvas alone: the engine writes them.

import {
  GLASS_CSS,
  attachLayer,
  type GlassDroplet,
  type GlassMaterial,
  type GlassOptics,
  type LayerHandle,
  type LayerShape,
  type LayerTune,
} from './glass-layer'

const SELECTOR = 'canvas[data-glass-layer]'
const SHAPE = ['material', 'backdrop', 'live', 'slack', 'except', 'trigger', 'disabled', 'swell', 'pull'].map((n) => `data-layer-${n}`)
const TUNE = ['droplet', 'tint', 'blur', 'optics', 'rest-height', 'pulse-hold'].map((n) => `data-layer-${n}`)
const PULSE = 'data-layer-pulse'

type Attached = {
  host: Element
  shape: string
  tune: LayerTune
  pulse: string | null
  handle: LayerHandle
}

const attached = new Map<HTMLCanvasElement, Attached>()
let started = false

/** A boolean attribute: absent is `fallback`, `"false"` is false, anything else is true. */
function flag(el: Element, name: string, fallback: boolean): boolean {
  const v = el.getAttribute(name)
  return v === null ? fallback : v !== 'false'
}

function number(el: Element, name: string): number | undefined {
  const v = el.getAttribute(name)
  if (v === null || v.trim() === '') return undefined
  const n = Number(v)
  return Number.isFinite(n) ? n : undefined
}

function text(el: Element, name: string): string | undefined {
  const v = el.getAttribute(name)
  return v === null || v === '' ? undefined : v
}

function json<T>(el: Element, name: string): T | undefined {
  const v = text(el, name)
  if (v === undefined) return undefined
  try {
    return JSON.parse(v) as T
  } catch {
    console.warn(`gleass: ${name} is not JSON:`, v)
    return undefined
  }
}

function readShape(c: HTMLCanvasElement): LayerShape {
  const slack = text(c, 'data-layer-slack')
  return {
    material: (c.getAttribute('data-layer-material') === 'tinted' ? 'tinted' : 'clear') as GlassMaterial,
    backdrop: text(c, 'data-layer-backdrop'),
    live: flag(c, 'data-layer-live', false),
    slack: slack === undefined ? 0 : slack.trim().startsWith('{') ? (json(c, 'data-layer-slack') ?? 0) : Number(slack) || 0,
    except: text(c, 'data-layer-except'),
    trigger: text(c, 'data-layer-trigger'),
    disabled: flag(c, 'data-layer-disabled', false),
    swell: flag(c, 'data-layer-swell', true),
    pull: flag(c, 'data-layer-pull', true),
  }
}

function shapeKey(c: HTMLCanvasElement): string {
  return SHAPE.map((n) => c.getAttribute(n) ?? '').join('\u0000')
}

function readTune(c: HTMLCanvasElement, into?: LayerTune): LayerTune {
  const droplet = c.getAttribute('data-layer-droplet')
  const tune = into ?? ({} as LayerTune)
  tune.droplet = (droplet === 'apart' || droplet === 'merged' ? droplet : 'none') as GlassDroplet
  tune.tint = number(c, 'data-layer-tint') ?? 0.6
  tune.blur = number(c, 'data-layer-blur') ?? 0
  tune.optics = json<GlassOptics>(c, 'data-layer-optics')
  tune.restHeight = number(c, 'data-layer-rest-height')
  tune.pulseHold = number(c, 'data-layer-pulse-hold')
  return tune
}

function attach(c: HTMLCanvasElement) {
  const host = c.parentElement
  if (!host) return
  // GlassLayer rendered its canvas with these, once.
  const st = c.style
  st.position = 'absolute'
  st.zIndex = '-1'
  st.maxWidth = 'none'
  st.pointerEvents = 'none'
  if (!st.width) st.width = '0'
  if (!st.height) st.height = '0'
  if (!c.hasAttribute('aria-hidden')) c.setAttribute('aria-hidden', 'true')
  const tune = readTune(c)
  const handle = attachLayer(c, readShape(c), tune)
  if (!handle) return
  attached.set(c, { host, shape: shapeKey(c), tune, pulse: c.getAttribute(PULSE), handle })
}

function detach(c: HTMLCanvasElement) {
  const a = attached.get(c)
  if (!a) return
  attached.delete(c)
  a.handle.detach()
}

/** Brings one canvas up to date with where it is and what it says. */
function sync(c: HTMLCanvasElement) {
  const a = attached.get(c)
  if (!c.isConnected || !c.matches(SELECTOR)) return detach(c)
  if (!a) return attach(c)
  if (a.host !== c.parentElement || a.shape !== shapeKey(c)) {
    detach(c)
    return attach(c)
  }
  const droplet = a.tune.droplet
  readTune(c, a.tune)
  // The droplet splitting off or melting in: the glass swells once (GlassLayer's nod).
  if (droplet !== a.tune.droplet && droplet !== 'none' && a.tune.droplet !== 'none') a.handle.nod()
  a.handle.poke()
  const pulse = c.getAttribute(PULSE)
  if (pulse !== a.pulse) {
    a.pulse = pulse
    a.handle.pulse()
  }
}

function canvasesIn(node: Node, into: Set<HTMLCanvasElement>) {
  if (!(node instanceof Element)) return
  if (node instanceof HTMLCanvasElement && node.hasAttribute('data-glass-layer')) into.add(node)
  for (const c of node.querySelectorAll<HTMLCanvasElement>(SELECTOR)) into.add(c)
}

/** Injects GLASS_CSS once, as `<GlassStyles />` did. */
export function injectGlassStyles() {
  if (typeof document === 'undefined' || document.querySelector('style[data-gleass]')) return
  const style = document.createElement('style')
  style.setAttribute('data-gleass', '')
  // Before the first attach (and without WebGL2) the canvas takes no room and catches nothing.
  style.textContent = `${GLASS_CSS}\n${SELECTOR}{position:absolute;z-index:-1;max-width:none;pointer-events:none;width:0;height:0}\n`
  document.head.prepend(style)
}

/**
 * Starts watching the document. Safe to call more than once and on the server (it does
 * nothing there). Call it before the first render, so the first frame already has its glass.
 */
export function startGlassLayers() {
  if (started || typeof document === 'undefined') return
  started = true
  injectGlassStyles()
  for (const c of document.querySelectorAll<HTMLCanvasElement>(SELECTOR)) sync(c)
  new MutationObserver((records) => {
    const touched = new Set<HTMLCanvasElement>()
    for (const r of records) {
      if (r.type === 'attributes') {
        if (r.target instanceof HTMLCanvasElement) touched.add(r.target)
        continue
      }
      for (const n of r.addedNodes) canvasesIn(n, touched)
      for (const n of r.removedNodes) canvasesIn(n, touched)
    }
    // (A node that was moved shows up as removed and added: it is judged once, where it ended up.)
    for (const c of touched) sync(c)
  }).observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['data-glass-layer', ...SHAPE, ...TUNE, PULSE],
  })
}

/** How many canvases have glass attached (for tests and the gallery). */
export function attachedLayers(): number {
  return attached.size
}
