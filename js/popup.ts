// GlassPopup without React: the gooey popup of a select, a menu or a popover, brought to life by
// its core (js/popup-morph.ts, ported whole). What the React side did around that core is done
// here, off the page:
//
//   - one popup is one root, `[data-glass-popup-root]` (the `ui-select`, `ui-menu` or `ui-popover`
//     around the control and its content). Its value is the opening (`stretch`, `morph`, `grow`);
//     `data-glass-popup-from` (`top`, `bottom`), `data-glass-popup-match` (the surface keeps the
//     control's width) and `data-glass-popup-tempo` (`quick`, `default`) are the rest of what
//     `useGlassPopup` took. Changing the opening, the side or the width makes the popup again;
//     the tempo is read on every frame.
//   - the anchor's canvas (`canvas[data-glass-popup-anchor]`, first child of the control, or of a
//     button group the control is in) and the surface's (`canvas[data-glass-popup-surface]`, first
//     child of the content, before its `[data-glass-hold]` and `[data-glass-card-shadow]`) are
//     paired through the nearest root around them, as GlassPopupContext paired them. Each is
//     handed to the core as it appears (`setTrigger` / `setPanel`) and let go as it leaves.
//
// The core writes the control's `data-glass-anchor`, `data-glass-tempo` and `data-glass-tone`,
// the content's `data-glass-off`, `data-glass-arriving` and `data-glass-tone`, and their parts'
// `style`: don't render those from Lustre.
//
// A root marked `data-glass-popup-solid` has no glass: its canvases are never handed to a core.
// Its content is marked here `data-glass-off` (the core's look without glass: the list shows and
// fades) and `data-glass-solid` (that look made opaque, below), and its `data-glass-tone` follows
// the colour it ends up with, read again each time it opens. The mark can come and go while the
// popup is open: the elements stay, and with them UI SDK's state (open, the highlighted item, the
// focus); only the glass is let go of or taken up.

import type { GlassTempo } from '../vendor/liquid-glass/engine'
import { POPUP_CSS as CORE_CSS, createMorph, type GlassPopup, type GlassPopupFrom, type GlassPopupOpening } from './popup-morph'

const ROOT = '[data-glass-popup-root]'
const ANCHOR = 'canvas[data-glass-popup-anchor]'
const SURFACE = 'canvas[data-glass-popup-surface]'

/** Root attributes whose change can mean something here (to add to the page observer's filter). */
export const POPUP_ATTRIBUTES = ['data-glass-popup-root', 'data-glass-popup-from', 'data-glass-popup-match', 'data-glass-popup-tempo', 'data-glass-popup-solid']

/**
 * A solid surface: the core's look without glass (`data-glass-off`), made opaque in the page's
 * colours, with nothing behind it frosted. Its text takes its tone from `data-glass-tone`.
 */
const SOLID_CSS =
  '[data-glass-popup][data-glass-off][data-glass-solid]{background:#fff;border-color:rgb(0 0 0 / .1);-webkit-backdrop-filter:none;backdrop-filter:none}\n' +
  ':is(.dark,[data-theme=dark]) [data-glass-popup][data-glass-off][data-glass-solid]{background:#262626;border-color:rgb(255 255 255 / .15)}'

/** The core's CSS, and the style GlassPopupAnchor and GlassPopupSurface gave their canvases. */
export const POPUP_CSS = `${CORE_CSS}\n:is(${ANCHOR},${SURFACE}){position:absolute;z-index:-1;max-width:none;pointer-events:none;width:0;height:0}\n${SOLID_CSS}`

type Part = { canvas: HTMLCanvasElement; undo: () => void }
/** One popup; a solid one has no core. */
type Popup = { root: HTMLElement; key: string; morph: GlassPopup | null; anchor?: Part; surface?: Part }

const popups = new Map<HTMLElement, Popup>()
const owners = new Map<HTMLCanvasElement, Popup>()

const OPENINGS: GlassPopupOpening[] = ['stretch', 'morph', 'grow']

function configOf(root: HTMLElement) {
  const named = root.getAttribute('data-glass-popup-root') as GlassPopupOpening
  const opening = OPENINGS.includes(named) ? named : 'stretch'
  const from: GlassPopupFrom = root.getAttribute('data-glass-popup-from') === 'bottom' ? 'bottom' : 'top'
  const match = root.hasAttribute('data-glass-popup-match')
  const solid = root.hasAttribute('data-glass-popup-solid')
  return { opening, from, match, solid, key: `${opening} ${from} ${match} ${solid}` }
}

function tempoOf(root: HTMLElement): GlassTempo | undefined {
  const tempo = root.getAttribute('data-glass-popup-tempo')
  return tempo === 'quick' || tempo === 'default' ? tempo : undefined
}

/** The popup of `root`, made the first time one of its canvases shows up (`useGlassPopup`). */
function popupOf(root: HTMLElement): Popup {
  const known = popups.get(root)
  if (known) return known
  const { opening, from, match, solid, key } = configOf(root)
  const morph = solid ? null : createMorph(match, opening, from)
  morph?.setTempo(tempoOf(root))
  const popup: Popup = { root, key, morph }
  popups.set(root, popup)
  return popup
}

/** The tone of a colour: dark under half its luminance. */
function toneOf(color: string): 'dark' | 'light' | null {
  const m = color.match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/)
  if (!m) return null
  const [r, g, b] = [m[1], m[2], m[3]].map((v) => {
    const c = Number(v) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.5 ? 'dark' : 'light'
}

/**
 * Makes a solid popup's content opaque, and its tone that of its colour (read again each time it
 * opens: the page may have turned dark since). Returns what undoes it, leaving `data-glass-off`
 * where the core had put it (no WebGL2).
 */
function solidify(content: HTMLElement): () => void {
  const had = content.hasAttribute('data-glass-off')
  content.setAttribute('data-glass-off', '')
  content.setAttribute('data-glass-solid', '')
  // What a core let go of half way through its motion left behind: the list kept from scrolling
  // while it arrived, and the drop shadow where the glass was. The shadow lies under the box again.
  content.removeAttribute('data-glass-arriving')
  const shadow = content.querySelector<HTMLElement>(':scope > [data-glass-card-shadow]')
  for (const name of ['inset', 'border-radius', 'opacity']) shadow?.style.removeProperty(name)
  const tone = () => {
    const next = toneOf(getComputedStyle(content).backgroundColor)
    if (next && content.dataset.glassTone !== next) content.dataset.glassTone = next
  }
  tone()
  const mo = new MutationObserver(() => {
    if (content.hasAttribute('data-open')) tone()
  })
  mo.observe(content, { attributes: true, attributeFilter: ['data-open'] })
  return () => {
    mo.disconnect()
    content.removeAttribute('data-glass-solid')
    if (!had) content.removeAttribute('data-glass-off')
    delete content.dataset.glassTone
  }
}

function attach(popup: Popup, canvas: HTMLCanvasElement, anchor: boolean) {
  let undo: () => void
  const content = canvas.parentElement
  if (!popup.morph) undo = anchor || !content ? () => {} : solidify(content)
  else if (anchor) undo = popup.morph.setTrigger(canvas)
  else {
    const hold = content?.querySelector<HTMLElement>(':scope > [data-glass-hold]') ?? null
    const shadow = content?.querySelector<HTMLElement>(':scope > [data-glass-card-shadow]') ?? null
    undo = popup.morph.setPanel(canvas, hold, shadow)
  }
  const part = { canvas, undo }
  if (anchor) popup.anchor = part
  else popup.surface = part
  owners.set(canvas, popup)
}

function detach(popup: Popup, canvas: HTMLCanvasElement) {
  const anchor = popup.anchor?.canvas === canvas
  const part = anchor ? popup.anchor : popup.surface?.canvas === canvas ? popup.surface : undefined
  owners.delete(canvas)
  if (!part) return
  part.undo()
  if (anchor) popup.anchor = undefined
  else popup.surface = undefined
  if (!popup.anchor && !popup.surface && popups.get(popup.root) === popup) popups.delete(popup.root)
}

/** Hands a popup's canvas to its core, moves it to the popup it is in now, or lets it go. */
export function syncPopupCanvas(canvas: HTMLCanvasElement) {
  const anchor = canvas.matches(ANCHOR)
  if (!anchor && !canvas.matches(SURFACE)) return
  const root = canvas.isConnected ? canvas.closest<HTMLElement>(ROOT) : null
  const was = owners.get(canvas)
  if (was && was.root === root && (anchor ? was.anchor : was.surface)?.canvas === canvas) return
  if (was) detach(was, canvas)
  if (!root) return
  const popup = popupOf(root)
  const taken = anchor ? popup.anchor : popup.surface
  // (One anchor and one surface a popup: a newer canvas takes the place of the one before.)
  if (taken) detach(popup, taken.canvas)
  attach(popup, canvas, anchor)
}

/** A root's attributes changed: its tempo is read again, and a new opening makes it again. */
export function wakePopup(el: Element) {
  if (!(el instanceof HTMLElement)) return
  const popup = popups.get(el)
  if (!popup) return
  if (!el.matches(ROOT) || configOf(el).key !== popup.key) {
    const canvases = [popup.anchor?.canvas, popup.surface?.canvas]
    for (const c of canvases) if (c) detach(popup, c)
    popups.delete(el)
    for (const c of canvases) if (c) syncPopupCanvas(c)
    return
  }
  popup.morph?.setTempo(tempoOf(el))
}

/** The popup canvases in (or at) `node`, added to `into`. */
export function popupsIn(node: Node, into: Set<HTMLCanvasElement>) {
  if (!(node instanceof Element)) return
  if (node instanceof HTMLCanvasElement) {
    if (node.matches(`${ANCHOR},${SURFACE}`)) into.add(node)
    return
  }
  for (const c of node.querySelectorAll<HTMLCanvasElement>(`${ANCHOR},${SURFACE}`)) into.add(c)
}
