// A small second entry for the gallery's browser tests. Unlike rendered HTML,
// the browser exposes the live values the SDK reads from Lustre properties.
// The model counts requested changes but keeps its original values.
import gleam/int
import gleam/option.{Some}
import gleass
import gleass/accordion
import gleass/button
import gleass/carousel
import gleass/date_reel
import gleass/dialog
import gleass/dropdown_menu
import gleass/file_picker
import gleass/input
import gleass/menu
import gleass/popover
import gleass/search
import gleass/select
import gleass/tab_panels
import gleass/textarea
import lustre
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

pub fn main() -> Nil {
  gleass.register()
  let app = lustre.simple(fn(_) { 0 }, fn(n, _) { n + 1 }, view)
  let assert Ok(_) = lustre.start(app, "#app", Nil)
  Nil
}

fn refused(_) {
  Nil
}

fn view(count: Int) -> Element(Nil) {
  let list = accordion.new() |> accordion.variant(accordion.Tiles)
  let dialog = dialog.new() |> dialog.open(False) |> dialog.on_change(refused)
  html.main([attribute.class("flex max-w-xl flex-col gap-6")], [
    html.p([attribute.id("requests")], [html.text(int.to_string(count))]),
    input.new()
      |> input.value("fixed")
      |> input.on_change(refused)
      |> input.view([attribute.aria_label("Title")]),
    textarea.new()
      |> textarea.value("draft")
      |> textarea.on_change(refused)
      |> textarea.view([attribute.aria_label("Note")]),
    file_picker.new("Upload")
      |> file_picker.files([])
      |> file_picker.on_change(refused)
      |> file_picker.view([]),
    select.new("Size", [
      select.option("s", "Small"),
      select.option("l", "Large"),
    ])
      |> select.value(Some("l"))
      |> select.on_change(refused)
      |> select.view,
    list
      |> accordion.value(["b"])
      |> accordion.on_change(refused)
      |> accordion.view([
        accordion.item(list, "a", [html.text("A")], [html.text("First")]),
        accordion.item(list, "b", [html.text("B")], [html.text("Second")]),
      ]),
    carousel.new()
      |> carousel.label("Slides")
      |> carousel.slide_size("360px")
      |> carousel.page(2)
      |> carousel.playing(True)
      |> carousel.interval(60_000)
      |> carousel.on_page_change(refused)
      |> carousel.on_playing_change(refused)
      |> carousel.view([html.text("A"), html.text("B"), html.text("C")]),
    tab_panels.new("Panel", [
      tab_panels.tab("first", "First", [html.text("One")]),
      tab_panels.tab("second", "Second", [html.text("Two")]),
    ])
      |> tab_panels.value("first")
      |> tab_panels.on_change(refused)
      |> tab_panels.view,
    date_reel.new()
      |> date_reel.mode(date_reel.Date)
      |> date_reel.label("Day")
      |> date_reel.intro(False)
      |> date_reel.value(Some("2026-08-05"))
      |> date_reel.on_change(refused)
      |> date_reel.view,
    dialog.view(dialog, [
      dialog.trigger(dialog, button.new(), [], [html.text("Open dialog")]),
      dialog.content(dialog, [], [
        dialog.title(dialog, [], [html.text("Dialog")]),
      ]),
    ]),
    popover.new("Open popover")
      |> popover.open(False)
      |> popover.on_open_change(refused)
      |> popover.view([html.text("Popover")]),
    menu.new([html.text("Open menu")])
      |> menu.open(False)
      |> menu.on_open_change(refused)
      |> menu.view([menu.item("a", "A")]),
    dropdown_menu.new("Open dropdown")
      |> dropdown_menu.open(False)
      |> dropdown_menu.on_open_change(refused)
      |> dropdown_menu.view([menu.item("a", "A")]),
    search.new("Search", query: "find", on_query: refused) |> search.view,
  ])
}
