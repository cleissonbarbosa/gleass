import gleass/dropdown_menu
import gleass/menu
import gleass/popup
import gleass_docs/app.{type Model, type Msg, UserChose}
import gleass_docs/ui
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

/// A menu of actions
///
/// The menu swells out of its button, on a neck of glass. An item's
/// shortcut is only shown: the app binds the keys.
pub fn options(model: Model) -> Element(Msg) {
  html.div([attribute.class("flex flex-col items-center gap-4")], [
    dropdown_menu.new("Options")
      |> dropdown_menu.on_action(UserChose)
      |> dropdown_menu.view([
        menu.item("rename", "Rename"),
        menu.item("duplicate", "Duplicate") |> menu.shortcut("⌘D"),
        menu.separator(),
        menu.item("delete", "Delete") |> menu.destructive,
      ]),
    ui.status("Chose: " <> model.chose),
  ])
}

/// Over its button
///
/// `over` opens the menu on top of its button instead of below it.
pub fn over(_model: Model) -> Element(Msg) {
  dropdown_menu.new("Sort")
  |> dropdown_menu.over(popup.OverCenter)
  |> dropdown_menu.on_action(UserChose)
  |> dropdown_menu.view([
    menu.item("name", "By name"),
    menu.item("date", "By date"),
    menu.item("size", "By size"),
  ])
}
