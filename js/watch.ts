// One observer for the whole page: glass layers, badges, lenses, swaps and reveals come and go with whatever
// renders them (Lustre, plain HTML), and this brings each up to date, in the order that keeps a
// frame right: swaps first (a still face must not start its animation), then reveals (their
// widths), then the glass (which measures its host).

import { GLASS_CSS } from './glass-layer'
import { LAYER_ATTRIBUTES, LAYER_CSS, layersIn, syncLayer } from './layers'
import { REVEAL, REVEAL_ATTRIBUTES, revealsIn, syncReveal } from './reveal'
import { SWAP_CSS, scanSwaps, swapMutations } from './swap'
import { VIEW_ATTRIBUTES, VIEW_CSS, syncView, viewsIn } from './views'

let started = false

/** A canvas of glass: a GlassLayer's, a badge's or a lens's (each ignores the others'). */
function syncCanvas(c: HTMLCanvasElement) {
  syncLayer(c)
  syncView(c)
}

/**
 * The tint and frost a card shows before its glass draws, which GlassCard wrote on each card's
 * `style`: here they are defaults, so a card left as it is has no `style` of its own (the engine
 * and UI SDK write there).
 */
const CARD_CSS =
  '[data-glass-card]{--glass-card-tint:85%;--glass-card-tint-dark:62%;--glass-card-blur:3px}' +
  // A dialog's pane (a card) and its dim: their own defaults, so neither writes a `style` UI SDK also writes.
  '[data-glass-card][data-glass-dialog]{--glass-card-tint:60%;--glass-card-tint-dark:60%;--glass-card-blur:10.25px}' +
  '[data-glass-dim]{--glass-dialog-dim:30%}'

/**
 * Command-Period cancels a glass dialog, as it does an alert on Apple platforms: it is Escape
 * (GlassDialogContent's onKeyDown, for every pane marked `data-glass-dialog`).
 */
function cancelOnCommandPeriod() {
  document.addEventListener(
    'keydown',
    (event) => {
      if (!event.metaKey || event.key !== '.') return
      const pane = event.target instanceof Element ? event.target.closest('[data-glass-dialog]') : null
      if (!pane) return
      event.preventDefault()
      pane.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))
    },
    { capture: true },
  )
}

/** Injects GLASS_CSS once, as `<GlassStyles />` did, with what this port adds to it. */
export function injectGlassStyles() {
  if (typeof document === 'undefined' || document.querySelector('style[data-gleass]')) return
  const style = document.createElement('style')
  style.setAttribute('data-gleass', '')
  style.textContent = `${GLASS_CSS}\n${LAYER_CSS}\n${VIEW_CSS}\n${SWAP_CSS}\n${CARD_CSS}\n`
  document.head.prepend(style)
}

/**
 * Starts watching the page. Safe to call more than once and on the server (it does nothing
 * there). Call it before the first render, so the first frame already has its glass.
 */
export function startGlass() {
  if (started || typeof document === 'undefined') return
  started = true
  injectGlassStyles()
  cancelOnCommandPeriod()
  const root = document.documentElement
  scanSwaps(root)
  for (const r of root.querySelectorAll<HTMLElement>(REVEAL)) syncReveal(r)
  const canvases = new Set<HTMLCanvasElement>()
  layersIn(root, canvases)
  viewsIn(root, canvases)
  for (const c of canvases) syncCanvas(c)
  new MutationObserver((records) => {
    swapMutations(records)
    const reveals = new Set<HTMLElement>()
    const canvases = new Set<HTMLCanvasElement>()
    for (const r of records) {
      if (r.type === 'attributes') {
        if (r.target instanceof HTMLCanvasElement) canvases.add(r.target)
        else if (r.target instanceof HTMLElement) reveals.add(r.target)
        continue
      }
      for (const n of [...r.addedNodes, ...r.removedNodes]) {
        revealsIn(n, reveals)
        layersIn(n, canvases)
        viewsIn(n, canvases)
      }
    }
    // (A node that was moved shows up as removed and added: it is judged once, where it ended up.)
    for (const r of reveals) syncReveal(r)
    for (const c of canvases) syncCanvas(c)
  }).observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [...LAYER_ATTRIBUTES, ...VIEW_ATTRIBUTES, ...REVEAL_ATTRIBUTES],
  })
}
