import gleass/switch
import gleass_docs/app.{type Model, type Msg, UserToggledNotify}
import gleass_docs/ui
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

/// A switch
///
/// Pressed, the knob clears into a lens that bends the track under it. Drag
/// it or flick it across, or press the space bar.
///
/// stage: plain
pub fn basic(model: Model) -> Element(Msg) {
  html.div([attribute.class("flex flex-col items-center gap-4")], [
    switch.new("Notifications")
      |> switch.description("When someone mentions you")
      |> switch.checked(model.notify)
      |> switch.on_change(UserToggledNotify)
      |> switch.view([]),
    ui.status(case model.notify {
      True -> "Notifications: on"
      False -> "Notifications: off"
    }),
  ])
}

/// Sizes, colours and states
///
/// A switch with no `checked` keeps its own state, from `default_checked`.
///
/// stage: plain
pub fn looks(_model: Model) -> Element(Msg) {
  html.div([attribute.class("flex flex-col gap-4")], [
    switch.new("Small") |> switch.size(switch.Sm) |> switch.view([]),
    switch.new("Large and green")
      |> switch.size(switch.Lg)
      |> switch.color("#34c759")
      |> switch.default_checked(True)
      |> switch.view([]),
    switch.new("Disabled") |> switch.disabled(True) |> switch.view([]),
  ])
}
