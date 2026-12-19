import gleam/int
import gleam/list
import gleass/button
import gleass/toast
import gleass_docs/app.{
  type Model, type Msg, UserClearedToasts, UserFlippedToasts, UserToasted,
}
import gleass_docs/ui
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

/// Toasts
///
/// `toast.show` is an effect: `update` returns it, with an action or a cancel
/// button whose message comes back to `update`. A loading toast is replaced
/// by the next toast of the same `id`. The toaster renders the stack; hover
/// or focus it (F6 jumps there) to open it into a list. Choose Warning and
/// press Retry. The button stays pending until `toast.update` replaces the
/// notification, unless you have already dismissed it.
///
/// stage: plain
pub fn kinds(model: Model) -> Element(Msg) {
  let kinds = [
    toast.Plain,
    toast.Success,
    toast.Info,
    toast.Warning,
    toast.Error,
    toast.Loading,
  ]
  html.div([attribute.class("flex flex-col items-center gap-4")], [
    html.div(
      [attribute.class("flex flex-wrap justify-center gap-2")],
      list.map(kinds, fn(kind) {
        button.new()
        |> button.size(button.Sm)
        |> button.on_press(UserToasted(kind))
        |> button.view([], [html.text(app.kind_name(kind))])
      }),
    ),
    html.div([attribute.class("flex gap-2")], [
      ui.control("Clear all", UserClearedToasts),
      ui.control(
        case model.toasts_below {
          True -> "Stack: bottom"
          False -> "Stack: top"
        },
        UserFlippedToasts,
      ),
    ]),
    ui.status(
      "Shown: " <> int.to_string(model.toasts) <> " · last: " <> model.toasted,
    ),
    toast.toaster()
      |> toast.side(case model.toasts_below {
        True -> toast.Bottom
        False -> toast.Top
      })
      |> toast.title("Notifications")
      |> toast.pending_announcement("Syncing")
      |> toast.label("Notifications")
      |> toast.view,
  ])
}
