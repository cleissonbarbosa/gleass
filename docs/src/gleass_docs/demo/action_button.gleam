import gleass/action_button
import gleass/glass
import gleass_docs/app.{
  type Model, type Msg, UserPressedDeploy, UserPressedSync, UserResetDeploy,
}
import gleass_docs/ui
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

/// An action that succeeds
///
/// Your model holds the button's `State`. Pressed, `update` makes it
/// `Pending` and starts the work; when the work is done, `Success`.
pub fn succeeds(model: Model) -> Element(Msg) {
  html.div([attribute.class("flex flex-col items-center gap-4")], [
    action_button.new("Deploy")
      |> action_button.state(model.deploy)
      |> action_button.pending_label("Deploying")
      |> action_button.success_label("Deployed")
      |> action_button.on_press(UserPressedDeploy)
      |> action_button.view([]),
    ui.control("Start over", UserResetDeploy),
  ])
}

/// An action that fails
///
/// Back to `Idle` with `failed(True)`: the button shakes and says so, and can
/// be pressed again.
///
/// stage: plain
pub fn fails(model: Model) -> Element(Msg) {
  action_button.new("Sync")
  |> action_button.material(glass.Tinted)
  |> action_button.class("bg-neutral-900 text-white")
  |> action_button.state(model.sync)
  |> action_button.failed(model.sync_failed)
  |> action_button.pending_label("Syncing")
  |> action_button.error_label("Failed, try again")
  |> action_button.on_press(UserPressedSync)
  |> action_button.view([])
}
