import gleass/menu
import gleass/popup
import gleass_docs/app.{
  type Model, type Msg, UserChose, UserPickedDensity, UserPinned,
  UserToggledSolid,
}
import gleass_docs/ui
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

/// A menu its button grows into
///
/// Items, a checkbox, a group of radios and a submenu, all held in your
/// model.
pub fn more(model: Model) -> Element(Msg) {
  html.div([attribute.class("flex flex-col items-center gap-4")], [
    menu.new([ui.ellipsis_icon()])
      |> menu.aria_label("More")
      |> menu.trigger_class("w-12 px-0")
      |> menu.align(popup.End)
      |> menu.on_action(UserChose)
      |> menu.view([
        menu.item("save", "Save to library") |> menu.shortcut("⌘S"),
        menu.checkbox(
          "pinned",
          "Pinned",
          checked: model.pinned,
          on_change: UserPinned,
        ),
        menu.group("Density", [
          menu.radios(
            value: model.density,
            on_change: UserPickedDensity,
            choices: [
              #("compact", "Compact"),
              #("comfortable", "Comfortable"),
            ],
          ),
        ]),
        menu.separator(),
        menu.sub("Move to", [
          menu.item("archive", "Archive"),
          menu.item("trash", "Trash"),
        ]),
        menu.item("remove", "Delete") |> menu.destructive,
      ]),
    ui.status("Chose: " <> model.chose <> " · density: " <> model.density),
  ])
}

/// Glass or opaque
///
/// A settings menu that turns opaque from inside itself: the open menu keeps
/// its highlighted item and the keyboard's focus as it changes. An opaque
/// popup bends nothing behind it, for a busy page or a reader who asks for
/// less transparency.
///
/// stage: backdrop
pub fn settings(model: Model) -> Element(Msg) {
  html.div([attribute.class("flex flex-col items-center gap-4")], [
    menu.new([html.text("Settings")])
      |> menu.solid(model.solid)
      |> menu.on_action(UserChose)
      |> menu.view([
        menu.checkbox(
          "solid",
          "Opaque menus",
          checked: model.solid,
          on_change: UserToggledSolid,
        ),
        menu.separator(),
        menu.item("account", "Account…"),
        menu.item("privacy", "Privacy…"),
        menu.sub("Appearance", [
          menu.item("light", "Light"),
          menu.item("dark", "Dark"),
        ]),
      ]),
    ui.status(case model.solid {
      True -> "Menus: opaque"
      False -> "Menus: glass"
    }),
  ])
}
