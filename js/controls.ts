// Switch, Checkbox and RangeSlider: controls whose glass is drawn by the controls' own renderer
// (vendor/liquid-glass/controls/glass/runtime.ts, one WebGL2 context for all of them) and whose
// behaviour is UI SDK's: ui-switch, ui-checkbox, ui-slider. This is controls/Switch.tsx,
// Checkbox.tsx and RangeSlider.tsx without React: what React kept in state is read from the UI SDK
// element (its `checked`, its `value`), the gestures are the components' own handlers, and a
// change the glass makes goes through the element's `api`, so the element fires the change event
// whoever rendered it (Lustre listens there).
//
//   <ui-switch><canvas data-glass-switch data-switch-size data-switch-color …></ui-switch>
//   <ui-checkbox><canvas data-glass-checkbox data-checkbox-size data-checkbox-shape …></ui-checkbox>
//   <ui-slider><ui-slider-track><canvas data-glass-range data-range-size …>…</ui-slider-track></ui-slider>
//
// The canvas's props are read again when they change. Leave the canvas's `style` alone: it is
// placed here, as the components placed it.

import { drawTrack, roundRect, scaleOptics } from '../vendor/liquid-glass/controls/glass/draw'
import { PRESS, pressedLens, saturate, sliderOptics, stepSpring, type Spring } from '../vendor/liquid-glass/controls/glass/physics'
import type { GlassViewHandle, GlassViewSpec } from '../vendor/liquid-glass/controls/glass/runtime'
import { KNOWN_CLEAN } from '../vendor/liquid-glass/dom-snapshot'

const SWITCH = 'canvas[data-glass-switch]'
const CHECKBOX = 'canvas[data-glass-checkbox]'
const RANGE = 'canvas[data-glass-range]'
const ALL = `${SWITCH}, ${CHECKBOX}, ${RANGE}`

const SWITCH_PROPS = ['data-switch-size', 'data-switch-color', 'data-switch-lens-scale', 'data-switch-refraction', 'data-switch-knob-bounce']
const CHECKBOX_PROPS = ['data-checkbox-size', 'data-checkbox-shape', 'data-checkbox-color', 'data-checkbox-swell']
const RANGE_PROPS = [
  'data-range-size',
  'data-range-color',
  'data-range-rest-frost',
  'data-range-lens-scale',
  'data-range-refraction',
  'data-range-dispersion',
  'data-range-rim-intensity',
  'data-range-magnification',
  'data-range-motion-stretch',
  'data-range-motion-smoothing',
  'data-range-press-speed',
  'data-range-press-bounce',
]

/**
 * The attributes the watcher passes on (js/watch.ts): the canvases' props, and the state UI SDK
 * shows on its elements (a switch or a checkbox turning, a slider's value), which wakes the glass.
 */
export const CONTROL_ATTRIBUTES = ['data-glass-switch', 'data-glass-checkbox', 'data-glass-range', ...SWITCH_PROPS, ...CHECKBOX_PROPS, ...RANGE_PROPS, 'data-checked', 'value', 'min', 'max']

const SWITCH_HOST = `ui-switch:has(>${SWITCH})`
const CHECKBOX_HOST = `ui-checkbox:has(>${CHECKBOX})`
const CHECKABLE_HOST = `:is(${SWITCH_HOST},${CHECKBOX_HOST})`
const RANGE_HOST = `ui-slider-track:has(>${RANGE})`

/** The canvases as the components rendered them (`pointer-events-none absolute`), until placed. */
export const CONTROL_CSS = `${ALL}{position:absolute;pointer-events:none;max-width:none}
/* The real controls keep their focus and layout. UI SDK places the thumb and sets data-checked. */
${CHECKABLE_HOST}::before,${CHECKABLE_HOST}::after,${RANGE_HOST}::before,${RANGE_HOST}>ui-slider-thumb::after{
  content:"";pointer-events:none;position:absolute;box-sizing:border-box;border-radius:inherit
}
${CHECKABLE_HOST}::before{inset:0;background:ButtonFace;border:2px solid ButtonText}
${CHECKABLE_HOST}[data-checked]::before{background:Highlight}
${SWITCH_HOST}::after{inset:16% 54% 16% 7%;background:ButtonText}
${SWITCH_HOST}[data-checked]::after{left:54%;right:7%;background:HighlightText}
${CHECKBOX_HOST}::after{content:none}
${CHECKBOX_HOST}[data-checked]::after{
  content:"";inset:18% 34% 30%;border:solid HighlightText;border-width:0 3px 3px 0;border-radius:0;transform:rotate(45deg)
}
${RANGE_HOST}::before{inset:calc(50% - 2px) 0 auto;height:4px;background:ButtonText}
${RANGE_HOST}>ui-slider-thumb::after{width:18px;height:18px;left:50%;top:50%;translate:-50% -50%;border:2px solid ButtonText;border-radius:50%;background:Highlight}
:is(${ALL}):not([data-glass-painted]){visibility:hidden}
@media not (forced-colors:active) {
  ${CHECKABLE_HOST}:has(>canvas[data-glass-painted])::before,${CHECKABLE_HOST}:has(>canvas[data-glass-painted])::after,
  ${RANGE_HOST}:has(>canvas[data-glass-painted])::before,${RANGE_HOST}:has(>canvas[data-glass-painted])>ui-slider-thumb::after{display:none}
}
@media (forced-colors:active) {
  /* Preserve the chosen system palette on the marks. Canvas pixels themselves are never remapped. */
  ${CHECKABLE_HOST}::before,${CHECKABLE_HOST}::after,${RANGE_HOST}::before,${RANGE_HOST}>ui-slider-thumb::after{forced-color-adjust:none}
  ${CHECKABLE_HOST}[data-disabled]{opacity:1}
  ${CHECKABLE_HOST}[data-disabled]::before{border-color:GrayText}
  ${CHECKABLE_HOST}[data-disabled][data-checked]::before{background:GrayText}
  ${SWITCH_HOST}[data-disabled]:not([data-checked])::after{background:GrayText}
  ${ALL},[data-glass-slide-root]>canvas,canvas:is([data-glass-layer],[data-glass-popup-anchor],[data-glass-popup-surface],
    [data-glass-badge],[data-glass-lens],[data-glass-carousel-glass],[data-glass-gather],[data-sweep-band]){visibility:hidden!important}
  [data-glass-host],[data-glass-host][data-glass-ready],[data-glass-popup],[data-glass-anchor]{
    background:ButtonFace!important;color:ButtonText!important;border:1px solid ButtonText!important
  }
  /* Forced colours suppress the box shadows used for keyboard focus rings. */
  :where([data-glass-host],[data-glass-anchor],[data-glass-item],[data-glass-carousel-window]):focus-visible,
  :where([data-glass-host],[data-glass-popup],[data-glass-anchor]) :focus-visible,
  ui-tabs:has(>ui-tabs-list[data-glass-host]) ui-tabs-panel:focus-visible,
  [data-glass-date-reel] [data-reel-column]:has(>input:focus-visible){
    outline:2px solid Highlight;outline-offset:2px
  }
  /* The bend normally redraws the masked edges on the hidden canvases. */
  [data-glass-carousel-window]{-webkit-mask-image:none!important;mask-image:none!important}
  [data-glass-ready] [data-glass-fallback]{visibility:visible}
  [data-glass-highlight],[data-glass-slide=disc]{opacity:1!important;outline:2px solid Highlight;outline-offset:-2px}
}
`

// UI SDK's elements, as far as the glass uses them.
type Checkable = HTMLElement & { checked: boolean | 'indeterminate'; api?: { setChecked: (checked: boolean, details?: { reason?: string; event?: Event }) => boolean } }
type Slider = HTMLElement & { value: number | number[]; api?: { setValue: (value: number, details?: { reason?: string; event?: Event }) => boolean } }

type Control = { kind: 'switch' | 'checkbox' | 'range'; control: HTMLElement; update: () => void; wake: () => void; dispose: () => void }

const attached = new Map<HTMLCanvasElement, Control>()

const number = (c: Element, name: string, fallback: number) => {
  const v = c.getAttribute(name)
  const n = v === null || v.trim() === '' ? NaN : Number(v)
  return Number.isFinite(n) ? n : fallback
}
const text = (c: Element, name: string) => {
  const v = c.getAttribute(name)
  return v === null || v === '' ? undefined : v
}
const oneOf = <T extends string>(v: string | null, of: readonly T[], fallback: T): T => (of.includes(v as T) ? (v as T) : fallback)
const disabledOf = (el: Element) => el.hasAttribute('data-disabled')

let rendererWarningShown = false

/** useGlassCanvas: registers the canvas with the shared renderer, which reads the spec every frame. */
function glassCanvas(canvas: HTMLCanvasElement, spec: () => GlassViewSpec) {
  // It only ever shows what the renderer's WebGL drew, which is never tainted: a picture of the
  // page draws it without reading it back first (KNOWN_CLEAN).
  KNOWN_CLEAN.add(canvas)
  let disposed = false
  let handle: GlassViewHandle | null = null
  // The renderer is made once, when a control is first on the page.
  import('../vendor/liquid-glass/controls/glass/runtime')
    .then(({ getGlassRuntime }) => getGlassRuntime())
    .then((runtime) => runtime.createView(canvas, spec))
    .then((view) => {
      if (disposed) view.dispose()
      else handle = view
    })
    .catch((error) => {
      if (!rendererWarningShown) console.warn('Liquid glass renderer unavailable', error)
      rendererWarningShown = true
    })
  return {
    invalidate: () => handle?.invalidate(),
    dispose: () => {
      disposed = true
      handle?.dispose()
      handle = null
    },
  }
}

function place(canvas: HTMLCanvasElement, left: number, top: number, width: number, height: number) {
  const st = canvas.style
  st.left = `${left}px`
  st.top = `${top}px`
  st.width = `${width}px`
  st.height = `${height}px`
}

/** Listens on `el` until the returned function is called. */
function listen(el: EventTarget, on: Record<string, (e: Event) => void>, options?: AddEventListenerOptions) {
  for (const [type, fn] of Object.entries(on)) el.addEventListener(type, fn, options)
  return () => {
    for (const [type, fn] of Object.entries(on)) el.removeEventListener(type, fn, options)
  }
}

const pointer = (fn: (e: PointerEvent) => void) => fn as (e: Event) => void

// SWITCH ----------------------------------------------------------------------

// Design units: a 60-unit-tall track with a 51-unit frosted knob (iOS proportions).
const S_TRACK = { w: 137, h: 60 }
const S_KNOB = { w: 81, h: 51 }
const S_PAD = (S_TRACK.h - S_KNOB.h) / 2
const S_MARGIN = { x: 60, top: 50, bottom: 130 }
const switchHeights = { sm: 22, md: 28, lg: 36 }
/** A flick: let go while the knob still moves at least `speed` px per ms (over the last `window` ms), and it goes the way it was flicked. */
const FLICK = { speed: 0.11, window: 80 }

function attachSwitch(canvas: HTMLCanvasElement, control: Checkable): Control {
  const read = () => ({
    size: oneOf(canvas.getAttribute('data-switch-size'), ['sm', 'md', 'lg'] as const, 'md'),
    color: text(canvas, 'data-switch-color'),
    lensScale: number(canvas, 'data-switch-lens-scale', 1.55),
    refraction: number(canvas, 'data-switch-refraction', 26),
    knobBounce: number(canvas, 'data-switch-knob-bounce', 0.3),
  })
  let p = read()
  const on = () => control.checked === true
  const travel = S_TRACK.w - S_KNOB.w - S_PAD * 2
  const unitOf = () => switchHeights[p.size] / S_TRACK.h

  const sim = {
    pos: { x: on() ? 1 : 0, v: 0 } as Spring,
    press: { x: 0, v: 0 } as Spring,
    pressed: false,
    dragPos: null as number | null,
  }
  // One pointer at a time (a second finger changes nothing), and where it has been lately: a flick toggles whatever the knob's place.
  let drag: { id: number; startX: number; startPos: number; moved: boolean; trail: { x: number; t: number }[] } | null = null
  let pointerToggled = false

  const view = glassCanvas(canvas, () => {
    const unit = unitOf()
    const w = S_TRACK.w * unit
    const h = S_TRACK.h * unit
    return {
      width: (S_TRACK.w + S_MARGIN.x * 2) * unit,
      height: (S_TRACK.h + S_MARGIN.top + S_MARGIN.bottom) * unit,
      unit,
      cursorLight: true,
      step(dt, reduced) {
        const s = sim
        const target = s.dragPos ?? (on() ? 1 : 0)
        if (reduced) {
          s.pos = { x: target, v: 0 }
          s.press = { x: s.pressed ? 1 : 0, v: 0 }
          return false
        }
        // The knob swells into the clear lens while it crosses the track, then settles.
        const travelling = s.dragPos === null && Math.abs(s.pos.x - target) > 0.08
        const a = s.dragPos !== null ? stepSpring(s.pos, target, 40, 1, dt) : stepSpring(s.pos, target, 15, 1 - p.knobBounce, dt)
        const b = stepSpring(s.press, s.pressed || travelling ? 1 : 0, PRESS.omega, PRESS.zeta, dt)
        return a || b
      },
      draw(bg, _fg, tokens) {
        const s = sim
        drawTrack(bg, {
          x: S_MARGIN.x * unit,
          y: (S_MARGIN.top + S_TRACK.h / 2) * unit,
          length: w,
          height: h,
          fillEnd: (S_MARGIN.x + S_TRACK.w) * unit,
          track: tokens.track,
          accent: p.color ?? tokens.accent,
          fillOpacity: saturate(s.pos.x),
        })
        const k = (S_KNOB.h * p.lensScale) / 120
        const o = { ...scaleOptics(sliderOptics, k), refraction: p.refraction, cornerRadius: 999 }
        const lens = pressedLens(s.press.x, S_KNOB, { w: S_KNOB.w * p.lensScale, h: S_KNOB.h * p.lensScale }, 1, o)
        return {
          ...lens,
          x: S_MARGIN.x + S_PAD + S_KNOB.w / 2 + s.pos.x * travel,
          y: S_MARGIN.top + S_TRACK.h / 2,
          stretchX: 1,
          stretchY: 1,
          shiftX: 0,
          // The resting knob stays a white pill in both themes.
          frostCenter: '#ffffff',
          frostEdge: '#e9ebef',
        }
      },
    }
  })

  const layout = () => {
    const unit = unitOf()
    place(canvas, -S_MARGIN.x * unit, -S_MARGIN.top * unit, (S_TRACK.w + S_MARGIN.x * 2) * unit, (S_TRACK.h + S_MARGIN.top + S_MARGIN.bottom) * unit)
  }
  layout()

  const localX = (e: PointerEvent) => e.clientX - control.getBoundingClientRect().left
  const onPointerDown = (e: PointerEvent) => {
    if (disabledOf(control) || e.button !== 0 || drag) return
    control.setPointerCapture(e.pointerId)
    pointerToggled = false
    sim.pressed = true
    drag = { id: e.pointerId, startX: localX(e), startPos: on() ? 1 : 0, moved: false, trail: [{ x: localX(e), t: e.timeStamp }] }
    view.invalidate()
  }
  const onPointerMove = (e: PointerEvent) => {
    const d = drag
    if (!d || e.pointerId !== d.id) return
    d.trail.push({ x: localX(e), t: e.timeStamp })
    while (d.trail.length > 2 && e.timeStamp - d.trail[0].t > FLICK.window) d.trail.shift()
    const dx = localX(e) - d.startX
    if (!d.moved && Math.abs(dx) < 3) return
    d.moved = true
    sim.dragPos = saturate(d.startPos + dx / (travel * unitOf()))
    view.invalidate()
  }
  const onPointerUp = (e: PointerEvent) => {
    const d = drag
    if (d && e.pointerId !== d.id) return
    drag = null
    const s = sim
    s.pressed = false
    view.invalidate()
    if (!d) return
    // Taken by the browser (a scroll, a system gesture): nothing is toggled.
    if (e.type === 'pointercancel') {
      s.dragPos = null
      return
    }
    const first = d.trail[0]
    const span = e.timeStamp - first.t
    const speed = span > 0 && span <= FLICK.window * 2 ? (localX(e) - first.x) / span : 0
    const next = !d.moved ? !on() : Math.abs(speed) >= FLICK.speed ? speed > 0 : (s.dragPos ?? 0) > 0.5
    s.dragPos = null
    pointerToggled = true
    if (next !== on()) control.api?.setChecked(next, { reason: 'press', event: e })
  }
  // Pointer presses toggle on pointerup; keyboard and label clicks only arrive here. (The click
  // that follows a pointer's own toggle is stopped before anyone hears of it.)
  const onCheckedChange = (e: Event) => {
    const cause = (e as CustomEvent<{ event?: Event }>).detail?.event
    if (!pointerToggled || cause?.type !== 'click') return
    pointerToggled = false
    e.preventDefault()
    e.stopImmediatePropagation()
  }

  const stop = [
    listen(control, { pointerdown: pointer(onPointerDown), pointermove: pointer(onPointerMove), pointerup: pointer(onPointerUp), pointercancel: pointer(onPointerUp) }),
    listen(control, { checkedchange: onCheckedChange }, { capture: true }),
    listen(control, { keydown: () => (pointerToggled = false) }),
  ]
  return {
    kind: 'switch',
    control,
    update: () => {
      p = read()
      layout()
      view.invalidate()
    },
    wake: view.invalidate,
    dispose: () => {
      stop.forEach((s) => s())
      view.dispose()
    },
  }
}

// CHECKBOX --------------------------------------------------------------------

const boxSizes = { sm: 18, md: 22, lg: 28 }
// A 100-unit glass cap over a recessed box.
const BOX = 100
const C_MARGIN = { x: 40, top: 40, bottom: 120 }
// The cap overhangs the box and bends it at rest too, so the glass always reads as glass.
const CAP = 1.2
const REST_BEND = 0.55

function attachCheckbox(canvas: HTMLCanvasElement, control: Checkable): Control {
  const read = () => {
    const shape = oneOf(canvas.getAttribute('data-checkbox-shape'), ['rounded', 'circle'] as const, 'rounded')
    return {
      box: boxSizes[oneOf(canvas.getAttribute('data-checkbox-size'), ['sm', 'md', 'lg'] as const, 'md')],
      radius: shape === 'circle' ? BOX / 2 : 30,
      color: text(canvas, 'data-checkbox-color'),
      swell: number(canvas, 'data-checkbox-swell', 1.18),
    }
  }
  let p = read()
  const on = () => control.checked === true
  let pressed = false

  // useGlassCap: a glass cap over a recessed box whose mark draws beneath it.
  const sim = { fill: { x: on() ? 1 : 0, v: 0 } as Spring, press: { x: 0, v: 0 } as Spring }
  const sizeOf = () => {
    const unit = p.box / BOX
    return { unit, width: (BOX + C_MARGIN.x * 2) * unit, height: (BOX + C_MARGIN.top + C_MARGIN.bottom) * unit }
  }
  const view = glassCanvas(canvas, () => {
    const { box, radius, swell, color } = p
    const { unit, width, height } = sizeOf()
    return {
      width,
      height,
      unit,
      cursorLight: true,
      step(dt, reduced) {
        const s = sim
        if (reduced) {
          s.fill = { x: on() ? 1 : 0, v: 0 }
          s.press = { x: pressed ? 1 : 0, v: 0 }
          return false
        }
        const a = stepSpring(s.fill, on() ? 1 : 0, 18, 1, dt)
        const b = stepSpring(s.press, pressed ? 1 : 0, PRESS.omega, PRESS.zeta, dt)
        return a || b
      },
      draw(bg, _fg, tokens) {
        const s = sim
        const x = C_MARGIN.x * unit
        const y = C_MARGIN.top * unit
        const r = (radius / BOX) * box
        // Recessed box, accent fill, then the mark — all beneath the glass.
        roundRect(bg, x, y, box, box, r)
        bg.fillStyle = tokens.well
        bg.fill()
        const progress = saturate(s.fill.x)
        if (progress > 0) {
          bg.save()
          bg.globalAlpha = progress
          roundRect(bg, x, y, box, box, r)
          bg.fillStyle = color ?? tokens.accent
          bg.fill()
          drawCheck(bg, progress, x + box / 2, y + box / 2, box)
          bg.restore()
        }
        const scaled = scaleOptics(sliderOptics, (BOX * CAP * swell) / 120)
        const o = { ...scaled, restRefraction: scaled.refraction * REST_BEND, cornerRadius: radius * CAP * swell }
        const lens = pressedLens(s.press.x, { w: BOX * CAP, h: BOX * CAP }, { w: BOX * CAP * swell, h: BOX * CAP * swell }, 0, o)
        lens.radius = radius * (lens.hy / (BOX / 2))
        return { ...lens, x: C_MARGIN.x + BOX / 2, y: C_MARGIN.top + BOX / 2, stretchX: 1, stretchY: 1, shiftX: 0 }
      },
    }
  })

  const layout = () => {
    const { unit, width, height } = sizeOf()
    place(canvas, -C_MARGIN.x * unit, -C_MARGIN.top * unit, width, height)
  }
  layout()

  const press = (to: boolean) => () => {
    if (pressed === to) return
    pressed = to
    view.invalidate()
  }
  const stop = listen(control, { pointerdown: press(true), pointerup: press(false), pointerleave: press(false), pointercancel: press(false) })
  return {
    kind: 'checkbox',
    control,
    update: () => {
      p = read()
      layout()
      view.invalidate()
    },
    wake: view.invalidate,
    dispose: () => {
      stop()
      view.dispose()
    },
  }
}

/** Checkbox's mark: the check stroke draws itself in as the fill arrives. */
function drawCheck(ctx: CanvasRenderingContext2D, progress: number, cx: number, cy: number, b: number) {
  if (progress <= 0.02) return
  const pts = [
    [-0.27, 0.02],
    [-0.08, 0.2],
    [0.29, -0.2],
  ].map(([px, py]) => [cx + px * b, cy + py * b])
  const l1 = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1])
  const l2 = Math.hypot(pts[2][0] - pts[1][0], pts[2][1] - pts[1][1])
  ctx.save()
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = b * 0.13
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.setLineDash([l1 + l2, l1 + l2])
  ctx.lineDashOffset = (l1 + l2) * (1 - progress)
  ctx.beginPath()
  ctx.moveTo(pts[0][0], pts[0][1])
  ctx.lineTo(pts[1][0], pts[1][1])
  ctx.lineTo(pts[2][0], pts[2][1])
  ctx.stroke()
  ctx.restore()
}

// RANGE SLIDER ----------------------------------------------------------------

// The hero slider's design units (params.ts / engine.ts).
const R_TRACK = 32
const LENS = { w: 245, h: 120 }
const REST = { w: 132, h: 68 }
const PRESS_LEAD = 22
/** The smallest `lensScale`: a held lens as tall as the thumb at rest. Above 1 it would leave the canvas. */
const MIN_LENS = REST.h / LENS.h
const R_MARGIN = { x: 80, top: 80, bottom: 220 }
const trackHeights = { sm: 8, md: 12, lg: 18, xl: 26 }

/** How tall the slider's track is, for its size (the area the glass is drawn around). */
const rangeAreaHeight = (size: keyof typeof trackHeights) => REST.h * (trackHeights[size] / R_TRACK) + 8

function attachRange(canvas: HTMLCanvasElement, area: HTMLElement, slider: Slider): Control {
  const read = () => ({
    size: oneOf(canvas.getAttribute('data-range-size'), ['sm', 'md', 'lg', 'xl'] as const, 'md'),
    color: text(canvas, 'data-range-color'),
    restFrost: number(canvas, 'data-range-rest-frost', 1),
    lensScale: number(canvas, 'data-range-lens-scale', 1),
    refraction: number(canvas, 'data-range-refraction', 37),
    dispersion: number(canvas, 'data-range-dispersion', 0.12),
    rimIntensity: number(canvas, 'data-range-rim-intensity', 0.55),
    magnification: number(canvas, 'data-range-magnification', 0),
    motionStretch: number(canvas, 'data-range-motion-stretch', 3),
    motionSmoothing: number(canvas, 'data-range-motion-smoothing', 30),
    pressSpeed: number(canvas, 'data-range-press-speed', PRESS.omega),
    pressBounce: number(canvas, 'data-range-press-bounce', 1 - PRESS.zeta),
  })
  let p = read()
  let areaW = area.offsetWidth
  const bounds = () => ({ min: number(slider, 'min', 0), max: number(slider, 'max', 100), step: number(slider, 'step', 1) })
  const current = () => {
    const v = slider.value
    return Number(Array.isArray(v) ? v[0] : v)
  }
  const fractionOf = () => {
    const { min, max } = bounds()
    return max > min ? saturate((current() - min) / (max - min)) : 0
  }
  const unitOf = () => trackHeights[p.size] / R_TRACK
  const lengthOf = () => Math.max(areaW / unitOf(), 1)
  const look = () => {
    const scale = Math.min(1, Math.max(MIN_LENS, p.lensScale)) || 1
    const full = { ...sliderOptics, refraction: p.refraction, dispersion: p.dispersion, rimIntensity: p.rimIntensity, magnification: p.magnification }
    // At 1 nothing is scaled: the lens and its optics are the ones the slider has always had.
    const optics = scale === 1 ? full : scaleOptics(full, scale)
    const held = scale === 1 ? LENS : { w: LENS.w * scale, h: LENS.h * scale }
    return { scale, optics, held }
  }

  const sim = { value: { x: fractionOf(), v: 0 } as Spring, press: { x: 0, v: 0 } as Spring, stretch: 0, pressed: false }
  // One pointer at a time (a second finger changes nothing). `before`: the value the press found, put back if the browser takes the touch for a scroll before it has moved the thumb.
  let drag: { id: number; startX: number; startFraction: number; before: number; moved: boolean } | null = null

  const glassCenter = () => {
    const s = sim
    const { scale, optics, held } = look()
    const length = lengthOf()
    const lens = pressedLens(s.press.x, REST, held, p.restFrost, optics)
    const pc = saturate(s.press.x)
    const inset = lens.hx * (1 - 0.44 * pc)
    return { lens, x: Math.min(length - inset, Math.max(inset, s.value.x * length - PRESS_LEAD * scale * pc)) }
  }

  const view = glassCanvas(canvas, () => {
    const unit = unitOf()
    const length = lengthOf()
    const fraction = fractionOf()
    return {
      width: areaW + R_MARGIN.x * 2 * unit,
      height: (R_MARGIN.top + R_MARGIN.bottom) * unit,
      unit,
      cursorLight: true,
      step(dt, reduced) {
        const s = sim
        const pressTarget = s.pressed ? 1 : 0
        if (reduced) {
          s.value = { x: fraction, v: 0 }
          s.press = { x: pressTarget, v: 0 }
          s.stretch = 0
          return false
        }
        const moving = stepSpring(s.value, fraction, Math.max(p.motionSmoothing, 0.01), 1, dt)
        // Velocity-driven squash & stretch
        const speed = s.value.v * length
        const stretch = Math.max(-0.04, Math.min(0.04, speed * 3e-5 * p.motionStretch))
        s.stretch += (stretch - s.stretch) * Math.min(1, dt * 18)
        const zeta = Math.min(1, Math.max(0.05, 1 - p.pressBounce))
        const pressing = stepSpring(s.press, pressTarget, Math.max(p.pressSpeed, 0.01), zeta, dt)
        return moving || pressing || Math.abs(s.stretch) > 1e-4
      },
      draw(bg, _fg, tokens) {
        const s = sim
        drawTrack(bg, {
          x: R_MARGIN.x * unit,
          y: R_MARGIN.top * unit,
          length: areaW,
          height: R_TRACK * unit,
          fillEnd: (R_MARGIN.x + s.value.x * length) * unit,
          track: tokens.track,
          accent: p.color ?? tokens.accent,
        })
        const { lens, x } = glassCenter()
        return {
          ...lens,
          x: R_MARGIN.x + x,
          y: R_MARGIN.top,
          stretchX: 1 + Math.abs(s.stretch),
          stretchY: 1 - Math.abs(s.stretch) * 0.45,
          shiftX: s.stretch * -60,
          // The resting thumb is a white pill in both themes; it turns to glass only while held.
          frostCenter: '#ffffff',
          frostEdge: '#e9ebef',
        }
      },
    }
  })

  const layout = () => {
    const unit = unitOf()
    const areaH = rangeAreaHeight(p.size)
    place(canvas, -R_MARGIN.x * unit, areaH / 2 - R_MARGIN.top * unit, areaW + R_MARGIN.x * 2 * unit, (R_MARGIN.top + R_MARGIN.bottom) * unit)
  }
  layout()
  // useElementSize: the track's width, as it changes.
  const ro = new ResizeObserver(() => {
    if (area.offsetWidth === areaW) return
    areaW = area.offsetWidth
    layout()
    view.invalidate()
  })
  ro.observe(area)

  const setValue = (v: number, e: Event) => {
    const { min, max, step } = bounds()
    slider.api?.setValue(Math.min(max, Math.max(min, Math.round(v / step) * step)), { reason: 'drag', event: e })
  }
  const setFraction = (f: number, e: Event) => {
    const { min, max } = bounds()
    setValue(min + saturate(f) * (max - min), e)
  }
  const localX = (e: PointerEvent) => e.clientX - area.getBoundingClientRect().left

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 || drag || disabledOf(slider)) return
    area.setPointerCapture(e.pointerId)
    sim.pressed = true
    const x = localX(e)
    const { lens, x: gx } = glassCenter()
    let start = fractionOf()
    // Clicked the track rather than the glass: jump there, then drag relative to it.
    if (Math.abs(x / unitOf() - gx) > lens.hx + 8) {
      start = x / areaW
      setFraction(start, e)
    }
    drag = { id: e.pointerId, startX: x, startFraction: start, before: current(), moved: false }
    e.preventDefault()
    view.invalidate()
  }
  const onPointerMove = (e: PointerEvent) => {
    const d = drag
    if (!d || e.pointerId !== d.id) return
    const dx = localX(e) - d.startX
    if (Math.abs(dx) > 3) d.moved = true
    setFraction(d.startFraction + dx / areaW, e)
  }
  const onPointerUp = (e: PointerEvent) => {
    const d = drag
    if (d && e.pointerId !== d.id) return
    // A touch the page took for a scroll leaves the value as it found it.
    if (d && e.type === 'pointercancel' && !d.moved) setValue(d.before, e)
    drag = null
    sim.pressed = false
    view.invalidate()
  }
  // The value moves however it changes (keys, a screen reader, your code): the glass follows.
  const onValueChange = () => queueMicrotask(view.invalidate)

  const stop = [
    listen(area, { pointerdown: pointer(onPointerDown), pointermove: pointer(onPointerMove), pointerup: pointer(onPointerUp), pointercancel: pointer(onPointerUp) }),
    listen(slider, { valuechange: onValueChange }),
  ]
  return {
    kind: 'range',
    control: slider,
    update: () => {
      p = read()
      layout()
      view.invalidate()
    },
    wake: view.invalidate,
    dispose: () => {
      stop.forEach((s) => s())
      ro.disconnect()
      view.dispose()
    },
  }
}

// BRIDGE ----------------------------------------------------------------------

const kindOf = (c: Element) => (c.matches(SWITCH) ? 'switch' : c.matches(CHECKBOX) ? 'checkbox' : c.matches(RANGE) ? 'range' : null)

/** The element whose state the canvas shows, as the component rendered it around the canvas. */
function controlOf(c: HTMLCanvasElement, kind: Control['kind']): HTMLElement | null {
  const parent = c.parentElement
  if (!parent) return null
  if (kind === 'switch') return parent.localName === 'ui-switch' ? parent : null
  if (kind === 'checkbox') return parent.localName === 'ui-checkbox' ? parent : null
  return parent.closest('ui-slider')
}

function attach(c: HTMLCanvasElement, kind: Control['kind'], control: HTMLElement) {
  const a =
    kind === 'switch'
      ? attachSwitch(c, control as Checkable)
      : kind === 'checkbox'
        ? attachCheckbox(c, control as Checkable)
        : attachRange(c, c.parentElement as HTMLElement, control as Slider)
  attached.set(c, a)
}

function detach(c: HTMLCanvasElement) {
  const a = attached.get(c)
  if (!a) return
  attached.delete(c)
  a.dispose()
}

/** Brings one control's canvas up to date with where it is and what it says. */
export function syncControl(c: HTMLCanvasElement) {
  const a = attached.get(c)
  const kind = c.isConnected ? kindOf(c) : null
  const control = kind ? controlOf(c, kind) : null
  if (!kind || !control) return detach(c)
  if (!a) return attach(c, kind, control)
  if (a.kind !== kind || a.control !== control) {
    detach(c)
    return attach(c, kind, control)
  }
  a.update()
}

/** A UI SDK element whose state changed (`data-checked`, a slider's `value`): its glass is woken. */
export function wakeControl(el: Element) {
  if (!(el.localName === 'ui-switch' || el.localName === 'ui-checkbox' || el.localName === 'ui-slider')) return
  for (const a of attached.values()) if (a.control === el) a.wake()
}

export function controlsIn(node: Node, into: Set<HTMLCanvasElement>) {
  if (!(node instanceof Element)) return
  if (node instanceof HTMLCanvasElement && kindOf(node)) into.add(node)
  for (const c of node.querySelectorAll<HTMLCanvasElement>(ALL)) into.add(c)
}
