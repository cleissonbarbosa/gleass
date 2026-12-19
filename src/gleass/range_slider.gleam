//// A slider whose thumb is a lens of liquid glass (RangeSlider in the
//// original kit's controls). At rest the thumb is a white pill; held, it
//// clears into a lens that bends the track and the fill under it, and it
//// stretches with its speed.
////
//// ```gleam
//// range_slider.new("Volume")
//// |> range_slider.value(model.volume)
//// |> range_slider.on_change(UserSetVolume)
//// |> range_slider.view([])
//// ```
////
//// UI SDK's `ui-slider` owns the behaviour: the keys (arrows, Page Up and
//// Down, Home, End), the label, screen readers' gestures, the value a form
//// reads. The drag is the glass's own. The value beside the label rolls to
//// its new one on drums, the way it went (`gleass/counter`). Without WebGL2
//// or in forced colours, CSS draws the track and thumb.

import gleam/dynamic/decode
import gleam/float
import gleam/int
import gleam/list
import gleam/option.{type Option, None, Some}
import gleam/string
import gleass/counter
import gleass/glass.{type Theme}
import gleass/internal/control
import lustre/attribute.{type Attribute, attribute}
import lustre/element.{type Element}
import lustre/element/html

pub type Size {
  /// An 8 px track.
  Sm
  /// A 12 px track (default).
  Md
  /// An 18 px track.
  Lg
  /// A 26 px track.
  Xl
}

pub opaque type RangeSlider(msg) {
  RangeSlider(
    label: String,
    aria_label: Option(String),
    value: Option(Float),
    default_value: Option(Float),
    on_change: Option(fn(Float) -> msg),
    min: Float,
    max: Float,
    step: Float,
    name: Option(String),
    theme: Option(Theme),
    color: Option(String),
    size: Size,
    start_icon: Option(Element(msg)),
    end_icon: Option(Element(msg)),
    show_value: Bool,
    optics: List(#(String, Float)),
    class: String,
  )
}

/// A slider from 0 to 100 in steps of 1, named by `label`, written over it.
/// For a slider without a visible label, use `new("") |> aria_label("Volume")`.
pub fn new(label: String) -> RangeSlider(msg) {
  RangeSlider(
    label:,
    aria_label: None,
    value: None,
    default_value: None,
    on_change: None,
    min: 0.0,
    max: 100.0,
    step: 1.0,
    name: None,
    theme: None,
    color: None,
    size: Md,
    start_icon: None,
    end_icon: None,
    show_value: True,
    optics: [],
    class: "",
  )
}

/// Names the focusable range input when there is no visible label. An
/// `aria-label` passed to `view` names only the surrounding `ui-slider`.
pub fn aria_label(slider: RangeSlider(msg), label: String) -> RangeSlider(msg) {
  RangeSlider(..slider, aria_label: Some(label))
}

/// The value, from your model: keep it in step with `on_change`.
pub fn value(slider: RangeSlider(msg), value: Float) -> RangeSlider(msg) {
  RangeSlider(..slider, value: Some(value))
}

/// The value it starts at, when you don't set `value`. A form reset returns to
/// it.
pub fn default_value(
  slider: RangeSlider(msg),
  value: Float,
) -> RangeSlider(msg) {
  RangeSlider(..slider, default_value: Some(value))
}

/// The message sent on every step of a drag, a key or a screen reader's
/// gesture.
pub fn on_change(
  slider: RangeSlider(msg),
  on_change: fn(Float) -> msg,
) -> RangeSlider(msg) {
  RangeSlider(..slider, on_change: Some(on_change))
}

/// The lowest value (default 0). Reversed bounds are swapped at render time.
pub fn min(slider: RangeSlider(msg), min: Float) -> RangeSlider(msg) {
  RangeSlider(..slider, min:)
}

/// The highest value (default 100). Reversed bounds are swapped at render time.
pub fn max(slider: RangeSlider(msg), max: Float) -> RangeSlider(msg) {
  RangeSlider(..slider, max:)
}

/// How far one step moves (default 1). Page Up and Page Down move a tenth of
/// the way. A zero or negative step falls back to 1.
pub fn step(slider: RangeSlider(msg), step: Float) -> RangeSlider(msg) {
  RangeSlider(..slider, step: case step >. 0.0 {
    True -> step
    False -> 1.0
  })
}

/// Submits the value with the form around it under this name.
pub fn name(slider: RangeSlider(msg), name: String) -> RangeSlider(msg) {
  RangeSlider(..slider, name: Some(name))
}

/// Light or dark whatever the page is.
pub fn theme(slider: RangeSlider(msg), theme: Theme) -> RangeSlider(msg) {
  RangeSlider(..slider, theme: Some(theme))
}

/// The filled part of the track: a hex, `rgb()` or named colour, not a CSS
/// variable. The default is the kit's blue. The canvas ignores malformed
/// colours and keeps its previous fill, so validate user input first.
pub fn color(slider: RangeSlider(msg), color: String) -> RangeSlider(msg) {
  RangeSlider(..slider, color: Some(color))
}

pub fn size(slider: RangeSlider(msg), size: Size) -> RangeSlider(msg) {
  RangeSlider(..slider, size:)
}

/// An icon before the track (a quiet speaker), sized to it.
pub fn start_icon(
  slider: RangeSlider(msg),
  icon: Element(msg),
) -> RangeSlider(msg) {
  RangeSlider(..slider, start_icon: Some(icon))
}

/// An icon after the track (a loud speaker), sized to it.
pub fn end_icon(
  slider: RangeSlider(msg),
  icon: Element(msg),
) -> RangeSlider(msg) {
  RangeSlider(..slider, end_icon: Some(icon))
}

/// Whether the value is written beside the label (default `True`). Its
/// digits roll to the new value on drums, up for a larger value and down for
/// a smaller one, and keep turning while the thumb is dragged.
pub fn show_value(slider: RangeSlider(msg), show: Bool) -> RangeSlider(msg) {
  RangeSlider(..slider, show_value: show)
}

/// At rest: 1 (default) is a flat white pill, 0 is clear glass. Held, it is
/// always clear glass.
pub fn rest_frost(slider: RangeSlider(msg), frost: Float) -> RangeSlider(msg) {
  tune(slider, "rest-frost", frost)
}

/// The held lens's size: 1 (default) is the full lens, down to 0.57, where it
/// is no taller than the thumb at rest. Its optics shrink with it.
pub fn lens_scale(slider: RangeSlider(msg), scale: Float) -> RangeSlider(msg) {
  tune(slider, "lens-scale", scale)
}

/// How much the held lens bends what is under it (default 37).
pub fn refraction(
  slider: RangeSlider(msg),
  refraction: Float,
) -> RangeSlider(msg) {
  tune(slider, "refraction", refraction)
}

/// How far its colours split at the rim (default 0.12).
pub fn dispersion(
  slider: RangeSlider(msg),
  dispersion: Float,
) -> RangeSlider(msg) {
  tune(slider, "dispersion", dispersion)
}

/// How bright its rim is (default 0.55).
pub fn rim_intensity(slider: RangeSlider(msg), rim: Float) -> RangeSlider(msg) {
  tune(slider, "rim-intensity", rim)
}

/// How much it magnifies (default 0).
pub fn magnification(
  slider: RangeSlider(msg),
  magnification: Float,
) -> RangeSlider(msg) {
  tune(slider, "magnification", magnification)
}

/// How much it stretches with its speed (default 3).
pub fn motion_stretch(
  slider: RangeSlider(msg),
  stretch: Float,
) -> RangeSlider(msg) {
  tune(slider, "motion-stretch", stretch)
}

/// How quickly it follows the value (default 30).
pub fn motion_smoothing(
  slider: RangeSlider(msg),
  smoothing: Float,
) -> RangeSlider(msg) {
  tune(slider, "motion-smoothing", smoothing)
}

/// How quickly it swells into the lens when pressed (default 16).
pub fn press_speed(slider: RangeSlider(msg), speed: Float) -> RangeSlider(msg) {
  tune(slider, "press-speed", speed)
}

/// How much it bounces as it swells, 0–1 (default 0.4).
pub fn press_bounce(
  slider: RangeSlider(msg),
  bounce: Float,
) -> RangeSlider(msg) {
  tune(slider, "press-bounce", bounce)
}

/// Classes of your own on the field around it (its width: `max-w-md` by
/// default).
/// Each call adds to the classes already given.
pub fn class(slider: RangeSlider(msg), class: String) -> RangeSlider(msg) {
  RangeSlider(..slider, class: string.trim(slider.class <> " " <> class))
}

fn tune(
  slider: RangeSlider(msg),
  name: String,
  value: Float,
) -> RangeSlider(msg) {
  RangeSlider(..slider, optics: list.key_set(slider.optics, name, value))
}

/// The slider in a field, with its label and value over it. Your attributes go
/// on the `ui-slider`.
pub fn view(
  slider: RangeSlider(msg),
  attributes: List(Attribute(msg)),
) -> Element(msg) {
  let slider = case slider.min >. slider.max {
    True -> RangeSlider(..slider, min: slider.max, max: slider.min)
    False -> slider
  }
  let header = case slider.label, slider.show_value {
    "", False -> []
    label, show -> [
      html.div(
        [
          attribute.class(
            "flex items-center justify-between px-1 text-[13px] font-medium",
          ),
        ],
        [
          case label {
            "" -> element.none()
            _ ->
              element.element(
                "ui-field-label",
                [attribute.class("text-neutral-900 dark:text-white")],
                [html.text(label)],
              )
          },
          ..case show {
            // UI SDK writes the value, for screen readers; the drums show it.
            True -> [
              html.span([attribute.class("ml-auto text-neutral-500")], [
                counter.slider_reel(),
                element.element(
                  "ui-slider-value",
                  [attribute.class("sr-only")],
                  [],
                ),
              ]),
            ]
            False -> []
          }
        ],
      ),
    ]
  }
  let icon = fn(icon: Option(Element(msg))) {
    case icon {
      Some(icon) -> [
        html.span(
          [attribute.class("relative z-10 flex " <> icon_size(slider.size))],
          [icon],
        ),
      ]
      None -> []
    }
  }
  let track =
    element.element(
      "ui-slider-track",
      [
        attribute.class(
          "relative flex-1 cursor-grab touch-pan-y [-webkit-tap-highlight-color:transparent] rounded-full select-none active:cursor-grabbing has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-[#3291FF] "
          <> area_height(slider.size),
        ),
      ],
      [
        html.canvas(
          list.flatten([
            [
              glass.marker("data-glass-range"),
              attribute.aria_hidden(True),
              attribute("data-range-size", size_name(slider.size)),
            ],
            option.values([
              option.map(slider.color, attribute("data-range-color", _)),
            ]),
            list.map(slider.optics, fn(entry) {
              attribute("data-range-" <> entry.0, float.to_string(entry.1))
            }),
          ]),
        ),
        // The thumb carries the input that takes focus; the canvas draws the glass.
        element.element(
          "ui-slider-thumb",
          [
            attribute.class("pointer-events-none size-px"),
            // UI SDK forwards the thumb's label to its native range input.
            ..case slider.label, slider.aria_label {
              "", Some(label) -> [attribute.aria_label(label)]
              _, _ -> []
            }
          ],
          [],
        ),
      ],
    )
  element.element(
    "ui-field",
    [
      attribute.class(string.trim(
        "flex w-full max-w-md flex-col gap-2 " <> slider.class,
      )),
      ..glass.theme(slider.theme)
    ],
    [
      element.element(
        ui_tag(),
        list.flatten([
          [
            attribute.class("flex flex-col gap-2"),
            attribute("min", number(slider.min)),
            attribute("max", number(slider.max)),
            attribute("step", number(slider.step)),
            attribute(
              "large-step",
              number({ slider.max -. slider.min } /. 10.0),
            ),
          ],
          option.values([
            option.map(slider.value, fn(value) {
              attribute.value(number(value))
            }),
            option.map(slider.default_value, fn(value) {
              attribute("default-value", number(value))
            }),
            option.map(slider.name, attribute.name),
          ]),
          case slider.on_change {
            Some(on_change) -> [
              control.change(
                "valuechange",
                decode.at(
                  ["detail", "value"],
                  decode.one_of(decode.float, [
                    decode.int |> decode.map(int.to_float),
                  ]),
                )
                  |> decode.map(on_change),
                controlled: option.is_some(slider.value),
              ),
            ]
            None -> []
          },
          attributes,
        ]),
        list.append(header, [
          html.div(
            [attribute.class("flex items-center gap-4 text-neutral-500")],
            list.flatten([
              icon(slider.start_icon),
              [track],
              icon(slider.end_icon),
            ]),
          ),
        ]),
      ),
    ],
  )
}

// A whole number is written as one ("50", not "50.0").
fn number(value: Float) -> String {
  case float.floor(value) == value {
    True -> int.to_string(float.truncate(value))
    False -> float.to_string(value)
  }
}

// The area the glass is drawn around: as tall as the thumb at rest, and 8 px.
fn area_height(size: Size) -> String {
  case size {
    Sm -> "h-[25px]"
    Md -> "h-[33.5px]"
    Lg -> "h-[46.25px]"
    Xl -> "h-[63.25px]"
  }
}

fn icon_size(size: Size) -> String {
  case size {
    Sm -> "[&_svg]:size-[14px]"
    Md -> "[&_svg]:size-[16px]"
    Lg -> "[&_svg]:size-[22px]"
    Xl -> "[&_svg]:size-[30px]"
  }
}

fn size_name(size: Size) -> String {
  case size {
    Sm -> "sm"
    Md -> "md"
    Lg -> "lg"
    Xl -> "xl"
  }
}

@external(javascript, "./ui/slider.mjs", "tag")
fn ui_tag() -> String
