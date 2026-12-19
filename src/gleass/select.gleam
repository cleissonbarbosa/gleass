//// A select whose list is one body of liquid glass with its trigger
//// (GlassSelect): it swells out of the whole button, holds on by a neck that
//// thins and snaps, and closes by the same motion played backwards.
////
//// ```gleam
//// select.new("Role", [select.option("admin", "Admin"), select.option("editor", "Editor")])
//// |> select.placeholder("Pick a role")
//// |> select.value(model.role)
//// |> select.on_change(UserPickedRole)
//// |> select.view
//// ```
////
//// UI SDK owns the behaviour (keyboard, typeahead, focus, the top layer,
//// positioning, ARIA); the glass is the kit's. Without WebGL2 it is a plain
//// frosted list; with `solid(True)`, an opaque one.

import gleam/dynamic/decode
import gleam/int
import gleam/json
import gleam/list
import gleam/option.{type Option, None, Some}
import gleass/glass
import gleass/internal/control
import gleass/popup
import lustre/attribute.{type Attribute, attribute}
import lustre/element.{type Element}
import lustre/element/html
import lustre/element/svg

/// One choice of the list: its value and what it says.
pub opaque type Choice {
  Choice(
    value: String,
    label: String,
    disabled: Bool,
    content: String,
    icon: String,
  )
}

/// A choice.
pub fn option(value: String, label: String) -> Choice {
  Choice(value:, label:, disabled: False, content: "", icon: "")
}

/// A choice that can't be chosen: the keyboard and the pointer skip it.
pub fn disabled_option(value: String, label: String) -> Choice {
  Choice(value:, label:, disabled: True, content: "", icon: "")
}

/// What the choice shows in its row of the list, as markup of yours (a
/// name, and a muted note beside it). Its label stays what the button shows once it is chosen
/// and what typing finds. A copy of the markup: what is in it can't be
/// pressed.
pub fn with_content(choice: Choice, content: Element(a)) -> Choice {
  Choice(..choice, content: element.to_string(content))
}

/// An icon before the choice, apart from its words (screen readers and
/// typing skip it); the button shows the chosen one's. A copy of the markup,
/// as `with_content`.
pub fn with_icon(choice: Choice, icon: Element(a)) -> Choice {
  Choice(..choice, icon: element.to_string(icon))
}

pub opaque type Select(msg) {
  Select(
    label: String,
    options: List(Choice),
    value: Option(Option(String)),
    default_value: Option(String),
    on_change: Option(fn(Option(String)) -> msg),
    placeholder: Option(String),
    disabled: Bool,
    required: Bool,
    name: Option(String),
    tempo: Option(glass.Tempo),
    solid: Bool,
    attributes: List(Attribute(msg)),
    class: String,
  )
}

/// A select named `label`, choosing among `options`.
pub fn new(label: String, options: List(Choice)) -> Select(msg) {
  Select(
    label:,
    options:,
    value: None,
    default_value: None,
    on_change: None,
    placeholder: None,
    disabled: False,
    required: False,
    name: None,
    tempo: None,
    solid: False,
    attributes: [],
    class: "",
  )
}

/// The chosen value from your model. `None` clears the selection. Keep it
/// in step with `on_change`.
pub fn value(select: Select(msg), value: Option(String)) -> Select(msg) {
  Select(..select, value: Some(value))
}

/// The value chosen at first, when you don't set `value`.
pub fn default_value(select: Select(msg), value: String) -> Select(msg) {
  Select(..select, default_value: Some(value))
}

/// The message sent when another value is chosen.
pub fn on_change(
  select: Select(msg),
  on_change: fn(Option(String)) -> msg,
) -> Select(msg) {
  Select(..select, on_change: Some(on_change))
}

/// What the button says while nothing is chosen.
pub fn placeholder(select: Select(msg), placeholder: String) -> Select(msg) {
  Select(..select, placeholder: Some(placeholder))
}

/// Disables it like a native select: it can't be focused or changed, and
/// its value isn't submitted.
pub fn disabled(select: Select(msg), disabled: Bool) -> Select(msg) {
  Select(..select, disabled:)
}

/// Whether the form requires a choice before it can be submitted.
pub fn required(select: Select(msg), required: Bool) -> Select(msg) {
  Select(..select, required:)
}

/// The name the value submits under, in a form.
pub fn name(select: Select(msg), name: String) -> Select(msg) {
  Select(..select, name: Some(name))
}

/// `Quick`: it opens in 250 ms and shuts in 200, the same motion played
/// faster. Left out: the page's tempo.
pub fn tempo(select: Select(msg), tempo: glass.Tempo) -> Select(msg) {
  Select(..select, tempo: Some(tempo))
}

/// `True`: no glass, for a visitor who asks for less transparency. The list
/// is an opaque panel in the page's colours that bends and frosts nothing
/// behind it, and fades in and out; the button keeps its CSS look. The keys,
/// the roles and how it closes stay the same, and it can change while the
/// list is open without losing the highlighted item or the focus. Default
/// `False`.
pub fn solid(select: Select(msg), solid: Bool) -> Select(msg) {
  Select(..select, solid:)
}

/// Classes for the select's column (its label and its button: `w-64` unless
/// you say otherwise).
/// Each call adds to the classes already given.
pub fn class(select: Select(msg), class: String) -> Select(msg) {
  Select(..select, class: glass.add_class(select.class, class))
}

/// Adds attributes to the button that takes focus (the combobox). Use
/// `required` and `name` for form options.
pub fn attributes(
  select: Select(msg),
  attributes: List(Attribute(msg)),
) -> Select(msg) {
  Select(..select, attributes: list.append(select.attributes, attributes))
}

/// The select: its label, its button and its list.
pub fn view(select: Select(msg)) -> Element(msg) {
  let width = case glass.has_width(select.class) {
    True -> select.class
    False -> glass.add_class("w-64", select.class)
  }
  let glass_popup =
    popup.new(popup.Stretch)
    |> popup.match_width(True)
    |> popup.solid(select.solid)
  let glass_popup = case select.tempo {
    Some(tempo) -> popup.tempo(glass_popup, tempo)
    None -> glass_popup
  }
  element.element(
    ui_tag(),
    list.flatten([
      popup.root(glass_popup),
      case select.value {
        Some(Some(value)) -> [attribute.property("value", json.string(value))]
        Some(None) -> [attribute.property("value", json.null())]
        None -> []
      },
      case select.default_value {
        Some(value) -> [attribute("default-value", value)]
        None -> []
      },
      case select.on_change {
        Some(on_change) -> [
          control.change(
            "valuechange",
            decode.at(["detail", "value"], decode.optional(decode.string))
              |> decode.map(on_change),
            controlled: option.is_some(select.value),
          ),
        ]
        None -> []
      },
      case select.placeholder {
        Some(placeholder) -> [attribute("placeholder", placeholder)]
        None -> []
      },
      case select.disabled {
        True -> [attribute("disabled", "")]
        False -> []
      },
      case select.required {
        True -> [attribute.required(True)]
        False -> []
      },
      case select.name {
        Some(name) -> [attribute.name(name)]
        None -> []
      },
    ]),
    [
      html.div([attribute.class("flex flex-col gap-2 " <> width)], [
        element.element(
          "ui-select-label",
          [
            attribute.class(
              "text-sm font-medium text-neutral-900 dark:text-white",
            ),
          ],
          [html.text(select.label)],
        ),
        element.element("ui-select-trigger", [], [
          html.button(
            [
              attribute.type_("button"),
              glass.host(),
              attribute.class(
                "flex h-12 w-full cursor-pointer items-center justify-between rounded-full border border-black/10 bg-white/60 pr-4 pl-5 text-[15px] font-medium text-neutral-900 outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900",
              ),
              ..select.attributes
            ],
            [
              popup.anchor(),
              case list.any(select.options, fn(choice) { choice.icon != "" }) {
                False -> element.element("ui-select-value", [], [])
                True ->
                  html.span(
                    [attribute.class("flex min-w-0 items-center gap-2.5")],
                    [
                      element.element(
                        "ui-select-value-icon",
                        [attribute.class("inline-flex shrink-0 empty:hidden")],
                        [],
                      ),
                      element.element("ui-select-value", [], []),
                    ],
                  )
              },
              svg.svg(
                [
                  attribute.aria_hidden(True),
                  attribute("viewBox", "0 0 24 24"),
                  attribute("fill", "none"),
                  attribute("stroke", "currentColor"),
                  attribute("stroke-width", "2"),
                  attribute("stroke-linecap", "round"),
                  attribute("stroke-linejoin", "round"),
                  attribute.class("size-4 shrink-0 opacity-60"),
                ],
                [svg.path([attribute("d", "m6 9 6 6 6-6")])],
              ),
            ],
          ),
        ]),
      ]),
      element.element(
        "ui-select-content",
        list.append(popup.content(), [
          attribute("side-offset", "12"),
          attribute.class(
            "rounded-3xl p-1.5 text-[15px] text-neutral-900 outline-none data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900",
          ),
        ]),
        list.append(popup.surface(), [
          element.element(
            "ui-select-list",
            [
              attribute.class(
                "max-h-72 overflow-y-auto rounded-[18px] outline-none",
              ),
            ],
            list.index_map(select.options, fn(choice, i) {
              element.element(
                "ui-select-item",
                [
                  attribute("value", choice.value),
                  attribute.style("--glass-i", int.to_string(i)),
                  attribute.class(
                    "relative flex h-10 cursor-pointer items-center rounded-2xl px-3.5 font-medium outline-none select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 data-[highlighted]:bg-black/8 data-[selected]:font-semibold dark:data-[highlighted]:bg-white/12",
                  ),
                  ..list.flatten([
                    case choice.disabled {
                      True -> [attribute("disabled", "")]
                      False -> []
                    },
                    case choice.content {
                      "" -> []
                      _ -> [attribute("label", choice.label)]
                    },
                  ])
                ],
                list.flatten([
                  case choice.icon {
                    "" -> []
                    icon -> [
                      element.unsafe_raw_html(
                        "",
                        "ui-select-item-icon",
                        [attribute.class("me-2.5 inline-flex shrink-0")],
                        icon,
                      ),
                    ]
                  },
                  case choice.content {
                    "" -> [html.text(choice.label)]
                    content -> [
                      element.unsafe_raw_html(
                        "",
                        "span",
                        [attribute.class("min-w-0 flex-1")],
                        content,
                      ),
                    ]
                  },
                ]),
              )
            }),
          ),
        ]),
      ),
    ],
  )
}

@external(javascript, "./ui/select.mjs", "tag")
fn ui_tag() -> String
