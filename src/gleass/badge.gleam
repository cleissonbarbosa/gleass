//// A small tinted glass drop with text flowing through it ("New ▪ New ▪ …")
//// (GlassBadge). The text is drawn beneath the glass, so the rim bends the
//// letters as they pass; what sits behind the badge (a card corner) shows
//// through, softly blurred.
////
//// ```gleam
//// html.div([attribute.class("relative")], [
////   my_card,
////   badge.new("New") |> badge.class("absolute -top-2 -right-2") |> badge.view,
//// ])
//// ```
////
//// Colour: the badge's own CSS background (default blue) and text colour.
//// Hovering the badge's positioned parent speeds the flow up. Reduced motion:
//// still, centred text. Without WebGL2 a CSS marquee runs instead.

import gleam/float
import gleam/int
import gleam/list
import gleam/option.{type Option, None, Some}
import gleam/string
import gleass/glass
import lustre/attribute.{type Attribute, attribute}
import lustre/element.{type Element}
import lustre/element/html

pub opaque type Badge {
  Badge(
    text: String,
    dot: Option(String),
    speed: Option(Float),
    tint: Option(Float),
    class: String,
  )
}

pub fn new(text: String) -> Badge {
  Badge(text:, dot: None, speed: None, tint: None, class: "")
}

/// Separator colour (CSS). Default: the text colour.
pub fn dot_color(badge: Badge, color: String) -> Badge {
  Badge(..badge, dot: Some(color))
}

/// Loops per second at rest. Default 0.4.
pub fn speed(badge: Badge, speed: Float) -> Badge {
  Badge(..badge, speed: Some(speed))
}

/// Opacity of the tint over the backdrop (0–1). Default 0.82. At 0.6 or less
/// the rim mirrors the page around it, as clear glass does.
pub fn tint(badge: Badge, tint: Float) -> Badge {
  Badge(..badge, tint: Some(tint))
}

/// Classes of your own: where it sits, its background and text colour, its
/// size.
/// Each call adds to the classes already given.
pub fn class(badge: Badge, class: String) -> Badge {
  Badge(..badge, class: string.trim(badge.class <> " " <> class))
}

pub fn view(badge: Badge) -> Element(msg) {
  let dot_style = option.unwrap(badge.dot, "currentColor")
  html.span(
    [
      glass.host(),
      attribute.class(
        "pointer-events-none inline-flex h-[22px] w-16 items-center overflow-visible rounded-full bg-[#3291FF] text-xs leading-none font-semibold tracking-[-0.01em] [:where(&)]:text-white "
        <> badge.class,
      ),
    ],
    [
      html.canvas(canvas(badge)),
      html.span([attribute.class("sr-only")], [html.text(badge.text)]),
      // CSS fallback until the glass draws (and without WebGL2).
      html.span(
        [
          attribute.aria_hidden(True),
          attribute("data-glass-fallback", ""),
          attribute.class(
            "flex w-full overflow-hidden rounded-full [mask-image:linear-gradient(to_right,transparent,#000_18%,#000_82%,transparent)] motion-reduce:hidden",
          ),
        ],
        [
          html.span(
            [
              attribute("data-glass-marquee", ""),
              attribute.class("flex w-max shrink-0 items-center"),
            ],
            list.repeat(
              html.span([attribute.class("flex items-center")], [
                html.span([attribute.class("px-1")], [html.text(badge.text)]),
                html.span(
                  [
                    attribute.class("size-1"),
                    attribute.style("background", dot_style),
                  ],
                  [],
                ),
              ]),
              4,
            ),
          ),
        ],
      ),
      html.span(
        [
          attribute.aria_hidden(True),
          attribute("data-glass-fallback", ""),
          attribute.class("hidden w-full text-center motion-reduce:block"),
        ],
        [html.text(badge.text)],
      ),
    ],
  )
}

/// The badge's canvas: its first child, with what its glass reads.
fn canvas(badge: Badge) -> List(Attribute(msg)) {
  [
    Some(attribute("data-glass-badge", "")),
    Some(attribute.aria_hidden(True)),
    Some(attribute("data-badge-text", badge.text)),
    option.map(badge.dot, attribute("data-badge-dot", _)),
    option.map(badge.speed, fn(v) { attribute("data-badge-speed", number(v)) }),
    option.map(badge.tint, fn(v) { attribute("data-badge-tint", number(v)) }),
  ]
  |> option.values
}

fn number(v: Float) -> String {
  case float.floor(v) == v {
    True -> int.to_string(float.truncate(v))
    False -> float.to_string(v)
  }
}
