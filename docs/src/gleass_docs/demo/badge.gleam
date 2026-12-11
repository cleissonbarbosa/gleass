import gleass/badge
import gleass/card
import gleass_docs/app.{type Model, type Msg}
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

/// On a card's corner
///
/// A small tinted drop, with its text flowing through the glass.
pub fn on_a_card(_model: Model) -> Element(Msg) {
  html.div([attribute.class("relative")], [
    card.new()
      |> card.class("w-64 p-5")
      |> card.view([], [
        html.p([attribute.class("text-sm font-semibold")], [html.text("Inbox")]),
        html.p([attribute.class("mt-1 text-sm opacity-70")], [
          html.text("Three messages since this morning."),
        ]),
      ]),
    badge.new("New") |> badge.class("absolute -top-2 -right-2") |> badge.view,
  ])
}

/// Colours
///
/// The dot's colour, and how fast the text flows.
///
/// stage: plain
pub fn colours(_model: Model) -> Element(Msg) {
  html.div([attribute.class("flex flex-wrap items-center gap-4")], [
    badge.new("Live") |> badge.dot_color("#ef4444") |> badge.view,
    badge.new("Online") |> badge.dot_color("#22c55e") |> badge.view,
    badge.new("Beta")
      |> badge.dot_color("#8b5cf6")
      |> badge.speed(2.0)
      |> badge.view,
  ])
}
