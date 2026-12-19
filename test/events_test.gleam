// Rendering to HTML leaves out event handlers. Run them through the same
// Lustre decoder the browser uses and check the message reaching update.
import gleam/json.{type Json}
import gleam/option.{type Option, None, Some}
import gleass/accordion
import gleass/action_button
import gleass/button
import gleass/button_group
import gleass/carousel
import gleass/checkbox
import gleass/date_reel
import gleass/dialog
import gleass/dropdown_menu
import gleass/file_picker
import gleass/input
import gleass/menu
import gleass/popover
import gleass/range_slider
import gleass/search
import gleass/select
import gleass/slide_to_confirm
import gleass/switch
import gleass/tab_panels
import gleass/tabs
import gleass/textarea
import lustre
import lustre/dev/query
import lustre/dev/simulate
import lustre/element.{type Element}
import lustre/element/html

fn send(
  node: Element(msg),
  tag: String,
  name: String,
  detail: List(#(String, Json)),
) -> Option(msg) {
  lustre.simple(
    init: fn(_) { None },
    update: fn(_, msg) { Some(msg) },
    view: fn(_) { node },
  )
  |> simulate.start(Nil)
  |> simulate.event(on: query.element(query.tag(tag)), name: name, data: [
    #("detail", json.object(detail)),
  ])
  |> simulate.model
}

fn change(
  node: Element(msg),
  tag: String,
  event: String,
  value: Json,
  reason: String,
) -> Option(msg) {
  send(node, tag, event, [#("value", value), #("reason", json.string(reason))])
}

fn keep(value: a) -> a {
  value
}

pub fn button_press_test() {
  let button = button.new() |> button.on_press("save")
  assert send(button.view(button, [], []), "ui-button", "action", [])
    == Some("save")
  assert send(
      button.view_as(button, html.button, [], []),
      "button",
      "click",
      [],
    )
    == Some("save")
}

pub fn button_group_press_test() {
  let view =
    button_group.new()
    |> button_group.view([
      button_group.item([html.text("Copy")]) |> button_group.on_press("copy"),
    ])
  assert send(view, "button", "click", []) == Some("copy")
}

pub fn action_button_press_test() {
  let button = action_button.new("Go") |> action_button.on_press("go")
  assert send(action_button.view(button, []), "button", "click", [])
    == Some("go")
  let busy =
    button
    |> action_button.state(action_button.Pending)
    |> action_button.view([])
  assert send(busy, "button", "click", []) == None
}

pub fn slide_confirmation_test() {
  let view =
    slide_to_confirm.new("Send")
    |> slide_to_confirm.on_confirm("send")
    |> slide_to_confirm.view([])
  assert send(view, "div", "confirm", []) == Some("send")
}

pub fn checkbox_change_test() {
  let view =
    checkbox.new("One") |> checkbox.on_change(keep) |> checkbox.view([])
  assert change(view, "ui-checkbox", "checkedchange", json.bool(True), "press")
    == Some(True)
  assert change(
      view,
      "ui-checkbox",
      "checkedchange",
      json.string("indeterminate"),
      "imperative",
    )
    == Some(False)
}

pub fn switch_change_test() {
  let view = switch.new("One") |> switch.on_change(keep) |> switch.view([])
  assert change(view, "ui-switch", "checkedchange", json.bool(False), "press")
    == Some(False)
  assert change(
      view,
      "ui-switch",
      "checkedchange",
      json.string("false"),
      "press",
    )
    == None
}

pub fn slider_step_and_drag_test() {
  let view =
    range_slider.new("Volume")
    |> range_slider.on_change(keep)
    |> range_slider.view([])
  assert change(view, "ui-slider", "valuechange", json.int(42), "step-key")
    == Some(42.0)
  assert change(view, "ui-slider", "valuechange", json.float(7.5), "drag")
    == Some(7.5)
}

pub fn segmented_control_change_test() {
  let view =
    tabs.new("Period", [tabs.tab("day", "Day")])
    |> tabs.on_change(keep)
    |> tabs.view
  assert change(
      view,
      "ui-segmented-control",
      "valuechange",
      json.string("day"),
      "list-navigation",
    )
    == Some("day")
}

pub fn tab_panel_change_test() {
  let view =
    tab_panels.new("Panel", [tab_panels.tab("notes", "Notes", [])])
    |> tab_panels.on_change(keep)
    |> tab_panels.view
  assert change(
      view,
      "ui-tabs",
      "valuechange",
      json.string("notes"),
      "item-press",
    )
    == Some("notes")
}

pub fn input_type_and_clear_test() {
  let view = input.new() |> input.on_change(keep) |> input.view([])
  assert change(
      view,
      "ui-input",
      "valuechange",
      json.string("email"),
      "input-change",
    )
    == Some("email")
  assert change(view, "ui-input", "valuechange", json.string(""), "clear-press")
    == Some("")
}

pub fn input_error_visibility_test() {
  let view =
    input.error_element(
      input.Own,
      [html.text("Taken")],
      hide_after: 0,
      class: "",
      attributes: [input.on_error_shown(keep)],
    )
  assert send(view, "div", "pillchange", [#("shown", json.bool(True))])
    == Some(True)
  assert send(view, "div", "pillchange", [#("shown", json.bool(False))])
    == Some(False)
}

pub fn textarea_change_test() {
  let view = textarea.new() |> textarea.on_change(keep) |> textarea.view([])
  assert change(
      view,
      "ui-textarea",
      "valuechange",
      json.string("a\nb"),
      "input-change",
    )
    == Some("a\nb")
}

pub fn date_reel_change_and_empty_test() {
  let reel = date_reel.new() |> date_reel.on_change(keep)
  let date = reel |> date_reel.mode(date_reel.Date) |> date_reel.view
  let time = reel |> date_reel.mode(date_reel.Time) |> date_reel.view
  assert change(
      date,
      "ui-date-input",
      "valuechange",
      json.string("2026-03-12"),
      "imperative",
    )
    == Some(Some("2026-03-12"))
  assert change(
      time,
      "ui-time-input",
      "valuechange",
      json.null(),
      "input-change",
    )
    == Some(None)
}

// File instances don't survive the simulation's JSON round trip. The gallery
// exercises real Files and rejection reasons in the browser.
pub fn file_picker_changes_and_rejections_test() {
  let view =
    file_picker.new("Choose")
    |> file_picker.on_change(fn(_) { "changed" })
    |> file_picker.on_reject(fn(_) { "rejected" })
    |> file_picker.view([])
  let empty = json.preprocessed_array([])
  assert change(view, "ui-file-input", "valuechange", empty, "remove-press")
    == Some("changed")
  assert send(view, "ui-file-input", "reject", [#("value", empty)])
    == Some("rejected")
  let invalid = json.preprocessed_array([json.string("not a File")])
  assert change(view, "ui-file-input", "valuechange", invalid, "drop") == None
}

pub fn select_picks_and_clears_test() {
  let view =
    select.new("Role", [select.option("owner", "Owner")])
    |> select.on_change(keep)
    |> select.view
  assert change(
      view,
      "ui-select",
      "valuechange",
      json.string("owner"),
      "item-press",
    )
    == Some(Some("owner"))
  assert change(view, "ui-select", "valuechange", json.null(), "imperative")
    == Some(None)
}

pub fn accordion_change_test() {
  let view = accordion.new() |> accordion.on_change(keep) |> accordion.view([])
  let value = json.array(["a", "b"], json.string)
  assert change(view, "ui-accordion", "valuechange", value, "trigger-press")
    == Some(["a", "b"])
}

pub fn dialog_open_change_test() {
  let view = dialog.new() |> dialog.on_open_change(keep) |> dialog.view([])
  assert change(
      view,
      "ui-dialog",
      "openchange",
      json.bool(True),
      "trigger-press",
    )
    == Some(True)
}

pub fn dialog_close_details_test() {
  let view = dialog.new() |> dialog.on_change(keep) |> dialog.view([])
  assert send(view, "ui-dialog", "openchange", [
      #("value", json.bool(False)),
      #("reason", json.string("close-press")),
      #("returnValue", json.string("confirm")),
    ])
    == Some(dialog.Change(False, "close-press", Some("confirm")))
  assert change(view, "ui-dialog", "openchange", json.bool(False), "escape-key")
    == Some(dialog.Change(False, "escape-key", None))
}

pub fn dialog_refused_dismissal_test() {
  let view = dialog.new() |> dialog.on_dismiss_attempt(keep) |> dialog.view([])
  assert send(view, "ui-dialog", "dismissattempt", [
      #("reason", json.string("outside-press")),
    ])
    == Some(dialog.OutsidePress)
}

pub fn dialog_close_action_test() {
  let view =
    dialog.close_action(
      dialog.new(),
      dialog.Solid,
      None,
      dialog.Idle,
      "save",
      [],
      [html.text("Save")],
    )
  assert send(view, "ui-dialog-close", "action", []) == Some("save")
}

pub fn popover_open_change_test() {
  let view =
    popover.new("Open") |> popover.on_open_change(keep) |> popover.view([])
  assert change(
      view,
      "ui-popover",
      "openchange",
      json.bool(False),
      "escape-key",
    )
    == Some(False)
}

pub fn menu_open_and_action_test() {
  let view =
    menu.new([html.text("Menu")])
    |> menu.on_open_change(fn(_) { "opened" })
    |> menu.on_action(keep)
    |> menu.view([menu.item("copy", "Copy")])
  assert change(view, "ui-menu", "openchange", json.bool(True), "trigger-press")
    == Some("opened")
  assert send(view, "ui-menu", "action", [#("value", json.string("copy"))])
    == Some("copy")
}

pub fn menu_checkbox_and_radio_changes_test() {
  let view =
    menu.new([html.text("Options")])
    |> menu.view([
      menu.checkbox("pin", "Pin", checked: False, on_change: fn(pin) {
        case pin {
          True -> "pin"
          False -> "unpin"
        }
      }),
      menu.radios(value: "a", on_change: keep, choices: [
        #("a", "A"),
        #("b", "B"),
      ]),
    ])
  assert change(
      view,
      "ui-menu-checkbox-item",
      "checkedchange",
      json.bool(True),
      "item-press",
    )
    == Some("pin")
  assert change(
      view,
      "ui-menu-radio-group",
      "valuechange",
      json.string("b"),
      "item-press",
    )
    == Some("b")
}

pub fn dropdown_open_and_action_test() {
  let view =
    dropdown_menu.new("More")
    |> dropdown_menu.on_open_change(fn(_) { "closed" })
    |> dropdown_menu.on_action(keep)
    |> dropdown_menu.view([menu.item("copy", "Copy")])
  assert change(view, "ui-menu", "openchange", json.bool(False), "escape-key")
    == Some("closed")
  assert send(view, "ui-menu", "action", [#("value", json.string("copy"))])
    == Some("copy")
}

pub fn search_query_and_action_test() {
  let view =
    search.new("Find", query: "no", on_query: keep)
    |> search.layers([
      search.layer("apps", "Apps", html.text(""), [
        search.item("notes", "Notes"),
      ]),
    ])
    |> search.on_action(fn(item, layer) { layer <> "/" <> item })
    |> search.view
  assert change(
      view,
      "ui-command",
      "querychange",
      json.string("new"),
      "input-change",
    )
    == Some("new")
  assert send(view, "ui-command", "action", [
      #("value", json.string("apps:notes")),
    ])
    == Some("apps/notes")
  assert send(view, "ui-command", "action", [
      #("value", json.string("apps:gone")),
    ])
    == None
}

pub fn search_layer_choice_test() {
  let view =
    search.new("Find", query: "", on_query: Some)
    |> search.layers([
      search.layer("apps", "Apps", html.text(""), []),
      search.layer("files", "Files", html.text(""), []),
    ])
    |> search.chosen(None, keep)
    |> search.view
  assert send(view, "button", "click", []) == Some(Some("apps"))
}

type CarouselMsg {
  Turning(Int)
  Settled(Int)
  Playing(Bool)
}

pub fn carousel_page_settle_and_play_test() {
  let view =
    carousel.new()
    |> carousel.on_page_change(Turning)
    |> carousel.on_page_settle(Settled)
    |> carousel.on_playing_change(Playing)
    |> carousel.view([html.text("A"), html.text("B")])
  assert change(view, "ui-carousel", "pagechange", json.int(2), "next-press")
    == Some(Turning(2))
  assert send(view, "ui-carousel", "pagechangecomplete", [
      #("value", json.int(2)),
    ])
    == Some(Settled(2))
  assert change(
      view,
      "ui-carousel",
      "playingchange",
      json.bool(True),
      "toggle-press",
    )
    == Some(Playing(True))
}
