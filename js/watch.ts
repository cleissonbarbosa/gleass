// One observer for the whole page: glass layers, badges, lenses, controls, fields, file pickers, slides, popups, accordions, searches, toasters, date reels, carousels, counters, slides that pull the page, swaps and reveals come and go with whatever
// renders them (Lustre, plain HTML), and this brings each up to date, in the order that keeps a
// frame right: swaps first (a still face must not start its animation), then reveals (their
// widths), then the glass (which measures its host).

import { ACCORDION_ATTRIBUTES, ACCORDION_CSS, accordionsIn, listenAccordions, syncAccordion, wakeAccordion } from './accordion'
import { CAROUSEL_ATTRIBUTES, CAROUSEL_CSS, carouselAround, carouselsIn, syncCarousel } from './carousel'
import { DATE_REEL_ATTRIBUTES, DATE_REEL_CSS, dateReelAround, dateReelsIn, syncDateReel } from './date-reel'
import { COUNTER_ATTRIBUTES, COUNTER_CSS, counterChanged, counterShown, countersIn, syncCounter } from './counter'
import { CONTROL_ATTRIBUTES, CONTROL_CSS, controlsIn, syncControl, wakeControl } from './controls'
import { listenDialogs } from './dialog'
import { FILES_ATTRIBUTES, filesIn, listenFiles, syncFiles, syncPreview, wakeFiles } from './files'
import { FIT_CSS, fitsIn, syncFit } from './fit'
import { GROUP_CSS, listenGroups } from './group'
import { INPUT_ATTRIBUTES, INPUT_CSS, inputsIn, listenInputs, syncError, syncInput, wakeInput } from './input'
import { GLASS_CSS } from './glass-layer'
import { LAYER_ATTRIBUTES, LAYER_CSS, layersIn, syncLayer } from './layers'
import { POPUP_ATTRIBUTES, POPUP_CSS, popupsIn, syncPopupCanvas, wakePopup } from './popup'
import { SEARCH_ATTRIBUTES, SEARCH_CSS, searchAround, searchesIn, syncSearch } from './search'
import { REVEAL, REVEAL_ATTRIBUTES, revealsIn, syncReveal } from './reveal'
import { SLIDE_ATTRIBUTES, SLIDE_CSS, slidesIn, syncSlide, wakeSlide } from './slide'
import { PULL_ATTRIBUTES, pullAround, pullsIn, syncPull } from './sweep'
import { SWAP_CSS, scanSwaps, swapMutations } from './swap'
import { TOASTER_ATTRIBUTES, syncToaster, toasterAround, toastersIn } from './toast'
import { VIEW_ATTRIBUTES, VIEW_CSS, syncView, viewsIn } from './views'

let started = false

/** A canvas of glass: a GlassLayer's, a badge's, a lens's, a control's or a popup's (each ignores the others'). */
function syncCanvas(c: HTMLCanvasElement) {
  syncLayer(c)
  syncView(c)
  syncControl(c)
  syncPopupCanvas(c)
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
  style.textContent = `${GLASS_CSS}\n${LAYER_CSS}\n${VIEW_CSS}\n${CONTROL_CSS}\n${FIT_CSS}\n${INPUT_CSS}\n${SLIDE_CSS}\n${POPUP_CSS}\n${GROUP_CSS}\n${ACCORDION_CSS}\n${SEARCH_CSS}\n${DATE_REEL_CSS}\n${CAROUSEL_CSS}\n${COUNTER_CSS}\n${SWAP_CSS}\n${CARD_CSS}\n`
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
  listenInputs()
  listenDialogs()
  listenFiles()
  listenGroups()
  listenAccordions()
  const root = document.documentElement
  scanSwaps(root)
  for (const r of root.querySelectorAll<HTMLElement>(REVEAL)) syncReveal(r)
  for (const f of root.querySelectorAll<HTMLElement>('[data-glass-fit]')) syncFit(f)
  const hosts = new Set<HTMLElement>()
  const errors = new Set<HTMLElement>()
  inputsIn(root, hosts, errors)
  for (const h of hosts) syncInput(h)
  for (const e of errors) syncError(e)
  const slides = new Set<HTMLElement>()
  slidesIn(root, slides)
  const canvases = new Set<HTMLCanvasElement>()
  layersIn(root, canvases)
  viewsIn(root, canvases)
  controlsIn(root, canvases)
  popupsIn(root, canvases)
  for (const c of canvases) syncCanvas(c)
  for (const s of slides) syncSlide(s)
  const accordions = new Set<HTMLElement>()
  accordionsIn(root, accordions)
  for (const a of accordions) syncAccordion(a)
  const searches = new Set<HTMLElement>()
  searchesIn(root, searches)
  for (const s of searches) syncSearch(s)
  const toasters = new Set<HTMLElement>()
  toastersIn(root, toasters)
  for (const t of toasters) syncToaster(t)
  const reels = new Set<HTMLElement>()
  dateReelsIn(root, reels)
  for (const d of reels) syncDateReel(d)
  const carousels = new Set<HTMLElement>()
  carouselsIn(root, carousels)
  for (const c of carousels) syncCarousel(c)
  const counters = new Set<HTMLElement>()
  countersIn(root, counters)
  for (const c of counters) syncCounter(c)
  const pulls = new Set<HTMLElement>()
  pullsIn(root, pulls)
  for (const p of pulls) syncPull(p)
  const pickers = new Set<HTMLElement>()
  const previews = new Set<HTMLImageElement>()
  filesIn(root, pickers, previews)
  for (const p of pickers) syncFiles(p)
  for (const i of previews) syncPreview(i)
  new MutationObserver((records) => {
    swapMutations(records)
    const reveals = new Set<HTMLElement>()
    const canvases = new Set<HTMLCanvasElement>()
    const fits = new Set<HTMLElement>()
    const hosts = new Set<HTMLElement>()
    const errors = new Set<HTMLElement>()
    const slides = new Set<HTMLElement>()
    const accordions = new Set<HTMLElement>()
    const searches = new Set<HTMLElement>()
    const toasters = new Set<HTMLElement>()
    const reels = new Set<HTMLElement>()
    const carousels = new Set<HTMLElement>()
    const counters = new Set<HTMLElement>()
    const pulls = new Set<HTMLElement>()
    const pickers = new Set<HTMLElement>()
    const previews = new Set<HTMLImageElement>()
    for (const r of records) {
      if (r.type === 'attributes') {
        if (r.target instanceof HTMLCanvasElement) canvases.add(r.target)
        else if (r.target instanceof HTMLElement) {
          reveals.add(r.target)
          wakeControl(r.target)
          wakeInput(r.target, r.attributeName)
          wakeFiles(r.target, r.attributeName)
          wakeSlide(r.target)
          wakePopup(r.target)
          wakeAccordion(r.target)
          searchAround(r.target, searches)
          toasterAround(r.target, toasters)
          dateReelAround(r.target, reels)
          carouselAround(r.target, carousels)
          counterChanged(r.target, counters)
          pullAround(r.target, pulls)
        }
        continue
      }
      for (const n of [...r.addedNodes, ...r.removedNodes]) {
        revealsIn(n, reveals)
        layersIn(n, canvases)
        viewsIn(n, canvases)
        controlsIn(n, canvases)
        popupsIn(n, canvases)
        accordionsIn(n, accordions)
        searchesIn(n, searches)
        toastersIn(n, toasters)
        dateReelsIn(n, reels)
        carouselsIn(n, carousels)
        countersIn(n, counters)
        pullsIn(n, pulls)
        filesIn(n, pickers, previews)
      }
      searchAround(r.target, searches)
      toasterAround(r.target, toasters)
      dateReelAround(r.target, reels)
      counterShown(r.target, counters)
      for (const n of r.addedNodes) inputsIn(n, hosts, errors)
      slidesIn(r.target, slides)
      if (r.addedNodes.length) fitsIn(r.target, fits)
    }
    // (A node that was moved shows up as removed and added: it is judged once, where it ended up.)
    for (const r of reveals) syncReveal(r)
    for (const f of fits) syncFit(f)
    // A field's droplet is written on its canvas before the canvas is judged.
    for (const h of hosts) syncInput(h)
    for (const e of errors) syncError(e)
    for (const c of canvases) syncCanvas(c)
    for (const s of slides) syncSlide(s)
    // (After the glass: an accordion's motion measures hosts whose canvases are now attached.)
    for (const a of accordions) syncAccordion(a)
    for (const s of searches) syncSearch(s)
    for (const t of toasters) syncToaster(t)
    for (const d of reels) syncDateReel(d)
    for (const c of carousels) syncCarousel(c)
    for (const c of counters) syncCounter(c)
    for (const p of pulls) syncPull(p)
    for (const p of pickers) syncFiles(p)
    for (const i of previews) syncPreview(i)
  }).observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [...LAYER_ATTRIBUTES, ...VIEW_ATTRIBUTES, ...CONTROL_ATTRIBUTES, ...REVEAL_ATTRIBUTES, ...INPUT_ATTRIBUTES, ...SLIDE_ATTRIBUTES, ...POPUP_ATTRIBUTES, ...ACCORDION_ATTRIBUTES, ...SEARCH_ATTRIBUTES, ...TOASTER_ATTRIBUTES, ...DATE_REEL_ATTRIBUTES, ...CAROUSEL_ATTRIBUTES, ...COUNTER_ATTRIBUTES, ...PULL_ATTRIBUTES, ...FILES_ATTRIBUTES],
  })
}
