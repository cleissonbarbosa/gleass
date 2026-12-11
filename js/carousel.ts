// GlassCarousel without React.
//
// UI SDK's <ui-carousel> owns the scrolling, the snapping, the drag, the keys, the loop, the
// rotation and the ARIA; gleass/carousel renders its markup. This file does what the kit's
// components did around it:
//   - the root's --glass-carousel-slide (and a vertical carousel's height), from
//     data-glass-carousel-slide and data-glass-carousel-height (GlassCarousel);
//   - the window's frame: how its two ends fade (a mask), the room around it that the blur and
//     the glass spread into, and the blur layers at its ends (GlassCarouselSlides, Blur);
//   - the slides' motion: carousel-effect's `slides` (their size and dimness, the glide to a
//     slide, a tapped neighbour, the glass on the ends);
//   - the controls arriving, once they are first seen (Arrives): they come up from below, play
//     buds off the pill of dots, and previous off next, with a glass of their own over the pair
//     while they do (Twin);
//   - the play button: its label and its icon follow UI SDK's playing state (GlassCarouselPlay);
//   - the pill of dots standing up beside a vertical carousel is shaded for its width (its
//     canvas's data-layer-rest-height).
//
// Don't render, from Lustre: `style` on the root, the frame, a blur layer, a face, a control
// column, the twin or a stand-in and its icon; `data-glass-drop`, `data-glass-carousel-arriving`
// or `data-glass-carousel-buds`; the pill's or the twin's `data-layer-droplet`, the twin's
// `data-glass-layer`, the pill's `data-layer-rest-height`; the play button's `aria-label`, or
// `data-glass-in` on its icons.

import { BUD, SPRINGS, getGlassEngine, stepSpring, type Spring } from '../vendor/liquid-glass/engine'
import { CAROUSEL, CAROUSEL_CSS as KIT_CSS, fadeOf, rides, slides, type CarouselController } from './carousel-effect'
import { followGlass } from './glass-layer'
import { KNOWN_CLEAN } from '../vendor/liquid-glass/dom-snapshot'

const ROOT = 'ui-carousel[data-glass-carousel]'
const COLUMN = '[data-glass-carousel-arrives]'
const PLAY = '[data-glass-carousel-play]'
const PILL = 'ui-carousel-indicator-group[data-glass-host]'
const TWIN = '[data-glass-carousel-twin]'

/** What the root of the bridge is told by its markup. */
export const CAROUSEL_ATTRIBUTES = [
  'orientation',
  'data-glass-carousel-slide',
  'data-glass-carousel-height',
  'data-glass-carousel-fade',
  'data-glass-carousel-edge',
  'data-glass-carousel-blur',
  'data-glass-carousel-bend',
  'data-glass-carousel-play-label',
  'data-glass-carousel-pause-label',
]

/** The kit's CSS, and the play button's two icons: the one for what pressing it does shows. */
export const CAROUSEL_CSS = `${KIT_CSS}
${PLAY}:not([data-playing]) [data-glass-carousel-icon=pause],${PLAY}[data-playing] [data-glass-carousel-icon=play]{display:none}
`

type Bound = {
  /** What the slides' motion was bound to: another of them binds it again. */
  viewport: HTMLElement | null
  content: HTMLElement | null
  frame: HTMLElement | null
  canvases: HTMLCanvasElement[]
  vertical: boolean
  bent: boolean
  /** The glass's numbers (the kit's, and what data-glass-carousel-bend changes), and as written. */
  bend: typeof CAROUSEL.bend
  bendKey: string
  handle: { redraw: () => void; stop: () => void } | null
  /** The slides are bound on the frame after they came: UI SDK has written the window's snapping by then. */
  later: number
  /** UI SDK's playing state on each play button, as last seen. */
  playing: WeakMap<HTMLElement, boolean>
  watch: MutationObserver
  /** The pill standing up, read for its width. */
  pill: HTMLElement | null
  sized: ResizeObserver | null
}

const carousels = new Map<HTMLElement, Bound>()

type Arrival = { steps: boolean; seen: IntersectionObserver | null; stop?: () => void; timer: number }
const arrivals = new Map<HTMLElement, Arrival>()
/** Columns that have arrived: they arrive once, whatever changes about the carousel afterwards. */
const arrived = new WeakSet<HTMLElement>()

const verticalOf = (root: HTMLElement) => root.getAttribute('orientation') === 'vertical'

// ── The root and the window ─────────────────────────────────────────────────

/** A slide's size, and how tall a vertical carousel is (GlassCarousel's defaults). */
function writeRoot(root: HTMLElement, vertical: boolean) {
  const slide = root.dataset.glassCarouselSlide || (vertical ? 'min(60cqh, 308px)' : 'min(72cqw, 308px)')
  if (root.style.getPropertyValue('--glass-carousel-slide') !== slide) root.style.setProperty('--glass-carousel-slide', slide)
  const height = vertical ? root.dataset.glassCarouselHeight || '32rem' : ''
  if (root.style.height !== height) root.style.height = height
}

/** How the window's ends fade, and the room around it (GlassCarouselSlides' render). */
function writeFrame(frame: HTMLElement, vertical: boolean) {
  const fade = frame.dataset.glassCarouselFade !== 'false'
  const bent = frame.hasAttribute('data-glass-carousel-bend')
  const edge = frame.dataset.glassCarouselEdge || (vertical ? CAROUSEL.edge.replace(/cqw/g, 'cqh') : CAROUSEL.edge)
  const said = Number.parseFloat(frame.dataset.glassCarouselBlur ?? '')
  const blur = Number.isFinite(said) ? Math.max(0, said) : CAROUSEL.blur
  const pad = bent ? 'var(--glass-carousel-pad, 1rem)' : '1rem'
  const room = fade && blur > 0 ? `max(${pad}, ${Math.ceil(blur * 2.5)}px)` : pad
  const roomy = fade || bent
  const st = frame.style
  const mask = roomy && fade ? fadeOf(edge, vertical) : ''
  st.setProperty('mask-image', mask)
  st.setProperty('-webkit-mask-image', mask)
  const [across, along] = vertical ? ['inline', 'block'] : ['block', 'inline']
  st.setProperty(`margin-${across}`, roomy ? `calc(${room} * -1)` : '')
  st.setProperty(`padding-${across}`, roomy ? room : '')
  st.setProperty(`margin-${along}`, '')
  st.setProperty(`padding-${along}`, '')
  // One end's blur: every layer shows in its own band, and blurs twice as much as the one inside it.
  for (const end of frame.querySelectorAll<HTMLElement>(':scope > [data-glass-carousel-blur-end]')) {
    const side = vertical ? (end.dataset.glassCarouselBlurEnd === 'end' ? 'bottom' : 'top') : end.dataset.glassCarouselBlurEnd === 'end' ? 'right' : 'left'
    const es = end.style
    for (const s of ['top', 'bottom', 'left', 'right']) es.setProperty(s, s === side ? '0' : '')
    es.setProperty(vertical ? 'height' : 'width', edge)
    es.setProperty(vertical ? 'width' : 'height', '')
    es.display = fade && blur > 0 ? '' : 'none'
    Array.from(end.children).forEach((layer, i) => {
      const n = CAROUSEL.layers
      const m = `linear-gradient(to ${side}, transparent ${(i / n) * 100}%, black ${((i + 1) / n) * 100}%)`
      const filter = `blur(${blur / 2 ** (n - 1 - i)}px)`
      const ls = (layer as HTMLElement).style
      ls.setProperty('mask-image', m)
      ls.setProperty('-webkit-mask-image', m)
      ls.setProperty('backdrop-filter', filter)
      ls.setProperty('-webkit-backdrop-filter', filter)
    })
  }
}

/** The glass's numbers: the kit's, with what the frame's data-glass-carousel-bend changes. */
function bendOf(frame: HTMLElement | null): [typeof CAROUSEL.bend, string] {
  const written = frame?.getAttribute('data-glass-carousel-bend') ?? ''
  let own: Partial<typeof CAROUSEL.bend> = {}
  try {
    own = written ? JSON.parse(written) : {}
  } catch {
    own = {}
  }
  return [{ ...CAROUSEL.bend, ...own }, written]
}

/** The carousel's own controller: UI SDK's `api` on the root, once it is there. */
function controllerOf(root: HTMLElement): CarouselController {
  const api = () => (root as HTMLElement & { api?: CarouselController }).api
  return { getPage: () => api()?.getPage() ?? 1, setPage: (page) => api()?.setPage(page) }
}

// ── The play button and the pill ────────────────────────────────────────────

/** The play button says what pressing it does, and its icon comes in when that changes (GlassSwap). */
function play(root: HTMLElement, bound: Bound) {
  for (const button of root.querySelectorAll<HTMLElement>(PLAY)) {
    const playing = button.hasAttribute('data-playing')
    const label = playing ? button.dataset.glassCarouselPauseLabel : button.dataset.glassCarouselPlayLabel
    if (label && button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label)
    // (The icon there from the start stands still; one shown after it comes in out of a blur.)
    const was = bound.playing.get(button)
    if (was !== undefined && was !== playing)
      for (const icon of button.querySelectorAll('[data-glass-carousel-icon]')) if (!icon.hasAttribute('data-glass-in')) icon.setAttribute('data-glass-in', '')
    bound.playing.set(button, playing)
  }
}

/** A pill that stands up is the glass of the buttons beside it: it is shaded for its width (32 px in a short carousel). */
function standUp(root: HTMLElement, bound: Bound, vertical: boolean) {
  const pill = vertical ? root.querySelector<HTMLElement>(PILL) : null
  if (pill === bound.pill) return
  bound.sized?.disconnect()
  bound.sized = null
  bound.pill = pill
  if (!pill) return
  const read = () => {
    const canvas = pill.querySelector(':scope > canvas[data-glass-layer]')
    const wide = String(pill.offsetWidth || 48)
    if (canvas && canvas.getAttribute('data-layer-rest-height') !== wide) canvas.setAttribute('data-layer-rest-height', wide)
  }
  read()
  bound.sized = new ResizeObserver(read)
  bound.sized.observe(pill)
}

// ── The controls arriving (Arrives) ─────────────────────────────────────────

/** The body whose glass draws the droplet: the pill of dots, or the steps' own (the twin). */
const bodyOf = (column: HTMLElement, steps: boolean) => column.querySelector<HTMLElement>(steps ? TWIN : PILL)

/** The play button right before the pill, if there is one: it buds off the pill's end. */
function playBefore(column: HTMLElement) {
  const before = column.querySelector(PILL)?.previousElementSibling
  return before?.matches('ui-carousel-play-toggle') ? before.querySelector<HTMLElement>(PLAY) : null
}

/**
 * The stand-in is put exactly where the button is (whatever the gap, the pill's border and the
 * button's size are), and the glass, which reads what it holds when it is measured, is told.
 */
function placeDrop(column: HTMLElement, steps: boolean) {
  const pill = bodyOf(column, steps)
  const drop = pill?.querySelector<HTMLElement>(':scope > [data-glass-drop]')
  const marked = column.querySelectorAll<HTMLElement>('[data-glass-carousel-step]')
  // (The steps' glass stands over the second of them, and its droplet is the first.)
  if (steps && pill && marked.length === 2) {
    const [from, at] = [column.getBoundingClientRect(), marked[1].getBoundingClientRect()]
    pill.style.left = `${at.left - from.left - column.clientLeft}px`
    pill.style.top = `${at.top - from.top - column.clientTop}px`
    pill.style.width = `${at.width}px`
    pill.style.height = `${at.height}px`
  }
  const button = steps ? marked[0] : playBefore(column)
  if (pill && drop && button) {
    const [from, at] = [pill.getBoundingClientRect(), button.getBoundingClientRect()]
    drop.style.left = `${at.left - from.left - pill.clientLeft}px`
    drop.style.top = `${at.top - from.top - pill.clientTop}px`
    drop.style.width = `${at.width}px`
    drop.style.height = `${at.height}px`
  }
  pill?.dispatchEvent(new Event('glass-measure'))
}

/** The body's glass draws its droplet merged with it, or apart (the bud), or none: the controls have arrived. */
function stage(column: HTMLElement, steps: boolean, to: 'merged' | 'apart' | 'done') {
  const layer = bodyOf(column, steps)?.querySelector(':scope > canvas')
  const budding = to !== 'done' && column.hasAttribute('data-glass-carousel-buds')
  if (layer) {
    if (budding) {
      if (layer.getAttribute('data-layer-droplet') !== to) layer.setAttribute('data-layer-droplet', to)
    } else layer.removeAttribute('data-layer-droplet')
  }
  placeDrop(column, steps)
}

/**
 * Nothing buds any more: the stand-in is the glass's droplet no more, the steps' glass goes whole
 * (both buttons show in its place) and the buttons show, on one frame.
 */
function letGo(column: HTMLElement, steps: boolean) {
  const pill = bodyOf(column, steps)
  const drop = pill?.querySelector<HTMLElement>(':scope > [data-glass-drop]')
  if (steps && pill) pill.style.visibility = 'hidden'
  // (Its icon goes with it: the button's own icon is there now.)
  if (drop) drop.style.visibility = 'hidden'
  drop?.removeAttribute('data-glass-drop')
  column.removeAttribute('data-glass-carousel-buds')
  // (The button's glass too: it last drew as it came up, and shows now.)
  for (const host of column.querySelectorAll('[data-glass-host]')) host.dispatchEvent(new Event('glass-measure'))
  stage(column, steps, 'done')
  // (The twin's glass is gone with it, and so is the twin.)
  if (steps && pill) {
    pill.querySelector(':scope > canvas')?.removeAttribute('data-glass-layer')
    pill.style.display = 'none'
  }
}

function arrive(column: HTMLElement) {
  if (arrivals.has(column) || arrived.has(column)) return
  const steps = column.dataset.glassCarouselArrives === 'steps'
  const arrival: Arrival = { steps, seen: null, timer: 0 }
  arrivals.set(column, arrival)
  // Whether a play button stands right before the pill (or the steps are the two they should be).
  const bud = steps ? column.querySelectorAll('[data-glass-carousel-step]').length === 2 : !!playBefore(column)
  column.setAttribute('data-glass-carousel-arriving', '')
  if (bud) column.setAttribute('data-glass-carousel-buds', steps ? 'steps' : 'dots')
  const pill = bodyOf(column, steps)
  const drop = pill?.querySelector<HTMLElement>(':scope > [data-glass-carousel-drop]')
  if (bud && drop) {
    drop.setAttribute('data-glass-drop', drop.dataset.glassCarouselDrop || 'beside')
    drop.style.visibility = ''
  }
  if (steps && bud && pill) {
    pill.style.visibility = pill.style.display = ''
    pill.querySelector(':scope > canvas')?.setAttribute('data-glass-layer', '')
  }
  // How an icon comes with its droplet.
  for (const ride of column.querySelectorAll<HTMLElement>('[data-glass-carousel-rides]')) for (const [k, v] of Object.entries(rides())) ride.style.setProperty(k, v)
  stage(column, steps, bud ? 'merged' : 'done')

  let begun = false
  const clear = () => {
    column.style.translate = column.style.opacity = column.style.transition = ''
  }
  const done = () => {
    arrivals.delete(column)
    arrived.add(column)
    clear()
    column.removeAttribute('data-glass-carousel-arriving')
    letGo(column, steps)
    // Each glass here pictured the page while the other was unseen or on its way. Once they
    // are both at rest, and those pictures are old enough to be taken again, they are told to:
    // twice, as the second picture is the one that no longer changes.
    window.clearTimeout(arrival.timer)
    const tell = (more: number) => {
      for (const host of column.querySelectorAll('[data-glass-host]')) host.dispatchEvent(new Event('glass-measure'))
      if (more > 0) arrival.timer = window.setTimeout(tell, 240, more - 1)
    }
    arrival.timer = window.setTimeout(tell, 240, 1)
  }
  const begin = () => {
    if (begun) return
    begun = true
    arrival.seen?.disconnect()
    const engine = getGlassEngine()
    if (!engine || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // (Nothing buds: the button is itself from the start, and the controls fade in.)
      letGo(column, steps)
      column.style.transition = 'opacity 300ms ease'
      column.style.opacity = '1'
      arrival.timer = window.setTimeout(done, 320)
      return
    }
    const { rise, spring, part } = CAROUSEL.arrive
    const up: Spring = { x: 1, v: 0 }
    // The bud is the glass's. These two only follow it, to know when it has come to rest:
    // the body's end going back, and the droplet coming out a moment after (BUD.wait).
    const body: Spring = { x: 0, v: 0 }
    const out: Spring = { x: 0, v: 0 }
    let parted = !bud
    let clock = 0
    let rested = 0
    const write = () => {
      column.style.translate = `0 ${(up.x * rise).toFixed(2)}px`
      column.style.opacity = Math.min(1, Math.max(0, (1 - up.x) / 0.6)).toFixed(3)
    }
    write()
    arrival.stop = engine.drive((dt) => {
      stepSpring(up, 0, spring, dt)
      write()
      if (!parted && Math.abs(up.x) < part) {
        parted = true
        stage(column, steps, 'apart')
      }
      if (parted && bud) {
        clock += dt
        stepSpring(body, 1, SPRINGS.budBody, dt)
        if (clock >= BUD.wait) stepSpring(out, 1, SPRINGS.budOut, dt)
      }
      const still = (s: Spring, to: number) => Math.abs(s.x - to) < 0.002 && Math.abs(s.v) < 0.02
      const all = still(up, 0) && parted && (!bud || (still(body, 1) && still(out, 1)))
      // (A moment more: the glass began its own bud a frame or two after it was told to.)
      rested = all ? rested + dt : 0
      if (rested < 0.1) return true
      done()
      return false
    })
    // (After the motion, so the glass is measured where this frame has put it.)
    followGlass(column)
  }
  // (Seen: most of the controls themselves are on the screen. Of a carousel taller than a small screen, a share might never be.)
  arrival.seen = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && begin(), { threshold: 0.6 })
  arrival.seen.observe(column)
}

function leave(column: HTMLElement) {
  const arrival = arrivals.get(column)
  if (!arrival) return
  arrivals.delete(column)
  arrival.seen?.disconnect()
  arrival.stop?.()
  window.clearTimeout(arrival.timer)
  column.style.translate = column.style.opacity = column.style.transition = ''
}

// ── Binding ─────────────────────────────────────────────────────────────────

function unbind(root: HTMLElement) {
  const bound = carousels.get(root)
  if (!bound) return
  carousels.delete(root)
  cancelAnimationFrame(bound.later)
  bound.handle?.stop()
  bound.watch.disconnect()
  bound.sized?.disconnect()
}

/** Collects the carousels in a subtree that came or went, and the ones that have left the page. */
export function carouselsIn(node: Node, into: Set<HTMLElement>) {
  if (node instanceof HTMLElement) {
    const root = node.closest<HTMLElement>(ROOT)
    if (root) into.add(root)
    for (const r of node.querySelectorAll<HTMLElement>(ROOT)) into.add(r)
  }
  for (const root of carousels.keys()) if (!root.isConnected) into.add(root)
}

/** Collects the carousel a change on or inside it happened to. */
export function carouselAround(node: Node, into: Set<HTMLElement>) {
  if (node instanceof Element) {
    const root = node.closest<HTMLElement>(ROOT)
    if (root) into.add(root)
  }
}

/** Brings one carousel up to date with its markup: binds what came, lets go of what left. */
export function syncCarousel(root: HTMLElement) {
  for (const column of arrivals.keys()) if (!column.isConnected) leave(column)
  if (!root.isConnected || !root.matches(ROOT)) return unbind(root)
  let bound = carousels.get(root)
  if (!bound) {
    const made: Bound = {
      viewport: null,
      content: null,
      frame: null,
      canvases: [],
      vertical: false,
      bent: false,
      bend: CAROUSEL.bend,
      bendKey: '',
      handle: null,
      later: 0,
      playing: new WeakMap(),
      watch: new MutationObserver(() => play(root, made)),
      pill: null,
      sized: null,
    }
    made.watch.observe(root, { subtree: true, attributes: true, attributeFilter: ['data-playing'] })
    carousels.set(root, made)
    bound = made
  }
  const vertical = verticalOf(root)
  writeRoot(root, vertical)
  const frame = root.querySelector<HTMLElement>(':scope > [data-glass-carousel-frame]')
  if (frame) writeFrame(frame, vertical)
  const viewport = frame?.querySelector<HTMLElement>('ui-carousel-viewport') ?? null
  const content = viewport?.querySelector<HTMLElement>('ui-carousel-content') ?? null
  const canvases = frame ? Array.from(frame.querySelectorAll<HTMLCanvasElement>(':scope > canvas[data-glass-carousel-glass]')) : []
  const [bend, bendKey] = bendOf(frame)
  const bent = !!frame?.hasAttribute('data-glass-carousel-bend') && canvases.length === 2
  bound.bend = bend
  const same =
    bound.viewport === viewport &&
    bound.content === content &&
    bound.frame === frame &&
    bound.vertical === vertical &&
    bound.bent === bent &&
    bound.canvases.length === canvases.length &&
    bound.canvases.every((c, i) => c === canvases[i])
  if (!same) {
    Object.assign(bound, { viewport, content, frame, canvases, vertical, bent, bendKey })
    bound.handle?.stop()
    bound.handle = null
    cancelAnimationFrame(bound.later)
    const b = bound
    // The ends' canvases only ever hold WebGL's drawing, which is never tainted: a picture of the
    // page draws them without reading them back first (KNOWN_CLEAN).
    for (const c of canvases) KNOWN_CLEAN.add(c)
    if (viewport && content && frame)
      b.later = requestAnimationFrame(() => {
        b.later = 0
        if (viewport.isConnected) b.handle = slides(viewport, content, frame, canvases[0] ?? null, canvases[1] ?? null, controllerOf(root), vertical, bent, () => b.bend)
      })
  } else if (bendKey !== bound.bendKey) {
    // (New numbers for the glass: it draws again.)
    bound.bendKey = bendKey
    bound.handle?.redraw()
  }
  for (const column of root.querySelectorAll<HTMLElement>(COLUMN)) arrive(column)
  play(root, bound)
  standUp(root, bound, vertical)
}
