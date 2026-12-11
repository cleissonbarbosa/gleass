import gleam/int
import gleam/list
import gleass/button
import gleass/glass
import gleass_docs/app.{type Model, type Msg, UserPressed, UserToggledSize}
import gleass_docs/ui
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

/// Clear glass
///
/// The glass bends the page behind it, swells under the pointer and stretches
/// when dragged. Press it, hold it, drag it off and back.
pub fn clear(model: Model) -> Element(Msg) {
  let size = case model.big {
    True -> button.Xl
    False -> button.Lg
  }
  html.div([attribute.class("flex flex-col items-center gap-4")], [
    button.new()
      |> button.size(size)
      |> button.on_press(UserPressed)
      |> button.view([], [
        glass.swap_text("Pressed " <> int.to_string(model.presses) <> "×"),
      ]),
    ui.control(
      case model.big {
        True -> "Size: Xl"
        False -> "Size: Lg"
      },
      UserToggledSize,
    ),
  ])
}

/// Tinted glass
///
/// Tinted glass is painted in the button's own background colour, so give it
/// a class with one.
///
/// stage: plain
pub fn tinted(_model: Model) -> Element(Msg) {
  html.div(
    [attribute.class("flex flex-wrap items-center justify-center gap-3")],
    list.map(
      [
        #("Continue", "bg-blue-600 text-white"),
        #("Publish", "bg-neutral-900 text-white"),
        #("Delete", "bg-rose-600 text-white"),
        #("Cancel", "border border-black/15 bg-white text-neutral-900"),
      ],
      fn(look) {
        button.new()
        |> button.material(glass.Tinted)
        |> button.size(button.Lg)
        |> button.class(look.1)
        |> button.on_press(UserPressed)
        |> button.view([], [html.text(look.0)])
      },
    ),
  )
}

/// Sizes and icons
///
/// Four sizes, and an icon before or after the label.
pub fn sizes(_model: Model) -> Element(Msg) {
  html.div(
    [attribute.class("flex flex-wrap items-center justify-center gap-3")],
    [
      button.new()
        |> button.size(button.Sm)
        |> button.view([], [html.text("Small")]),
      button.new() |> button.view([], [html.text("Medium")]),
      button.new()
        |> button.size(button.Lg)
        |> button.icon(ui.plus_icon(), button.IconStart)
        |> button.view([], [html.text("New")]),
      button.new()
        |> button.size(button.Xl)
        |> button.icon(ui.arrow_icon(), button.IconEnd)
        |> button.view([], [html.text("Next")]),
    ],
  )
}

/// A link that looks like a button
///
/// `view_as` renders the button with an element of your own, here a link.
pub fn as_link(_model: Model) -> Element(Msg) {
  button.new()
  |> button.size(button.Lg)
  |> button.view_as(html.a, [attribute.href("#/guides/getting-started")], [
    html.text("Read the guide"),
  ])
}
