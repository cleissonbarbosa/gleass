import gleam/int
import gleass/carousel
import gleass_docs/app.{type Model, type Msg, UserTurnedSlide}
import gleass_docs/ui
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

/// A carousel that plays
///
/// Slides under glass controls: arrows, dots, and play and pause. It turns
/// every four seconds and wraps around; drag it, or use the arrow keys.
///
/// stage: plain
pub fn playing(model: Model) -> Element(Msg) {
  html.div(
    [attribute.class("flex w-full max-w-2xl flex-col items-center gap-4")],
    [
      carousel.new()
        |> carousel.label("Highlights")
        |> carousel.interval(4000)
        |> carousel.loop(True)
        |> carousel.on_page_change(UserTurnedSlide)
        |> carousel.dot_label(fn(n) { "Slide " <> int.to_string(n) })
        |> carousel.view(ui.slides(6)),
      ui.status("Slide " <> int.to_string(model.slide)),
    ],
  )
}

/// Glass at the ends
///
/// The slides bend into glass as they leave the window.
///
/// stage: dark
pub fn glass_ends(_model: Model) -> Element(Msg) {
  html.div([attribute.class("w-full max-w-2xl")], [
    carousel.new()
    |> carousel.label("Glass at the ends")
    |> carousel.bend(carousel.glass_ends())
    |> carousel.default_page(2)
    |> carousel.view(ui.slides(5)),
  ])
}

/// Upright
///
/// A vertical carousel, of a fixed height.
///
/// stage: plain
pub fn upright(_model: Model) -> Element(Msg) {
  html.div([attribute.class("w-full max-w-md")], [
    carousel.new()
    |> carousel.label("Upright")
    |> carousel.orientation(carousel.Vertical)
    |> carousel.height("26rem")
    |> carousel.slide_size("min(60cqh, 220px)")
    |> carousel.view(ui.slides(4)),
  ])
}
