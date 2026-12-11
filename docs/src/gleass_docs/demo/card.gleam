import gleass/card
import gleass/glass
import gleass_docs/app.{type Model, type Msg}
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

/// Frosted and tinted
///
/// A card frosts the page behind it, so text stays legible over anything.
/// Tinted, it is painted in its own background colour.
pub fn frosted(_model: Model) -> Element(Msg) {
  html.div(
    [attribute.class("flex flex-wrap items-center justify-center gap-8")],
    [
      card.new()
        |> card.class("w-64 p-5")
        |> card.view([], [
          html.p([attribute.class("text-sm font-semibold")], [
            html.text("Frosted glass"),
          ]),
          html.p([attribute.class("mt-1 text-sm opacity-70")], [
            html.text("Text stays legible over whatever lies behind."),
          ]),
        ]),
      card.new()
        |> card.material(glass.Tinted)
        |> card.class("w-48 bg-sky-500 p-5 text-white")
        |> card.view([], [
          html.p([attribute.class("text-sm font-semibold")], [
            html.text("Tinted"),
          ]),
          html.p([attribute.class("mt-1 text-sm opacity-80")], [
            html.text("In the card's own colour."),
          ]),
        ]),
    ],
  )
}

/// Sharper, or more frosted
///
/// `blur` sets how frosted the glass is, from clear to milky.
pub fn blur(_model: Model) -> Element(Msg) {
  html.div(
    [attribute.class("flex flex-wrap items-center justify-center gap-6")],
    [
      card.new()
        |> card.blur(0.0)
        |> card.class("size-36 p-4")
        |> card.view([], [html.text("blur 0")]),
      card.new()
        |> card.blur(8.0)
        |> card.class("size-36 p-4")
        |> card.view([], [html.text("blur 8")]),
      card.new()
        |> card.blur(24.0)
        |> card.class("size-36 p-4")
        |> card.view([], [html.text("blur 24")]),
    ],
  )
}
