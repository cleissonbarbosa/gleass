// GlassToaster without React. gleass/toast renders `ui-toast-region[data-glass-toaster]` with two
// templates: the toast UI SDK clones for each item of its queue (`:scope > template`, first), and
// the list's header (`template[data-glass-toast-head]`). What GlassToaster kept in React state is
// kept here, per region:
//
//   - the stack is a pile until it is pressed (or the keyboard's focus comes into it), then a list
//     until it is told to show less: `data-listed` and UI SDK's `expanded` on the region, and the
//     numbers every toast's place is mixed by (`--glass-toast-open`, `-head`, `-behind`, `-gap`).
//     `data-glass-toast-expanded` keeps it a list.
//   - where the region stands (`side`, `align`, `data-glass-toast-offset`), written on its style:
//     it is a popover, and the browser's own rule for one would centre it.
//   - the header of an open list, cloned from its template into the region while there are two
//     toasts or more (and as long as it takes to fade after): shown, lifted over a list at the
//     bottom, its haze cut at the screen's edges, its buttons (show less, clear) and their words.
//   - each toast as it arrives (js/toast-effect.ts, GlassToast's effect, ported whole), its glass
//     following whatever moves it, and one place on the screen with news at a time.
//
// The page's toaster (`toast()` of @ui-sdk/web) is handed in by `useToaster`, so the bridge and
// the app share one queue. Don't render, from Lustre: the region's `style`, `expanded` or
// `data-listed`; anything inside a toast or the header (they are clones).

import { getGlassEngine } from '../vendor/liquid-glass/engine'
import { GAP, HAZE, HEAD, ROW, arrive, hazeLayers, type ToastGlass } from './toast-effect'

const REGION = 'ui-toast-region[data-glass-toaster]'
const TOAST = '[data-glass-toast]'

type Toaster = { toasts(): readonly { id: string }[]; subscribe(listener: () => void): () => void; dismiss(id?: string): void }

let pageToaster: Toaster | null = null

/** The page's own toaster, the one `toast()` shows on (from @ui-sdk/web, which the app imports). */
export function useToaster(toaster: Toaster) {
  pageToaster = toaster
}

type Region = {
  el: HTMLElement
  listed: boolean
  count: number
  staying: number
  /** What the stack measured while it had a header to show: the header of a list at the bottom stays up there while the list goes. */
  held: { stack: number; count: number }
  kept: boolean
  keepTimer: number
  head: HTMLElement | null
  /** What the header was cloned from (its template's `data-glass-toast-head`): when that changes, it is cloned again. */
  headKey: string | null
  clearing: boolean
  cut: { left: number; right: number }
  down: { x: number; y: number }
  list: HTMLElement | null
  watch: MutationObserver
  glass: ToastGlass
  toasts: Map<HTMLElement, () => void>
  stand: { toaster: Toaster; place: string; stop: () => void } | null
  undo: () => void
}

const regions = new Map<HTMLElement, Region>()

/** Every toaster on the page, with its queue and its place: one place has news at a time. */
const stands = new Set<{ toaster: Toaster; place: string }>()

const toasterOf = (el: HTMLElement) => (el as HTMLElement & { toaster?: Toaster }).toaster ?? pageToaster
const sideOf = (el: HTMLElement): 'top' | 'bottom' => (el.getAttribute('side') === 'bottom' ? 'bottom' : 'top')
const alignOf = (el: HTMLElement) => el.getAttribute('align') ?? 'end'
const always = (el: HTMLElement) => el.hasAttribute('data-glass-toast-expanded')
const number = (el: HTMLElement, name: string, fallback: number) => {
  const value = Number(el.getAttribute(name))
  return el.hasAttribute(name) && Number.isFinite(value) ? value : fallback
}

/**
 * The glass follows its host. A toast is moved by CSS (the stack's transitions, a swipe), so
 * nothing tells its glass: while any toast may be moving, every host is measured at the start of
 * the engine's frame, before the glass draws, and one that changed is told (`glass-measure`). A
 * quarter of a second after the last of them came to rest, the measuring stops. (`useFollow`.)
 */
function follower() {
  const hosts = new Set<HTMLElement>()
  const placed = new WeakMap<HTMLElement, string>()
  const s = { running: false, still: 0, release: null as (() => void) | null }
  const moved = (host: HTMLElement | null) => {
    if (host) hosts.add(host)
    s.still = 0
    if (s.running) return
    const engine = getGlassEngine()
    if (!engine) return
    s.running = true
    s.release = engine.drive((dt) => {
      let moved = false
      for (const el of hosts) {
        if (!el.isConnected) {
          hosts.delete(el)
          continue
        }
        const box = el.getBoundingClientRect()
        const at = `${box.left.toFixed(2)}|${box.top.toFixed(2)}|${box.width.toFixed(2)}|${box.height.toFixed(2)}`
        if (at === placed.get(el)) continue
        placed.set(el, at)
        el.dispatchEvent(new Event('glass-measure'))
        moved = true
      }
      s.still = moved ? 0 : s.still + dt
      s.running = s.still < 0.25
      return s.running
    })
  }
  return { moved, stop: () => s.release?.() }
}

type ToastItem = {
  action?: { label?: string; href?: string }
  data?: { glass?: { title?: string; description?: string; icon?: string } }
}

/**
 * What gleass/toast says beyond UI SDK's options (`data.glass`, from ffi.mjs), written on a toast
 * UI SDK has just filled: its title and description as markup, its own icon or none
 * (`data-glass-toast-icon`), and its action as a link (the template's button becomes an `<a>`,
 * which UI SDK's action part takes as its button).
 */
function renderToast(item: ToastItem, el: HTMLElement) {
  const own = item.data?.glass
  if (own?.title) el.querySelector('ui-toast-title')?.replaceChildren(markup(own.title))
  if (own?.description) el.querySelector('ui-toast-description')?.replaceChildren(markup(own.description))
  const icon = own?.icon ?? 'kind'
  if (icon === 'kind') el.removeAttribute('data-glass-toast-icon')
  else el.setAttribute('data-glass-toast-icon', icon === '' ? 'none' : 'own')
  const slot = el.querySelector('[data-glass-toast-own-icon]')
  if (slot && icon !== 'kind' && icon !== '') slot.replaceChildren(markup(icon))
  const action = el.querySelector('ui-toast-action')
  if (!action) return
  // UI SDK reuses the toast by id. Once we have switched its button to a
  // link, the SDK treats that link's text as authored content. Keep the
  // label and visibility in sync even when going back to a button.
  const { href, label } = item.action ?? {}
  const tag = href ? 'a' : 'button'
  let target = action.querySelector<HTMLElement>(':scope > :is(a, button)')
  if (!target || target.localName !== tag) {
    const next = document.createElement(tag)
    // Copy only the template's presentation, never pending state or a URL.
    next.className = target?.className ?? ''
    next.setAttribute('data-glass-pick', '')
    if (!href) next.setAttribute('type', 'button')
    action.replaceChildren(next)
    target = next
  }
  action.toggleAttribute('hidden', label == null)
  if (href) target.setAttribute('href', href)
  if (target.textContent !== (label ?? '')) target.textContent = label ?? ''
}

/** The markup gleass/toast wrote with Lustre's `element.to_string`, as nodes. */
function markup(html: string): DocumentFragment {
  const template = document.createElement('template')
  template.innerHTML = html
  return template.content
}

function bind(el: HTMLElement) {
  const follow = follower()
  const region: Region = {
    el,
    listed: false,
    count: 0,
    staying: 0,
    held: { stack: 0, count: 1 },
    kept: false,
    keepTimer: 0,
    head: null,
    headKey: null,
    clearing: false,
    cut: { left: 0, right: 0 },
    down: { x: 0, y: 0 },
    list: null,
    watch: new MutationObserver(() => read(region)),
    glass: { side: sideOf(el), gather: el.getAttribute('data-glass-toast-gather') !== 'false', moved: follow.moved, seen: () => {} },
    toasts: new Map(),
    stand: null,
    undo: () => {},
  }
  regions.set(el, region)
  ;(el as HTMLElement & { renderToast?: typeof renderToast }).renderToast = renderToast
  const down = (event: PointerEvent) => (region.down = { x: event.clientX, y: event.clientY })
  // A press on the pile opens it: on a toast, not on one of its buttons, and not at the end of a swipe.
  const press = (event: MouseEvent) => {
    if (open(region) || region.count < 2) return
    if (!(event.target instanceof Element) || event.target.closest('button, a, input, textarea, select')) return
    if (Math.hypot(event.clientX - region.down.x, event.clientY - region.down.y) > 6) return
    region.listed = true
    render(region)
  }
  // So does the keyboard's focus coming into it (F6, Tab): the toasts behind the newest can then be reached.
  const focus = (event: FocusEvent) => {
    if (!open(region) && region.count > 1 && event.target instanceof Element && event.target.matches(':focus-visible')) {
      region.listed = true
      render(region)
    }
  }
  const resize = () => measureCut(region)
  el.addEventListener('pointerdown', down)
  el.addEventListener('click', press)
  el.addEventListener('focusin', focus)
  window.addEventListener('resize', resize)
  // (UI SDK writes the stack's measures on the region.)
  region.watch.observe(el, { attributes: true, attributeFilter: ['style'] })
  region.undo = () => {
    el.removeEventListener('pointerdown', down)
    el.removeEventListener('click', press)
    el.removeEventListener('focusin', focus)
    window.removeEventListener('resize', resize)
    region.watch.disconnect()
    clearTimeout(region.keepTimer)
    follow.stop()
    region.stand?.stop()
    for (const stop of region.toasts.values()) stop()
    region.head?.remove()
  }
  sync(region)
}

function unbind(el: HTMLElement) {
  regions.get(el)?.undo()
  regions.delete(el)
}

/** One place on the screen has news at a time: a toast that arrives here clears those standing elsewhere with a queue of their own. */
function standFor(region: Region) {
  const toaster = toasterOf(region.el)
  const place = `${sideOf(region.el)} ${alignOf(region.el)}`
  if (region.stand && region.stand.toaster === toaster && region.stand.place === place) return
  region.stand?.stop()
  region.stand = null
  if (!toaster) return
  const stand = { toaster, place }
  stands.add(stand)
  let seen = new Set(toaster.toasts().map((item) => item.id))
  const stop = toaster.subscribe(() => {
    const ids = toaster.toasts().map((item) => item.id)
    const arrived = ids.some((id) => !seen.has(id))
    seen = new Set(ids)
    if (!arrived) return
    for (const other of stands) {
      if (other.place !== place && other.toaster !== toaster && other.toaster.toasts().length) other.toaster.dismiss()
    }
  })
  region.stand = {
    ...stand,
    stop: () => {
      stop()
      stands.delete(stand)
    },
  }
}

const open = (region: Region) => always(region.el) || (region.listed && region.count > 1)

/** The list's own children, counted as they come, begin to leave and go. */
function read(region: Region) {
  const { el, list } = region
  if (!list) return
  const count = list.children.length
  const stay = list.querySelectorAll(':scope > :not([data-ending-style])').length
  const stack = parseFloat(el.style.getPropertyValue('--toast-stack-height'))
  if (stay > 1 && stack > 0 && Number(el.style.getPropertyValue('--toast-count')) === stay) region.held = { stack, count: stay }
  const changed = count !== region.count || stay !== region.staying
  region.count = count
  region.staying = stay
  if (!changed) return
  // A list of one is a toast: it closes by itself (not before the others have gone).
  if (count < 2) region.listed = false
  // The header goes with the toasts it is about, and is kept for as long as it takes to fade.
  clearTimeout(region.keepTimer)
  if (count > 1) region.kept = true
  else
    region.keepTimer = window.setTimeout(() => {
      region.kept = false
      render(region)
    }, 320)
  render(region)
}

/** How much of the header's frost would reach past the edges of the screen: it is cut there. */
function measureCut(region: Region) {
  const row = region.head
  if (!row) return
  const reach = Math.max(0, HAZE.x)
  const box = row.getBoundingClientRect()
  const left = Math.max(0, Math.ceil(reach - box.left))
  const right = Math.max(0, Math.ceil(reach - (document.documentElement.clientWidth - box.right)))
  if (left === region.cut.left && right === region.cut.right) return
  region.cut = { left, right }
  haze(region)
}

function haze(region: Region) {
  const frost = region.head?.querySelector<HTMLElement>('[data-glass-toast-haze]')
  if (!frost) return
  const reach = Math.max(0, HAZE.x)
  const { cut } = region
  frost.style.top = `${-HAZE.top}px`
  frost.style.bottom = `${-HAZE.bottom}px`
  frost.style.left = `${cut.left - reach}px`
  frost.style.right = `${cut.right - reach}px`
  const blur = number(region.el, 'data-glass-toast-blur', 10.25)
  const layers = hazeLayers(blur, cut)
  const spans = [...frost.children] as HTMLElement[]
  // (One span for each layer: the template has as many as HAZE has layers.)
  while (spans.length < layers.length) {
    const span = document.createElement('span')
    span.className = spans[0]?.className ?? ''
    frost.append(span)
    spans.push(span)
  }
  spans.forEach((span, i) => {
    const layer = layers[i]
    span.hidden = !layer
    if (!layer) return
    span.style.setProperty('backdrop-filter', layer.blur)
    span.style.setProperty('-webkit-backdrop-filter', layer.blur)
    span.style.setProperty('mask-image', layer.mask)
    span.style.setProperty('-webkit-mask-image', layer.mask)
    span.style.setProperty('mask-composite', 'intersect')
    span.style.setProperty('-webkit-mask-composite', 'source-in')
  })
}

/** The header of an open list, cloned from its template the first time it is needed. */
function headOf(region: Region): HTMLElement | null {
  if (region.head) return region.head
  const template = region.el.querySelector<HTMLTemplateElement>(':scope > template[data-glass-toast-head]')
  const row = template?.content.firstElementChild?.cloneNode(true)
  if (!(row instanceof HTMLElement)) return null
  region.head = row
  region.headKey = template?.getAttribute('data-glass-toast-head') ?? null
  const toaster = () => toasterOf(region.el)
  const less = row.querySelector<HTMLElement>('[data-glass-toast-less]')
  const clear = row.querySelector<HTMLElement>('[data-glass-toast-clear]')
  less?.addEventListener('click', () => {
    region.listed = false
    render(region)
  })
  // (The list stays a list while its toasts go: it closes once they have.)
  clear?.addEventListener('click', () => toaster()?.dismiss())
  const reach = (clearing: boolean) => () => {
    region.clearing = clearing
    render(region)
  }
  clear?.addEventListener('pointerenter', reach(true))
  clear?.addEventListener('pointerleave', reach(false))
  clear?.addEventListener('focus', (event) => event.target instanceof Element && event.target.matches(':focus-visible') && reach(true)())
  clear?.addEventListener('blur', reach(false))
  // The buttons change width by CSS, and the row is moved by it: their glass follows as the toasts' does.
  const follow = () => row.querySelectorAll<HTMLElement>('[data-glass-host]').forEach(region.glass.moved)
  row.addEventListener('transitionrun', follow)
  return row
}

/** Writes the region, its header and the numbers every toast's place is mixed by. */
function render(region: Region) {
  const { el } = region
  const side = sideOf(el)
  const align = alignOf(el)
  const listed = open(region)
  const head = listed && region.count > 1
  const headed = head && region.staying > 1
  el.toggleAttribute('data-listed', listed)
  if (el.hasAttribute('expanded') !== listed) el.toggleAttribute('expanded', listed)
  // Where the region stands.
  const edge = `${Math.max(0, number(el, 'data-glass-toast-offset', 16))}px`
  const style = el.style
  style.setProperty('inset', 'auto')
  style.setProperty(side, side === 'top' ? `calc(env(safe-area-inset-top, 0px) + ${edge})` : `calc(var(--keyboard-inset, 0px) + env(safe-area-inset-bottom, 0px) + ${edge})`)
  // (What an alignment it no longer has wrote goes, as React took away a style it no longer had.)
  for (const key of ['translate', 'inset-inline-start', 'inset-inline-end']) style.removeProperty(key)
  if (align === 'center') {
    style.setProperty('left', '50%')
    style.setProperty('translate', '-50% 0')
  } else style.setProperty(align === 'start' ? 'inset-inline-start' : 'inset-inline-end', `calc(env(safe-area-inset-${align === 'start' ? 'left' : 'right'}, 0px) + ${edge})`)
  style.setProperty('--glass-toast-gap', `${GAP}px`)
  // A pile (0) or a list (1), the room the list's header takes, and whether the toasts behind the newest have their corner buttons.
  style.setProperty('--glass-toast-open', listed ? '1' : '0')
  style.setProperty('--glass-toast-head', head ? `${HEAD}px` : '0px')
  style.setProperty('--glass-toast-behind', listed ? 'visible' : 'hidden')
  // The look before the glass draws reads these.
  style.setProperty('--glass-toast-tint', `${Math.min(1, Math.max(0, number(el, 'data-glass-toast-tint', 0.6))) * 100}%`)
  style.setProperty('--glass-toast-blur', `${Math.max(0, number(el, 'data-glass-toast-blur', 10.25))}px`)

  // The header: while there are two toasts or more, and as long as it takes to fade after.
  if (!(region.count > 1 || region.kept)) {
    region.head?.remove()
    return
  }
  const row = headOf(region)
  if (!row) return
  if (!row.isConnected) {
    el.append(row)
    measureCut(region)
    haze(region)
  }
  if (!headed) region.clearing = false
  row.toggleAttribute('data-shown', headed)
  row.inert = !headed
  row.toggleAttribute('data-clearing', region.clearing)
  // The header of a list at the bottom: above the list, a gap over its newest toast. It follows
  // the list as toasts come and go, and keeps the last place it had once there is no list to head.
  if (side === 'bottom') {
    const lift = headed
      ? `calc(-1 * (var(--toast-stack-height, 0px) + (var(--toast-count, 1) - 1) * ${GAP}px + ${HEAD - ROW}px))`
      : `${-(region.held.stack + (region.held.count - 1) * GAP + HEAD - ROW)}px`
    row.style.translate = `0 calc(${lift} + ${headed ? 0 : 8}px)`
  } else row.style.translate = ''
  // What a header button shows: the clear button its word while it is reached for, the other while it is not.
  const less = row.querySelector<HTMLElement>('[data-glass-toast-less]')
  less?.closest('ui-button')?.toggleAttribute('hidden', always(el))
  const word = (button: HTMLElement | null, shown: boolean) => {
    const reveal = button?.querySelector('[data-glass-reveal]')
    if (reveal && reveal.getAttribute('data-glass-shown') !== String(shown)) reveal.setAttribute('data-glass-shown', String(shown))
  }
  word(less, !region.clearing)
  word(row.querySelector<HTMLElement>('[data-glass-toast-clear]'), region.clearing)
}

/** Binds what is new: the list once UI SDK has made it, the toasts that arrived, the place it stands; lets go of toasts that left. */
function sync(region: Region) {
  const { el } = region
  region.glass.side = sideOf(el)
  region.glass.gather = el.getAttribute('data-glass-toast-gather') !== 'false'
  standFor(region)
  // A header cloned from a template that has changed since (its title, its words, its side) is cloned again.
  const key = el.querySelector(':scope > template[data-glass-toast-head]')?.getAttribute('data-glass-toast-head') ?? null
  if (region.head && key !== region.headKey) {
    region.head.remove()
    region.head = null
  }
  const list = el.querySelector<HTMLElement>(':scope > [data-slot="toast-list"]')
  if (list && list !== region.list) {
    region.list = list
    region.watch.observe(list, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-ending-style'] })
  }
  const hosts = new Set(list ? list.querySelectorAll<HTMLElement>(`:scope > ${TOAST}`) : [])
  for (const [host, stop] of region.toasts)
    if (!hosts.has(host)) {
      stop()
      region.toasts.delete(host)
    }
  for (const host of hosts) {
    if (region.toasts.has(host)) continue
    host.setAttribute('data-arriving', '')
    // UI SDK marks the newest (`data-front`) a moment after it puts the toast in, before the next
    // frame: it arrives then, as it did once React had rendered it.
    let stop: (() => void) | null = null
    const frame = requestAnimationFrame(() => {
      if (host.isConnected) stop = arrive(host, region.glass, (arriving) => host.toggleAttribute('data-arriving', arriving))
    })
    region.toasts.set(host, () => {
      cancelAnimationFrame(frame)
      stop?.()
    })
  }
  read(region)
  render(region)
}

/** Collects the toasters in `node` (added or removed), and those that left the page. */
export function toastersIn(node: Node, into: Set<HTMLElement>) {
  if (node instanceof HTMLElement) {
    if (node.matches(REGION)) into.add(node)
    for (const region of node.querySelectorAll<HTMLElement>(REGION)) into.add(region)
  }
  for (const region of regions.keys()) if (!region.isConnected) into.add(region)
}

/** Collects the toaster a change in `node` happened inside. */
export function toasterAround(node: Node, into: Set<HTMLElement>) {
  const around = (node instanceof Element ? node : node.parentElement)?.closest<HTMLElement>(REGION)
  if (around) into.add(around)
}

/** Binds a toaster that came, lets go of one that left, brings one that changed up to date. */
export function syncToaster(el: HTMLElement) {
  if (!el.isConnected || !el.matches(REGION)) return unbind(el)
  const region = regions.get(el)
  if (!region) return bind(el)
  sync(region)
}

/** Attributes whose change can mean something here (to add to the page observer's filter). */
export const TOASTER_ATTRIBUTES = ['side', 'align', 'data-glass-toast-head', 'data-glass-toast-expanded', 'data-glass-toast-offset', 'data-glass-toast-gather', 'data-glass-toast-tint', 'data-glass-toast-blur']
