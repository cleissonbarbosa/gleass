// GlassCounter without React: a number whose digits roll to their new value on drums. Lustre
// renders the reel empty, as `<span aria-hidden data-glass-counter …>`, and this writes its drums
// (React wrote the number once and the drums took its place: here they are there from the first
// frame the counter is on the page). A reel's number is one of two:
// - its own (gleass/counter): `data-glass-counter-text`, the number as it is written (Gleam
//   formats it, with Intl.NumberFormat), and `data-glass-counter-value`, the number itself, for the
//   way the drums turn;
// - a RangeSlider's: the text UI SDK writes in the `ui-slider-value` beside the reel, and the
//   slider's value.
// `data-glass-counter-follow`: the drums turn the way the value went (a slider), not always onward.

import { CSS, roll, type CounterState } from './counter-effect'

export const COUNTER_CSS = CSS
export const COUNTER_ATTRIBUTES = ['data-glass-counter', 'data-glass-counter-text', 'data-glass-counter-value', 'data-glass-counter-follow']

const COUNTER = '[data-glass-counter]'
/** Where UI SDK writes a slider's value. */
const SHOWN = 'ui-slider-value'

const states = new WeakMap<HTMLElement, CounterState>()

/** The reels in `node` (added to the page or taken off it). */
export function countersIn(node: Node, found: Set<HTMLElement>) {
  if (!(node instanceof Element)) return
  if (node.matches(COUNTER)) found.add(node as HTMLElement)
  for (const c of node.querySelectorAll<HTMLElement>(COUNTER)) found.add(c)
}

/** An attribute of `target` changed: a reel's number, if it is one. */
export function counterChanged(target: Element, found: Set<HTMLElement>) {
  if (target instanceof HTMLElement && target.matches(COUNTER)) found.add(target)
}

/** The children of `target` changed: if it is a slider's value, UI SDK wrote a new one for the reel beside it. */
export function counterShown(target: Node, found: Set<HTMLElement>) {
  if (!(target instanceof Element) || target.localName !== SHOWN) return
  for (const c of target.parentElement?.querySelectorAll<HTMLElement>(`:scope > ${COUNTER}`) ?? []) found.add(c)
}

function numberOf(reel: HTMLElement): { text: string; value: number } {
  const text = reel.getAttribute('data-glass-counter-text')
  if (text !== null) return { text, value: Number(reel.getAttribute('data-glass-counter-value')) }
  const shown = reel.parentElement?.querySelector(`:scope > ${SHOWN}`)
  const value = (reel.closest('ui-slider') as (HTMLElement & { value?: unknown }) | null)?.value
  return { text: shown?.textContent ?? '', value: Number(Array.isArray(value) ? value[0] : value) }
}

/** Brings a reel up to date: its drums roll to its number, or stop if it left the page. */
export function syncCounter(reel: HTMLElement) {
  let s = states.get(reel)
  if (!reel.isConnected) {
    if (s) cancelAnimationFrame(s.raf)
    states.delete(reel)
    return
  }
  const { text, value } = numberOf(reel)
  // No number yet (UI SDK writes a slider's once it has drawn): the first one is shown at rest.
  if (!text) return
  if (!s) states.set(reel, (s = { text, value, cols: null, raf: 0 }))
  roll(reel, s, text, value, reel.hasAttribute('data-glass-counter-follow'))
}
