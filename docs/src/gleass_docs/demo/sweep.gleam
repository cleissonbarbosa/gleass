import gleam/int
import gleass/action_button
import gleass/button
import gleass/slide_to_confirm
import gleass/sweep
import gleass_docs/app.{
  type Model, type Msg, UserConfirmedUnlock, UserPressedSign, UserResetSign,
}
import gleass_docs/ui
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

/// Turning the page
///
/// A wave crosses the page and the change happens behind it. `update` begins
/// the turn at the button with `sweep.begin`, and lands it with
/// `sweep.land` and the message that changes the page. The slide pulls the
/// wave along with it (`sweep.pull`).
///
/// stage: bare
pub fn turn(model: Model) -> Element(Msg) {
  let page = case model.turned % 2 {
    0 -> "bg-white text-neutral-900"
    _ -> "bg-linear-to-br from-sky-100 to-indigo-200 text-neutral-900"
  }
  html.div(
    [
      attribute.class(
        "flex w-full flex-col items-center gap-6 rounded-3xl p-8 " <> page,
      ),
    ],
    [
      html.div([attribute.class("flex flex-wrap items-center gap-4")], [
        action_button.new("Sign")
          |> action_button.state(model.sign)
          |> action_button.pending_label("Signing")
          |> action_button.success_label("Signed")
          |> action_button.on_press(UserPressedSign)
          |> action_button.view([attribute.id("sweep-sign")]),
        button.new()
          |> button.size(button.Sm)
          |> button.on_press(UserResetSign)
          |> button.view([], [html.text("Again")]),
      ]),
      html.div([attribute.class("w-full max-w-md")], [
        slide_to_confirm.new("Slide to unlock")
        |> slide_to_confirm.state(model.unlock)
        |> slide_to_confirm.pending_label("Unlocking")
        |> slide_to_confirm.success_label("Unlocked")
        |> slide_to_confirm.on_confirm(UserConfirmedUnlock)
        |> slide_to_confirm.view([
          attribute.id("sweep-slide"),
          sweep.new() |> sweep.from(sweep.Left) |> sweep.pull,
        ]),
      ]),
      ui.status("Pages turned: " <> int.to_string(model.turned)),
    ],
  )
}
