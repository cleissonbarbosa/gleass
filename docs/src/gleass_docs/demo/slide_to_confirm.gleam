import gleass/slide_to_confirm
import gleass_docs/app.{
  type Model, type Msg, UserConfirmedSend, UserConfirmedWipe,
}
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

/// Slide to confirm
///
/// Drag the knob across, or focus it and press the arrow keys. The model
/// holds the `State`, as an action button's.
pub fn send(model: Model) -> Element(Msg) {
  html.div([attribute.class("w-full max-w-md")], [
    slide_to_confirm.new("Slide to send $240")
    |> slide_to_confirm.state(model.send)
    |> slide_to_confirm.pending_label("Sending")
    |> slide_to_confirm.success_label("Sent")
    |> slide_to_confirm.on_confirm(UserConfirmedSend)
    |> slide_to_confirm.view([]),
  ])
}

/// A failure, in red
///
/// A small track with a fill of its own colour, whose action fails.
pub fn fails(model: Model) -> Element(Msg) {
  html.div([attribute.class("w-full max-w-md")], [
    slide_to_confirm.new("Slide to erase everything")
    |> slide_to_confirm.size(slide_to_confirm.Sm)
    |> slide_to_confirm.fill_class("bg-[#e5484d] text-white")
    |> slide_to_confirm.state(model.wipe)
    |> slide_to_confirm.failed(model.wipe_failed)
    |> slide_to_confirm.pending_label("Erasing")
    |> slide_to_confirm.error_label("Failed, slide again")
    |> slide_to_confirm.on_confirm(UserConfirmedWipe)
    |> slide_to_confirm.view([]),
  ])
}
