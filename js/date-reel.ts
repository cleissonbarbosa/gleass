// GlassDateReel without React. gleass/date_reel renders the picker:
//
//   div[data-glass-date-reel][data-mode][data-minute-step][data-intro][data-locale]
//     ui-date-input | ui-time-input          UI SDK's: the value, the keyboard, the form, ARIA
//       div[data-reel-band]                  the band: one flat fill across every reel
//       template                             what UI SDK copies for each part of the date
//         ui-date-input-segment[data-reel-column]
//           span[data-reel-size]             as wide as its widest entry (filled here)
//           span[data-reel-drum]             the drum: NODES rows, faint, under the band
//           span[data-reel-drum][data-reel-window]   what the band holds, sharp, over it
//           input                            UI SDK's spinbutton, over the whole reel, out of sight
//
// Each copy UI SDK makes for a part you type in becomes a reel (ReelColumn); a copy for the text
// between parts is hidden by its class (`data-type=literal`). What the reels do is the upstream's
// own (js/date-reel-engine.ts, ported whole: DATE_REEL, the loop, the entries); what React did is
// here: the reels made and kept up to date as UI SDK's segments change (ReelColumn's layout
// effect), the reels turned to a value that changed from outside them (ReelRow's), the pointer,
// the wheel, the keys a reel takes over, and the way in (GlassDateReel's). A reel at rest hands
// its entry to UI SDK through the input's `api`, which fires `valuechange` as typing does.
//
// Don't render, from Lustre: the input's `locale` (written here: the page's language unless the
// picker names one) or the root's `data-reel-intro`; anything in the segments (they are copies).

import type { DateInputSegmentData } from '@ui-sdk/core/date-input'

import { rubberBand } from '../vendor/liquid-glass/engine'
import { DATE_REEL, NODES, Reels, compose, fade, index, mod, nowValue, onPageLang, reelSegments, specOf, valueAt, type GlassDateReelMode, type Spec, type Type } from './date-reel-engine'

const ROOT = '[data-glass-date-reel]'
const INPUT = ':scope > ui-date-input, :scope > ui-time-input'
const SEGMENT = ':scope > ui-date-input-segment, :scope > ui-time-input-segment'

type Input = HTMLElement & { api?: { setValue(value: string | null): boolean; getValue(): string | null } }

type Column = { el: HTMLElement; field: HTMLInputElement; type: Type; key: string; spec: Spec | null; undo: () => void }

type Picker = {
  root: HTMLElement
  input: Input
  mode: GlassDateReelMode
  step: number
  locale: string
  years: [number, number]
  reels: Reels
  segments: DateInputSegmentData[]
  /** The segments as last turned to (React rendered the reels again only when they changed). */
  seen: string
  columns: Map<HTMLElement, Column>
  intro: 'wait' | 'play' | 'done'
  undo: () => void
}

const pickers = new Map<HTMLElement, Picker>()

const height = () => 2 * DATE_REEL.radius * DATE_REEL.row

/** UI SDK's segments, read from the copies it made: a part you type in from its input (a spinbutton), the text between them from the copy. */
function segmentsOf(input: HTMLElement): DateInputSegmentData[] {
  return [...input.querySelectorAll<HTMLElement>(SEGMENT)].map((el) => {
    const key = el.getAttribute('segment') ?? ''
    const field = el.querySelector('input')
    if (!field) return { key, type: 'literal', text: el.textContent ?? '', value: null, min: 0, max: 0, empty: true, editable: false, label: '' }
    const now = field.getAttribute('aria-valuenow')
    const value = now === null || now === '' ? null : Number(now)
    return {
      key,
      type: (field.dataset.type ?? key) as Type,
      text: field.value,
      value: value === null || Number.isNaN(value) ? null : value,
      min: Number(field.getAttribute('aria-valuemin')) || 0,
      max: Number(field.getAttribute('aria-valuemax')) || 0,
      empty: value === null,
      editable: true,
      label: field.getAttribute('aria-label') ?? '',
    }
  })
}

/** Where the year reel begins and ends: the picker's `min` and `max`, or 100 years back and 20 ahead. */
function yearsOf(input: HTMLElement): [number, number] {
  const thisYear = new Date().getFullYear()
  const min = input.getAttribute('min')
  const max = input.getAttribute('max')
  return [min ? Number(min.slice(0, 4)) || thisYear - 100 : thisYear - 100, max ? Number(max.slice(0, 4)) || thisYear + 20 : thisYear + 20]
}

/** The language of the month names and AM/PM: the picker's, or the page's. */
const localeOf = (root: HTMLElement) => root.dataset.locale || document.documentElement.lang || navigator.language

function bind(root: HTMLElement) {
  const input = root.querySelector<Input>(INPUT)
  if (!input) return
  const mode = (root.dataset.mode as GlassDateReelMode) || 'datetime'
  const step = Number(root.dataset.minuteStep) || 1
  const reels = new Reels()
  const picker: Picker = {
    root,
    input,
    mode,
    step,
    locale: localeOf(root),
    years: yearsOf(input),
    reels,
    segments: [],
    seen: '',
    columns: new Map(),
    intro: root.dataset.intro === 'false' ? 'done' : 'wait',
    undo: () => {},
  }
  pickers.set(root, picker)
  reels.commit = (type, v) => {
    const next = compose(picker.segments, picker.mode, { [type]: v })
    if (input.api?.setValue(next) === false) {
      // A controlled edit is canceled until Lustre renders. If the model kept
      // the old date, no segment changed to turn the drum back. Leave any new
      // gesture (including a turn on a different column) alone.
      requestAnimationFrame(() => {
        if (pickers.get(root) !== picker || reels.reels.get(type)?.motion !== 'rest') return
        turnToValue(picker, type)
      })
    }
  }
  // Month names and AM/PM in the page's language, followed while the picker is on the page, and
  // handed to UI SDK too: its hour cycle (whether there is an AM/PM reel) comes from it.
  input.setAttribute('locale', picker.locale)
  const stopLang = onPageLang(() => {
    const locale = localeOf(root)
    if (locale === picker.locale) return
    picker.locale = locale
    input.setAttribute('locale', locale)
    sync(picker)
  })
  // Left with no value, the reels start at now.
  if (!input.hasAttribute('value') && !input.hasAttribute('default-value') && input.api?.getValue() == null) input.api?.setValue(nowValue(mode, step))
  const media = window.matchMedia('(prefers-reduced-motion: reduce)')
  const read = () => (reels.reduced = media.matches)
  read()
  media.addEventListener('change', read)
  // UI SDK's segments: made anew when the language changes their order, their numbers as they change.
  const watch = new MutationObserver(() => sync(picker))
  watch.observe(input, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-valuenow', 'aria-valuemin', 'aria-valuemax', 'inputmode', 'min', 'max'] })
  // The way in: the first time half of it is on screen, each reel turns in from DATE_REEL.intro rows
  // back (a reel that ends comes from its other end), one after another, as it fades in.
  let io: IntersectionObserver | null = null
  if (picker.intro === 'wait') {
    root.setAttribute('data-reel-intro', '')
    io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        io?.disconnect()
        let order = 0
        for (const reel of reels.reels.values()) {
          const { spec } = reel
          const to = reel.target
          let from = to - DATE_REEL.intro - order
          if (!spec.cyclic && from < 0) from = to + DATE_REEL.intro + order < spec.count ? to + DATE_REEL.intro + order : to === 0 ? Math.min(spec.count - 1, 1) : 0
          reel.pos = from
          reel.motion = 'glide'
          reel.rate = DATE_REEL.friction
          reel.wait = order * DATE_REEL.stagger + DATE_REEL.reveal.turn
          reel.commit = false
          reels.draw(reel)
          order++
        }
        picker.intro = 'play'
        fades(picker)
        root.removeAttribute('data-reel-intro')
        reels.wake()
      },
      { threshold: 0.5 },
    )
    io.observe(root)
  }
  picker.undo = () => {
    io?.disconnect()
    watch.disconnect()
    stopLang()
    media.removeEventListener('change', read)
    reels.stop()
    for (const column of picker.columns.values()) column.undo()
    root.removeAttribute('data-reel-intro')
  }
  sync(picker)
}

function unbind(root: HTMLElement) {
  pickers.get(root)?.undo()
  pickers.delete(root)
}

/** The reels' fade on their way in, each after the reels before it. */
function fades(picker: Picker) {
  let order = 0
  for (const column of picker.columns.values()) {
    const transition = fade(picker.intro === 'play' ? order : 0)
    for (const drum of column.el.querySelectorAll<HTMLElement>(':scope > [data-reel-drum]')) drum.style.transition = transition
    order++
  }
}

/** Brings the picker up to date with UI SDK's segments: the reels made, kept and let go of, and turned to a value that changed. */
function sync(picker: Picker) {
  const { input, reels } = picker
  picker.years = yearsOf(input)
  picker.segments = segmentsOf(input)
  // The band, across every reel, behind the entry each one holds.
  const band = input.querySelector<HTMLElement>(':scope > [data-reel-band]')
  if (band) {
    band.style.top = `${height() / 2 - DATE_REEL.row / 2}px`
    band.style.height = `${DATE_REEL.row}px`
  }
  const els = new Map<HTMLElement, DateInputSegmentData>()
  for (const el of input.querySelectorAll<HTMLElement>(SEGMENT)) {
    const segment = picker.segments.find((s) => s.key === el.getAttribute('segment'))
    if (segment?.editable) els.set(el, segment)
  }
  // Columns UI SDK took away (a new order for a new language).
  for (const [el, column] of picker.columns)
    if (!els.has(el)) {
      column.undo()
      picker.columns.delete(el)
    }
  let order = 0
  let added = false
  for (const [el, segment] of els) {
    let column = picker.columns.get(el)
    if (!column) {
      const made = makeColumn(picker, el, segment)
      if (!made) continue
      column = made
      picker.columns.set(el, column)
      added = true
    }
    el.style.setProperty('--reel-i', String(order++))
    // (No on-screen keyboard: on a phone the reel is turned. UI SDK writes its own.)
    if (column.field.getAttribute('inputmode') !== 'none') column.field.setAttribute('inputmode', 'none')
    keepReel(picker, column, segment)
  }
  // Reels of a part the picker no longer has.
  const types = new Set([...els.values()].map((s) => s.type))
  for (const type of [...reels.reels.keys()]) if (!types.has(type)) reels.reels.delete(type)
  if (added) fades(picker)
  // (An attribute written again with the same value, as a press or a focus may, is no change: a
  // reel gliding to where it was flicked would be sent back.)
  const seen = picker.segments.map((s) => `${s.key}:${s.value}:${s.min}:${s.max}`).join('|') + `|${picker.locale}|${picker.years}`
  if (added || seen !== picker.seen) turnToValue(picker)
  picker.seen = seen
}

/** The reel's model: made once, its entries kept up to date (a month changes the days). (ReelColumn's layout effect.) */
function keepReel(picker: Picker, column: Column, segment: DateInputSegmentData) {
  const { reels } = picker
  const key = `${segment.type}|${segment.min}|${segment.max}|${picker.locale}|${picker.step}|${picker.years[0]}|${picker.years[1]}`
  const fresh = !column.spec || column.key !== key
  if (fresh) {
    column.spec = specOf(segment, picker.locale, picker.step, picker.years)
    column.key = key
    size(column)
  }
  const spec = column.spec!
  let reel = reels.reels.get(segment.type)
  if (reel && reel.el === column.el && reel.spec === spec) return
  const raw = segment.value === null ? 0 : index(spec, segment.value)
  const at = spec.cyclic ? raw : Math.max(0, Math.min(spec.count - 1, raw))
  if (!reel) {
    reel = {
      spec,
      pos: at,
      target: at,
      value: segment.value,
      motion: 'rest',
      spring: { x: at, v: 0 },
      pace: DATE_REEL.spring,
      rate: DATE_REEL.friction,
      wait: 0,
      commit: false,
      wheelTarget: at,
      wheelIdle: 0,
      drag: null,
      el: null,
      drum: [],
      lens: [],
      shown: [],
    }
    reels.reels.set(segment.type, reel)
  } else if (reel.spec !== spec) {
    const resting = reel.motion === 'rest'
    reel.spec = spec
    if (resting) reel.pos = reel.target = reel.spring.x = at
  }
  const [drum, lens] = column.el.querySelectorAll<HTMLElement>(':scope > [data-reel-drum]')
  reel.el = column.el
  reel.drum = Array.from(drum?.children ?? []) as HTMLElement[]
  reel.lens = Array.from(lens?.children ?? []) as HTMLElement[]
  reel.shown = []
  reels.draw(reel)
}

/** The column as wide as its widest entry. */
function size(column: Column) {
  const sizer = column.el.querySelector<HTMLElement>(':scope > [data-reel-size]')
  const spec = column.spec
  if (!sizer || !spec) return
  const labels = Array.from({ length: Math.min(spec.count, 400) }, (_, i) => spec.label(spec.min + i * spec.step))
  sizer.replaceChildren(
    ...labels.map((label) => {
      const span = document.createElement('span')
      span.className = 'col-start-1 row-start-1 whitespace-nowrap'
      span.textContent = label
      return span
    }),
  )
}

/**
 * A value that changed from outside the reels (a key, a typed digit, the `value` given, a month
 * that shortens the day) turns the reels to it on the spring, the shorter way round, one after
 * another. A key or a typed digit turns them on the spring a release lands on; anything else, on a
 * softer one. (ReelRow's layout effect.)
 */
function turnToValue(picker: Picker, only?: Type) {
  const { reels } = picker
  const pace = performance.now() - reels.keyAt < 250 ? DATE_REEL.spring : DATE_REEL.set
  let order = 0
  for (const s of picker.segments) {
    if (!s.editable || (only && s.type !== only)) continue
    const reel = reels.reels.get(s.type)
    if (!reel) continue
    if (s.value === null) {
      // Clearing a picker also cancels a turn that has yet to commit.
      reel.value = null
      reel.commit = false
      // The model may clear the picker without moving focus off a pressed
      // segment. Let its empty placeholder replace the drum in that case too.
      reel.el?.querySelector('input')?.removeAttribute('data-pressed')
      continue
    }
    // A value past a reel that ends (a year typed outside its wheel) holds the reel at its end.
    const want = reel.spec.cyclic ? index(reel.spec, s.value) : Math.max(0, Math.min(reel.spec.count - 1, index(reel.spec, s.value)))
    const current = reel.spec.cyclic ? mod(reel.target, reel.spec.count) : reel.target
    reel.value = s.value
    if (want === current) continue
    if (reel.motion === 'drag') continue
    let to = want
    if (reel.spec.cyclic) {
      const n = reel.spec.count
      let d = mod(want - current, n)
      if (d > n / 2) d -= n
      to = reel.target + d
    }
    reels.settle(reel, to, { wait: order * DATE_REEL.stagger, pace })
    order++
  }
}

/** One reel: its geometry, and what the pointer, the wheel and the keys do to it. (ReelColumn.) */
function makeColumn(picker: Picker, el: HTMLElement, segment: DateInputSegmentData): Column | null {
  const field = el.querySelector<HTMLInputElement>(':scope > input')
  if (!field) return null
  const { reels } = picker
  const type = segment.type
  const H = height()
  const row = DATE_REEL.row
  el.setAttribute('data-reel', type)
  el.style.height = `${H}px`
  const sizer = el.querySelector<HTMLElement>(':scope > [data-reel-size]')
  if (sizer) {
    sizer.style.height = `${row}px`
    sizer.style.lineHeight = `${row}px`
    sizer.style.marginTop = `${H / 2 - row / 2}px`
  }
  const [, lens] = el.querySelectorAll<HTMLElement>(':scope > [data-reel-drum]')
  if (lens) {
    lens.style.top = `${H / 2 - row / 2}px`
    lens.style.height = `${row}px`
  }
  for (const [i, item] of [...el.querySelectorAll<HTMLElement>(':scope > [data-reel-drum] > [data-reel-item]')].entries()) {
    item.style.height = `${row}px`
    item.style.marginTop = `${-row / 2}px`
    item.style.lineHeight = `${row}px`
    item.style.opacity = '0'
    if (i >= NODES) item.style.top = `${row / 2}px`
  }
  const disabled = () => field.disabled || picker.input.hasAttribute('data-disabled')
  const readOnly = () => field.readOnly || picker.input.hasAttribute('data-readonly')
  const now = () => picker.segments.find((s) => s.key === el.getAttribute('segment'))
  const specNow = () => picker.columns.get(el)?.spec ?? specOf(segment, picker.locale, picker.step, picker.years)

  // The wheel turns the reel too (not the page); it lands on the nearest entry once the wheel stops.
  const onWheel = (e: WheelEvent) => {
    const reel = reels.reels.get(type)
    if (!reel || disabled() || readOnly()) return
    e.preventDefault()
    const spec = specNow()
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * el.clientHeight : e.deltaY
    if (reel.motion !== 'wheel') {
      reel.wheelTarget = reel.motion === 'rest' ? reel.target : reel.pos
      reel.spring.x = reel.pos
    }
    reel.motion = 'wheel'
    reel.commit = true
    reel.wait = 0
    reel.wheelIdle = 0
    reel.wheelTarget += dy / DATE_REEL.wheel
    if (!spec.cyclic) reel.wheelTarget = Math.max(0, Math.min(spec.count - 1, reel.wheelTarget))
    reels.wake()
  }

  const rowPx = DATE_REEL.drag

  const onPointerDown = (e: PointerEvent) => {
    const reel = reels.reels.get(type)
    if (!reel || disabled() || e.button !== 0) return
    // The press focuses the reel's input (for the keyboard) without placing a caret or selecting,
    // and without the focus ring: an input shows it however it was focused, so a press marks it
    // (`data-pressed`) and the ring waits for a key.
    e.preventDefault()
    field.dataset.pressed = ''
    field.focus({ preventScroll: true })
    if (readOnly()) return
    el.setPointerCapture(e.pointerId)
    // A reel caught while it turns stops where it is.
    reel.motion = 'drag'
    reel.wait = 0
    reel.drag = { y0: e.clientY, pos0: reel.pos, samples: [{ t: performance.now(), y: e.clientY }], moved: 0, pointer: e.pointerId }
    el.closest('[data-slot]')?.setAttribute('data-dragging', '')
  }

  const onPointerMove = (e: PointerEvent) => {
    const reel = reels.reels.get(type)
    const drag = reel?.drag
    if (!reel || !drag || drag.pointer !== e.pointerId) return
    drag.moved = Math.max(drag.moved, Math.abs(e.clientY - drag.y0))
    drag.samples.push({ t: performance.now(), y: e.clientY })
    if (drag.samples.length > 8) drag.samples.shift()
    // One row per row of arc at the band: the drum's face moves with the finger.
    const raw = drag.pos0 - (e.clientY - drag.y0) / rowPx
    const { limit, resistance } = DATE_REEL.stretch
    const last = reel.spec.count - 1
    reel.pos = reel.spec.cyclic ? raw : raw < 0 ? -rubberBand(-raw, limit, resistance) : raw > last ? last + rubberBand(raw - last, limit, resistance) : raw
    reels.draw(reel)
  }

  const onPointerUp = (e: PointerEvent) => {
    const reel = reels.reels.get(type)
    const drag = reel?.drag
    if (!reel || !drag || drag.pointer !== e.pointerId) return
    reel.drag = null
    el.closest('[data-slot]')?.removeAttribute('data-dragging')
    const { spec } = reel
    // A tap off the band turns the entry that was tapped in.
    if (drag.moved < 4 && e.type === 'pointerup') {
      const box = el.getBoundingClientRect()
      const R = DATE_REEL.radius * DATE_REEL.row
      const y = Math.max(-1, Math.min(1, (e.clientY - (box.top + box.height / 2)) / R))
      const rows = Math.asin(y) / DATE_REEL.angle
      reels.settle(reel, reels.land(reel, reel.pos + rows), { commit: true })
      return
    }
    // The finger's speed over its last moves (60 ms), in entries a second: none if it had stopped.
    const time = performance.now()
    const recent = drag.samples.filter((s) => time - s.t < 60)
    const first = recent[0]
    const end = recent[recent.length - 1]
    const span = first && end ? (end.t - first.t) / 1000 : 0
    const v = span > 0.004 ? -((end.y - first.y) / rowPx) / span : 0
    reel.spring.v = v
    const past = !spec.cyclic && (reel.pos < 0 || reel.pos > spec.count - 1)
    if (!past && Math.abs(v) > 0.5) {
      // A flick glides on and slows by friction; it lands on the entry it reaches, and the glide is
      // reshaped a little so that it ends there exactly.
      const target = reels.land(reel, reel.pos + v / DATE_REEL.friction)
      const rate = v / (target - reel.pos)
      if (rate > 1 && rate < 8) {
        reel.target = target
        reel.rate = rate
        reel.motion = 'glide'
        reel.commit = true
        reel.wait = 0
        reels.wake()
        return
      }
      reels.settle(reel, target, { commit: true })
      reel.spring.v = v
      return
    }
    reels.settle(reel, reels.land(reel, reel.pos), { commit: true })
  }

  // Keys the reel takes over from UI SDK. With a minute step, the arrow keys go from entry to entry
  // (UI SDK steps by one minute), and a typed minute between two entries is taken to the nearer one
  // when the reel is left. The year reel ends where its wheel ends (UI SDK's year runs from 1 to
  // 9999 and goes round): Home and End go to its first and last year, and the arrows stop there.
  const onKeyDownCapture = (e: KeyboardEvent) => {
    reels.keyAt = performance.now()
    if (e.key !== 'Shift' && e.target instanceof HTMLElement) delete e.target.dataset.pressed
    const current = now()
    if (readOnly() || disabled() || !current || current.value === null) return
    const spec = specNow()
    const at = index(spec, current.value)
    let to: number | null = null
    if (spec.type === 'year') {
      const by = ({ ArrowUp: 1, ArrowDown: -1, PageUp: 5, PageDown: -5 } as Record<string, number>)[e.key]
      if (e.key === 'Home') to = 0
      else if (e.key === 'End') to = spec.count - 1
      else if (by) to = Math.max(0, Math.min(spec.count - 1, at + by))
    } else if (spec.step > 1) {
      const by = ({ ArrowUp: 1, ArrowDown: -1, PageUp: 3, PageDown: -3 } as Record<string, number>)[e.key]
      if (by) to = at + by
    }
    if (to === null) return
    e.preventDefault()
    e.stopPropagation()
    picker.input.api?.setValue(compose(reelSegments(reels), picker.mode, { [spec.type]: valueAt(spec, to) }))
  }
  const onBlur = () => {
    delete field.dataset.pressed
    const current = now()
    const spec = specNow()
    if (spec.step === 1 || !current || current.value === null || current.value % spec.step === 0) return
    picker.input.api?.setValue(compose(reelSegments(reels), picker.mode, { minute: valueAt(spec, index(spec, current.value)) }))
  }

  el.addEventListener('wheel', onWheel, { passive: false })
  el.addEventListener('pointerdown', onPointerDown)
  el.addEventListener('pointermove', onPointerMove)
  el.addEventListener('pointerup', onPointerUp)
  el.addEventListener('pointercancel', onPointerUp)
  el.addEventListener('keydown', onKeyDownCapture, true)
  field.addEventListener('blur', onBlur)
  return {
    el,
    field,
    type,
    key: '',
    spec: null,
    undo: () => {
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener('pointerdown', onPointerDown)
      el.removeEventListener('pointermove', onPointerMove)
      el.removeEventListener('pointerup', onPointerUp)
      el.removeEventListener('pointercancel', onPointerUp)
      el.removeEventListener('keydown', onKeyDownCapture, true)
      field.removeEventListener('blur', onBlur)
    },
  }
}

/** Collects the pickers in `node` (added or removed), and those that left the page. */
export function dateReelsIn(node: Node, into: Set<HTMLElement>) {
  if (node instanceof HTMLElement) {
    if (node.matches(ROOT)) into.add(node)
    for (const root of node.querySelectorAll<HTMLElement>(ROOT)) into.add(root)
  }
  for (const root of pickers.keys()) if (!root.isConnected) into.add(root)
}

/** Collects the picker a change on its root happened to (its options, its input replaced). What happens inside its input, the picker watches itself. */
export function dateReelAround(node: Node, into: Set<HTMLElement>) {
  if (node instanceof HTMLElement && node.matches(ROOT)) into.add(node)
}

/** Binds a picker that came, lets go of one that left; one whose options or input changed is bound anew. */
export function syncDateReel(root: HTMLElement) {
  if (!root.isConnected || !root.matches(ROOT)) return unbind(root)
  const picker = pickers.get(root)
  if (picker) {
    const same =
      picker.input === root.querySelector(INPUT) &&
      picker.mode === ((root.dataset.mode as GlassDateReelMode) || 'datetime') &&
      picker.step === (Number(root.dataset.minuteStep) || 1)
    if (same) {
      const locale = localeOf(root)
      if (locale !== picker.locale) {
        picker.locale = locale
        picker.input.setAttribute('locale', locale)
      }
      return sync(picker)
    }
    unbind(root)
  }
  bind(root)
}

/** Attributes whose change can mean something here (to add to the page observer's filter). */
export const DATE_REEL_ATTRIBUTES = ['data-mode', 'data-minute-step', 'data-locale']

// Hide separators. An empty segment shows UI SDK's placeholder until a press
// puts the drum under the pointer again.
export const DATE_REEL_CSS = `
${ROOT} [data-reel-column][data-type=literal]{display:none!important}
${ROOT} [data-reel-column]:has(>input[data-empty]:not([data-pressed]))>[data-reel-drum]{visibility:hidden}
${ROOT} [data-reel-column]>input[data-empty]{text-align:center}
${ROOT} [data-reel-column]>input[data-empty]::placeholder{color:var(--color-neutral-500,#737373)}
`
