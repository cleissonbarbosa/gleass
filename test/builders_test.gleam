import gleam/list
import gleam/option.{None, Some}
import gleam/string
import gleass/accordion
import gleass/carousel
import gleass/date_reel
import gleass/dialog
import gleass/dropdown_menu
import gleass/file_picker
import gleass/menu
import gleass/popover
import gleass/search
import gleass/select
import gleass/tab_panels
import gleass/tabs
import gleass/toast
import lustre/attribute
import lustre/dev/query
import lustre/element
import lustre/element/html

pub fn class_calls_accumulate_test() {
  let added = [
    accordion.new()
      |> accordion.class("first")
      |> accordion.class("second")
      |> accordion.view([]),
    date_reel.new()
      |> date_reel.class("first")
      |> date_reel.class("second")
      |> date_reel.view,
    dropdown_menu.new("Actions")
      |> dropdown_menu.class("first")
      |> dropdown_menu.class("second")
      |> dropdown_menu.view([]),
    file_picker.new("Pick")
      |> file_picker.class("first")
      |> file_picker.class("second")
      |> file_picker.view([]),
    menu.new([]) |> menu.class("first") |> menu.class("second") |> menu.view([]),
    popover.new("Open")
      |> popover.class("first")
      |> popover.class("second")
      |> popover.view([]),
    search.new("Find", query: "", on_query: fn(_) { Nil })
      |> search.class("first")
      |> search.class("second")
      |> search.view,
    select.new("Pick", [])
      |> select.class("first")
      |> select.class("second")
      |> select.view,
    toast.toaster()
      |> toast.class("first")
      |> toast.class("second")
      |> toast.view,
  ]
  list.each(added, fn(view) {
    assert string.contains(element.to_string(view), "first second")
  })
}

pub fn select_width_and_form_options_test() {
  let base = select.new("Role", [])
  assert query.has(select.view(base), query.class("w-64"))
  let view =
    base
    |> select.class("w-48")
    |> select.attributes([attribute.id("role")])
    |> select.attributes([attribute.aria_describedby("hint")])
    |> select.required(True)
    |> select.view
  assert query.has(view, query.class("w-48"))
  assert !query.has(view, query.class("w-64"))
  assert query.has(
    view,
    query.and(query.tag("ui-select"), query.attribute("required", "")),
  )
  assert query.has(
    view,
    query.and(query.id("role"), query.aria("describedby", "hint")),
  )
}

pub fn custom_attributes_reach_the_expected_control_test() {
  let attrs = [attribute.id("own")]
  let views = [
    #(
      "button",
      select.new("Pick", []) |> select.attributes(attrs) |> select.view,
    ),
    #(
      "ui-accordion",
      accordion.new() |> accordion.attributes(attrs) |> accordion.view([]),
    ),
    #(
      "ui-carousel",
      carousel.new() |> carousel.attributes(attrs) |> carousel.view([]),
    ),
    #(
      "ui-date-input",
      date_reel.new() |> date_reel.attributes(attrs) |> date_reel.view,
    ),
    #(
      "ui-time-input",
      date_reel.new()
        |> date_reel.mode(date_reel.Time)
        |> date_reel.attributes(attrs)
        |> date_reel.view,
    ),
    #("ui-dialog", dialog.new() |> dialog.attributes(attrs) |> dialog.view([])),
    #(
      "button",
      dropdown_menu.new("More")
        |> dropdown_menu.attributes(attrs)
        |> dropdown_menu.view([]),
    ),
    #(
      "button",
      menu.new([html.text("Actions")])
        |> menu.attributes(attrs)
        |> menu.view([]),
    ),
    #(
      "button",
      popover.new("Open") |> popover.attributes(attrs) |> popover.view([]),
    ),
    #(
      "input",
      search.new("Find", query: "", on_query: fn(_) { Nil })
        |> search.attributes(attrs)
        |> search.view,
    ),
    #(
      "ui-segmented-control",
      tabs.new("Tabs", []) |> tabs.attributes(attrs) |> tabs.view,
    ),
    #(
      "ui-tabs-list",
      tab_panels.new("Panels", [])
        |> tab_panels.attributes(attrs)
        |> tab_panels.view,
    ),
  ]
  list.each(views, fn(entry) {
    let #(tag, view) = entry
    assert query.has(view, query.and(query.tag(tag), query.id("own")))
  })
}

pub fn none_does_not_select_the_empty_string_tab_test() {
  let tabs = tabs.new("Period", [tabs.tab("", "All"), tabs.tab("a", "A")])
  let highlight = query.attribute("data-glass-highlight", "")
  assert !query.has(tabs |> tabs.value(None) |> tabs.view, highlight)
  assert query.has(tabs |> tabs.value(Some("")) |> tabs.view, highlight)
}

pub fn tab_panels_fall_back_to_an_enabled_tab_test() {
  let locked = tab_panels.tab("", "Locked", []) |> tab_panels.disabled
  let panels =
    tab_panels.new("Pages", [
      locked,
      tab_panels.tab("a", "First", []),
      tab_panels.tab("b", "Second", []),
    ])
  let highlight = query.attribute("data-glass-highlight", "")
  list.each(["", "missing"], fn(value) {
    let view = panels |> tab_panels.value(value) |> tab_panels.view
    assert query.has(
      view,
      query.and(query.tag("ui-tabs"), query.attribute("value", "a")),
    )
    assert query.has(view, query.attribute("data-lens-value", "a"))
    assert query.has(view, highlight)
  })
  let none = tab_panels.new("Pages", [locked]) |> tab_panels.view
  assert !query.has(none, highlight)
  assert !query.has(
    none,
    query.and(query.tag("ui-tabs"), query.attribute("value", "")),
  )
}

pub fn duplicate_values_keep_the_first_tab_and_panel_test() {
  let strip =
    tabs.new("Period", [tabs.tab("a", "First"), tabs.tab("a", "Duplicate")])
    |> tabs.view
    |> element.to_string
  let panels =
    tab_panels.new("Pages", [
      tab_panels.tab("a", "First", [html.text("First panel")]),
      tab_panels.tab("a", "Duplicate", [html.text("Duplicate panel")]),
    ])
    |> tab_panels.view
    |> element.to_string
  assert string.contains(strip, "First")
  assert !string.contains(strip, "Duplicate")
  assert string.contains(panels, "First panel")
  assert !string.contains(panels, "Duplicate")
}
