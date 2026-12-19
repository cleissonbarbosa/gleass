import gleass/date_reel
import gleass_docs/app.{type Model, type Msg, UserPickedDate}
import gleass_docs/ui
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

/// Date and time
///
/// Wheels for each part of the value, in the locale's order. Drag or flick a
/// wheel, or focus it and use the arrow keys.
///
/// stage: plain
pub fn date_and_time(model: Model) -> Element(Msg) {
  html.div([attribute.class("flex flex-col items-center gap-4")], [
    date_reel.new()
      |> date_reel.label("Send on")
      |> date_reel.default_value("2026-12-10T09:00")
      |> date_reel.locale("en-GB")
      |> date_reel.on_change(UserPickedDate)
      |> date_reel.view,
    ui.status("Value: " <> model.picked),
  ])
}

/// A date, or a time
///
/// A date between two bounds, and a time on a five-minute step with a
/// 12-hour clock.
///
/// stage: plain
pub fn parts(_model: Model) -> Element(Msg) {
  html.div(
    [attribute.class("flex flex-wrap items-start justify-center gap-8")],
    [
      date_reel.new()
        |> date_reel.mode(date_reel.Date)
        |> date_reel.label("Date")
        |> date_reel.default_value("2026-06-12")
        |> date_reel.min("2026-01-01")
        |> date_reel.max("2027-12-31")
        |> date_reel.locale("en-US")
        |> date_reel.view,
      date_reel.new()
        |> date_reel.mode(date_reel.Time)
        |> date_reel.label("Time")
        |> date_reel.default_value("18:30")
        |> date_reel.minutes(date_reel.Every5)
        |> date_reel.clock(date_reel.H12)
        |> date_reel.locale("en-US")
        |> date_reel.view,
    ],
  )
}
