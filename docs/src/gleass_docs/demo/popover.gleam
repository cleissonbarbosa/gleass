import gleass/popover
import gleass_docs/app.{type Model, type Msg, UserReminded}
import gleass_docs/ui
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html
import lustre/event

/// A popover
///
/// The button unfolds into a surface with a question and its answers.
pub fn remind(model: Model) -> Element(Msg) {
  html.div([attribute.class("flex flex-col items-center gap-4")], [
    popover.new("Remind me")
      |> popover.view([
        popover.title([], [html.text("Remind me")]),
        popover.description([], [html.text("When should this come back?")]),
        popover.close(
          popover.Quiet,
          [event.on_click(UserReminded("in an hour"))],
          [
            html.text("In an hour"),
          ],
        ),
        popover.close(
          popover.Solid,
          [event.on_click(UserReminded("tomorrow morning"))],
          [html.text("Tomorrow morning")],
        ),
      ]),
    ui.status("Reminder: " <> model.reminded),
  ])
}
