import gleam/option.{None, Some}
import gleass/button
import gleass/dialog
import gleass/glass
import gleass_docs/app.{
  type Model, type Msg, RenameOpenChanged, UserDeleted, UserSaved,
}
import gleass_docs/ui
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html
import lustre/event

/// A dialog
///
/// A pane of glass over the dimmed page. Its open state is in the model here;
/// Escape, a click outside and its close buttons all say so through
/// `on_open_change`.
pub fn rename(model: Model) -> Element(Msg) {
  let rename =
    dialog.new()
    |> dialog.open(model.renaming)
    |> dialog.on_open_change(RenameOpenChanged)
  html.div([attribute.class("flex flex-col items-center gap-4")], [
    dialog.view(rename, [
      dialog.trigger(
        rename,
        button.new()
          |> button.material(glass.Tinted)
          |> button.class("bg-neutral-900 text-white"),
        [],
        [html.text("Rename")],
      ),
      dialog.content(rename, [], [
        dialog.title(rename, [], [html.text("Rename board")]),
        dialog.description(rename, [], [
          html.text("Everyone on the team will see the new name."),
        ]),
        dialog.footer(False, [], [
          dialog.close(rename, dialog.Quiet, None, [], [html.text("Cancel")]),
          dialog.close(rename, dialog.Solid, None, [event.on_click(UserSaved)], [
            html.text("Save"),
          ]),
        ]),
      ]),
    ]),
    ui.status("Answer: " <> model.said),
  ])
}

/// An alert
///
/// An alert dialog asks before something that can't be undone. Clicking
/// outside doesn't close it.
pub fn alert(_model: Model) -> Element(Msg) {
  let ask = dialog.new() |> dialog.alert
  dialog.view(ask, [
    dialog.trigger(
      ask,
      button.new()
        |> button.material(glass.Tinted)
        |> button.class("bg-rose-600 text-white"),
      [],
      [html.text("Delete")],
    ),
    dialog.content(ask, [], [
      dialog.title(ask, [], [html.text("Delete this board?")]),
      dialog.description(ask, [], [
        html.text("Its cards and history are gone for the whole team."),
      ]),
      dialog.footer(False, [], [
        dialog.close(ask, dialog.Quiet, None, [], [html.text("Cancel")]),
        dialog.close(
          ask,
          dialog.Solid,
          Some("confirm"),
          [event.on_click(UserDeleted)],
          [html.text("Delete")],
        ),
      ]),
    ]),
  ])
}
