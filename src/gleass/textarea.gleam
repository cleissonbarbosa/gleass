//// A text area of liquid glass, for more than one line: a comment, a note, a
//// description. It wears the glass of `gleass/input`'s field, with rounded
//// corners in place of a pill.
////
//// ```gleam
//// field.view([field.name("note")], [
////   field.label([], [html.text("Note")]),
////   textarea.new()
////   |> textarea.value(model.note)
////   |> textarea.on_change(UserTypedNote)
////   |> textarea.view([attribute.rows(4), attribute.required(True)]),
////   input.error(input.ValueMissing, "Write a note."),
//// ])
//// ```
////
//// UI SDK's textarea owns the behaviour: it is a native `<textarea>`, so Enter
//// starts a new line, and text editing, selection, spell checking and the form
//// are the browser's own. Your attributes go on it (`rows`, `name`,
//// `placeholder`, `required`, `disabled`, `maxlength`…). Put it in a
//// `gleass/field` for a visible label, a description and errors: the errors
//// are `input.error`'s pills, and a value that fails its check shakes the
//// field, or the whole Field around it, and keeps the text that was typed.
//// Without WebGL2 it is a plain frosted box.

import gleam/dynamic/decode
import gleam/json
import gleam/list
import gleam/option.{type Option, None, Some}
import gleam/string
import gleass/glass
import gleass/input
import gleass/optics.{type Optic}
import lustre/attribute.{type Attribute, attribute}
import lustre/element.{type Element}
import lustre/event

pub type Size {
  /// 13 px text.
  Sm
  /// 14 px text (default).
  Md
  /// 16 px text.
  Lg
}

/// How the text area changes its height.
pub type Resize {
  /// A handle in its corner drags it taller or shorter (default).
  Handle
  /// It grows and shrinks with its text, from its `rows` to its `max-h-*`
  /// class (15rem unless you say otherwise), then scrolls.
  Grow
  /// It keeps the height of its `rows`, and scrolls.
  Fixed
}

pub opaque type Textarea(msg) {
  Textarea(
    value: Option(String),
    default_value: Option(String),
    on_change: Option(fn(String) -> msg),
    size: Size,
    resize: Resize,
    shake: Bool,
    material: glass.Material,
    solid: Bool,
    tint: Option(Float),
    blur: Option(Float),
    optics: List(Optic),
    class: String,
    textarea_class: String,
  )
}

/// A text area with a resize handle, 18rem wide.
pub fn new() -> Textarea(msg) {
  Textarea(
    value: None,
    default_value: None,
    on_change: None,
    size: Md,
    resize: Handle,
    shake: True,
    material: glass.Clear,
    solid: False,
    tint: None,
    blur: None,
    optics: [],
    class: "",
    textarea_class: "",
  )
}

/// The text, line breaks and all, from your model: keep it in step with
/// `on_change`.
pub fn value(textarea: Textarea(msg), value: String) -> Textarea(msg) {
  Textarea(..textarea, value: Some(value))
}

/// The text it starts with, when you don't set `value`. A form reset returns
/// to it.
pub fn default_value(textarea: Textarea(msg), value: String) -> Textarea(msg) {
  Textarea(..textarea, default_value: Some(value))
}

/// The message sent with the whole text on every change: typing, pasting, a
/// form reset.
pub fn on_change(
  textarea: Textarea(msg),
  on_change: fn(String) -> msg,
) -> Textarea(msg) {
  Textarea(..textarea, on_change: Some(on_change))
}

pub fn size(textarea: Textarea(msg), size: Size) -> Textarea(msg) {
  Textarea(..textarea, size:)
}

/// How it changes its height (default `Handle`).
pub fn resize(textarea: Textarea(msg), resize: Resize) -> Textarea(msg) {
  Textarea(..textarea, resize:)
}

/// Shake from side to side when the value fails its check (a submit, or a
/// Field's `invalid`); inside a Field the whole Field shakes (default `True`).
pub fn shake(textarea: Textarea(msg), shake: Bool) -> Textarea(msg) {
  Textarea(..textarea, shake:)
}

/// `Clear` (default) frosts and bends what is behind; `Tinted` takes the
/// box's own `bg-*` class.
pub fn material(
  textarea: Textarea(msg),
  material: glass.Material,
) -> Textarea(msg) {
  Textarea(..textarea, material:)
}

/// Give the box an opaque surface without replacing the text area. Tinted
/// boxes keep your `bg-*` class. The text, selection and focus stay in place
/// when you change this.
pub fn solid(textarea: Textarea(msg), solid: Bool) -> Textarea(msg) {
  Textarea(..textarea, solid:)
}

/// Clear glass: how much tint covers the backdrop (0–1, default 0.74).
pub fn tint(textarea: Textarea(msg), tint: Float) -> Textarea(msg) {
  Textarea(..textarea, tint: Some(tint))
}

/// Clear glass: how much the backdrop is frosted, in px like CSS `blur()`
/// (default 3.5).
pub fn blur(textarea: Textarea(msg), blur: Float) -> Textarea(msg) {
  Textarea(..textarea, blur: Some(blur))
}

/// Fine-tuning of the glass, over the field's own (see `gleass/optics`).
pub fn optics(textarea: Textarea(msg), optics: List(Optic)) -> Textarea(msg) {
  Textarea(..textarea, optics: list.append(textarea.optics, optics))
}

/// Classes on the glass: its width (`w-96`, `w-full`; 18rem by default), its
/// corners (`rounded-[20px]` by default) and, for tinted glass, its `bg-*`.
/// Each call adds to the classes already given.
pub fn class(textarea: Textarea(msg), class: String) -> Textarea(msg) {
  Textarea(..textarea, class: string.trim(textarea.class <> " " <> class))
}

/// Classes on the native textarea inside: its `min-h-*` and `max-h-*`, say.
pub fn textarea_class(textarea: Textarea(msg), class: String) -> Textarea(msg) {
  Textarea(
    ..textarea,
    textarea_class: string.trim(textarea.textarea_class <> " " <> class),
  )
}

/// The text area. Your attributes go on the native `<textarea>`.
pub fn view(
  textarea: Textarea(msg),
  attributes: List(Attribute(msg)),
) -> Element(msg) {
  let layer =
    glass.layer()
    |> glass.material(textarea.material)
    |> glass.disabled(textarea.solid)
    |> glass.tint(option.unwrap(textarea.tint, 0.74))
    |> glass.blur(option.unwrap(textarea.blur, 3.5))
    |> glass.swell(False)
    |> glass.optics(list.append(input.field_optics, textarea.optics))
  let width = case glass.has_width(textarea.class) {
    True -> ""
    False -> "w-72 max-w-full"
  }
  let corners = case glass.has_corners(textarea.class) {
    True -> ""
    False -> "rounded-[20px]"
  }
  let resize = case textarea.resize {
    Handle -> "resize-y"
    Grow -> "resize-none" <> grow_bounds(textarea.textarea_class)
    Fixed -> "resize-none"
  }
  // The text it starts with: a form reset returns to it, and it is there
  // before UI SDK hands it the value.
  let text = case textarea.value, textarea.default_value {
    Some(value), _ -> value
    None, Some(value) -> value
    None, None -> ""
  }
  element.element(
    "div",
    list.flatten([
      [
        glass.host(),
        attribute("data-glass-input", ""),
        attribute.class(
          [
            // The host's padding keeps the resize handle inside its curve.
            "group/glass relative flex shrink-0 cursor-text p-1.5 has-[textarea:disabled]:cursor-not-allowed has-[textarea:disabled]:opacity-40",
            corners,
            sizes(textarea.size),
            width,
            input.fallback(textarea.material, textarea.solid),
            textarea.class,
          ]
          |> list.filter(fn(part) { part != "" })
          |> string.join(" "),
        ),
      ],
      case textarea.shake {
        True -> [attribute("data-glass-shake", "")]
        False -> []
      },
    ]),
    [
      // The glass layer must be the host's first child.
      glass.view(layer),
      element.element(
        ui_tag(),
        list.flatten([
          case textarea.resize {
            Grow -> [attribute("auto-resize", "")]
            _ -> []
          },
          case textarea.value {
            Some(value) -> [attribute.property("value", json.string(value))]
            None -> []
          },
          case textarea.on_change {
            Some(on_change) -> [
              event.on(
                "valuechange",
                decode.at(["detail", "value"], decode.string)
                  |> decode.map(on_change),
              ),
            ]
            None -> []
          },
        ]),
        [
          element.element(
            "textarea",
            list.flatten([
              [
                attribute.class(
                  [
                    "block min-h-0 w-full min-w-0 flex-1 bg-transparent px-2.5 py-1.5 leading-normal font-medium outline-none placeholder:font-normal placeholder:text-current/50 disabled:cursor-not-allowed",
                    resize,
                    textarea.textarea_class,
                  ]
                  |> list.filter(fn(part) { part != "" })
                  |> string.join(" "),
                ),
              ],
              // Keep the live value in step even if update refused an edit.
              option.values([option.map(textarea.value, attribute.value)]),
              attributes,
            ]),
            [element.text(text)],
          ),
        ],
      ),
    ],
  )
}

// Text is 16 px on a phone at every size, or iOS zooms the page in on focus.
fn sizes(size: Size) -> String {
  case size {
    Sm -> "text-[16px] sm:text-[13px]"
    Md -> "text-[16px] sm:text-sm"
    Lg -> "text-[16px]"
  }
}

// A growing text area stops at 15rem, unless you bound it.
fn grow_bounds(class: String) -> String {
  case
    string.split(class, " ")
    |> list.any(fn(word) {
      string.starts_with(word, "max-h-") || string.starts_with(word, "!max-h-")
    })
  {
    True -> ""
    False -> " max-h-60"
  }
}

@external(javascript, "./ui/textarea.mjs", "tag")
fn ui_tag() -> String
