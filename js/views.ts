// Badges and lenses: canvases that draw a view of their own on the glass engine, whoever
// rendered them. As js/layers.ts does for GlassLayer, this calls the ported effect
// (js/badge.ts, js/lens.ts) when a canvas comes in and its cleanup when it leaves, and passes on
// changes to its attributes the way the components' props were passed on in React:
//
//   <canvas data-glass-badge data-badge-text data-badge-dot data-badge-speed data-badge-tint>
//     Every attribute was a dependency of GlassBadge's effect: a change draws it again.
//   <canvas data-glass-lens data-lens-orientation data-lens-disabled data-lens-value>
//     Orientation and disabled were the effect's dependencies; a change of value slides the
//     lens to the selection (GlassLens's second effect), never the value it began with.
//
// Leave `style`, `width` and `height` of the canvas alone: the engine writes them.

import { attachBadge } from './badge'
import { attachLens, type LensHandle } from './lens'

const BADGE = 'canvas[data-glass-badge]'
const LENS = 'canvas[data-glass-lens]'
const BADGE_PROPS = ['data-badge-text', 'data-badge-dot', 'data-badge-speed', 'data-badge-tint']
const LENS_PROPS = ['data-lens-orientation', 'data-lens-disabled']
const LENS_VALUE = 'data-lens-value'

/** The attributes the watcher passes on (js/watch.ts). */
export const VIEW_ATTRIBUTES = ['data-glass-badge', ...BADGE_PROPS, 'data-glass-lens', ...LENS_PROPS, LENS_VALUE]

/** The canvases' own styles, as the components rendered them, until they first draw. */
export const VIEW_CSS = `${BADGE}{position:absolute;max-width:none;pointer-events:none;width:0;height:0}
${LENS}{position:absolute;z-index:30;max-width:none;pointer-events:none;width:0;height:0}`

type Attached = { host: Element; key: string; detach?: () => void; lens?: LensHandle; value: string | null }

const attached = new Map<HTMLCanvasElement, Attached>()

const kindOf = (c: Element) => (c.matches(BADGE) ? 'badge' : c.matches(LENS) ? 'lens' : null)

function keyOf(c: HTMLCanvasElement, kind: 'badge' | 'lens'): string {
  return [kind, ...(kind === 'badge' ? BADGE_PROPS : LENS_PROPS).map((n) => c.getAttribute(n) ?? '')].join('\u0000')
}

const number = (c: Element, name: string, fallback: number) => {
  const v = c.getAttribute(name)
  const n = v === null || v.trim() === '' ? NaN : Number(v)
  return Number.isFinite(n) ? n : fallback
}

function attach(c: HTMLCanvasElement, host: Element, kind: 'badge' | 'lens') {
  // The components rendered their canvas with these, once.
  const st = c.style
  st.position = 'absolute'
  if (kind === 'lens') st.zIndex = '30'
  st.maxWidth = 'none'
  st.pointerEvents = 'none'
  if (!st.width) st.width = '0'
  if (!st.height) st.height = '0'
  if (!c.hasAttribute('aria-hidden')) c.setAttribute('aria-hidden', 'true')
  const a: Attached = { host, key: keyOf(c, kind), value: c.getAttribute(LENS_VALUE) }
  if (kind === 'badge') {
    a.detach = attachBadge(c, {
      children: c.getAttribute('data-badge-text') ?? '',
      dotColor: c.getAttribute('data-badge-dot') ?? undefined,
      speed: number(c, 'data-badge-speed', 0.4),
      tint: number(c, 'data-badge-tint', 0.82),
    })
  } else {
    const o = c.getAttribute('data-lens-orientation')
    a.lens = { sync: null }
    a.detach = attachLens(
      c,
      {
        orientation: o === 'horizontal' || o === 'vertical' ? o : undefined,
        disabled: c.hasAttribute('data-lens-disabled') && c.getAttribute('data-lens-disabled') !== 'false',
      },
      a.lens,
    )
  }
  attached.set(c, a)
}

function detach(c: HTMLCanvasElement) {
  const a = attached.get(c)
  if (!a) return
  attached.delete(c)
  a.detach?.()
}

/** Brings one canvas up to date with where it is and what it says. */
export function syncView(c: HTMLCanvasElement) {
  const a = attached.get(c)
  const kind = c.isConnected ? kindOf(c) : null
  const host = c.parentElement
  if (!kind || !host) return detach(c)
  if (!a) return attach(c, host, kind)
  if (a.host !== host || a.key !== keyOf(c, kind)) {
    detach(c)
    return attach(c, host, kind)
  }
  const value = c.getAttribute(LENS_VALUE)
  if (value !== a.value) {
    a.value = value
    a.lens?.sync?.(true)
  }
}

export function viewsIn(node: Node, into: Set<HTMLCanvasElement>) {
  if (!(node instanceof Element)) return
  if (node instanceof HTMLCanvasElement && kindOf(node)) into.add(node)
  for (const c of node.querySelectorAll<HTMLCanvasElement>(`${BADGE}, ${LENS}`)) into.add(c)
}
