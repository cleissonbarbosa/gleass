// GlassAccordion without React: the motion (js/accordion-effect.ts, ported whole) bound to each
// accordion on the page, and what the React parts did around it:
//
//   - one accordion is one `ui-accordion[data-glass-accordion-root]`, whose value is its variant
//     (`pills`, `tiles`). A pills accordion is also `[data-glass-accordion]`, which tells its own
//     pills from those of an accordion inside one of its cards. `data-glass-accordion-tempo`
//     (`quick`, `default`; else the page's) and `data-glass-accordion-bounce="false"` are read on
//     every frame, as the React refs were.
//   - the up, down and close buttons are `[data-glass-accordion-step]` (`-1`, `1`, `close`) around
//     a `ui-button[focusable-when-disabled]`: JS shows them while a card is open (`data-shown`,
//     `inert` on the button) and dims a step with nowhere to go (`disabled` on the `ui-button`),
//     and a press steps through the accordion's own `api`. Escape inside a pills accordion
//     closes its card.
//
// Focus follows the card (bindPills does it). Don't render `data-shown`, `inert` or `disabled`
// on the steps from Lustre, nor `style` on an item or a tile's panel: the motion writes it.

import { glassTempo } from '../vendor/liquid-glass/engine'
import { DAMPING, STIFFNESS, TILES_QUICK, bindPills, bindTiles, type Entry } from './accordion-effect'

const ROOT = '[data-glass-accordion-root]'
const STEP = '[data-glass-accordion-step]'

/** The tint and frost the pills and tiles show before their glass draws (GlassAccordion's `look`), as defaults: Lustre writes only the ones set. */
export const ACCORDION_CSS = `${ROOT}{--glass-accordion-tint:60%;--glass-accordion-blur:10.25px}`

/** Attributes whose change can mean something here (to add to the page observer's filter). */
export const ACCORDION_ATTRIBUTES = ['data-glass-accordion-root', 'data-open', 'data-disabled']

type Accordion = { variant: 'pills' | 'tiles'; entries: Entry[]; undo: () => void }
type Api = { getValue(): string[]; setValue(value: string[]): boolean; closeAll(): boolean }

const accordions = new Map<HTMLElement, Accordion>()

const quickOf = (root: HTMLElement) => (root.getAttribute('data-glass-accordion-tempo') ?? glassTempo()) === 'quick'

/** The tiles' spring, as GlassAccordion worked it out on each render. */
function feelOf(root: HTMLElement) {
  const bounce = root.getAttribute('data-glass-accordion-bounce') !== 'false'
  return quickOf(root) ? { k: TILES_QUICK.stiffness, c: bounce ? TILES_QUICK.bounce : TILES_QUICK.flat } : { k: STIFFNESS, c: bounce ? DAMPING.bounce : DAMPING.flat }
}

const apiOf = (root: HTMLElement) => (root as HTMLElement & { api?: Api }).api

/** The items open now, from the page (open or not, controlled or not, it is written there). */
const openOf = (accordion: Accordion, root: HTMLElement) =>
  accordion.entries.filter((entry) => root.querySelector(`[data-glass-accordion-item="${CSS.escape(entry.value)}"][data-open]`)).map((entry) => entry.value)

/** The item `offset` away from the open one that can open, if there is one (GlassAccordion's `next`). */
function next(entries: Entry[], open: string[], offset: -1 | 1) {
  let i = entries.findIndex((entry) => open.includes(entry.value))
  if (i === -1) return undefined
  do {
    i += offset
  } while (entries[i]?.disabled)
  return entries[i]
}

/** Shows the steps of a pills accordion while a card is open, and dims one with nowhere to go. */
function syncSteps(root: HTMLElement) {
  const accordion = accordions.get(root)
  if (accordion?.variant !== 'pills') return
  const open = openOf(accordion, root)
  for (const step of root.querySelectorAll<HTMLElement>(STEP)) {
    if (step.closest(ROOT) !== root) continue
    const shown = open.length > 0
    const kind = step.getAttribute('data-glass-accordion-step')
    step.toggleAttribute('data-shown', shown)
    const button = step.querySelector('ui-button')
    const press = step.querySelector('button')
    if (press) press.inert = !shown
    if (button && kind !== 'close') button.toggleAttribute('disabled', !next(accordion.entries, open, kind === '-1' ? -1 : 1))
  }
}

function bind(root: HTMLElement) {
  const variant = root.getAttribute('data-glass-accordion-root') === 'tiles' ? 'tiles' : 'pills'
  const known = accordions.get(root)
  if (known?.variant === variant) return
  known?.undo()
  const accordion: Accordion = { variant, entries: [], undo: () => {} }
  accordions.set(root, accordion)
  accordion.undo =
    variant === 'tiles'
      ? bindTiles(root, () => feelOf(root))
      : bindPills(
          root,
          (entries) => {
            accordion.entries = entries
            syncSteps(root)
          },
          () => quickOf(root),
        )
  syncSteps(root)
}

function unbind(root: HTMLElement) {
  accordions.get(root)?.undo()
  accordions.delete(root)
}

/** Collects the accordions in `node` (added or removed). */
export function accordionsIn(node: Node, into: Set<HTMLElement>) {
  if (!(node instanceof HTMLElement)) return
  if (node.matches(ROOT)) into.add(node)
  for (const root of node.querySelectorAll<HTMLElement>(ROOT)) into.add(root)
  for (const root of accordions.keys()) if (!root.isConnected) into.add(root)
}

/** Binds an accordion that came, lets go of one that left. */
export function syncAccordion(root: HTMLElement) {
  if (root.isConnected && root.matches(ROOT)) bind(root)
  else unbind(root)
}

/** An attribute changed: an accordion's variant, or what is open in one. */
export function wakeAccordion(el: HTMLElement) {
  if (el.matches(ROOT)) return syncAccordion(el)
  const root = el.closest<HTMLElement>(ROOT)
  if (root) syncSteps(root)
}

/** The steps' presses and Escape, for every accordion on the page. */
export function listenAccordions(tree: Document | ShadowRoot) {
  tree.addEventListener('click', (event) => {
    const step = event.target instanceof Element ? event.target.closest<HTMLElement>(STEP) : null
    const root = step?.closest<HTMLElement>(ROOT)
    const accordion = root && accordions.get(root)
    const api = root && apiOf(root)
    if (!step || !root || !accordion || !api) return
    const kind = step.getAttribute('data-glass-accordion-step')
    if (kind === 'close') {
      // (Safari does not focus a button it is pressed with: focus goes back to the pill from here.)
      step.querySelector('button')?.focus({ preventScroll: true })
      api.closeAll()
      return
    }
    // (From what is open as the button is pressed.)
    const to = next(accordion.entries, api.getValue(), kind === '-1' ? -1 : 1)
    if (to) api.setValue([to.value])
  })
  tree.addEventListener('keydown', (event) => {
    // Escape hands the open card back to its pill. (Focus follows: see `bindPills`.)
    if (!(event instanceof KeyboardEvent) || event.key !== 'Escape' || event.defaultPrevented || !(event.target instanceof Element)) return
    const root = event.target.closest<HTMLElement>(ROOT)
    const api = root && accordions.get(root)?.variant === 'pills' ? apiOf(root) : undefined
    if (!api?.getValue().length) return
    if (api.closeAll()) event.preventDefault()
  })
}
