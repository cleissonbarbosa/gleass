// GlassSearch without React. gleass/search renders the field from the app's model (what is
// typed, the chosen layer, the ranked results, `data-state` on the host); what GlassSearch kept
// in React state only to move is kept here, per `ui-command[data-glass-search]`:
//
//   - the field's height rides a spring (SEARCH.opening / closing) on the engine's frame: it
//     grows into its results (`[data-glass-search-body]`) and shuts over them, written on the
//     host and on what cuts the results (`[data-glass-search-clip]`). Closing, the rows it showed
//     stay as a picture (`[data-glass-search-ghost]`) until the glass has shut over them.
//   - the droplets: left empty for `data-glass-search-after` ms under focus or the pointer, the
//     field lets out as many of its `[data-glass-search-drop]` buttons as leave it room to type
//     in (marked `data-glass-drop` for the glass, placed, focusable), sets its layer's
//     `data-layer-droplet` and the text's room; taken back in, it waits for them before it opens.
//   - a placeholder too long for its room flows through it (`data-glass-flow`, a marquee).
//   - a press on the field's own glass goes to the text, and so does focus once a droplet or a
//     chip is pressed.
//
// Don't render, from Lustre: `style` on the host, its clip, its row or a droplet; a droplet's
// `data-glass-drop`, `hidden`, `aria-hidden` or `tabindex`; the canvas's `data-layer-droplet`;
// `data-glass-apart`, `data-glass-melting`, `data-glass-leaving` or `data-glass-flow`.

import { getGlassEngine, glassTempo, stepSpring, type Spring } from '../vendor/liquid-glass/engine'
import { workOf } from './dialog'
import { ARRIVE_CSS, DROPLETS, FLOW_FADE, HEIGHT, SEARCH, SEARCH_QUICK } from './search-values'

const ROOT = '[data-glass-search]'
const DROP = '[data-glass-search-drop]'
const ROW =
  'flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl px-2.5 py-1.5 outline-none select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 data-[highlighted]:bg-current/10 data-[pending]:opacity-60'

/** How far an icon is into focus (0–1), from how far out its droplet is. */
const FOCUS = `clamp(0, (var(--glass-drop-out, 1) - ${SEARCH.iconFrom}) / ${Math.max(0.01, SEARCH.iconTo - SEARCH.iconFrom)}, 1)`

/**
 * What GlassSearch wrote as inline styles and classes that depend on its state, keyed by the
 * attributes this file writes: a droplet rides with its glass and its icon comes into focus as it
 * lands; a droplet not let out catches nothing (and is not seen before the glass draws); the best
 * match's icon waits for the droplets to melt in; a flowing placeholder fades at both ends.
 */
export const SEARCH_CSS = `${ARRIVE_CSS}
${ROOT}[data-glass-arrive]{--glass-search-from:${SEARCH.arriveScale};--glass-search-ms:${SEARCH.arriveMs}ms}
${DROP}{translate:var(--glass-drop-x,0px) 0;scale:var(--glass-drop-size,1)}
${DROP}>[data-glass-search-icon]{opacity:${FOCUS};scale:calc(${SEARCH.iconScale} + ${1 - SEARCH.iconScale} * ${FOCUS});filter:blur(calc((1 - ${FOCUS}) * ${SEARCH.iconBlur}px))}
[data-glass-search-host]:not([data-glass-apart]) ${DROP}{pointer-events:none}
[data-glass-search-host]:not([data-glass-apart]):not([data-glass-ready]) ${DROP}{opacity:0}
[data-glass-search-host][data-glass-melting] [data-glass-search-top]{display:none}
[data-glass-search-placeholder]:not([data-glass-flow]) [data-glass-search-copy]{display:none}
[data-glass-search-placeholder][data-glass-flow]{mask-image:${FLOW_FADE};-webkit-mask-image:${FLOW_FADE}}
[data-glass-search-placeholder][data-glass-flow] [data-glass-search-flow]>span{padding-right:${SEARCH.flowGap}px}`

/** Attributes whose change can mean something here (to add to the page observer's filter). */
export const SEARCH_ATTRIBUTES = ['data-glass-search-active', 'data-state']

type Parts = {
  host: HTMLElement
  clip: HTMLElement
  body: HTMLElement
  row: HTMLElement
  room: HTMLElement
  ghost: HTMLElement
}

type Search = {
  root: HTMLElement
  parts: Parts
  spring: Spring
  bodyHeight: number
  width: number
  focused: boolean
  hovered: boolean
  rested: boolean
  apart: boolean
  melting: boolean
  restTimer: number
  meltTimer: number
  open: boolean
  /** The goal, open and tempo the spring was last aimed with. */
  aimed: string
  stop: () => void
  /** The droplets last let out, to tell the glass when they change. */
  let: string
  /** The body as it was last seen open: its line, its chips and its rows. */
  picture: Node[]
  undo: () => void
}

const searches = new Map<HTMLElement, Search>()

const timeOf = (root: HTMLElement) => ((root.getAttribute('data-glass-search-tempo') ?? glassTempo()) === 'quick' ? SEARCH_QUICK : SEARCH)

function partsOf(root: HTMLElement): Parts | null {
  const host = root.querySelector<HTMLElement>('[data-glass-search-host]')
  const clip = host?.querySelector<HTMLElement>('[data-glass-search-clip]')
  const body = host?.querySelector<HTMLElement>('[data-glass-search-body]')
  const row = host?.querySelector<HTMLElement>('[data-glass-search-row]')
  const room = host?.querySelector<HTMLElement>('[data-glass-search-room]')
  const ghost = host?.querySelector<HTMLElement>('[data-glass-search-ghost]')
  return host && clip && body && row && room && ghost ? { host, clip, body, row, room, ghost } : null
}

function bind(root: HTMLElement & { glassPendingItems?: string[] }) {
  const parts = partsOf(root)
  if (!parts) return
  const { host, body } = parts
  const search: Search = {
    root,
    parts,
    spring: { x: HEIGHT, v: 0 },
    bodyHeight: 0,
    width: 0,
    focused: false,
    hovered: false,
    rested: false,
    apart: false,
    melting: false,
    restTimer: 0,
    meltTimer: 0,
    open: false,
    aimed: '',
    stop: () => {},
    let: '',
    picture: [],
    undo: () => {},
  }
  searches.set(root, search)
  // The results' own height (the field grows by it), and the field's width (how many droplets fit).
  const ro = new ResizeObserver(() => {
    search.bodyHeight = body.offsetHeight
    search.width = host.offsetWidth
    update(search)
  })
  ro.observe(body)
  ro.observe(host)
  ro.observe(parts.room)
  const focusin = () => {
    search.focused = true
    update(search)
  }
  const focusout = (event: FocusEvent) => {
    if (event.relatedTarget instanceof Node && root.contains(event.relatedTarget)) return
    search.focused = false
    update(search)
  }
  const enter = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    search.hovered = true
    update(search)
  }
  const leave = () => {
    search.hovered = false
    update(search)
  }
  // A press on the field's own glass (not on a button or a result) goes to the text.
  const press = (event: PointerEvent) => {
    if (event.target instanceof Element && event.target.closest('button, input, [role="option"]')) return
    event.preventDefault()
    root.querySelector('input')?.focus()
  }
  // A droplet or a chip chooses a layer (the app's to keep) and hands focus back to the text, as `pick` did.
  const pick = (event: MouseEvent) => {
    if (event.target instanceof Element && event.target.closest('button')) root.querySelector('input')?.focus()
  }
  // Only items with a model-driven pending flag opt into UI SDK's wait.
  // The SDK owns data-pending and aria-busy, just as it does for dialog actions.
  const action = (event: Event) => {
    if (event.target !== root) return
    const detail = (event as CustomEvent<{ value: string; waitUntil?: (work: Promise<void>) => void }>).detail
    if (typeof detail?.waitUntil !== 'function') return
    const items = root.querySelectorAll('ui-command-item[data-glass-work]')
    for (const item of items) {
      if (item.closest('ui-command') === root && item.getAttribute('value') === detail.value) {
        // A change of query can unmount and recreate this item while the same
        // action is running. Follow the model's keys on the command instead.
        const key = detail.value
        detail.waitUntil(workOf(root, () => root.glassPendingItems?.includes(key) ? 'running' : 'idle'))
        break
      }
    }
  }
  root.addEventListener('action', action)
  root.addEventListener('focusin', focusin)
  root.addEventListener('focusout', focusout)
  root.addEventListener('pointerenter', enter)
  root.addEventListener('pointerleave', leave)
  host.addEventListener('pointerdown', press)
  host.addEventListener('click', pick)
  search.undo = () => {
    ro.disconnect()
    root.removeEventListener('action', action)
    root.removeEventListener('focusin', focusin)
    root.removeEventListener('focusout', focusout)
    root.removeEventListener('pointerenter', enter)
    root.removeEventListener('pointerleave', leave)
    host.removeEventListener('pointerdown', press)
    host.removeEventListener('click', pick)
    clearTimeout(search.restTimer)
    clearTimeout(search.meltTimer)
    search.stop()
  }
  search.bodyHeight = body.offsetHeight
  search.width = host.offsetWidth
  search.open = host.getAttribute('data-state') === 'open'
  update(search, true)
}

function unbind(root: HTMLElement) {
  searches.get(root)?.undo()
  searches.delete(root)
}

/**
 * Brings one field up to date with its page: droplets, the text's room, the placeholder, the
 * height. `seen`: the page changed (not only a size), so what the body shows is kept anew.
 */
function update(search: Search, seen = false) {
  const { root, parts } = search
  const { host, row } = parts
  const time = timeOf(root)
  const active = root.hasAttribute('data-glass-search-active')
  const open = host.getAttribute('data-state') === 'open'

  // As many droplets as leave the field room to type in; fewer than two are none.
  const drops = [...host.children].filter((el): el is HTMLElement => el instanceof HTMLElement && el.matches(DROP))
  const fit = Math.min(DROPLETS, Math.floor((search.width - SEARCH.bodyMin) / (HEIGHT + SEARCH.gap)))
  const droplets = drops.length > 1 && fit > 1 ? drops.slice(0, fit) : []
  // The layers bud off once the empty field has been waited on, under focus or the pointer.
  const waitable = (search.focused || search.hovered) && !active && droplets.length > 0
  if (!waitable) {
    clearTimeout(search.restTimer)
    search.restTimer = 0
    search.rested = false
  } else if (!search.rested && !search.restTimer) {
    const after = Number(root.getAttribute('data-glass-search-after') ?? 2000)
    search.restTimer = window.setTimeout(
      () => {
        search.restTimer = 0
        search.rested = true
        update(search)
      },
      Math.max(0, Number.isFinite(after) ? after : 2000),
    )
  }
  const apart = waitable && search.rested
  // The droplets on their way back in: the field waits for them before it opens.
  if (apart !== search.apart) {
    search.apart = apart
    clearTimeout(search.meltTimer)
    search.melting = !apart
    if (!apart)
      search.meltTimer = window.setTimeout(() => {
        search.melting = false
        update(search)
      }, SEARCH.meltMs)
  }
  host.toggleAttribute('data-glass-apart', apart)
  host.toggleAttribute('data-glass-melting', search.melting)
  const canvas = host.querySelector(':scope > canvas[data-glass-layer]')
  if (canvas && canvas.getAttribute('data-layer-droplet') !== (apart ? 'apart' : 'merged')) canvas.setAttribute('data-layer-droplet', apart ? 'apart' : 'merged')
  drops.forEach((drop) => {
    const i = droplets.indexOf(drop)
    const shown = i !== -1
    drop.toggleAttribute('data-glass-drop', shown)
    drop.hidden = !shown
    drop.style.right = shown ? `${(droplets.length - 1 - i) * (HEIGHT + SEARCH.gap)}px` : ''
    if (apart) drop.removeAttribute('aria-hidden')
    else drop.setAttribute('aria-hidden', 'true')
    drop.tabIndex = apart ? 0 : -1
  })
  const let_ = droplets.length ? String(droplets.length) : ''
  if (let_ !== search.let) {
    search.let = let_
    host.dispatchEvent(new Event('glass-measure'))
  }
  // The text's own room follows the field's end.
  row.style.paddingRight = `${apart ? droplets.length * (HEIGHT + SEARCH.gap) + 8 : 14}px`
  row.style.transitionDuration = `${apart ? time.rowMs : time.rowBackMs}ms`
  // The field says what the glass shows (an inline list is open to itself at all times).
  root.querySelector('input')?.setAttribute('aria-expanded', String(open))

  flow(search)
  leave(search, open, seen)
  aim(search, open, time)
}

/** A placeholder that does not fit its room flows through it without end. */
function flow(search: Search) {
  const holder = search.parts.room.querySelector<HTMLElement>('[data-glass-search-placeholder]')
  const sizer = holder?.querySelector<HTMLElement>('[data-glass-search-sizer]')
  if (!holder || !sizer) return
  const width = sizer.offsetWidth > search.parts.room.clientWidth + 0.5 ? sizer.offsetWidth : 0
  holder.toggleAttribute('data-glass-flow', width > 0)
  const marquee = holder.querySelector<HTMLElement>('[data-glass-search-flow]')
  if (!marquee) return
  marquee.toggleAttribute('data-glass-marquee', width > 0)
  if (width) marquee.style.setProperty('--glass-marquee-duration', `${((width + SEARCH.flowGap) / Math.max(1, SEARCH.flowSpeed)).toFixed(2)}s`)
  else marquee.style.removeProperty('--glass-marquee-duration')
}

/**
 * Closing, the results stay in the glass until it has shut over them: the edge cuts them, they do
 * not fade. Open, what the body shows is kept as it changes (the rows become plain copies: a
 * second `ui-command-item` would join the list), to be shown once the app has taken them away.
 */
function leave(search: Search, open: boolean, seen: boolean) {
  const { body, ghost } = search.parts
  if (open) {
    if (seen) search.picture = [...body.children].flatMap((el) => {
      if (el === ghost || el.matches('ui-command-empty')) return []
      if (!el.matches('ui-command-list')) return [el.cloneNode(true)]
      const rows = [...el.querySelectorAll<HTMLElement>('ui-command-item')]
      if (!rows.length) return []
      const list = document.createElement('div')
      list.className = 'max-h-[min(20rem,60vh)] overflow-hidden p-1.5'
      rows.forEach((item, i) => {
        const copy = document.createElement('div')
        copy.className = ROW
        if (i === 0) copy.setAttribute('data-highlighted', '')
        copy.innerHTML = item.innerHTML
        list.append(copy)
      })
      return [list]
    })
    if (ghost.firstChild) ghost.replaceChildren()
    search.root.removeAttribute('data-glass-leaving')
  } else if (search.open) {
    ghost.replaceChildren(...search.picture)
    search.root.toggleAttribute('data-glass-leaving', search.picture.length > 0)
  }
  search.open = open
}

/** The glass has shut: the picture of the results is let go. */
function left(search: Search) {
  search.parts.ghost.replaceChildren()
  search.picture = []
  search.root.removeAttribute('data-glass-leaving')
}

/**
 * The field's height rides a spring: it grows into its results once the droplets are back in,
 * and shuts over them. Written straight to the host, frame by frame, on the engine's frame
 * (before the glass draws, so the glass has the host's size of that same frame). Open, a new
 * count of results (typing) gives the field its new height at once.
 */
function aim(search: Search, open: boolean, time: typeof SEARCH | typeof SEARCH_QUICK) {
  const goal = HEIGHT + (open && !search.melting ? search.bodyHeight : 0)
  const key = `${goal}|${open}|${time === SEARCH_QUICK}`
  if (key === search.aimed) return
  search.aimed = key
  search.stop()
  search.stop = () => {}
  const { host: el, clip: inside } = search.parts
  const spring = search.spring
  const land = () => {
    spring.x = goal
    spring.v = 0
    el.style.height = inside.style.height = `${goal}px`
    el.dispatchEvent(new Event('glass-measure'))
    if (!open) left(search)
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return land()
  // Already open and at rest, or open and the results are gone: the new height at once.
  const growing = Math.abs(spring.v) > 0.5
  if (open && !growing && spring.x > HEIGHT + 0.5) return land()
  const advance = (dt: number) => {
    const { mass, stiffness, damping } = open ? time.opening : time.closing
    const m = Math.max(0.05, mass)
    const k = Math.max(1, stiffness)
    const moving = stepSpring(spring, goal, { omega: Math.sqrt(k / m), zeta: Math.max(0.05, damping) / (2 * Math.sqrt(k * m)) }, Math.min(dt, 1 / 30))
    // What cuts the results stays a frame behind the host, so they never show past the glass
    // on a frame the glass is late for.
    inside.style.height = el.style.height
    // A swing past the shut field is held just short of it: the field never thins to a line.
    el.style.height = `${Math.max(HEIGHT * 0.85, spring.x).toFixed(2)}px`
    el.dispatchEvent(new Event('glass-measure'))
    if (!moving) land()
    return moving
  }
  let done = false
  const engine = getGlassEngine()
  if (engine) {
    const release = engine.drive((dt) => !done && advance(dt))
    search.stop = () => {
      done = true
      release()
    }
    return
  }
  // Without the engine (no WebGL2: a plain field), on frames of its own.
  let raf = 0
  let last = 0
  const tick = (now: number) => {
    const dt = last ? (now - last) / 1000 : 1 / 60
    last = now
    if (advance(dt)) raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
  search.stop = () => cancelAnimationFrame(raf)
}

/** Collects the fields in `node` (added or removed), and those that left the page. */
export function searchesIn(node: Node, into: Set<HTMLElement>) {
  if (node instanceof HTMLElement) {
    if (node.matches(ROOT)) into.add(node)
    for (const root of node.querySelectorAll<HTMLElement>(ROOT)) into.add(root)
  }
  for (const root of searches.keys()) if (!root.isConnected) into.add(root)
}

/** Collects the field a change in `node` happened inside. */
export function searchAround(node: Node, into: Set<HTMLElement>) {
  const around = (node instanceof Element ? node : node.parentElement)?.closest<HTMLElement>(ROOT)
  if (around) into.add(around)
}

/** Binds a field that came, lets go of one that left, brings one that changed up to date. */
export function syncSearch(root: HTMLElement) {
  if (!root.isConnected) return unbind(root)
  const known = searches.get(root)
  if (!known) return bind(root)
  // (Lustre keeps the same parts; a field rendered anew gets bound anew.)
  const parts = partsOf(root)
  if (!parts || parts.host !== known.parts.host || parts.body !== known.parts.body) {
    unbind(root)
    return bind(root)
  }
  known.parts = parts
  update(known, true)
}
