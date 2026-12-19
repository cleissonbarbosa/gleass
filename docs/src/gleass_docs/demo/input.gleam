import gleass/field
import gleass/glass
import gleass/input
import gleass_docs/app.{
  type Model, type Msg, ProfileChecked, UserSubmittedEmail, UserToggledTaken,
  UserTypedEmail,
}
import gleass_docs/ui
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html
import lustre/event

/// A field with its errors
///
/// The clear button is a droplet that rises out of the field once there is
/// something to clear. The browser's own checks show their messages, and so
/// does one of the app's, while the app says the value is wrong.
///
/// stage: plain
pub fn email(model: Model) -> Element(Msg) {
  html.form(
    [
      attribute.class("flex w-full max-w-md flex-col items-start gap-4"),
      event.on_submit(fn(_) { UserSubmittedEmail }),
    ],
    [
      field.view(
        [
          field.name("email"),
          attribute.class("flex w-full flex-col gap-1.5"),
          ..case model.taken {
            True -> [field.invalid(True)]
            False -> []
          }
        ],
        [
          field.label([attribute.class("px-1 text-[13px] font-medium")], [
            html.text("Email"),
          ]),
          input.new()
            |> input.value(model.email)
            |> input.on_change(UserTypedEmail)
            |> input.clear_label("Clear the email")
            |> input.view([
              attribute.type_("email"),
              attribute.required(True),
              attribute.placeholder("you@example.com"),
            ]),
          input.error(input.ValueMissing, "Type your email."),
          input.error(input.TypeMismatch, "That is not an email."),
          ..case model.taken {
            True -> [input.error(input.Own, "That email is taken.")]
            False -> []
          }
        ],
      ),
      html.div([attribute.class("flex flex-wrap items-center gap-3")], [
        html.button(
          [attribute.type_("submit"), attribute.class("demo-control")],
          [html.text("Send")],
        ),
        ui.control(
          case model.taken {
            True -> "Mark as free"
            False -> "Mark as taken"
          },
          UserToggledTaken,
        ),
      ]),
      ui.status("Sent: " <> model.sent),
    ],
  )
}

/// Adornments and looks
///
/// Text before and after the value, and a small read-only field in tinted
/// glass.
///
/// stage: plain
pub fn looks(_model: Model) -> Element(Msg) {
  html.div([attribute.class("flex w-full max-w-md flex-col gap-4")], [
    input.new()
      |> input.size(input.Lg)
      |> input.start(html.text("https://"))
      |> input.end(html.text(".com"))
      |> input.default_value("example")
      |> input.clear_label("Clear the site")
      |> input.view([attribute.aria_label("Site")]),
    input.new()
      |> input.size(input.Sm)
      |> input.material(glass.Tinted)
      |> input.class("bg-neutral-900 text-white")
      |> input.default_value("read only")
      |> input.view([attribute.readonly(True), attribute.aria_label("Fixed")]),
  ])
}

/// Stacked fields
///
/// Press Check with all three fields empty. Each message makes room for
/// itself and stays until its field is valid. The email error also shows
/// how to put an icon beside the message.
///
/// stage: plain
pub fn stacked(model: Model) -> Element(Msg) {
  let row = [attribute.class("flex flex-col gap-1.5")]
  let control = input.new() |> input.class("w-full")
  html.form(
    [
      attribute.class("flex w-full max-w-md flex-col gap-4"),
      event.on_input(fn(_) { ProfileChecked(False) }),
      event.on_submit(fn(_) { ProfileChecked(True) }),
    ],
    [
      field.view(row, [
        field.label([], [html.text("Name")]),
        input.view(control, [attribute.required(True)]),
        input.inline_error(input.ValueMissing, "Enter your name."),
      ]),
      field.view(row, [
        field.label([], [html.text("Contact email")]),
        input.view(control, [attribute.type_("email"), attribute.required(True)]),
        input.inline_error_element(
          input.AnyProblem,
          [attribute.class("flex gap-2 text-sm text-red-600 dark:text-red-400")],
          [
            html.span([attribute.aria_hidden(True)], [html.text("⚠")]),
            html.text("Enter a valid email address."),
          ],
        ),
      ]),
      field.view(row, [
        field.label([], [html.text("Team")]),
        input.view(control, [attribute.required(True)]),
        input.inline_error(input.ValueMissing, "Enter your team name."),
      ]),
      html.button(
        [attribute.type_("submit"), attribute.class("demo-control self-start")],
        [html.text("Check")],
      ),
      case model.profile_valid {
        True -> ui.status("All three fields are valid.")
        False -> element.none()
      },
    ],
  )
}
