import gleass/button_group
import gleass/dropdown_menu
import gleass/glass
import gleass/menu
import gleass_docs/app.{type Model, type Msg, UserChose, UserPressedItem}
import gleass_docs/ui
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

/// Related actions
///
/// Groups inside a group: a back button that shows its word on hover or
/// focus, and three actions, the last an icon with a label for screen readers.
pub fn actions(model: Model) -> Element(Msg) {
  html.div([attribute.class("flex flex-col items-center gap-4")], [
    button_group.new()
      |> button_group.label("Message")
      |> button_group.view([
        button_group.group(button_group.new(), [
          button_group.item([ui.back_icon()])
          |> button_group.reveal("Back")
          |> button_group.on_press(UserPressedItem("back")),
        ]),
        button_group.group(button_group.new(), [
          button_group.item([html.text("Archive")])
            |> button_group.on_press(UserPressedItem("archive")),
          button_group.item([html.text("Report")])
            |> button_group.on_press(UserPressedItem("report")),
          button_group.separator(),
          button_group.item([ui.minus_icon()])
            |> button_group.item_label("Mute")
            |> button_group.on_press(UserPressedItem("mute")),
        ]),
      ]),
    ui.status("Pressed: " <> model.pressed),
  ])
}

/// A menu out of the group
///
/// With `popup_anchor`, the group is what a dropdown menu swells out of, and
/// its `menu_trigger` item opens it.
pub fn with_menu(_model: Model) -> Element(Msg) {
  dropdown_menu.new("More")
  |> dropdown_menu.on_action(UserChose)
  |> dropdown_menu.view_on(
    button_group.new()
      |> button_group.label("Reminder")
      |> button_group.popup_anchor
      |> button_group.view([
        button_group.item([html.text("Snooze")])
          |> button_group.on_press(UserPressedItem("snooze")),
        button_group.item([ui.ellipsis_icon()])
          |> button_group.item_label("More")
          |> button_group.menu_trigger,
      ]),
    [
      menu.item("tomorrow", "Tomorrow"),
      menu.item("next-week", "Next week"),
      menu.separator(),
      menu.item("never", "Never") |> menu.destructive,
    ],
  )
}

/// Stacked
///
/// A vertical group of clear glass.
pub fn stacked(_model: Model) -> Element(Msg) {
  button_group.new()
  |> button_group.vertical(True)
  |> button_group.material(glass.Clear)
  |> button_group.label("Zoom")
  |> button_group.view([
    button_group.item([ui.plus_icon()])
      |> button_group.item_label("Zoom in")
      |> button_group.on_press(UserPressedItem("zoom in")),
    button_group.separator(),
    button_group.item([ui.minus_icon()])
      |> button_group.item_label("Zoom out")
      |> button_group.on_press(UserPressedItem("zoom out")),
  ])
}
