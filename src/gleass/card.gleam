//// A card made of liquid glass (GlassCard). Your content sits on it; its face
//// frosts and tints whatever lies behind the card, so the text stays
//// readable, and its rim pulls it towards the centre.
////
//// ```gleam
//// card.new() |> card.class("w-64 p-5") |> card.view([], [...])    // frosted glass
//// card.new() |> card.live(True) |> card.class("size-44 p-4")      // something moves behind it
//// card.new() |> card.blur(0.0) |> card.tint(0.3)                  // clearer glass
//// card.new() |> card.material(glass.Tinted) |> card.class("bg-sky-500 p-5 text-white")
//// ```
////
//// The glass takes the card's corners (`rounded-[28px]` unless you bring a
//// `rounded-*` class) and stays still under the pointer: a card holds
//// content, it is not a button. Size and padding are yours, with classes.

import gleam/float
import gleam/list
import gleam/option.{type Option, None, Some}
import gleam/string
import gleass/glass
import gleass/optics.{type Optic}
import lustre/attribute.{type Attribute, attribute}
import lustre/element.{type Element}
import lustre/element/html

pub opaque type Card {
  Card(
    material: glass.Material,
    tint: Option(Float),
    blur: Option(Float),
    base_tint: Float,
    base_dark_tint: Float,
    base_blur: Float,
    live: Bool,
    solid: Bool,
    optics: List(Optic),
    class: String,
  )
}

/// Frosted clear glass.
pub fn new() -> Card {
  Card(
    material: glass.Clear,
    tint: None,
    blur: None,
    base_tint: default_tint,
    base_dark_tint: default_dark_tint,
    base_blur: default_blur,
    live: False,
    solid: False,
    optics: [],
    class: "",
  )
}

/// `Clear` (default): frosts and bends what is behind. `Tinted` takes the
/// card's own background colour.
pub fn material(card: Card, material: glass.Material) -> Card {
  Card(..card, material:)
}

/// Clear glass: how much tint covers the backdrop (0–1). Default: 0.85 of
/// white on a light page, 0.62 of a dark grey on a dark one; yours applies to
/// both.
pub fn tint(card: Card, tint: Float) -> Card {
  Card(..card, tint: Some(tint))
}

/// Clear glass: how much the backdrop is frosted, in px like CSS `blur()`
/// (default 3). `0.0` shows it sharp.
pub fn blur(card: Card, blur: Float) -> Card {
  Card(..card, blur: Some(blur))
}

/// Another glass's own tint and frost, under yours (a dialog's pane). The
/// canvas takes them, and the page's glass styles carry them for the look
/// before it draws, under a mark of that glass's own: no `style` is written.
@internal
pub fn defaults(
  card: Card,
  tint tint: Float,
  dark_tint dark_tint: Float,
  blur blur: Float,
) -> Card {
  Card(..card, base_tint: tint, base_dark_tint: dark_tint, base_blur: blur)
}

/// Repaint the backdrop every frame, for content that moves behind the card.
/// It then draws while on screen.
pub fn live(card: Card, live: Bool) -> Card {
  Card(..card, live:)
}

/// `True`: no glass. An opaque card in the page's colours (white, or near
/// black on a dark page) for a visitor who asks for less transparency: it
/// bends and frosts nothing behind it. Tinted glass keeps its own `bg-*`.
/// Default `False`.
pub fn solid(card: Card, solid: Bool) -> Card {
  Card(..card, solid:)
}

/// Fine-tuning of the glass, over the card's own (see `gleass/optics`). A line
/// colour or opacity of yours applies to dark glass too.
pub fn optics(card: Card, optics: List(Optic)) -> Card {
  Card(..card, optics: list.append(card.optics, optics))
}

/// Classes of your own: size, padding, corners, a background for tinted
/// glass. Only these are read for corners.
/// Each call adds to the classes already given.
pub fn class(card: Card, class: String) -> Card {
  Card(..card, class: string.trim(card.class <> " " <> class))
}

/// The card, a `div`.
pub fn view(
  card: Card,
  attributes: List(Attribute(msg)),
  children: List(Element(msg)),
) -> Element(msg) {
  view_as(card, html.div, attributes, children)
}

/// The card on an element of your choosing (`html.article`, a dialog's
/// content). The glass and the drop shadow come first among its children.
pub fn view_as(
  card: Card,
  render: fn(List(Attribute(msg)), List(Element(msg))) -> Element(msg),
  attributes: List(Attribute(msg)),
  children: List(Element(msg)),
) -> Element(msg) {
  render(list.append(host(card), attributes), [
    glass.view(layer(card)),
    // The drop shadow, under the glass: an outer box-shadow never paints
    // inside its own box.
    html.span(
      [
        attribute.aria_hidden(True),
        attribute.class(
          "pointer-events-none absolute inset-0 rounded-[inherit]",
        ),
        attribute.style("z-index", "-2"),
        attribute.style("box-shadow", shadow),
      ],
      [],
    ),
    ..children
  ])
}

// The card's own glass: the rim pulls the backdrop towards the centre by 6.5%
// of the viewport, fading as (1 − d / (0.7 × half))^12, so the bend stays
// close to the edge; then a 3 px frost over the bent picture, 1.5 times as
// saturated, under an 85% white tint (62% of rgb(40 40 40) on a dark page).
// Light glass draws no line at its edge. Dark glass has a white line at 45%
// just inside its rim, 0.95 px wide, and a 0.1 px black outline at 17% on its
// very edge. No colour split, no light. The drop shadow is CSS, two soft
// layers under the card, so it reads the same at every card size.
const card_optics = [
  optics.BendMode(optics.Radial),
  // Light glass has neither line: their colours and widths stay, so an
  // opacity of yours is all it takes to draw one.
  optics.BorderColor("#000000"),
  optics.BorderAlpha(0.0),
  optics.BorderWidth(0.95),
  optics.OutlineColor("#000000"),
  optics.OutlineAlpha(0.0),
  optics.OutlineWidth(0.1),
  optics.FrostMix(1.0),
  optics.FrostEdge(1.0),
  optics.Saturation(1.5),
  optics.Refraction(1.0),
  optics.BendDepth(0.7),
  optics.BendCurve(12.0),
  optics.Dispersion(0.0),
  optics.Magnify(0.0),
  optics.Light(0.0),
  optics.CursorLight(False),
  optics.Shadow(0.0),
]

const shadow =
  "0 16.5px 36px rgba(0, 0, 0, 0.08), 0 26.4px 55.9px rgba(0, 0, 0, 0.08)"

const default_tint = 0.85

const default_dark_tint = 0.62

const default_blur = 3.0

fn layer(card: Card) -> glass.Layer {
  glass.layer()
  |> glass.material(card.material)
  |> glass.tint(option.unwrap(card.tint, card.base_tint))
  |> glass.blur(option.unwrap(card.blur, card.base_blur))
  |> glass.live(card.live)
  |> glass.disabled(card.solid)
  |> glass.swell(False)
  |> glass.optics(
    with_dark(card_optics, card.optics, [
      optics.DarkTintColor("#282828"),
      optics.DarkTint(option.unwrap(card.tint, card.base_dark_tint)),
      optics.DarkBorderColor(result_or(
        optics.border_color(card.optics),
        "#ffffff",
      )),
      optics.DarkBorderAlpha(result_or(optics.border_alpha(card.optics), 0.45)),
      optics.DarkOutlineColor(result_or(
        optics.outline_color(card.optics),
        "#000000",
      )),
      optics.DarkOutlineAlpha(result_or(optics.outline_alpha(card.optics), 0.17)),
    ]),
  )
}

/// The glass's own optics, yours over them, and dark glass: its own, then
/// yours over it.
@internal
pub fn with_dark(
  own: List(Optic),
  yours: List(Optic),
  dark: List(optics.DarkOptic),
) -> List(Optic) {
  let your_dark =
    list.flat_map(yours, fn(optic) {
      case optic {
        optics.Dark(more) -> more
        _ -> []
      }
    })
  list.flatten([own, yours, [optics.Dark(list.append(dark, your_dark))]])
}

fn result_or(result: Result(a, Nil), default: a) -> a {
  case result {
    Ok(value) -> value
    Error(_) -> default
  }
}

fn host(card: Card) -> List(Attribute(msg)) {
  let corners = case glass.has_corners(card.class) {
    True -> ""
    False -> "rounded-[28px]"
  }
  // The card's tint and frost before the glass draws, through
  // --glass-card-tint (-dark) and --glass-card-blur. Their defaults are in the
  // page's glass styles, so a card left as it is writes no `style`.
  let look =
    list.flatten([
      case card.tint {
        Some(tint) -> {
          let percent =
            float.to_string(float.clamp(tint, 0.0, 1.0) *. 100.0) <> "%"
          [
            attribute.style("--glass-card-tint", percent),
            attribute.style("--glass-card-tint-dark", percent),
          ]
        }
        None -> []
      },
      case card.blur {
        Some(blur) -> [
          attribute.style(
            "--glass-card-blur",
            float.to_string(float.max(blur, 0.0)) <> "px",
          ),
        ]
        None -> []
      },
    ])
  [
    glass.host(),
    attribute("data-glass-card", ""),
    attribute.class(
      [corners, face(card), card.class]
      |> list.filter(fn(part) { part != "" })
      |> string.join(" "),
    ),
    ..look
  ]
}

// A solid card's look, for good; or the look before the glass draws.
fn face(card: Card) -> String {
  case card.solid, card.material {
    True, glass.Clear ->
      "border border-black/10 bg-white text-neutral-900 dark:border-white/15 dark:bg-neutral-800 dark:text-white"
    _, material -> fallback(material)
  }
}

/// The look before the glass draws (first paint, and the permanent look
/// without WebGL2): the same tint, frost and line in CSS. Text follows the
/// glass's own tone once it draws, so it reads on any backdrop.
fn fallback(material: glass.Material) -> String {
  case material {
    glass.Clear ->
      "border border-transparent bg-white/(--glass-card-tint) text-neutral-900 backdrop-blur-(--glass-card-blur) backdrop-saturate-150 dark:border-white/45 dark:bg-[#282828]/(--glass-card-tint-dark) dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900"
    glass.Tinted -> ""
  }
}
