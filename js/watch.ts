// One observer for the whole page: glass layers, swaps and reveals come and go with whatever
// renders them (Lustre, plain HTML), and this brings each up to date, in the order that keeps a
// frame right: swaps first (a still face must not start its animation), then reveals (their
// widths), then the glass (which measures its host).

import { GLASS_CSS } from './glass-layer'
import { LAYER_ATTRIBUTES, LAYER_CSS, layersIn, syncLayer } from './layers'
import { REVEAL, REVEAL_ATTRIBUTES, revealsIn, syncReveal } from './reveal'
import { SWAP_CSS, scanSwaps, swapMutations } from './swap'

let started = false

/** Injects GLASS_CSS once, as `<GlassStyles />` did, with what this port adds to it. */
export function injectGlassStyles() {
  if (typeof document === 'undefined' || document.querySelector('style[data-gleass]')) return
  const style = document.createElement('style')
  style.setAttribute('data-gleass', '')
  style.textContent = `${GLASS_CSS}\n${LAYER_CSS}\n${SWAP_CSS}\n`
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
  const root = document.documentElement
  scanSwaps(root)
  for (const r of root.querySelectorAll<HTMLElement>(REVEAL)) syncReveal(r)
  const layers = new Set<HTMLCanvasElement>()
  layersIn(root, layers)
  for (const c of layers) syncLayer(c)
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
      for (const n of r.addedNodes) {
        revealsIn(n, reveals)
        layersIn(n, canvases)
      }
      for (const n of r.removedNodes) {
        revealsIn(n, reveals)
        layersIn(n, canvases)
      }
    }
    // (A node that was moved shows up as removed and added: it is judged once, where it ended up.)
    for (const r of reveals) syncReveal(r)
    for (const c of canvases) syncLayer(c)
  }).observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [...LAYER_ATTRIBUTES, ...REVEAL_ATTRIBUTES],
  })
}
