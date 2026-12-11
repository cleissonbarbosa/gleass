// A box whose width springs to fit what it holds (GlassActionButton's label): the box marked
// `data-glass-fit` takes the width of its child marked `data-glass-fit-sizer` (the same content,
// unclipped and out of sight), measured as it changes, as the component's ResizeObserver did.
// A transition on the box's width, in its classes, makes it spring. Leave the box's `style` alone:
// its width is written here.
//
//   <span data-glass-fit class="transition-[width] …">
//     <span data-glass-fit-sizer class="invisible absolute">Deploying</span>
//     …what shows…
//   </span>

const FIT = '[data-glass-fit]'
const SIZER = ':scope > [data-glass-fit-sizer]'

/**
 * The action button's label, as GlassActionButton styled it: its box fades out over its outer 8px
 * instead of cutting a letter's blur, and it stretches as the glass swells (`--glass-bend`).
 */
const fade = (to: string) => `linear-gradient(${to},transparent,#000 8px,#000 calc(100% - 8px),transparent)`
export const FIT_CSS = `[data-glass-action-label]{mask-image:${fade('to right')},${fade('to bottom')};mask-composite:intersect;-webkit-mask-image:${fade('to right')},${fade('to bottom')};-webkit-mask-composite:source-in;scale:var(--glass-bend,1)}
[data-glass-action] [data-glass-drop]{scale:var(--glass-bend,1)}`

const fitted = new Map<Element, HTMLElement>()

const ro = typeof ResizeObserver === 'undefined'
  ? null
  : new ResizeObserver((entries) => {
      for (const entry of entries) {
        const box = fitted.get(entry.target)
        if (box && entry.target instanceof HTMLElement) box.style.width = `${entry.target.offsetWidth}px`
      }
    })

/** Brings one box up to date: measured while it is on the page and has a sizer. */
export function syncFit(box: HTMLElement) {
  const sizer = box.isConnected && box.matches(FIT) ? box.querySelector<HTMLElement>(SIZER) : null
  for (const [s, b] of fitted) {
    if (b === box && s !== sizer) {
      fitted.delete(s)
      ro?.unobserve(s)
    }
  }
  if (!sizer || fitted.has(sizer)) return
  fitted.set(sizer, box)
  ro?.observe(sizer)
}

/** The boxes in or around what was added or removed (a sizer swapped for another counts). */
export function fitsIn(node: Node, into: Set<HTMLElement>) {
  const el = node instanceof Element ? node : node.parentElement
  if (!el) return
  const around = el.closest<HTMLElement>(FIT)
  if (around) into.add(around)
  for (const box of el.querySelectorAll<HTMLElement>(FIT)) into.add(box)
  // A box that left the page is let go.
  for (const [s, b] of fitted) if (!b.isConnected) {
    fitted.delete(s)
    ro?.unobserve(s)
  }
}
