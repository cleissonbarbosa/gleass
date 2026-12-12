// GlassInput's behaviour around UI SDK's input, which owns the field itself: the clear button
// as a droplet, the shake of a value that fails its check, and GlassInputError's pills. A hand
// port of glass-input.tsx's effects onto the markup gleass/input renders.
//
//   ui-input-group[data-glass-input]          the host; UI SDK marks data-filled, -disabled, -readonly
//     canvas                                  its glass: data-layer-droplet is written here
//     ui-input > input
//     span (spacer), button[data-glass-drop]  the droplet and its cross
//
//   div[data-glass-input]                     gleass/textarea's host: the same shake and errors,
//     canvas                                  no droplet
//     ui-textarea > textarea
//
// The droplet pinches off while there is text to clear, as UI SDK's own state says, and the host
// carries `data-glass-out` meanwhile: the spacer and the cross follow it in CSS.
//
//   div[data-glass-error]                     an error under the field, in a ui-field
//     ui-field-error.sr-only                  what screen readers hear; UI SDK shows and hides it
//     div[data-glass-pills]                   the pills, made here

const HOST = '[data-glass-input]'
const ERROR = '[data-glass-error]'

/** Attributes whose change can mean something here (to add to the page observer's filter). */
export const INPUT_ATTRIBUTES = ['data-filled', 'data-disabled', 'data-readonly', 'aria-invalid', 'hidden']

/**
 * The shake of a value that fails its check: these steps of `translateX` (px) in this long (ms),
 * each step on this curve (motion's easeIn). Lué Studio's numbers: do not tune them casually.
 */
export const INPUT_SHAKE = { x: [0, -2, 2, -2, 2, 0], ms: 200, ease: 'cubic-bezier(.42,0,1,1)' }

/**
 * The error pill. It comes in from `from` on a spring (motion's `bounce` and `visualDuration`),
 * stays `hideAfter` ms, and goes to `leave` in `leave.ms` on `leave.ease` (motion's easeOut).
 * Lué Studio's numbers: do not tune them casually.
 */
export const INPUT_ERROR = {
  from: { y: 20, scale: 0.9, blur: 4 },
  spring: { bounce: 0.2, visualDuration: 0.2 },
  hideAfter: 2000,
  leave: { y: -20, scale: 1.4, blur: 12, ms: 300, ease: 'cubic-bezier(0,0,.58,1)' },
}

/** The pill's look, as GlassInputError's classes drew it; a class of yours on it wins. */
export const INPUT_CSS = `[data-glass-pill]{grid-area:1/1;border-radius:9999px;background:#CE2C3C1F;padding:6px 14px;font-size:14px;line-height:20px;letter-spacing:.02em;white-space:nowrap;color:#A12D39;-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}
:where(.dark,[data-theme=dark]) [data-glass-pill]:where(:not([data-theme=light] *)){background:#FF5C6C29;color:#FFA3AC}`

/**
 * motion's spring for `bounce` and `visualDuration`, as Web Animations take it: a `linear()` curve
 * and the time it takes to settle. Stiffness (2π / (1.2 × visualDuration))², damping
 * 2 × (1 − bounce) × √stiffness, mass 1: motion's own conversion. It overshoots (scale past 1, the
 * pill a little above its place), as motion's does.
 */
function springCurve({ bounce, visualDuration }: { bounce: number; visualDuration: number }) {
  const omega = (2 * Math.PI) / (visualDuration * 1.2)
  const zeta = Math.min(1, Math.max(0.05, 1 - bounce))
  const damped = omega * Math.sqrt(Math.max(1e-6, 1 - zeta * zeta))
  const left = (t: number) => Math.exp(-zeta * omega * t) * (Math.cos(damped * t) + ((zeta * omega) / damped) * Math.sin(damped * t))
  // Settled once what is left of the way is under a thousandth, for good.
  const seconds = Math.log(1000 * Math.hypot(1, (zeta * omega) / damped)) / (zeta * omega)
  const steps = 48
  const points = Array.from({ length: steps + 1 }, (_, i) => (i === steps ? 1 : 1 - left((seconds * i) / steps)).toFixed(4))
  return { ms: Math.round(seconds * 1000), easing: `linear(${points.join(', ')})` }
}

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Starts an animation on the frame it was asked for, as motion does (its time counts from that
 * frame's start), not on the next one, where Web Animations would begin it: a frame sooner.
 */
function now(animation: Animation) {
  const time = document.timeline.currentTime
  if (time !== null) animation.startTime = time
  return animation
}

/** A field's own control: a text field's input, or a text area. */
type Control = HTMLInputElement | HTMLTextAreaElement
const isControl = (el: unknown): el is Control => el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement

const inputOf = (host: Element) => host.querySelector<Control>('input, textarea')
const uiInputOf = (host: Element) =>
  host.querySelector('ui-input') as (HTMLElement & { api?: { clear(o?: object): boolean; focus(): void } }) | null

// ── the droplet ────────────────────────────────────────────────────────────────────────────────

/** Brings one field's droplet up to date with UI SDK's state of it. */
export function syncInput(host: HTMLElement) {
  const input = inputOf(host)
  if (input && !invalidWas.has(input)) invalidWas.set(input, input.getAttribute('aria-invalid') === 'true')
  if (!host.hasAttribute('data-glass-clearable')) return
  const out =
    host.hasAttribute('data-filled') && !host.hasAttribute('data-disabled') && !host.hasAttribute('data-readonly')
  toggle(host, 'data-glass-out', out ? '' : null)
  const canvas = host.querySelector(':scope > canvas')
  if (canvas) toggle(canvas, 'data-layer-droplet', out ? 'apart' : 'merged')
  // The button rides in the droplet: out of the tab order and unheard while it is melted in.
  const button = host.querySelector(':scope > button[data-glass-drop]')
  if (button) {
    toggle(button, 'tabindex', out ? '0' : '-1')
    toggle(button, 'aria-hidden', out ? null : 'true')
  }
}

function toggle(el: Element, name: string, value: string | null) {
  if (value === null) el.removeAttribute(name)
  else if (el.getAttribute(name) !== value) el.setAttribute(name, value)
}

/** The fields and errors in or around what was added. */
export function inputsIn(node: Node, hosts: Set<HTMLElement>, errors: Set<HTMLElement>) {
  if (!(node instanceof Element)) return
  const host = node.closest<HTMLElement>(HOST)
  if (host) hosts.add(host)
  for (const h of node.querySelectorAll<HTMLElement>(HOST)) hosts.add(h)
  if (node.matches(ERROR)) errors.add(node as HTMLElement)
  for (const e of node.querySelectorAll<HTMLElement>(ERROR)) errors.add(e)
}

/** An attribute changed on `el`: UI SDK's state of a field, an input's validity, an error's. */
export function wakeInput(el: Element, attribute: string | null) {
  if (el.matches(HOST)) syncInput(el as HTMLElement)
  else if (attribute === 'aria-invalid' && isControl(el)) {
    const host = el.closest<HTMLElement>(HOST)
    const is = el.getAttribute('aria-invalid') === 'true'
    if (host && is && !invalidWas.get(el)) shake(host)
    invalidWas.set(el, is)
  } else if (attribute === 'hidden' && el.localName === 'ui-field-error') {
    const error = el.parentElement?.closest<HTMLElement>(ERROR)
    if (error) carrierChanged(error)
  }
}

// ── the shake ──────────────────────────────────────────────────────────────────────────────────

const invalidWas = new WeakMap<Element, boolean>()
const shaking = new WeakMap<Element, Animation>()

// A value that fails its check shakes the field (INPUT_SHAKE): on a submit (`invalid`, also when
// it comes again for the same value) and when it is marked invalid. The two come together on a
// first submit: the second is let go if the shake has only just begun. Inside UI SDK's Field the
// whole Field shakes, its label and its message with the field; alone, the field.
function shake(host: HTMLElement) {
  if (!host.hasAttribute('data-glass-shake') || reduced()) return
  const el = host.closest<HTMLElement>('[data-slot="field"]') ?? host
  const running = shaking.get(el)
  if (running?.playState === 'running' && Number(running.currentTime ?? 0) < 60) return
  running?.cancel()
  shaking.set(
    el,
    now(
      el.animate(
        INPUT_SHAKE.x.map((x) => ({ transform: `translateX(${x}px)`, easing: INPUT_SHAKE.ease })),
        { duration: INPUT_SHAKE.ms },
      ),
    ),
  )
}

// ── the pills ──────────────────────────────────────────────────────────────────────────────────

type Pill = { el: HTMLElement; leaving: boolean; arrival: Animation | null; timer: ReturnType<typeof setTimeout> | 0 }
type Pills = { born: number; pills: Pill[]; shown: boolean }
const pillsOf = new WeakMap<HTMLElement, Pills>()

function state(error: HTMLElement) {
  let s = pillsOf.get(error)
  if (!s) {
    const carrier = error.querySelector(':scope > ui-field-error')
    s = { born: -Infinity, pills: [], shown: !!carrier && !carrier.hasAttribute('hidden') }
    pillsOf.set(error, s)
  }
  return s
}

/**
 * A new error starts as UI SDK shows it: a browser check's pill comes with a submit or a change
 * from here on. An error of your own (`match` true) shows from the moment it is there, so its
 * pill comes in with it, as the field's error mounting brought it in.
 */
export function syncError(error: HTMLElement) {
  const fresh = !pillsOf.has(error)
  const s = state(error)
  if (fresh && s.shown && error.getAttribute('data-match') === 'true' && performance.now() - s.born > 150) replace(error, true)
}

// The Field showing the error brings the pill in too (an error of your own, `invalid` on the
// Field), unless a submit just did; the Field letting it go (the value is right) takes it away.
function carrierChanged(error: HTMLElement) {
  const s = state(error)
  const carrier = error.querySelector(':scope > ui-field-error')
  const shown = !!carrier && !carrier.hasAttribute('hidden')
  if (shown === s.shown) return
  s.shown = shown
  if (!shown) replace(error)
  else if (performance.now() - s.born > 150) replace(error, true)
}

// A failed submit (the control's `invalid`) brings the pill in at once, on the same frame as the
// field's shake, when this message is the one for what is wrong (its `match`, read off the
// control's own validity); also when the pill showed already, or had gone.
function failed(control: Control) {
  const field = control.closest('[data-slot="field"]')
  if (!field) return
  for (const error of field.querySelectorAll<HTMLElement>(ERROR)) {
    if (error.closest('[data-slot="field"]') !== field) continue
    const match = error.getAttribute('data-match')
    const mine =
      match === null ? !control.validity.valid : match === 'true' || match === 'false' ? false : !!control.validity[match as keyof ValidityState]
    // (One submit can send `invalid` twice: the browser's check and the Field's own.)
    if (mine && performance.now() - state(error).born > 100) replace(error, true)
  }
}

/** Every pill showing goes and, with `fresh`, a new one comes in its place. */
function replace(error: HTMLElement, fresh = false) {
  const s = state(error)
  for (const p of s.pills) if (!p.leaving) leave(error, p)
  if (!fresh) return
  const holder = error.querySelector(':scope > [data-glass-pills]')
  const carrier = error.querySelector(':scope > ui-field-error')
  if (!holder || !carrier) return
  s.born = performance.now()
  const el = document.createElement('span')
  el.setAttribute('data-glass-pill', '')
  const own = error.getAttribute('data-pill-class')
  if (own) el.className = own
  // A copy of the message, markup and all (the pill is a picture: aria-hidden, never pressed).
  for (const node of carrier.childNodes) el.append(node.cloneNode(true))
  for (const own of el.querySelectorAll('[id]')) own.removeAttribute('id')
  holder.append(el)
  const pill: Pill = { el, leaving: false, arrival: null, timer: 0 }
  s.pills.push(pill)
  // In: from below, a little small and blurred, on the spring (INPUT_ERROR).
  const { from, spring } = INPUT_ERROR
  const curve = springCurve(spring)
  pill.arrival = reduced()
    ? el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' })
    : now(
        el.animate(
          [
            { opacity: 0, transform: `translateY(${from.y}px) scale(${from.scale})`, filter: `blur(${from.blur}px)` },
            { opacity: 1, transform: 'translateY(0px) scale(1)', filter: 'blur(0px)' },
          ],
          { duration: curve.ms, easing: curve.easing },
        ),
      )
  // The newest pill goes `hideAfter` ms after it came (0 keeps it while the value is wrong).
  const after = Number(error.getAttribute('data-hide-after') ?? INPUT_ERROR.hideAfter)
  if (after > 0) pill.timer = setTimeout(() => leave(error, pill), after)
  told(error, s)
}

// Out: up, larger and into a blur, from wherever it is (also halfway in).
function leave(error: HTMLElement, pill: Pill) {
  if (pill.leaving) return
  pill.leaving = true
  clearTimeout(pill.timer)
  const { leave: to } = INPUT_ERROR
  const coming = pill.arrival
  if (coming && coming.playState !== 'finished') coming.commitStyles()
  coming?.cancel()
  const out = reduced()
    ? pill.el.animate([{ opacity: 0 }], { duration: 150, easing: 'ease-out', fill: 'forwards' })
    : now(
        pill.el.animate(
          [{ opacity: 0, transform: `translateY(${to.y}px) scale(${to.scale})`, filter: `blur(${to.blur}px)` }],
          { duration: to.ms, easing: to.ease, fill: 'forwards' },
        ),
      )
  out.onfinish = () => {
    pill.el.remove()
    const s = state(error)
    s.pills = s.pills.filter((p) => p !== pill)
  }
  told(error, state(error))
}

// Whether a pill is showing (one that is not on its way out), told as it changes: the pill takes
// no room, so this is how what is below it makes room (a button under the field moves down).
function told(error: HTMLElement, s: Pills) {
  const shown = s.pills.some((p) => !p.leaving)
  if (shown === error.hasAttribute('data-glass-shown')) return
  toggle(error, 'data-glass-shown', shown ? '' : null)
  // (It bubbles: what is around the error can listen, as GlassInputError's onShownChange.)
  error.dispatchEvent(new CustomEvent('pillchange', { bubbles: true, detail: { shown } }))
}

// ── listeners ──────────────────────────────────────────────────────────────────────────────────

let listening = false

/** The page's own listeners, once: the clear buttons and `invalid` (which does not bubble). */
export function listenInputs() {
  if (listening || typeof document === 'undefined') return
  listening = true
  document.addEventListener('click', (event) => {
    const button = (event.target as Element | null)?.closest?.(`${HOST} > button[data-glass-drop]`)
    const host = button?.parentElement
    if (!host || !host.hasAttribute('data-glass-out')) return
    // As UI SDK's own clear part does: the change says why, and the caret goes back to the field.
    const field = uiInputOf(host)
    field?.api?.clear({ reason: 'clear-press', event })
    field?.api?.focus()
  })
  document.addEventListener(
    'invalid',
    (event) => {
      const control = event.target
      if (!isControl(control)) return
      const host = control.closest<HTMLElement>(HOST)
      if (host) shake(host)
      failed(control)
    },
    true,
  )
}
