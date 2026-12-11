import gleass/checkbox
import gleass_docs/app.{type Model, type Msg, UserToggledRemember}
import gleass_docs/ui
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

/// A checkbox
///
/// Under a cap of glass that swells as it is pressed.
///
/// stage: plain
pub fn basic(model: Model) -> Element(Msg) {
  html.div([attribute.class("flex flex-col items-center gap-4")], [
    checkbox.new("Remember this device")
      |> checkbox.checked(model.remember)
      |> checkbox.on_change(UserToggledRemember)
      |> checkbox.view([]),
    ui.status(case model.remember {
      True -> "Remembered"
      False -> "Not remembered"
    }),
  ])
}

/// Shapes, sizes and colours
///
/// stage: plain
pub fn looks(_model: Model) -> Element(Msg) {
  html.div([attribute.class("flex flex-col gap-4")], [
    checkbox.new("Round")
      |> checkbox.shape(checkbox.Circle)
      |> checkbox.default_checked(True)
      |> checkbox.view([]),
    checkbox.new("Large and pink")
      |> checkbox.size(checkbox.Lg)
      |> checkbox.color("#ff2d55")
      |> checkbox.default_checked(True)
      |> checkbox.view([]),
  ])
}
