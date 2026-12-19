//// An on/off switch whose knob is a lens of liquid glass (Switch in the
//// original kit's controls). Pressed, the white knob clears into a lens that
//// bends the track under it; it can be dragged or flicked across, and it
//// swells as it crosses, then settles.
////
//// ```gleam
//// switch.new("Notifications")
//// |> switch.checked(model.notify)
//// |> switch.on_change(UserToggledNotifications)
//// |> switch.view([])
//// ```
////
//// UI SDK's `ui-switch` owns the behaviour: the `switch` role, Space, the
//// label, the value a form reads. The glass is drawn by the kit's controls
//// renderer. Without WebGL2 or in forced colours, CSS draws the switch.

import gleam/dynamic/decode
import gleam/float
import gleam/list
import gleam/option.{type Option, None, Some}
import gleass/glass.{type Theme}
import gleass/internal/control
import lustre/attribute.{type Attribute, attribute}
import lustre/element.{type Element}
import lustre/element/html

pub type Size {
  /// 22 px tall.
  Sm
  /// 28 px tall (default).
  Md
  /// 36 px tall.
  Lg
}

/// Which side of the switch its label is on.
pub type Side {
  Left
  Right
}

pub opaque type Switch(msg) {
  Switch(
    label: String,
    description: Option(String),
    checked: Option(Bool),
    default_checked: Bool,
    on_change: Option(fn(Bool) -> msg),
    theme: Option(Theme),
    color: Option(String),
    size: Size,
    label_side: Side,
    disabled: Bool,
    name: Option(String),
    lens_scale: Option(Float),
    refraction: Option(Float),
    knob_bounce: Option(Float),
  )
}

/// A switch named by `label`, written beside it. An empty label writes
/// nothing: name it then with an `aria-label` of yours.
pub fn new(label: String) -> Switch(msg) {
  Switch(
    label:,
    description: None,
    checked: None,
    default_checked: False,
    on_change: None,
    theme: None,
    color: None,
    size: Md,
    label_side: Right,
    disabled: False,
    name: None,
    lens_scale: None,
    refraction: None,
    knob_bounce: None,
  )
}

/// Whether it is on, from your model: keep it in step with `on_change`.
pub fn checked(switch: Switch(msg), checked: Bool) -> Switch(msg) {
  Switch(..switch, checked: Some(checked))
}

/// On from the start, when you don't set `checked`. A form reset returns to it.
pub fn default_checked(switch: Switch(msg), checked: Bool) -> Switch(msg) {
  Switch(..switch, default_checked: checked)
}

/// The message sent when it turns on or off: a press, a drag or a flick, Space,
/// a press on its label.
pub fn on_change(
  switch: Switch(msg),
  on_change: fn(Bool) -> msg,
) -> Switch(msg) {
  Switch(..switch, on_change: Some(on_change))
}

/// A second line under the label.
pub fn description(switch: Switch(msg), description: String) -> Switch(msg) {
  Switch(..switch, description: Some(description))
}

/// Light or dark whatever the page is.
pub fn theme(switch: Switch(msg), theme: Theme) -> Switch(msg) {
  Switch(..switch, theme: Some(theme))
}

/// The track's colour while on: a hex, `rgb()` or named colour, not a CSS
/// variable. The default is the kit's blue. The canvas ignores malformed
/// colours and keeps its previous fill, so validate user input first.
pub fn color(switch: Switch(msg), color: String) -> Switch(msg) {
  Switch(..switch, color: Some(color))
}

pub fn size(switch: Switch(msg), size: Size) -> Switch(msg) {
  Switch(..switch, size:)
}

/// The label's side (default `Right`).
pub fn label_side(switch: Switch(msg), side: Side) -> Switch(msg) {
  Switch(..switch, label_side: side)
}

pub fn disabled(switch: Switch(msg), disabled: Bool) -> Switch(msg) {
  Switch(..switch, disabled:)
}

/// Submits `on` with the form around it under this name while on.
pub fn name(switch: Switch(msg), name: String) -> Switch(msg) {
  Switch(..switch, name: Some(name))
}

/// The pressed lens's size, × the resting knob (default 1.55).
pub fn lens_scale(switch: Switch(msg), scale: Float) -> Switch(msg) {
  Switch(..switch, lens_scale: Some(scale))
}

/// How much the pressed lens bends the track (default 26).
pub fn refraction(switch: Switch(msg), refraction: Float) -> Switch(msg) {
  Switch(..switch, refraction: Some(refraction))
}

/// How much the knob bounces as it lands, 0–1 (default 0.3).
pub fn knob_bounce(switch: Switch(msg), bounce: Float) -> Switch(msg) {
  Switch(..switch, knob_bounce: Some(bounce))
}

/// The switch, and its label. Your attributes go on the `ui-switch`.
pub fn view(
  switch: Switch(msg),
  attributes: List(Attribute(msg)),
) -> Element(msg) {
  let control =
    element.element(
      ui_tag(),
      list.flatten([
        [
          attribute.class(
            "relative shrink-0 cursor-pointer touch-none rounded-full data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 "
            <> focus_ring
            <> " "
            <> dimensions(switch.size),
          ),
        ],
        case switch.checked {
          Some(checked) -> [attribute.checked(checked)]
          None -> []
        },
        case switch.default_checked {
          True -> [attribute("default-checked", "")]
          False -> []
        },
        case switch.disabled {
          True -> [attribute.disabled(True)]
          False -> []
        },
        // Keep the hint clickable inside the label, but announce it separately.
        option.values([
          option.map(switch.name, attribute.name),
          option.map(switch.description, attribute.aria_description),
        ]),
        case switch.on_change {
          Some(on_change) -> [
            control.change(
              "checkedchange",
              decode.at(["detail", "value"], decode.bool)
                |> decode.map(on_change),
              controlled: option.is_some(switch.checked),
            ),
          ]
          None -> []
        },
        attributes,
      ]),
      [
        html.canvas(
          list.flatten([
            [
              glass.marker("data-glass-switch"),
              attribute.aria_hidden(True),
              attribute("data-switch-size", size_name(switch.size)),
            ],
            option.values([
              option.map(switch.color, attribute("data-switch-color", _)),
              number("data-switch-lens-scale", switch.lens_scale),
              number("data-switch-refraction", switch.refraction),
              number("data-switch-knob-bounce", switch.knob_bounce),
            ]),
          ]),
        ),
      ],
    )
  case switch.label {
    "" ->
      html.span([attribute.class("inline-flex"), ..glass.theme(switch.theme)], [
        control,
      ])
    label ->
      // The label holds the switch, so a press on its words turns it too.
      html.label(
        [
          attribute.class(
            "inline-flex cursor-pointer items-center gap-3 select-none"
            <> case switch.label_side {
              Left -> " flex-row-reverse"
              Right -> ""
            },
          ),
          ..glass.theme(switch.theme)
        ],
        [
          control,
          html.span([attribute.class("relative flex flex-col")], [
            html.span(
              [
                attribute.class(
                  "text-[13px] font-medium text-neutral-900 dark:text-white",
                ),
              ],
              [html.text(label)],
            ),
            ..case switch.description {
              Some(description) -> [
                html.span(
                  [
                    attribute.aria_hidden(True),
                    attribute.class("text-[12px] text-neutral-500"),
                  ],
                  [
                    html.text(description),
                  ],
                ),
              ]
              None -> []
            }
          ]),
        ],
      )
  }
}

const focus_ring =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF]"

// The track, 137 × 60 design units, at 22, 28 or 36 px tall.
fn dimensions(size: Size) -> String {
  case size {
    Sm -> "h-[22px] w-[50.2333px]"
    Md -> "h-[28px] w-[63.9333px]"
    Lg -> "h-[36px] w-[82.2px]"
  }
}

fn size_name(size: Size) -> String {
  case size {
    Sm -> "sm"
    Md -> "md"
    Lg -> "lg"
  }
}

fn number(name: String, value: Option(Float)) -> Option(Attribute(msg)) {
  option.map(value, fn(value) { attribute(name, float.to_string(value)) })
}

@external(javascript, "./ui/switch.mjs", "tag")
fn ui_tag() -> String
