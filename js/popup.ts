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

import type { GlassTempo } from '../vendor/liquid-glass/engine'
import { POPUP_CSS as CORE_CSS, createMorph, type GlassPopup, type GlassPopupFrom, type GlassPopupOpening } from './popup-morph'

const ROOT = '[data-glass-popup-root]'
const ANCHOR = 'canvas[data-glass-popup-anchor]'
const SURFACE = 'canvas[data-glass-popup-surface]'

/** Root attributes whose change can mean something here (to add to the page observer's filter). */
export const POPUP_ATTRIBUTES = ['data-glass-popup-root', 'data-glass-popup-from', 'data-glass-popup-match', 'data-glass-popup-tempo']

/** The core's CSS, and the style GlassPopupAnchor and GlassPopupSurface gave their canvases. */
export const POPUP_CSS = `${CORE_CSS}\n:is(${ANCHOR},${SURFACE}){position:absolute;z-index:-1;max-width:none;pointer-events:none;width:0;height:0}`

type Part = { canvas: HTMLCanvasElement; undo: () => void }
type Popup = { root: HTMLElement; key: string; morph: GlassPopup; anchor?: Part; surface?: Part }

const popups = new Map<HTMLElement, Popup>()
const owners = new Map<HTMLCanvasElement, Popup>()

const OPENINGS: GlassPopupOpening[] = ['stretch', 'morph', 'grow']

function configOf(root: HTMLElement) {
  const named = root.getAttribute('data-glass-popup-root') as GlassPopupOpening
  const opening = OPENINGS.includes(named) ? named : 'stretch'
  const from: GlassPopupFrom = root.getAttribute('data-glass-popup-from') === 'bottom' ? 'bottom' : 'top'
  const match = root.hasAttribute('data-glass-popup-match')
  return { opening, from, match, key: `${opening} ${from} ${match}` }
}

function tempoOf(root: HTMLElement): GlassTempo | undefined {
  const tempo = root.getAttribute('data-glass-popup-tempo')
  return tempo === 'quick' || tempo === 'default' ? tempo : undefined
}

/** The popup of `root`, made the first time one of its canvases shows up (`useGlassPopup`). */
function popupOf(root: HTMLElement): Popup {
  const known = popups.get(root)
  if (known) return known
  const { opening, from, match, key } = configOf(root)
  const morph = createMorph(match, opening, from)
  morph.setTempo(tempoOf(root))
  const popup: Popup = { root, key, morph }
  popups.set(root, popup)
  return popup
}

function attach(popup: Popup, canvas: HTMLCanvasElement, anchor: boolean) {
  let undo: () => void
  if (anchor) undo = popup.morph.setTrigger(canvas)
  else {
    const content = canvas.parentElement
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
  popup.morph.setTempo(tempoOf(el))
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
