//// The gooey popup, as a building block (GlassPopup). A surface (a select's
//// list, a menu, a popover) and the control that opens it are one body of
//// liquid glass: the surface swells out of the whole control, a neck gathers
//// between them, thins and snaps, and the options come in one after another.
//// Closing is the same motion played backwards. `gleass/select`,
//// `gleass/dropdown_menu`, `gleass/popover` and `gleass/menu` are built on it;
//// this is for a popup of your own, on any UI SDK popup (or any headless
//// library that marks its content `data-open` while open and
//// `data-ending-style` while it closes, and waits for its animations).
////
//// ```gleam
//// let glass = popup.new(popup.Stretch)
//// element.element("ui-menu", popup.root(glass), [
////   element.element("ui-menu-trigger", [], [
////     html.button([glass.host(), attribute.class("relative rounded-full …")], [
////       popup.anchor(),                                   // first child of the control
////       html.text("Open"),
////     ]),
////   ]),
////   element.element("ui-menu-content", [attribute.class("rounded-3xl …"), ..popup.content()], [
////     ..popup.surface()                                   // first children of the content
////   ]),
//// ])
//// ```
////
//// Items (`role="option"`, `role="menuitem"` or `data-glass-item`) come in
//// one after another, in the order their `--glass-i` gives
//// (`attribute.style("--glass-i", "0")`), inside a list (`role="listbox"`,
//// `role="menu"` or `data-glass-list`). A press on one lights the surface where
//// it lands; `data-glass-pick` gives that light to any other control inside.
//// Without WebGL2 the surface is a plain frosted panel and the control keeps
//// its CSS look.
////
//// `solid(True)` leaves the glass out altogether, for an app whose visitor
//// asks for less transparency: the surface is opaque, in the page's colours,
//// and nothing behind it is bent or frosted. It can change while the popup is
//// open: the popup stays open, on the same item, with the focus where it was.

import gleam/float
import gleam/int
import gleam/list
import gleam/option.{type Option, None, Some}
import gleam/string
import gleass/card.{type Card}
import gleass/glass
import gleass/optics
import lustre/attribute.{type Attribute, attribute}
import lustre/element.{type Element}
import lustre/element/html

/// How the surface comes out.
///
/// - `Stretch`: it swells out of the control and holds on by a neck that thins
///   and snaps.
/// - `Morph`: the control itself becomes the surface, which then lies over it
///   (lay it there with `over_center` or `over_edge`). The control's label goes
///   as it leaves: put it in `text`, and it comes back letter by letter.
/// - `Grow`: the control's glass grows into the surface wherever it lies
///   (below, above or beside the control), and shrinks back along the same
///   path.
pub type Opening {
  Stretch
  Morph
  Grow
}

/// With `Morph`, which way the surface comes into place. `FromTop`: the
/// control is thrown down and the surface comes down from above.
/// `FromBottom`: the other way up.
pub type From {
  FromTop
  FromBottom
}

/// Which side of its control a popup lies on (it flips when there is no
/// room).
pub type Side {
  Top
  Right
  Bottom
  Left
}

/// How a popup lines up with its control along that side.
pub type Align {
  Start
  Center
  End
}

/// Where a morphing popup lies over its control. `OverCenter`: around it, the
/// control in its middle. `OverEdge`: from the control's own edge, growing
/// away from it.
pub type Over {
  OverCenter
  OverEdge
}

@internal
pub fn side_name(side: Side) -> String {
  case side {
    Top -> "top"
    Right -> "right"
    Bottom -> "bottom"
    Left -> "left"
  }
}

@internal
pub fn align_name(align: Align) -> String {
  case align {
    Start -> "start"
    Center -> "center"
    End -> "end"
  }
}

@internal
pub fn over_class(over: Over) -> String {
  case over {
    OverCenter -> over_center
    OverEdge -> over_edge
  }
}

pub opaque type Popup {
  Popup(
    opening: Opening,
    from: From,
    match_width: Bool,
    tempo: Option(glass.Tempo),
    solid: Bool,
  )
}

/// A popup that opens this way, coming in from the top.
pub fn new(opening: Opening) -> Popup {
  Popup(opening:, from: FromTop, match_width: False, tempo: None, solid: False)
}

/// Which way a morphing surface comes into place.
pub fn from(popup: Popup, from: From) -> Popup {
  Popup(..popup, from:)
}

/// The surface keeps the control's width (a select's list).
pub fn match_width(popup: Popup, match_width: Bool) -> Popup {
  Popup(..popup, match_width:)
}

/// `Quick`: it opens in 250 ms and shuts in 200, the same motion played
/// faster. Left out: the page's tempo (`glass.set_tempo`).
pub fn tempo(popup: Popup, tempo: glass.Tempo) -> Popup {
  Popup(..popup, tempo: Some(tempo))
}

/// `True`: no glass. The surface is an opaque panel in the page's colours
/// (white, or near black on a dark page) that bends and frosts nothing behind
/// it, and the control keeps its CSS look; the popup opens and closes with a
/// short fade. Roles, keys and dismissal stay as they are. Default `False`.
pub fn solid(popup: Popup, solid: Bool) -> Popup {
  Popup(..popup, solid:)
}

/// What the popup's root (the element around its control and its content:
/// `ui-select`, `ui-menu`, `ui-popover`) carries: the control and the surface
/// inside it are one popup. Changing the opening, the side, the width or
/// `solid` makes the popup again; the tempo changes at once.
pub fn root(popup: Popup) -> List(Attribute(msg)) {
  list.flatten([
    [
      attribute("data-glass-popup-root", case popup.opening {
        Stretch -> "stretch"
        Morph -> "morph"
        Grow -> "grow"
      }),
      attribute("data-glass-popup-from", case popup.from {
        FromTop -> "top"
        FromBottom -> "bottom"
      }),
    ],
    case popup.match_width {
      True -> [attribute("data-glass-popup-match", "")]
      False -> []
    },
    case popup.tempo {
      Some(tempo) -> [
        attribute("data-glass-popup-tempo", glass.tempo_name(tempo)),
      ]
      None -> []
    },
    case popup.solid {
      True -> [attribute("data-glass-popup-solid", "")]
      False -> []
    },
  ])
}

/// The control's share of the glass: the first child of the control (a
/// positioned `glass.host()`), or of a button group the control is in.
pub fn anchor() -> Element(msg) {
  html.canvas([
    attribute("data-glass-popup-anchor", ""),
    attribute.aria_hidden(True),
  ])
}

/// What the popup's content carries: it is the surface, and the glass of the
/// page behind it leaves it out of its picture.
pub fn content() -> List(Attribute(msg)) {
  [attribute("data-glass-popup", ""), attribute("data-glass-skip", "")]
}

/// The surface's share of the glass: the first children of the popup's
/// content (its canvas, what holds the content until the glass is back in the
/// control, and its drop shadow). Put `content()` on the content too.
pub fn surface() -> List(Element(msg)) {
  [
    html.canvas([
      attribute("data-glass-popup-surface", ""),
      attribute.aria_hidden(True),
    ]),
    html.span(
      [attribute.aria_hidden(True), attribute("data-glass-hold", "")],
      [],
    ),
    html.span(
      [attribute.aria_hidden(True), attribute("data-glass-card-shadow", "")],
      [],
    ),
  ]
}

/// The label of a morphing control: the moment its surface is back in, it
/// returns letter by letter, out of a blur and the dark. Read aloud as one
/// string.
pub fn text(text: String) -> Element(msg) {
  text_after(text, 0.0)
}

/// `text`, starting `seconds` later.
pub fn text_after(text: String, seconds: Float) -> Element(msg) {
  html.span([], [
    html.span([attribute.class("sr-only")], [html.text(text)]),
    html.span(
      [
        attribute.aria_hidden(True),
        attribute.style("--glass-at", float.to_string(seconds) <> "s"),
      ],
      list.index_map(string.to_graphemes(text), fn(char, i) {
        html.span(
          [
            attribute("data-glass-char", ""),
            attribute.style("--glass-c", int.to_string(i)),
          ],
          [html.text(char)],
        )
      }),
    ),
  ])
}

/// Classes that centre a popup over its control, whatever the control's
/// height: UI SDK keeps that height on the content (`--anchor-height`), so it
/// is pulled back by half of it and then by half of its own height. Always
/// with a transform: UI SDK places the box as if it had none.
pub const over_center =
  "[position-try-fallbacks:none]! data-[side=bottom]:-translate-y-1/2 data-[side=top]:translate-y-1/2 data-[side=bottom]:[transform:translateY(calc(var(--anchor-height)*-0.5))] data-[side=top]:[transform:translateY(calc(var(--anchor-height)*0.5))]"

/// Classes that lay a popup edge on edge with its control, growing away from
/// it: pulled back by the control's whole height, from whichever side it
/// landed on.
pub const over_edge =
  "data-[side=bottom]:[transform:translateY(calc(var(--anchor-height)*-1))] data-[side=top]:[transform:translateY(var(--anchor-height))]"

/// The glass of everything that opens over the page, as a card's: for a card
/// that belongs to a surface and lies beside it (a menu's submenu). A 60%
/// tint, a 10.25 px frost that lets 11% of the sharp page through, a 0.3 px
/// line at its edge (black at 8% on light glass, white at 79% on dark).
pub fn surface_card() -> Card {
  card.new()
  |> card.tint(0.6)
  |> card.blur(10.25)
  |> card.optics([
    optics.BorderColor("#000000"),
    optics.BorderAlpha(0.08),
    optics.BorderWidth(0.3),
    optics.FrostMix(0.89),
    optics.FrostEdge(1.15),
    optics.Saturation(1.5),
    optics.BendDepth(0.7),
    optics.BendCurve(12.0),
    optics.Dark([
      optics.DarkTintColor("#000000"),
      optics.DarkBorderColor("#ffffff"),
      optics.DarkBorderAlpha(0.79),
    ]),
  ])
}
