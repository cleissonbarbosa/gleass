// GlassSlideToConfirm without React: the slide gleass/slide_to_confirm renders, brought to life
// by its own effect (js/slide-effect.ts, ported line for line). What the component did around
// that effect is done here, off the root's attributes:
//
//   - `live`, which the effect reads on every frame: the state, the threshold, the hint, the fill,
//     the mirror and the shimmer, from `data-*` attributes Lustre writes;
//   - `run`: the thumb reached the end. The root sends `confirm`; your update sets the state to
//     pending, then to success, or to idle when the action fails;
//   - the state going back to idle unlocks the thumb (the track opens, the thumb flies home), and
//     any change wakes the springs, as the component's effect on `[state, shimmers]` did;
//   - the status beside the thumb (pending's and success's labels): it stays written while the
//     track opens again, so it leaves with the track's edge, and it comes in out of a blur once
//     the slide has been used (never on page load).
//
// Lustre writes the root's and the parts' classes and the label's text; the effect writes their
// `style` and the root's `aria-valuenow`, and this the status's text.

import { attachSlide, type Controller, type GlassSlideState, type SlideLive } from './slide-effect'

const ROOT = '[data-glass-slide-root]'

/** Root attributes whose change can mean something here (to add to the page observer's filter). */
export const SLIDE_ATTRIBUTES = [
  'data-state',
  'data-disabled',
  'data-shimmers',
  'data-threshold',
  'data-hint',
  'data-fill',
  'data-mirror',
  'data-pending-label',
  'data-success-label',
]

/** The track's and the fill's shape at rest (their boxes are 8 px taller on both sides) and the canvas's place, as the component's own styles wrote them. */
export const SLIDE_CSS = `:where([data-glass-slide=bed],[data-glass-slide=fill]){clip-path:inset(8px 0 round 999px)}
[data-glass-slide-root]>canvas{position:absolute;z-index:30;max-width:none;pointer-events:none;width:0;height:0}`

type Slide = {
  dispose: (() => void) | undefined
  controller: { current: Controller | null }
  live: SlideLive
  touched: boolean
  status: string
}

const slides = new Map<HTMLElement, Slide>()

const stateOf = (root: Element): GlassSlideState => {
  const state = root.getAttribute('data-state')
  return state === 'pending' || state === 'success' ? state : 'idle'
}

function read(root: HTMLElement, slide: Slide) {
  const live = slide.live
  live.threshold = Number(root.getAttribute('data-threshold') ?? 0.9)
  live.hint = root.getAttribute('data-hint') !== 'false'
  live.disabled = root.hasAttribute('data-disabled')
  live.state = stateOf(root)
  live.fill = root.getAttribute('data-fill') !== 'false'
  live.mirror = root.hasAttribute('data-mirror')
  live.shimmers = root.hasAttribute('data-shimmers')
}

// The last status stays written while the track opens again, so it leaves with the track's edge.
function writeStatus(root: HTMLElement, slide: Slide) {
  const state = slide.live.state
  const text =
    state === 'pending' ? (root.getAttribute('data-pending-label') ?? '') : state === 'success' ? (root.getAttribute('data-success-label') ?? '') : ''
  if (!text || text === slide.status) return
  slide.status = text
  const holder = root.querySelector('[data-glass-slide="status"]')
  if (!holder) return
  const span = document.createElement('span')
  // Swaps animate only after the first slide, never on page load.
  if (slide.touched) span.setAttribute('data-glass-in', '')
  span.textContent = text
  holder.replaceChildren(span)
}

function attach(root: HTMLElement) {
  const canvas = root.querySelector<HTMLCanvasElement>(':scope > canvas')
  if (!canvas) return
  const slide: Slide = {
    dispose: undefined,
    controller: { current: null },
    live: {
      run: () => {
        slide.touched = true
        root.dispatchEvent(new CustomEvent('confirm'))
      },
      threshold: 0.9,
      hint: true,
      disabled: false,
      state: 'idle',
      fill: true,
      mirror: false,
      shimmers: false,
    },
    touched: false,
    status: '',
  }
  read(root, slide)
  writeStatus(root, slide)
  slides.set(root, slide)
  slide.dispose = attachSlide(root, canvas, { current: slide.live }, slide.controller)
}

/** Brings one slide up to date: attached while it is on the page, its state followed. */
export function syncSlide(root: HTMLElement) {
  const slide = slides.get(root)
  if (!root.isConnected || !root.matches(ROOT)) {
    if (!slide) return
    slide.dispose?.()
    slides.delete(root)
    return
  }
  if (!slide) return attach(root)
  const was = slide.live.state
  read(root, slide)
  writeStatus(root, slide)
  // Back to idle (a failure, or a success you let go of): the track opens first, and the thumb
  // goes home after it.
  if (slide.live.state === 'idle' && was !== 'idle') slide.controller.current?.unlock()
  // The thumb's marks are driven by springs: a new state starts them. The shimmer is looked at again too.
  slide.controller.current?.wake()
}

/** The slides in what was added or removed, and the one whose label changed around it. */
export function slidesIn(node: Node, into: Set<HTMLElement>) {
  const el = node instanceof Element ? node : node.parentElement
  if (!el) return
  const around = el.closest<HTMLElement>(ROOT)
  if (around) into.add(around)
  for (const root of el.querySelectorAll<HTMLElement>(ROOT)) into.add(root)
  // A slide that left the page with what was removed.
  for (const root of slides.keys()) if (!root.isConnected) into.add(root)
}

/** An attribute changed on `el`: a slide's state or one of its props. */
export function wakeSlide(el: Element) {
  if (el instanceof HTMLElement && slides.has(el)) syncSlide(el)
}
