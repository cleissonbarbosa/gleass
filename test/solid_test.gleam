import gleam/list
import gleam/option.{Some}
import gleam/string
import gleass/button
import gleass/dialog
import gleass/glass
import gleass/input
import gleass/tab_panels
import gleass/tabs
import gleass/textarea
import lustre/element
import lustre/element/html

pub fn opaque_surfaces_keep_the_canvas_but_stop_the_layer_test() {
  let pane = dialog.new() |> dialog.solid(True)
  [
    button.new() |> button.solid(True) |> button.view([], [html.text("Send")]),
    input.new() |> input.solid(True) |> input.view([]),
    textarea.new() |> textarea.solid(True) |> textarea.view([]),
    dialog.trigger(pane, button.new(), [], [html.text("Open")]),
    dialog.content(pane, [], []),
  ]
  |> list.each(fn(control) {
    let html = element.to_string(control)
    assert string.contains(html, "data-layer-disabled=\"true\"")
    assert string.contains(html, " bg-white ")
    assert string.contains(html, " dark:bg-neutral-800 ")
    assert !string.contains(html, "backdrop-blur")
  })
}

pub fn opaque_tinted_buttons_keep_their_colour_test() {
  let html =
    button.new()
    |> button.material(glass.Tinted)
    |> button.class("bg-sky-700 text-white")
    |> button.solid(True)
    |> button.view([], [html.text("Send")])
    |> element.to_string
  assert string.contains(html, "bg-sky-700 text-white")
  assert !string.contains(html, "bg-white")
}

pub fn opaque_strips_show_the_selected_highlight_test() {
  [
    tabs.new("Time", [tabs.tab("day", "Day")])
      |> tabs.solid(True)
      |> tabs.value(Some("day"))
      |> tabs.view,
    tab_panels.new("Time", [tab_panels.tab("day", "Day", [])])
      |> tab_panels.solid(True)
      |> tab_panels.view,
  ]
  |> list.each(fn(strip) {
    let html = element.to_string(strip)
    assert string.contains(html, "data-lens-disabled=\"true\"")
    assert string.contains(html, "data-lens-value=\"day\"")
    assert string.contains(html, "data-glass-highlight")
    assert string.contains(html, "bg-neutral-100")
  })
}
