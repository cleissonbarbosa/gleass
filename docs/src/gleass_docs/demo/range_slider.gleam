import gleam/float
import gleass/range_slider
import gleass_docs/app.{type Model, type Msg, UserSetVolume}
import gleass_docs/ui
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

/// A slider
///
/// Its thumb is a lens over the track. Icons at either end, and the value in
/// your model.
///
/// stage: plain
pub fn volume(model: Model) -> Element(Msg) {
  html.div([attribute.class("flex w-full max-w-md flex-col gap-4")], [
    range_slider.new("Volume")
      |> range_slider.value(model.volume)
      |> range_slider.on_change(UserSetVolume)
      |> range_slider.start_icon(ui.speaker_icon(False))
      |> range_slider.end_icon(ui.speaker_icon(True))
      |> range_slider.view([]),
    ui.status("Volume: " <> float.to_string(model.volume)),
  ])
}

/// Sizes and looks
///
/// stage: plain
pub fn looks(_model: Model) -> Element(Msg) {
  html.div([attribute.class("flex w-full max-w-md flex-col gap-6")], [
    range_slider.new("Brightness, large and green")
      |> range_slider.size(range_slider.Lg)
      |> range_slider.color("#34c759")
      |> range_slider.default_value(70.0)
      |> range_slider.view([]),
    range_slider.new("Thin, in clear glass")
      |> range_slider.size(range_slider.Sm)
      |> range_slider.rest_frost(0.0)
      |> range_slider.default_value(20.0)
      |> range_slider.view([]),
  ])
}
