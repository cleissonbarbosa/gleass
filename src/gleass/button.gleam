//// GlassButton: a button made of liquid glass. It swells under the pointer and
//// grows when pressed; held and dragged away, it comes after the pointer,
//// stretched like gel (`pull(False)` keeps it in its place).
////
//// ```gleam
//// button.new()
//// |> button.on_press(UserClickedStart)
//// |> button.view([], [html.text("Get started")])
////
//// button.new()
//// |> button.material(glass.Tinted)
//// |> button.class("bg-sky-500 text-white")
//// |> button.view([], [html.text("Save")])
////
//// // The glass on your own element (asChild in the original):
//// button.new() |> button.view_as(html.a, [attribute.href("/docs")], [html.text("Docs")])
//// ```
////
//// Clear glass bends the page behind it. Tinted glass takes its colour from the
//// button's own CSS background, so you colour it with a normal class. The
//// button itself is UI SDK's `<ui-button>` around a native `<button>`.
////
//// A label or an icon that changes comes in as it does in every glass button
//// (GlassSwap): text letter by letter, out of a blur and the dark, anything
//// else as one piece that rises out of a soft blur. Each child changes by
//// itself, so an icon and a word beside it keep their gap. Nothing plays for
//// what the button first shows.

import gleam/dynamic/decode
import gleam/list
import gleam/option.{type Option, None, Some}
import gleam/string
import gleass/glass.{type Material, type Tempo, Clear, Tinted}
import lustre/attribute.{type Attribute}
import lustre/element.{type Element}
import lustre/element/html
import lustre/event

pub type Size {
  Sm
  Md
  Lg
  Xl
}

pub type IconPosition {
  IconStart
  IconEnd
}

pub opaque type Button(msg) {
  Button(
    material: Material,
    size: Size,
    icon: Option(Element(msg)),
    icon_position: IconPosition,
    solid: Bool,
    tint: Option(Float),
    pull: Bool,
    tempo: Option(Tempo),
    class: String,
    on_press: Option(msg),
    disabled: Bool,
  )
}

/// A clear, medium button.
pub fn new() -> Button(msg) {
  Button(
    material: Clear,
    size: Md,
    icon: None,
    icon_position: IconEnd,
    solid: False,
    tint: None,
    pull: True,
    tempo: None,
    class: "",
    on_press: None,
    disabled: False,
  )
}

/// Glass look. Default `Clear`.
pub fn material(button: Button(msg), material: Material) -> Button(msg) {
  Button(..button, material:)
}

/// Give the button an opaque surface instead of glass. Clear buttons take
/// the page's light or dark colours. Tinted buttons keep your `bg-*` class.
/// The button stays in place and keeps focus when you change this.
pub fn solid(button: Button(msg), solid: Bool) -> Button(msg) {
  Button(..button, solid:)
}

pub fn size(button: Button(msg), size: Size) -> Button(msg) {
  Button(..button, size:)
}

/// An icon element (an inline SVG), before or after the label.
pub fn icon(
  button: Button(msg),
  icon: Element(msg),
  position: IconPosition,
) -> Button(msg) {
  Button(..button, icon: Some(icon), icon_position: position)
}

/// Clear glass: how much tint covers the backdrop (0–1).
pub fn tint(button: Button(msg), tint: Float) -> Button(msg) {
  Button(..button, tint: Some(tint))
}

/// Hold and drag: the button follows the pointer a little way, stretches along
/// the pull and swings back when let go. Default `True`.
pub fn pull(button: Button(msg), pull: Bool) -> Button(msg) {
  Button(..button, pull:)
}

pub fn tempo(button: Button(msg), tempo: Tempo) -> Button(msg) {
  Button(..button, tempo: Some(tempo))
}

/// Classes of your own: a background for tinted glass, text colour, corners. A
/// pill unless you bring your own corners: any `rounded-*` class given here
/// replaces `rounded-full`. (Classes passed as attributes are merged too, but
/// only these are read for corners.)
/// Each call adds to the classes already given.
pub fn class(button: Button(msg), class: String) -> Button(msg) {
  Button(..button, class: string.trim(button.class <> " " <> class))
}

/// The message sent when the button is pressed (pointer, Enter or Space).
pub fn on_press(button: Button(msg), msg: msg) -> Button(msg) {
  Button(..button, on_press: Some(msg))
}

pub fn disabled(button: Button(msg), disabled: Bool) -> Button(msg) {
  Button(..button, disabled:)
}

@internal
pub fn is_disabled(button: Button(msg)) -> Bool {
  button.disabled
}

/// The button: `<ui-button>` around a native `<button>` that carries the
/// glass. `attributes` go on the native button. Each of `children` (and the
/// icon) comes in anew when it changes.
pub fn view(
  button: Button(msg),
  attributes: List(Attribute(msg)),
  children: List(Element(msg)),
) -> Element(msg) {
  let behaviour =
    [
      case button.on_press {
        Some(msg) -> Some(event.on("action", decode.success(msg)))
        None -> None
      },
      case button.disabled {
        True -> Some(attribute.disabled(True))
        False -> None
      },
    ]
    |> option.values
  element.element(ui_tag(), behaviour, [
    html.button(host(button, attributes), content(button, children)),
  ])
}

/// The glass on your own element instead of a `<button>` (a link):
/// `view_as(button, html.a, [attribute.href("/docs")], [html.text("Docs")])`.
/// It has no UI SDK behaviour. When disabled, the element leaves the tab
/// order, ignores clicks and has no `href`. A link keeps its accessible role.
pub fn view_as(
  button: Button(msg),
  render: fn(List(Attribute(msg)), List(Element(msg))) -> Element(msg),
  attributes: List(Attribute(msg)),
  children: List(Element(msg)),
) -> Element(msg) {
  let attributes = case button.disabled, button.on_press {
    True, _ -> disabled_attributes(attributes)
    False, Some(msg) -> list.append(attributes, [event.on_click(msg)])
    False, None -> attributes
  }
  render(host(button, attributes), content(button, children))
}

// Only form controls honour `disabled`. An anchor needs to lose its destination
// as well, including for middle clicks and the context menu.
fn disabled_attributes(
  attributes: List(Attribute(msg)),
) -> List(Attribute(msg)) {
  let link = list.any(attributes, fn(attr) { attr.name == "href" })
  let role = list.any(attributes, fn(attr) { attr.name == "role" })
  [
    attribute.disabled(True),
    attribute.aria_disabled(True),
    attribute.tabindex(-1),
    case link && !role {
      True -> attribute.role("link")
      False -> attribute.none()
    },
    ..list.filter(attributes, fn(attr) {
      case attr.name {
        "href" | "click" | "tabindex" | "disabled" | "aria-disabled" -> False
        _ -> True
      }
    })
  ]
}

fn host(
  button: Button(msg),
  attributes: List(Attribute(msg)),
) -> List(Attribute(msg)) {
  let tempo = case button.tempo {
    Some(tempo) -> [glass.tempo(tempo)]
    None -> []
  }
  [
    glass.host(),
    attribute.class(classes(button)),
    ..list.append(tempo, attributes)
  ]
}

/// The glass layer must be the host's first child.
fn content(
  button: Button(msg),
  label: List(Element(msg)),
) -> List(Element(msg)) {
  let layer =
    glass.layer()
    |> glass.material(button.material)
    |> glass.disabled(button.solid)
    |> glass.pull(button.pull)
  let layer = case button.tint {
    Some(tint) -> glass.tint(layer, tint)
    None -> layer
  }
  let icon = option.map(button.icon, swapped)
  let #(before, after) = case icon, button.icon_position {
    Some(icon), IconStart -> #([icon], [])
    Some(icon), IconEnd -> #([], [icon])
    None, _ -> #([], [])
  }
  [glass.view(layer), ..list.flatten([before, list.map(label, swapped), after])]
}

/// What a glass button shows changes as it does in every glass button
/// (GlassSwap), each child by itself: text comes in letter by letter, anything
/// else rises out of a soft blur. Nothing plays for what it first appears
/// with. A child that is already a swap (`glass.swap`, `glass.swap_text`) is
/// left as it is. (What a child is, and whether it changed, is read from its
/// markup: Lustre's nodes can't be looked into.)
@internal
pub fn swapped(child: Element(msg)) -> Element(msg) {
  let markup = element.to_string(child)
  case markup {
    "" -> child
    "<span data-glass-swap" <> _ -> child
    "<" <> _ -> glass.swap(markup, child)
    text -> glass.swap_text(unescape(text))
  }
}

/// The text of a text node, from its escaped markup (Lustre escapes `&`, `<`,
/// `>`, `"` and `'`).
fn unescape(text: String) -> String {
  text
  |> string.replace("&lt;", "<")
  |> string.replace("&gt;", ">")
  |> string.replace("&quot;", "\"")
  |> string.replace("&#39;", "'")
  |> string.replace("&amp;", "&")
}

fn classes(button: Button(msg)) -> String {
  let corners = case glass.has_corners(button.class) {
    True -> ""
    False -> "rounded-full"
  }
  [
    "inline-flex shrink-0 cursor-pointer items-center justify-center",
    corners,
    "font-semibold whitespace-nowrap select-none outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:opacity-40 [&_svg]:shrink-0",
    size_classes(button.size),
    fallback(button.material, button.solid),
    button.class,
  ]
  |> list.filter(fn(part) { part != "" })
  |> string.join(" ")
}

fn size_classes(size: Size) -> String {
  case size {
    Sm -> "h-8 gap-1.5 px-4 text-[13px] [&_svg]:size-3.5"
    Md -> "h-10 gap-2 px-5 text-sm [&_svg]:size-4"
    Lg -> "h-12 gap-2 px-6 text-[15px] [&_svg]:size-[18px]"
    Xl -> "h-16 gap-2.5 px-8 text-lg [&_svg]:size-5"
  }
}

/// The look before the glass draws (first paint, and the permanent look
/// without WebGL2). Text follows the glass's own tone once it draws, so it
/// reads on any backdrop.
fn fallback(material: Material, solid: Bool) -> String {
  case material, solid {
    Clear, True -> glass.solid_control
    Clear, False ->
      "border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900"
    Tinted, _ -> ""
  }
}

@external(javascript, "./ui/button.mjs", "tag")
fn ui_tag() -> String
