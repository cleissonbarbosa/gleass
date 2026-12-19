import gleam/int
import gleam/option.{None, Some}
import gleass/button
import gleass/dialog
import gleass/glass
import gleass/input
import gleass_docs/app.{
  type Model, type Msg, PublishOpenChanged, RenameOpenChanged, UserDeleted,
  UserPublished, UserSaved,
}
import gleass_docs/ui
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html
import lustre/event

/// A dialog
///
/// Type a name and click the backdrop. The dialog stays open so you can keep
/// editing. Escape and the Close buttons still close it, and the model hears
/// about each change through `on_open_change`.
pub fn rename(model: Model) -> Element(Msg) {
  let rename =
    dialog.new()
    |> dialog.open(model.renaming)
    |> dialog.close_on_outside_press(False)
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
        input.new()
          |> input.class("w-full")
          |> input.view([
            attribute.aria_label("Board name"),
            attribute.placeholder("Board name"),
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

/// A close that waits for its work
///
/// Publish starts the work and the dialog stays open, its button pending,
/// until the model says the work is done (`close_action`). Every other
/// publish fails here: the dialog stays, ready for another try. `mod+j`
/// opens it from anywhere on the page.
pub fn publish(model: Model) -> Element(Msg) {
  let publish =
    dialog.new()
    |> dialog.shortcut("mod+j")
    |> dialog.on_open_change(PublishOpenChanged)
  html.div([attribute.class("flex flex-col items-center gap-4")], [
    dialog.view(publish, [
      dialog.trigger(publish, button.new(), [], [
        html.text("Publish"),
        dialog.keys(publish, [attribute.class("ml-2")]),
      ]),
      dialog.content(publish, [], [
        dialog.title(publish, [], [html.text("Publish the changelog?")]),
        dialog.description(publish, [], [
          html.text(case model.publishing {
            dialog.Failed -> "The server didn't answer. Try again."
            _ -> "Subscribers get it by email within the hour."
          }),
        ]),
        dialog.footer(False, [], [
          dialog.close(publish, dialog.Quiet, None, [], [html.text("Cancel")]),
          dialog.close_action(
            publish,
            dialog.Solid,
            None,
            model.publishing,
            UserPublished,
            [],
            [
              html.text(case model.publishing {
                dialog.Running -> "Publishing…"
                _ -> "Publish"
              }),
            ],
          ),
        ]),
      ]),
    ]),
    ui.status("Published " <> int.to_string(model.published) <> " times"),
  ])
}
