// The page sweep (glass-sweep.ts, used as it is) for an app that keeps its state in an update.
//
// In the kit a component calls `sweepPage` with its action as the work and a function that turns
// the page. Here a turn is named, and the app's update drives it with effects (gleass/sweep):
//   - `beginSweep(name, …)`: the page leans in towards a control while the work runs. The work is
//     a promise of this file's, held under the name;
//   - `landSweep(name, turn)`: the work is done. The band crosses the screen, and `turn` (the
//     app's message) is dispatched inside the view transition, behind the band. Where no sweep
//     plays, it is dispatched at once;
//   - `letGoSweep(name)`: the work failed. The page lets go of its lean and nothing turns.
// A control marked `data-glass-sweep-pull` (a slide, role="slider") draws the page in as it is
// pulled (`pullPage`), from when it comes onto the page until it leaves.
//
// The page has to be the new one when the sweep's `change` returns: it is pictured then. Lustre
// renders on the next animation frame, and a view transition holds frames back while it turns the
// page, so the frame Lustre asks for while the message is dispatched is run at once (`flushed`).

import { pullPage, sweepFrom, sweepPage, warmSweep, type SWEEP, type SweepFrom, type SweepOptions } from '../vendor/liquid-glass/glass-sweep'

type Turn = {
  /** Whether a sweep plays (false: the page turns at once, without one). */
  played: boolean
  done: (value?: unknown) => void
  fail: (error?: unknown) => void
  /** What turns the page, once the work is done. */
  turn: (() => unknown) | null
  /** Whether it has turned: once, whatever calls it first. */
  turned: boolean
  /** If the sweep never gets to it (it should always), the page turns anyway. */
  late: number
}

const turns = new Map<string, Turn>()

/** How long after the work is done the page turns even if the sweep has not turned it (ms). */
const SAFETY = 12000

const FROM: readonly SweepFrom[] = ['top', 'bottom', 'left', 'right', 'center']
const fromOf = (word: string): SweepFrom | undefined => (FROM.includes(word as SweepFrom) ? (word as SweepFrom) : undefined)

/**
 * Runs `send` (a dispatch) and the frame it asks for, at once: Lustre's render, so the DOM is the
 * new page when this returns. (A frame asked for after it is a real one.)
 */
function flushed(send: () => void) {
  const real = window.requestAnimationFrame
  const asked: FrameRequestCallback[] = []
  window.requestAnimationFrame = (cb) => asked.push(cb)
  try {
    send()
  } finally {
    window.requestAnimationFrame = real
  }
  const now = performance.now()
  for (const cb of asked) cb(now)
}

/**
 * Begins a turn named `name`: the page leans in towards the element `selector` finds while the
 * work runs. `from` is where the band comes from ('' : SWEEP's), `colors` four colours of your own
 * (null: the kit's palette; undefined: SWEEP's), `tune` numbers of SWEEP for this turn alone (JSON).
 * A turn already running under the name is let go first.
 */
export function beginSweep(name: string, selector: string, from: string, colors: readonly string[] | null | undefined, tune: string) {
  letGoSweep(name)
  let done: (value?: unknown) => void = () => {}
  let fail: (error?: unknown) => void = () => {}
  const work = new Promise<unknown>((resolve, reject) => {
    done = resolve
    fail = reject
  })
  // (A failed turn is the app's to tell: it is not an unhandled rejection.)
  work.catch(() => {})
  const t: Turn = { played: false, done, fail, turn: null, turned: false, late: 0 }
  turns.set(name, t)
  const control = selector ? document.querySelector(selector) : null
  if (!control) return
  let numbers: Partial<typeof SWEEP> | undefined
  try {
    numbers = tune ? JSON.parse(tune) : undefined
  } catch {
    numbers = undefined
  }
  const options: Pick<SweepOptions, 'at' | 'keep' | 'under' | 'span' | 'above' | 'from'> = sweepFrom(control, fromOf(from))
  // Clear glass shows the page, so the ring crosses it as it crosses the page: kept clear of the
  // ring, as a filled control is, it would be a hole of the page's colour in the band (GlassActionButton).
  const layer = control.matches('[data-glass-host]') ? control.querySelector(':scope > canvas[data-glass-layer]') : null
  if (layer && layer.getAttribute('data-layer-material') !== 'tinted') options.under = null
  t.played = sweepPage({
    ...options,
    ...(colors !== undefined ? { colors } : null),
    tune: numbers,
    work,
    change: () => {
      if (turns.get(name) === t) turns.delete(name)
      return turnNow(t)
    },
  })
}

/** Turns the page (once), and gives the DOM a moment to be bound (its bridges run in microtasks). */
function turnNow(t: Turn) {
  window.clearTimeout(t.late)
  if (t.turned || !t.turn) return
  t.turned = true
  const turn = t.turn
  flushed(() => void turn())
  return new Promise((done) => setTimeout(done, 0))
}

/** The work of the turn named `name` is done: the page turns with `turn`, behind the band where one plays. */
export function landSweep(name: string, turn: () => unknown) {
  const t = turns.get(name)
  if (!t || !t.played) {
    if (t) turns.delete(name)
    t?.done()
    turn()
    return
  }
  t.turn = turn
  t.done()
  t.late = window.setTimeout(() => {
    if (turns.get(name) === t) turns.delete(name)
    void turnNow(t)
  }, SAFETY)
}

/** The work of the turn named `name` failed: the page lets go of its lean, and nothing turns. */
export function letGoSweep(name: string) {
  const t = turns.get(name)
  if (!t) return
  turns.delete(name)
  window.clearTimeout(t.late)
  t.fail(new Error('let go'))
}

/** Makes ahead, while the page is idle, what a sweep from the element `selector` finds makes the first time it plays. */
export function warmSweepAt(selector: string, from: string) {
  const control = selector ? document.querySelector(selector) : null
  if (control) warmSweep(control, fromOf(from))
}

// ── Slides that draw the page in as they are pulled ─────────────────────────

const PULL = '[data-glass-sweep-pull]'
const pulls = new Map<HTMLElement, { from: string; stop: () => void }>()

export const PULL_ATTRIBUTES = ['data-glass-sweep-pull']

export function pullsIn(node: Node, into: Set<HTMLElement>) {
  if (node instanceof HTMLElement) {
    if (node.matches(PULL)) into.add(node)
    for (const el of node.querySelectorAll<HTMLElement>(PULL)) into.add(el)
  }
  for (const el of pulls.keys()) if (!el.isConnected) into.add(el)
}

export function pullAround(node: Node, into: Set<HTMLElement>) {
  if (node instanceof HTMLElement && (node.matches(PULL) || pulls.has(node))) into.add(node)
}

/** A slide that came starts drawing the page in; one that left (or was unmarked) stops; one whose `from` changed starts again. */
export function syncPull(el: HTMLElement) {
  const was = pulls.get(el)
  const from = el.isConnected && el.matches(PULL) ? el.getAttribute('data-glass-sweep-pull') ?? '' : null
  if (was && was.from === from) return
  if (was) {
    was.stop()
    pulls.delete(el)
  }
  if (from === null) return
  pulls.set(el, { from, stop: pullPage(el, fromOf(from)) })
}
