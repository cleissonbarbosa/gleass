import gleam/option
import gleass/select
import gleass_docs/app.{type Model, type Msg, UserPickedRole}
import gleass_docs/ui
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

/// A select
///
/// The list swells out of its button. Open it with the pointer or the
/// keyboard, and type to jump to an option.
pub fn role(model: Model) -> Element(Msg) {
  html.div([attribute.class("flex flex-col items-center gap-4")], [
    select.new("Role", [
      select.option("admin", "Administrator"),
      select.option("editor", "Editor"),
      select.option("viewer", "Viewer"),
      select.disabled_option("owner", "Owner"),
    ])
      |> select.placeholder("Pick a role")
      |> select.value(model.role)
      |> select.on_change(UserPickedRole)
      |> select.view,
    ui.status("Role: " <> option.unwrap(model.role, "none")),
  ])
}
