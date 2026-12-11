import gleass/tab_panels
import gleass/textarea
import gleass_docs/app.{
  type Model, type Msg, UserPickedItemTab, UserTypedItemNote,
}
import gleass_docs/ui
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

/// A library item
///
/// A book's overview and your notes on it. The arrow keys move between the
/// tabs and Tab goes on into the panel; a note you start is still there when
/// you come back to it.
///
/// stage: plain
pub fn book(model: Model) -> Element(Msg) {
  html.div([attribute.class("flex w-full max-w-lg flex-col gap-4")], [
    tab_panels.new("The Glass Orchard", [
      tab_panels.tab("overview", "Overview", [overview()]),
      tab_panels.tab("notes", "Notes", [notes(model)]),
      tab_panels.tab("loans", "Loans", []) |> tab_panels.disabled,
    ])
      |> tab_panels.value(model.item_tab)
      |> tab_panels.on_change(UserPickedItemTab)
      |> tab_panels.view,
    ui.status("Showing: " <> model.item_tab),
  ])
}

fn overview() -> Element(msg) {
  html.div([attribute.class("flex flex-col gap-2 px-1 text-sm")], [
    html.p([attribute.class("text-base font-semibold")], [
      html.text("The Glass Orchard"),
    ]),
    html.p([attribute.class("opacity-70")], [
      html.text("Inês Varela · 2019 · Shelf 4B"),
    ]),
    html.p([], [
      html.text(
        "A glassblower's apprentice inherits an orchard where the fruit rings like bells, and has one summer to learn why.",
      ),
    ]),
  ])
}

fn notes(model: Model) -> Element(Msg) {
  textarea.new()
  |> textarea.value(model.item_note)
  |> textarea.on_change(UserTypedItemNote)
  |> textarea.class("w-full")
  |> textarea.view([
    attribute.rows(4),
    attribute.aria_label("Your notes"),
    attribute.placeholder("What did you think of it?"),
  ])
}
