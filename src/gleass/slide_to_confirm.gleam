//// A slide-to-confirm track whose thumb is a liquid glass lens
//// (GlassSlideToConfirm). Drag the thumb to the end to run one deliberate
//// action; let go early and it springs back.
////
//// ```text
//// idle      ( › )  Slide to send $240       the thumb rests as frosted white glass; a band of
////                                           light keeps crossing the dim label (`shimmer`)
//// drag      ███═( › )  to send $240         clear glass: it bends the fill and the label it
////                                           passes and stretches with its speed; the fill
////                                           trails it and the track swells around it
//// pending              Sending ((◌))        the track draws in to a ring around the thumb; the
////                                           chevron gives way to a spinner
//// success                 Sent  ( ✓ )       the glass takes the fill's colour and the chevron
////                                           bends into a check
//// ```
////
//// The action is yours: the slide sends `on_confirm` as the thumb reaches the
//// end; your update sets `Pending` and runs it, then `Success`, or `Idle` with
//// `failed` when it fails (the thumb springs back and `error_label` takes the
//// instruction's place until the next slide). It stays confirmed until you set
//// `Idle` again: then the track opens first and the thumb flies home after it.
////
//// ```gleam
//// slide_to_confirm.new("Slide to send $240")
//// |> slide_to_confirm.state(model.send)
//// |> slide_to_confirm.pending_label("Sending")
//// |> slide_to_confirm.success_label("Sent")
//// |> slide_to_confirm.on_confirm(UserConfirmedSend)
//// |> slide_to_confirm.view([])
//// ```
////
//// Keyboard: arrow keys move the thumb in tenths, End confirms, Home returns,
//// and holding Space or Enter glides it to the end. Without WebGL2 or with
//// reduced motion the thumb is a plain white disc that follows the finger.

import gleam/dynamic/decode
import gleam/float
import gleam/int
import gleam/list
import gleam/option.{type Option, None, Some}
import gleam/string
import gleass/glass
import lustre/attribute.{type Attribute, attribute}
import lustre/element.{type Element}
import lustre/element/html
import lustre/element/svg
import lustre/event

pub type State {
  Idle
  Pending
  Success
}

pub type Size {
  /// A 40 px track.
  Sm
  /// A 48 px track (default).
  Md
  /// A 56 px track.
  Lg
  /// A 96 px track.
  Xl
}

pub opaque type SlideToConfirm(msg) {
  SlideToConfirm(
    label: String,
    state: State,
    failed: Bool,
    on_confirm: Option(msg),
    pending_label: Option(String),
    success_label: Option(String),
    error_label: Option(String),
    threshold: Float,
    hint: Bool,
    shimmer: Bool,
    icon: Option(Element(msg)),
    size: Size,
    fill_class: String,
    fill: Bool,
    mirror: Bool,
    disabled: Bool,
    class: String,
  )
}

/// A slide whose instruction, written in the track and used as its accessible
/// name, is `label`: "Slide to send $240".
pub fn new(label: String) -> SlideToConfirm(msg) {
  SlideToConfirm(
    label:,
    state: Idle,
    failed: False,
    on_confirm: None,
    pending_label: None,
    success_label: None,
    error_label: None,
    threshold: 0.9,
    hint: True,
    shimmer: True,
    icon: None,
    size: Md,
    fill_class: "bg-[#3291FF] text-white",
    fill: True,
    mirror: False,
    disabled: False,
    class: "",
  )
}

/// Where the action is, from your model.
pub fn state(slide: SlideToConfirm(msg), state: State) -> SlideToConfirm(msg) {
  SlideToConfirm(..slide, state:)
}

/// The last action failed: `error_label` replaces the instruction until the
/// next slide.
pub fn failed(slide: SlideToConfirm(msg), failed: Bool) -> SlideToConfirm(msg) {
  SlideToConfirm(..slide, failed:)
}

/// The message sent as the thumb reaches the end. Set `Pending` on it.
pub fn on_confirm(slide: SlideToConfirm(msg), msg: msg) -> SlideToConfirm(msg) {
  SlideToConfirm(..slide, on_confirm: Some(msg))
}

/// Written beside the spinner while the action runs.
pub fn pending_label(
  slide: SlideToConfirm(msg),
  label: String,
) -> SlideToConfirm(msg) {
  SlideToConfirm(..slide, pending_label: Some(label))
}

/// Written beside the check once it succeeds.
pub fn success_label(
  slide: SlideToConfirm(msg),
  label: String,
) -> SlideToConfirm(msg) {
  SlideToConfirm(..slide, success_label: Some(label))
}

/// Replaces the instruction after a failure, until the next slide.
pub fn error_label(
  slide: SlideToConfirm(msg),
  label: String,
) -> SlideToConfirm(msg) {
  SlideToConfirm(..slide, error_label: Some(label))
}

/// Share of the track the thumb must pass before letting go confirms
/// (default 0.9). The end itself confirms without letting go, and so does a
/// flick past halfway.
pub fn threshold(
  slide: SlideToConfirm(msg),
  threshold: Float,
) -> SlideToConfirm(msg) {
  SlideToConfirm(..slide, threshold:)
}

/// Nudge the thumb every few seconds until it has been touched, to show that
/// it moves (default `True`).
pub fn hint(slide: SlideToConfirm(msg), hint: Bool) -> SlideToConfirm(msg) {
  SlideToConfirm(..slide, hint:)
}

/// The label is dim and a band of light crosses it again and again, at rest
/// and under the glass (default `True`). `False` leaves the label plain.
pub fn shimmer(
  slide: SlideToConfirm(msg),
  shimmer: Bool,
) -> SlideToConfirm(msg) {
  SlideToConfirm(..slide, shimmer:)
}

/// The thumb's idle icon. Default: a chevron, which bends into the check; an
/// icon of yours swaps with it instead.
pub fn icon(
  slide: SlideToConfirm(msg),
  icon: Element(msg),
) -> SlideToConfirm(msg) {
  SlideToConfirm(..slide, icon: Some(icon))
}

pub fn size(slide: SlideToConfirm(msg), size: Size) -> SlideToConfirm(msg) {
  SlideToConfirm(..slide, size:)
}

/// Classes of the fill the thumb pulls behind it: its `bg-*` and the `text-*`
/// written on it (default the kit's blue, white text).
pub fn fill_class(
  slide: SlideToConfirm(msg),
  class: String,
) -> SlideToConfirm(msg) {
  SlideToConfirm(..slide, fill_class: class)
}

/// `False` leaves the track bare: the thumb pulls no fill behind it, and
/// `fill_class` colours the success alone.
pub fn fill(slide: SlideToConfirm(msg), fill: Bool) -> SlideToConfirm(msg) {
  SlideToConfirm(..slide, fill:)
}

/// The held thumb's rim mirrors the page around the track: a colourful
/// neighbour lights the rim that faces it, and the icon glows.
pub fn mirror(slide: SlideToConfirm(msg), mirror: Bool) -> SlideToConfirm(msg) {
  SlideToConfirm(..slide, mirror:)
}

pub fn disabled(
  slide: SlideToConfirm(msg),
  disabled: Bool,
) -> SlideToConfirm(msg) {
  SlideToConfirm(..slide, disabled:)
}

/// Classes of your own on the track (its width: the whole line by default).
/// Each call adds to the classes already given.
pub fn class(slide: SlideToConfirm(msg), class: String) -> SlideToConfirm(msg) {
  SlideToConfirm(..slide, class: string.trim(slide.class <> " " <> class))
}

/// The slide. Your attributes go on its root, the `role="slider"`.
pub fn view(
  slide: SlideToConfirm(msg),
  attributes: List(Attribute(msg)),
) -> Element(msg) {
  let s = sizes(slide.size)
  let text = case slide.failed {
    True -> option.unwrap(slide.error_label, slide.label)
    False -> slide.label
  }
  // Only the instruction shimmers: not an error, nor the label of a disabled slide.
  let shimmers = slide.shimmer && !slide.failed && !slide.disabled
  let status_text = case slide.state {
    Pending -> option.unwrap(slide.pending_label, "")
    Success -> option.unwrap(slide.success_label, "")
    Idle -> ""
  }
  let flag = fn(on: Bool, name: String) {
    case on {
      True -> [attribute(name, "")]
      False -> []
    }
  }
  html.div(
    list.flatten([
      [
        attribute.role("slider"),
        attribute("tabindex", case slide.disabled {
          True -> "-1"
          False -> "0"
        }),
        attribute.aria_label(slide.label),
        attribute("aria-valuemin", "0"),
        attribute("aria-valuemax", "100"),
        attribute("aria-busy", bool(slide.state == Pending)),
        glass.host(),
        attribute("data-glass-slide-root", ""),
        attribute("data-state", case slide.state {
          Idle -> "idle"
          Pending -> "pending"
          Success -> "success"
        }),
        attribute("data-threshold", float.to_string(slide.threshold)),
        attribute.class(string.trim(
          "relative isolate block w-full cursor-grab touch-pan-y [-webkit-tap-highlight-color:transparent] rounded-full font-medium whitespace-nowrap text-neutral-600 outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 aria-disabled:cursor-default data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 dark:text-neutral-300 "
          <> s.host
          <> " "
          <> slide.class,
        )),
      ],
      case status_text {
        "" -> []
        text -> [attribute("aria-valuetext", text)]
      },
      case slide.disabled || slide.state != Idle {
        True -> [attribute("aria-disabled", "true")]
        False -> []
      },
      flag(slide.disabled, "data-disabled"),
      flag(shimmers, "data-shimmers"),
      flag(slide.mirror, "data-mirror"),
      case slide.hint {
        True -> []
        False -> [attribute("data-hint", "false")]
      },
      case slide.fill {
        True -> []
        False -> [attribute("data-fill", "false")]
      },
      option.values([
        option.map(slide.pending_label, attribute("data-pending-label", _)),
        option.map(slide.success_label, attribute("data-success-label", _)),
      ]),
      case slide.on_confirm {
        Some(msg) -> [event.on("confirm", decode.success(msg))]
        None -> []
      },
      attributes,
    ]),
    [
      html.canvas([attribute.aria_hidden(True)]),
      // The track. Once confirmed its left edge retreats into the thumb,
      // carrying the status text.
      html.span(
        [
          attribute.aria_hidden(True),
          part("track"),
          attribute.class("absolute inset-y-0 right-0 left-0"),
        ],
        [
          html.span(
            [
              part("bed"),
              attribute.class(
                "absolute inset-x-0 -inset-y-2 rounded-full bg-black/[0.06] dark:bg-white/[0.1]",
              ),
            ],
            [],
          ),
          // The success disc is rounded, not clipped: a clip-path leaves a
          // dark seam on its edge.
          html.span(
            [
              part("done"),
              attribute.class(
                "absolute inset-0 rounded-full opacity-0 " <> slide.fill_class,
              ),
            ],
            [],
          ),
          // Its text is written as the state changes, and stays while the
          // track opens again.
          html.span(
            [
              part("status"),
              attribute.class(
                "absolute top-0 right-full flex h-full items-center pr-3 text-neutral-900 opacity-0 dark:text-white",
              ),
            ],
            [],
          ),
        ],
      ),
      html.span(
        [
          attribute.aria_hidden(True),
          part("label"),
          attribute.class(
            centered
            <> " inset-y-0 right-0 "
            <> s.label
            <> case slide.failed {
              True -> " text-red-600 dark:text-red-400"
              False -> ""
            },
          ),
        ],
        case shimmers {
          // The label dim, and over it the same label lit, under a mask shaped
          // like the band of light. Both wait a band's way off to the left
          // until the shimmer runs.
          True -> [
            html.span([attribute.class("relative")], [
              html.span(
                [
                  attribute.class(
                    "motion-safe:text-neutral-400 dark:motion-safe:text-neutral-500",
                  ),
                ],
                [html.text(text)],
              ),
              html.span(
                [
                  part("band"),
                  attribute.class(
                    "absolute inset-0 [transform:translateX(-75%)] text-black motion-reduce:hidden dark:text-white",
                  ),
                  attribute.styles(band(text)),
                ],
                [
                  html.span(
                    [
                      attribute.class(
                        "absolute inset-0 [transform:translateX(75%)]",
                      ),
                    ],
                    [html.text(text)],
                  ),
                ],
              ),
            ]),
          ]
          False -> [html.text(text)]
        },
      ),
      // The fill the thumb pulls behind it, with its own copy of the label.
      html.span(
        [
          attribute.aria_hidden(True),
          part("fill"),
          attribute.class(
            "absolute -top-1 left-1 overflow-hidden rounded-full "
            <> s.fill
            <> " "
            <> slide.fill_class,
          ),
        ],
        [
          html.span(
            [part("copy"), attribute.class(centered <> " top-1 " <> s.copy)],
            [html.text(text)],
          ),
        ],
      ),
      // The thumb: frosted white glass with a dark icon, drawn by the glass
      // engine (the flat disc is only its fallback). It clears while it
      // moves, the icon on top in the fill's text colour.
      html.span(
        [
          attribute.aria_hidden(True),
          part("thumb"),
          attribute.class(
            "absolute top-1 left-1 z-40 flex items-center justify-center text-neutral-900 transition-colors duration-150 "
            <> case slide.fill {
              True ->
                "[[data-glass-traveling]_&]:text-[color:var(--glass-slide-ink)]"
              False -> "dark:[[data-glass-traveling]_&]:text-white"
            }
            <> " [&_svg]:shrink-0 "
            <> s.thumb,
          ),
        ],
        [
          html.span(
            [
              part("disc"),
              attribute.class(
                "absolute inset-0 rounded-full bg-white shadow-[0_1px_2px_rgb(0_0_0/0.14),0_3px_8px_rgb(0_0_0/0.12)] [[data-glass-moving]_&]:opacity-0",
              ),
            ],
            [],
          ),
          html.span(
            [
              part("mark"),
              attribute.class(case slide.mirror {
                True -> "relative flex " <> mark_glow
                False -> "relative flex"
              }),
            ],
            [
              html.span([part("glyph"), attribute.class("flex")], [
                case slide.icon {
                  Some(icon) -> icon
                  None ->
                    stroke("2.25", [
                      svg.path([part("ink"), attribute("d", chevron)]),
                    ])
                },
              ]),
            ],
          ),
          html.span([part("spinner"), attribute.class(stacked)], [spinner()]),
          html.span(
            [
              part("check"),
              attribute.class(stacked <> " text-[color:var(--glass-slide-ink)]"),
            ],
            [
              stroke(
                case slide.icon {
                  Some(_) -> "2.5"
                  None -> "2.25"
                },
                [svg.path([attribute("d", check)])],
              ),
            ],
          ),
        ],
      ),
      html.span([attribute.role("status"), attribute.class("sr-only")], [
        html.text(case status_text, slide.failed {
          "", True -> option.unwrap(slide.error_label, "")
          text, _ -> text
        }),
      ]),
    ],
  )
}

type Sizes {
  Sizes(host: String, thumb: String, fill: String, label: String, copy: String)
}

// Track height, thumb (inset 4 px), the fill's box (8 px taller on both sides
// than the thumb), and the boxes that keep both copies of the label aligned.
fn sizes(size: Size) -> Sizes {
  case size {
    Sm ->
      Sizes(
        host: "h-10 text-[13px] [&_svg]:size-4",
        thumb: "size-8",
        fill: "h-12 w-8",
        label: "left-10",
        copy: "left-9 h-10",
      )
    Md ->
      Sizes(
        host: "h-12 text-sm [&_svg]:size-[18px]",
        thumb: "size-10",
        fill: "h-14 w-10",
        label: "left-12",
        copy: "left-11 h-12",
      )
    Lg ->
      Sizes(
        host: "h-14 text-[15px] [&_svg]:size-5",
        thumb: "size-12",
        fill: "h-16 w-12",
        label: "left-14",
        copy: "left-[52px] h-14",
      )
    Xl ->
      Sizes(
        host: "h-24 text-[20px] [&_svg]:size-8",
        thumb: "size-[88px]",
        fill: "h-[104px] w-[88px]",
        label: "left-24",
        copy: "left-[92px] h-24",
      )
  }
}

const centered = "absolute flex items-center justify-center overflow-hidden px-2"

const stacked = "absolute inset-0 flex items-center justify-center opacity-0"

/// With `mirror`, the thumb's mark glows while the glass is clear: a faint
/// white light, just around itself.
const mark_glow =
  "transition-[filter] duration-200 [[data-glass-traveling]_&]:[filter:drop-shadow(0_0_5px_rgb(255_255_255/0.35))]"

// The thumb's mark is one stroke of three points: a chevron, bent by the glass
// into the check on a success.
const chevron = "M9.5 5.5L16 12L9.5 18.5"

const check = "M4.5 12.75L10.5 18.75L19.5 5.25"

// The label's shimmer: a band of light reaching 2 px per letter to either side
// of its middle.
fn band(text: String) -> List(#(String, String)) {
  let wide = 2 * 2 * string.length(text)
  let mask =
    "linear-gradient(90deg,#0000,#000,#0000) center / "
    <> int.to_string(wide)
    <> "px 100% no-repeat"
  [#("mask", mask), #("-webkit-mask", mask)]
}

fn part(name: String) -> Attribute(msg) {
  attribute("data-glass-slide", name)
}

fn bool(value: Bool) -> String {
  case value {
    True -> "true"
    False -> "false"
  }
}

fn stroke(width: String, children: List(Element(msg))) -> Element(msg) {
  svg.svg(
    [
      attribute("viewBox", "0 0 24 24"),
      attribute("fill", "none"),
      attribute("stroke", "currentColor"),
      attribute("stroke-linecap", "round"),
      attribute("stroke-linejoin", "round"),
      attribute("stroke-width", width),
    ],
    children,
  )
}

fn spinner() -> Element(msg) {
  svg.svg(
    [
      attribute("viewBox", "0 0 24 24"),
      attribute("fill", "none"),
      attribute("stroke", "currentColor"),
      attribute("stroke-linecap", "round"),
      attribute("stroke-linejoin", "round"),
      attribute("stroke-width", "2.5"),
      attribute("data-glass-spin", ""),
    ],
    [svg.path([attribute("d", "M21 12a9 9 0 1 1-6.22-8.56")])],
  )
}
