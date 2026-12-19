//// A text field of liquid glass whose clear button is a droplet of it
//// (GlassInput).
////
//// ```text
//// empty     [ Email                      ]        one body
//// typed     [ hollis@exam|        ]  ( × )        the clear button pinches off the field's end
//// cleared   [ Email                      ]        it melts back in as the text goes
//// ```
////
//// ```gleam
//// input.new()
//// |> input.value(model.email)
//// |> input.on_change(UserTypedEmail)
//// |> input.clear_label("Clear email")
//// |> input.view([attribute.type_("email"), attribute.placeholder("Email")])
//// ```
////
//// UI SDK's input owns the behaviour: the native field, the form, the Field
//// it is in, the reasons a value changes. Your attributes go on the native
//// `<input>` (`type_`, `name`, `placeholder`, `required`, `disabled`…). Put it
//// in a `gleass/field` for a visible label, a description and errors (see
//// `error` for a floating pill or `inline_error` for stacked fields).
//// A value that fails its check shakes the field, or the whole Field around it.
//// Without WebGL2 it is a plain frosted field with a clear button
//// at its end.

import gleam/dynamic/decode
import gleam/int
import gleam/json
import gleam/list
import gleam/option.{type Option, None, Some}
import gleam/string
import gleass/glass
import gleass/optics.{type Optic}
import lustre/attribute.{type Attribute, attribute}
import lustre/element.{type Element}
import lustre/element/html
import lustre/element/svg
import lustre/event

pub type Size {
  /// 32 px tall.
  Sm
  /// 40 px tall (default).
  Md
  /// 48 px tall.
  Lg
}

pub opaque type Input(msg) {
  Input(
    value: Option(String),
    default_value: Option(String),
    on_change: Option(fn(String) -> msg),
    size: Size,
    start: Option(Element(msg)),
    end: Option(Element(msg)),
    clearable: Bool,
    clear_label: String,
    shake: Bool,
    material: glass.Material,
    solid: Bool,
    tint: Option(Float),
    blur: Option(Float),
    optics: List(Optic),
    class: String,
    input_class: String,
  )
}

/// A clearable field, 18rem wide.
pub fn new() -> Input(msg) {
  Input(
    value: None,
    default_value: None,
    on_change: None,
    size: Md,
    start: None,
    end: None,
    clearable: True,
    clear_label: "Clear",
    shake: True,
    material: glass.Clear,
    solid: False,
    tint: None,
    blur: None,
    optics: [],
    class: "",
    input_class: "",
  )
}

/// The text, from your model: keep it in step with `on_change`.
pub fn value(input: Input(msg), value: String) -> Input(msg) {
  Input(..input, value: Some(value))
}

/// The text it starts with, when you don't set `value`. A form reset returns
/// to it.
pub fn default_value(input: Input(msg), value: String) -> Input(msg) {
  Input(..input, default_value: Some(value))
}

/// The message sent on every change: typing, the clear button, a form reset.
pub fn on_change(
  input: Input(msg),
  on_change: fn(String) -> msg,
) -> Input(msg) {
  Input(..input, on_change: Some(on_change))
}

pub fn size(input: Input(msg), size: Size) -> Input(msg) {
  Input(..input, size:)
}

/// Inside the glass, before the text: an icon, or text such as `https://`.
/// Not part of the value; pressing it focuses the field.
pub fn start(input: Input(msg), start: Element(msg)) -> Input(msg) {
  Input(..input, start: Some(start))
}

/// Inside the glass, after the text (before the droplet): an icon, or text
/// such as `.com`.
pub fn end(input: Input(msg), end: Element(msg)) -> Input(msg) {
  Input(..input, end: Some(end))
}

/// A clear button that pinches off the field's end as a droplet while there
/// is text (default `True`).
pub fn clearable(input: Input(msg), clearable: Bool) -> Input(msg) {
  Input(..input, clearable:)
}

/// The clear button's accessible name, in the page's language (default
/// "Clear").
pub fn clear_label(input: Input(msg), label: String) -> Input(msg) {
  Input(..input, clear_label: label)
}

/// Shake from side to side when the value fails its check (a submit, or a
/// Field's `invalid`); inside a Field the whole Field shakes (default `True`).
pub fn shake(input: Input(msg), shake: Bool) -> Input(msg) {
  Input(..input, shake:)
}

/// `Clear` (default) frosts and bends what is behind; `Tinted` takes the
/// field's own `bg-*` class.
pub fn material(input: Input(msg), material: glass.Material) -> Input(msg) {
  Input(..input, material:)
}

/// Give the field an opaque surface without replacing the input or its
/// clear button. Tinted fields keep your `bg-*` class. The text, selection
/// and focus stay in place when you change this.
pub fn solid(input: Input(msg), solid: Bool) -> Input(msg) {
  Input(..input, solid:)
}

/// Clear glass: how much tint covers the backdrop (0–1, default 0.74).
pub fn tint(input: Input(msg), tint: Float) -> Input(msg) {
  Input(..input, tint: Some(tint))
}

/// Clear glass: how much the backdrop is frosted, in px like CSS `blur()`
/// (default 3.5).
pub fn blur(input: Input(msg), blur: Float) -> Input(msg) {
  Input(..input, blur: Some(blur))
}

/// Fine-tuning of the glass, over the field's own (see `gleass/optics`).
pub fn optics(input: Input(msg), optics: List(Optic)) -> Input(msg) {
  Input(..input, optics: list.append(input.optics, optics))
}

/// Classes on the glass: its width (`w-80`, `w-full`; 18rem by default) and,
/// for tinted glass, its `bg-*`.
pub fn class(input: Input(msg), class: String) -> Input(msg) {
  Input(..input, class: string.trim(input.class <> " " <> class))
}

/// Classes on the native input inside.
pub fn input_class(input: Input(msg), class: String) -> Input(msg) {
  Input(..input, input_class: string.trim(input.input_class <> " " <> class))
}

/// Search's field glass: Button's glass with a frosted face that takes a
/// quarter of the kit's light, a hairline of dark on its very edge, vivid
/// colour through it and Card's shadow. A text area wears it too.
@internal
pub const field_optics = [
  optics.OutlineColor("#000000"),
  optics.OutlineAlpha(0.13),
  optics.OutlineWidth(0.85),
  optics.Inner(0.25),
  optics.Reflection(0.25),
  optics.Caustic(0.25),
  optics.Rim(0.75),
  optics.Mirror(0.25),
  optics.Saturation(2.0),
  optics.Shadow(1.74),
  optics.ShadowSoftness(4.17),
  optics.ShadowOffset(1.82),
  optics.ShadowFlush(True),
]

/// The field. Your attributes go on the native `<input>`.
pub fn view(
  input: Input(msg),
  attributes: List(Attribute(msg)),
) -> Element(msg) {
  let s = sizes(input.size)
  let layer =
    glass.layer()
    |> glass.material(input.material)
    |> glass.disabled(input.solid)
    |> glass.tint(option.unwrap(input.tint, 0.74))
    |> glass.blur(option.unwrap(input.blur, 3.5))
    |> glass.swell(False)
    |> glass.optics(list.append(field_optics, input.optics))
  // Your width, or 18rem.
  let width = case has_width(input.class) {
    True -> ""
    False -> "w-72 max-w-full"
  }
  let side = fn(content: Option(Element(msg))) {
    case content {
      Some(content) -> [
        html.span(
          [
            attribute.class(
              "flex shrink-0 items-center whitespace-nowrap opacity-60 select-none",
            ),
          ],
          [content],
        ),
      ]
      None -> []
    }
  }
  element.element(
    ui_tag(),
    list.flatten([
      [
        glass.host(),
        attribute("data-glass-input", ""),
        attribute.class(
          [
            "group/glass relative inline-flex shrink-0 cursor-text items-center gap-2 rounded-full has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-40",
            s.host,
            width,
            fallback(input.material, input.solid),
            input.class,
          ]
          |> list.filter(fn(part) { part != "" })
          |> string.join(" "),
        ),
      ],
      case input.clearable {
        True -> [attribute("data-glass-clearable", "")]
        False -> []
      },
      case input.shake {
        True -> [attribute("data-glass-shake", "")]
        False -> []
      },
    ]),
    list.flatten([
      // The glass layer must be the host's first child.
      [glass.view(layer)],
      side(input.start),
      [
        element.element(
          "ui-input",
          list.flatten([
            [attribute.class("flex h-full min-w-0 flex-1")],
            case input.value {
              Some(value) -> [attribute.property("value", json.string(value))]
              None -> []
            },
            case input.on_change {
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
            html.input(
              list.flatten([
                [
                  attribute.class(string.trim(
                    "h-full w-full min-w-0 flex-1 bg-transparent font-medium outline-none placeholder:font-normal placeholder:text-current/50 disabled:cursor-not-allowed "
                    <> input.input_class,
                  )),
                ],
                case input.default_value, input.value {
                  Some(value), None -> [attribute("value", value)]
                  _, Some(value) -> [attribute("value", value)]
                  None, None -> []
                },
                attributes,
              ]),
            ),
          ],
        ),
      ],
      side(input.end),
      case input.clearable {
        True -> clear_button(input, s)
        False -> []
      },
    ]),
  )
}

type Sizes {
  Sizes(host: String, out: String, drop: String)
}

// Text is 16 px on a phone at every size, or iOS zooms the page in on focus.
// Apart, the body ends 1.25 × its height from the host's end (the droplet, as
// tall as the field, and the engine's gap): the text's room closes by that,
// less half the padding.
fn sizes(size: Size) -> Sizes {
  case size {
    Sm ->
      Sizes(
        host: "h-8 px-3 text-[16px] sm:text-[13px] [&_svg]:size-3.5",
        out: "group-data-[glass-out]/glass:w-[34px]",
        drop: "size-8",
      )
    Md ->
      Sizes(
        host: "h-10 px-4 text-[16px] sm:text-sm [&_svg]:size-4",
        out: "group-data-[glass-out]/glass:w-[42px]",
        drop: "size-10",
      )
    Lg ->
      Sizes(
        host: "h-12 px-[18px] text-[16px] [&_svg]:size-[18px]",
        out: "group-data-[glass-out]/glass:w-[51px]",
        drop: "size-12",
      )
  }
}

const ease = "ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none"

fn clear_button(input: Input(msg), s: Sizes) -> List(Element(msg)) {
  [
    // The text's room closes as the body pulls back from the droplet.
    html.span(
      [
        attribute.aria_hidden(True),
        attribute.class(
          "-ml-2 w-0 shrink-0 transition-[width] duration-300 "
          <> ease
          <> " "
          <> s.out,
        ),
      ],
      [],
    ),
    // The droplet: the glass draws it at the host's end while there is text.
    // The button rides in it, and its cross comes in out of a blur once the
    // droplet has pinched off. Its tab stop and its name follow the droplet.
    html.button(
      [
        attribute.type_("button"),
        attribute("data-glass-drop", ""),
        attribute.aria_label(input.clear_label),
        attribute.class(
          "pointer-events-none absolute top-1/2 grid -translate-y-1/2 cursor-pointer place-items-center rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] group-data-[glass-out]/glass:pointer-events-auto "
          <> s.drop
          // The button sits inside the clear look's 1px border: moved out by
          // it, to keep the cross at the droplet's centre.
          <> case input.material {
            glass.Clear -> " -right-px"
            glass.Tinted -> " right-0"
          },
        ),
      ],
      [
        html.span(
          [
            attribute.aria_hidden(True),
            attribute.class(
              "grid scale-[.4] place-items-center opacity-0 blur-[6px] transition-[opacity,scale,filter] duration-150 motion-reduce:scale-100 motion-reduce:blur-none group-data-[glass-out]/glass:scale-100 group-data-[glass-out]/glass:opacity-70 group-data-[glass-out]/glass:blur-none group-data-[glass-out]/glass:delay-150 group-data-[glass-out]/glass:duration-300 "
              <> ease,
            ),
          ],
          [cross()],
        ),
      ],
    ),
  ]
}

fn cross() -> Element(msg) {
  svg.svg(
    [
      attribute("viewBox", "0 0 24 24"),
      attribute("fill", "none"),
      attribute("stroke", "currentColor"),
      attribute("stroke-width", "2.25"),
      attribute("stroke-linecap", "round"),
      attribute.aria_hidden(True),
    ],
    [svg.path([attribute("d", "M7 7l10 10M17 7 7 17")])],
  )
}

/// The look before the glass draws (first paint, and the permanent look
/// without WebGL2). Text follows the glass's own tone once it draws.
@internal
pub fn fallback(material: glass.Material, solid: Bool) -> String {
  case material, solid {
    glass.Clear, True -> glass.solid_control
    glass.Clear, False ->
      "border border-black/10 bg-white/70 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-neutral-900/70 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900"
    glass.Tinted, _ -> ""
  }
}

/// A width of yours: a class that starts with `w-` or `max-w-full` (`!` first
/// counts too).
@internal
pub fn has_width(class: String) -> Bool {
  string.split(class, " ")
  |> list.any(fn(word) {
    let word = case word {
      "!" <> rest -> rest
      word -> word
    }
    string.starts_with(word, "w-") || string.starts_with(word, "max-w-full")
  })
}

// ── errors ───────────────────────────────────────────────────────────────────

/// When an error shows.
pub type Match {
  /// Any problem the browser's own validation finds.
  AnyProblem
  /// The browser's validation, for one problem.
  ValueMissing
  TypeMismatch
  PatternMismatch
  TooShort
  TooLong
  RangeUnderflow
  RangeOverflow
  StepMismatch
  BadInput
  /// An error of your own (the server says the email is taken): it shows for
  /// as long as it is there, so render it only while your code says the value
  /// is wrong, with `field.invalid(True)` on the Field. Its pill comes in with
  /// it.
  Own
}

/// A message that takes its own space under the control. Put it after
/// `input.view` or `textarea.view` inside a `field.view`. It stays visible
/// and describes the control while the error matches. There is no pill or
/// timer, so the next field always has room.
///
/// ```gleam
/// input.inline_error(input.ValueMissing, "Enter your email.")
/// ```
pub fn inline_error(match: Match, message: String) -> Element(msg) {
  inline_error_element(
    match,
    [attribute.class("text-[13px] text-red-600 dark:text-red-400")],
    [html.text(message)],
  )
}

/// `inline_error` with your own classes and children. For an icon beside
/// the message, use a flex row and mark a decorative icon `aria_hidden(True)`.
/// The Field manages visibility and links this element to the control.
pub fn inline_error_element(
  match: Match,
  attributes: List(Attribute(msg)),
  children: List(Element(msg)),
) -> Element(msg) {
  element.element(
    "ui-field-error",
    list.append(
      option.values([option.map(match_name(match), attribute("match", _))]),
      attributes,
    ),
    children,
  )
}

/// The message of a field that failed its check, as a pill that rises in
/// under the field and goes up and out of a blur two seconds later; it comes
/// in anew on every failed submit. Put it right after the `input.view` inside
/// a `field.view`: it takes no room of its own (the pill floats over what is
/// below, as a tooltip does), and the Field decides when it shows. Screen
/// readers hear the message for as long as the value is wrong.
pub fn error(match: Match, message: String) -> Element(msg) {
  error_with(match, message, hide_after: 2000, class: "")
}

/// `error` with how long the pill stays, in ms (`0` keeps it while the value
/// is wrong), and classes of yours on it (its colours, say). The error's
/// wrapper has `data-glass-shown` while a pill is in, and says so as that
/// changes (`on_error_shown`), for what is below it to make room.
pub fn error_with(
  match: Match,
  message: String,
  hide_after hide_after: Int,
  class class: String,
) -> Element(msg) {
  error_element(
    match,
    [html.text(message)],
    hide_after:,
    class:,
    attributes: [],
  )
}

/// `error_with`, with a message of any markup (a word in bold, a link's
/// words) and attributes of yours on the error's wrapper, such as
/// `on_error_shown`. The pill shows a copy of the message: it is a picture,
/// so what is in it can't be pressed.
pub fn error_element(
  match: Match,
  message: List(Element(msg)),
  hide_after hide_after: Int,
  class class: String,
  attributes attributes: List(Attribute(msg)),
) -> Element(msg) {
  let flag = match_name(match)
  html.div(
    list.flatten([
      [
        attribute.class("relative h-0"),
        glass.marker("data-glass-error"),
        attribute("data-hide-after", int.to_string(hide_after)),
      ],
      option.values([
        option.map(flag, attribute("data-match", _)),
        case class {
          "" -> None
          class -> Some(attribute("data-pill-class", class))
        },
      ]),
      attributes,
    ]),
    [
      // The Field's own error, out of sight: it is what describes the input
      // to a screen reader. The pill is a picture of it that comes and goes
      // on its own time.
      inline_error_element(match, [attribute.class("sr-only")], message),
      // One cell: a pill that leaves and the one that takes its place lie one
      // over the other.
      html.div(
        [
          attribute.aria_hidden(True),
          attribute("data-glass-pills", ""),
          attribute.class(
            "pointer-events-none absolute inset-x-0 top-1 z-10 grid justify-items-center",
          ),
        ],
        [],
      ),
    ],
  )
}

/// The message sent as an error's pill comes in (`True`) and once it has gone
/// (`False`), for what is below the field to make room: the pill takes none
/// of its own. Put it on `error_element`'s attributes, or on anything around
/// the error.
pub fn on_error_shown(handler: fn(Bool) -> msg) -> Attribute(msg) {
  event.on(
    "pillchange",
    decode.at(["detail", "shown"], decode.bool) |> decode.map(handler),
  )
}

fn match_name(match: Match) -> Option(String) {
  case match {
    AnyProblem -> None
    ValueMissing -> Some("valueMissing")
    TypeMismatch -> Some("typeMismatch")
    PatternMismatch -> Some("patternMismatch")
    TooShort -> Some("tooShort")
    TooLong -> Some("tooLong")
    RangeUnderflow -> Some("rangeUnderflow")
    RangeOverflow -> Some("rangeOverflow")
    StepMismatch -> Some("stepMismatch")
    BadInput -> Some("badInput")
    Own -> Some("true")
  }
}

@external(javascript, "./ui/input.mjs", "tag")
fn ui_tag() -> String
