//// A checkbox under a cap of liquid glass (Checkbox in the original kit's
//// controls). The box is recessed under the cap, which bends it even at rest;
//// checked, it fills with colour and the check draws itself in beneath the
//// glass, and a press swells the cap.
////
//// ```gleam
//// checkbox.new("Remember this device")
//// |> checkbox.checked(model.remember)
//// |> checkbox.on_change(UserToggledRemember)
//// |> checkbox.view([])
//// ```
////
//// UI SDK's `ui-checkbox` owns the behaviour: the `checkbox` role, Space, the
//// label, the value a form reads. The glass is drawn by the kit's controls
//// renderer. Without WebGL2 or in forced colours, CSS draws the checkbox.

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
  /// An 18 px box.
  Sm
  /// A 22 px box (default).
  Md
  /// A 28 px box.
  Lg
}

pub type Shape {
  /// A rounded square (default).
  Rounded
  /// A circle.
  Circle
}

pub opaque type Checkbox(msg) {
  Checkbox(
    label: String,
    description: Option(String),
    checked: Option(Bool),
    default_checked: Bool,
    on_change: Option(fn(Bool) -> msg),
    theme: Option(Theme),
    color: Option(String),
    shape: Shape,
    size: Size,
    disabled: Bool,
    name: Option(String),
    swell: Option(Float),
  )
}

/// A checkbox named by `label`, written beside it. An empty label writes
/// nothing: name it then with an `aria-label` of yours.
pub fn new(label: String) -> Checkbox(msg) {
  Checkbox(
    label:,
    description: None,
    checked: None,
    default_checked: False,
    on_change: None,
    theme: None,
    color: None,
    shape: Rounded,
    size: Md,
    disabled: False,
    name: None,
    swell: None,
  )
}

/// Whether it is checked, from your model: keep it in step with `on_change`.
pub fn checked(checkbox: Checkbox(msg), checked: Bool) -> Checkbox(msg) {
  Checkbox(..checkbox, checked: Some(checked))
}

/// Checked from the start, when you don't set `checked`. A form reset returns
/// to it.
pub fn default_checked(
  checkbox: Checkbox(msg),
  checked: Bool,
) -> Checkbox(msg) {
  Checkbox(..checkbox, default_checked: checked)
}

/// The message sent when it is checked or unchecked.
pub fn on_change(
  checkbox: Checkbox(msg),
  on_change: fn(Bool) -> msg,
) -> Checkbox(msg) {
  Checkbox(..checkbox, on_change: Some(on_change))
}

/// A second line under the label.
pub fn description(
  checkbox: Checkbox(msg),
  description: String,
) -> Checkbox(msg) {
  Checkbox(..checkbox, description: Some(description))
}

/// Light or dark whatever the page is.
pub fn theme(checkbox: Checkbox(msg), theme: Theme) -> Checkbox(msg) {
  Checkbox(..checkbox, theme: Some(theme))
}

/// The box's colour while checked: a hex, `rgb()` or named colour, not a CSS
/// variable. The default is the kit's blue. The canvas ignores malformed
/// colours and keeps its previous fill, so validate user input first.
pub fn color(checkbox: Checkbox(msg), color: String) -> Checkbox(msg) {
  Checkbox(..checkbox, color: Some(color))
}

pub fn shape(checkbox: Checkbox(msg), shape: Shape) -> Checkbox(msg) {
  Checkbox(..checkbox, shape:)
}

pub fn size(checkbox: Checkbox(msg), size: Size) -> Checkbox(msg) {
  Checkbox(..checkbox, size:)
}

pub fn disabled(checkbox: Checkbox(msg), disabled: Bool) -> Checkbox(msg) {
  Checkbox(..checkbox, disabled:)
}

/// Submits `on` with the form around it under this name while checked.
pub fn name(checkbox: Checkbox(msg), name: String) -> Checkbox(msg) {
  Checkbox(..checkbox, name: Some(name))
}

/// How much the cap swells while pressed (default 1.18).
pub fn swell(checkbox: Checkbox(msg), swell: Float) -> Checkbox(msg) {
  Checkbox(..checkbox, swell: Some(swell))
}

/// The checkbox, and its label. Your attributes go on the `ui-checkbox`.
pub fn view(
  checkbox: Checkbox(msg),
  attributes: List(Attribute(msg)),
) -> Element(msg) {
  let control =
    element.element(
      ui_tag(),
      list.flatten([
        [
          attribute.class(
            "relative shrink-0 cursor-pointer data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 "
            <> focus_ring
            <> " "
            <> box(checkbox.size)
            <> " "
            <> corners(checkbox.size, checkbox.shape),
          ),
        ],
        case checkbox.checked {
          Some(checked) -> [attribute.checked(checked)]
          None -> []
        },
        case checkbox.default_checked {
          True -> [attribute("default-checked", "")]
          False -> []
        },
        case checkbox.disabled {
          True -> [attribute.disabled(True)]
          False -> []
        },
        // Keep the hint clickable inside the label, but announce it separately.
        option.values([
          option.map(checkbox.name, attribute.name),
          option.map(checkbox.description, attribute.aria_description),
        ]),
        case checkbox.on_change {
          // A mixed state is not checked.
          Some(on_change) -> [
            control.change(
              "checkedchange",
              decode.at(
                ["detail", "value"],
                decode.one_of(decode.bool, [decode.success(False)]),
              )
                |> decode.map(on_change),
              controlled: option.is_some(checkbox.checked),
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
              glass.marker("data-glass-checkbox"),
              attribute.aria_hidden(True),
              attribute("data-checkbox-size", size_name(checkbox.size)),
              attribute("data-checkbox-shape", case checkbox.shape {
                Rounded -> "rounded"
                Circle -> "circle"
              }),
            ],
            option.values([
              option.map(checkbox.color, attribute("data-checkbox-color", _)),
              option.map(checkbox.swell, fn(swell) {
                attribute("data-checkbox-swell", float.to_string(swell))
              }),
            ]),
          ]),
        ),
      ],
    )
  case checkbox.label {
    "" ->
      html.span(
        [attribute.class("inline-flex"), ..glass.theme(checkbox.theme)],
        [control],
      )
    label ->
      // The label holds the checkbox, so a press on its words checks it too.
      html.label(
        [
          attribute.class(
            "inline-flex cursor-pointer items-start gap-3 select-none",
          ),
          ..glass.theme(checkbox.theme)
        ],
        [
          control,
          html.span(
            [
              attribute.class(
                "relative flex flex-col justify-center "
                <> min_height(checkbox.size),
              ),
            ],
            [
              html.span(
                [
                  attribute.class(
                    "text-[13px] leading-5 font-medium text-neutral-900 dark:text-white",
                  ),
                ],
                [html.text(label)],
              ),
              ..case checkbox.description {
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
            ],
          ),
        ],
      )
  }
}

const focus_ring =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF]"

fn box(size: Size) -> String {
  case size {
    Sm -> "size-[18px]"
    Md -> "size-[22px]"
    Lg -> "size-[28px]"
  }
}

// Corners of 30% of the box; a circle's are half of it.
fn corners(size: Size, shape: Shape) -> String {
  case shape, size {
    Circle, _ -> "rounded-full"
    Rounded, Sm -> "rounded-[5.4px]"
    Rounded, Md -> "rounded-[6.6px]"
    Rounded, Lg -> "rounded-[8.4px]"
  }
}

// The label is at least as tall as the box, so one line sits level with it.
fn min_height(size: Size) -> String {
  case size {
    Sm -> "min-h-[18px]"
    Md -> "min-h-[22px]"
    Lg -> "min-h-[28px]"
  }
}

fn size_name(size: Size) -> String {
  case size {
    Sm -> "sm"
    Md -> "md"
    Lg -> "lg"
  }
}

@external(javascript, "./ui/checkbox.mjs", "tag")
fn ui_tag() -> String
