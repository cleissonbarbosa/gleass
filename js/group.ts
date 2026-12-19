// What GlassButtonGroupItem's `reveal` kept in React state: an icon that shows its word under the
// pointer or the keyboard's focus. gleass/button_group renders the item (`[data-glass-group-reveal]`,
// its `--glass-pad`) and the reveal inside it, without saying whether the word is shown: that is
// this module's. It marks the item `data-glass-open` (CSS gives it its padding, as the item's
// `paddingInline` style did) and its reveal `data-glass-shown` (js/reveal.ts measures and opens
// it), and has the glass of the toolbar follow the item as it grows. A finger leaves as it lifts:
// the word stays a moment, long enough to be read.

import { followGlass } from './glass-layer'

const ITEM = '[data-glass-group-reveal]'
/** How long a word a finger brought stays after the finger has lifted (ms). */
const TOUCH_HOLD = 1200

/** The item's padding at each end goes between none and `--glass-pad`, with its word (or wherever the page keeps the word shown, `--glass-open`). */
export const GROUP_CSS = `${ITEM}{padding-inline:calc(var(--glass-pad,0px) * max(var(--glass-open,0), var(--glass-item-open,0)))}${ITEM}[data-glass-open]{--glass-item-open:1}`

const closing = new WeakMap<Element, number>()

function turn(item: HTMLElement, open: boolean, after = 0) {
  clearTimeout(closing.get(item))
  const go = () => {
    item.toggleAttribute('data-glass-open', open)
    item.querySelector(':scope [data-glass-reveal]')?.setAttribute('data-glass-shown', String(open))
    followGlass(item.closest('[role="toolbar"]') ?? item.closest('[data-glass-host]') ?? item)
  }
  if (after) closing.set(item, window.setTimeout(go, after))
  else go()
}

/** The item `event` crossed into or out of, if it crossed its edge (not a move between its own parts). */
function crossed(event: PointerEvent): HTMLElement | null {
  const item = event.target instanceof Element ? event.target.closest<HTMLElement>(ITEM) : null
  if (!item || (event.relatedTarget instanceof Node && item.contains(event.relatedTarget))) return null
  return item
}

/** Listens once, on the whole page, for the pointer and the focus coming to and leaving an item. */
export function listenGroups(tree: Document | ShadowRoot) {
  tree.addEventListener('pointerover', (event) => {
    if (!(event instanceof PointerEvent)) return
    const item = crossed(event)
    if (item) turn(item, true)
  })
  tree.addEventListener('pointerout', (event) => {
    if (!(event instanceof PointerEvent)) return
    const item = crossed(event)
    if (item) turn(item, false, event.pointerType === 'touch' ? TOUCH_HOLD : 0)
  })
  tree.addEventListener('focusin', (event) => {
    const item = event.target instanceof HTMLElement && event.target.matches(ITEM) ? event.target : null
    if (item?.matches(':focus-visible')) turn(item, true)
  })
  tree.addEventListener('focusout', (event) => {
    const item = event.target instanceof HTMLElement && event.target.matches(ITEM) ? event.target : null
    if (item) turn(item, false)
  })
}
