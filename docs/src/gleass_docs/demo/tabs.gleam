import gleam/option.{Some}
import gleass/tabs
import gleass_docs/app.{type Model, type Msg, UserPickedAlign, UserPickedRange}
import gleass_docs/ui
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

/// Tabs
///
/// The selection is a lens that slides from tab to tab. The arrow keys move
/// it too.
///
/// stage: plain
pub fn range(model: Model) -> Element(Msg) {
  html.div([attribute.class("flex flex-col items-center gap-4")], [
    tabs.new("Range", [
      tabs.tab("day", "Day"),
      tabs.tab("week", "Week"),
      tabs.tab("month", "Month"),
      tabs.tab("year", "Year"),
    ])
      |> tabs.value(Some(model.range))
      |> tabs.on_change(UserPickedRange)
      |> tabs.view,
    ui.status("Range: " <> model.range),
  ])
}

/// Stacked
///
/// stage: plain
pub fn stacked(model: Model) -> Element(Msg) {
  tabs.new("Alignment", [
    tabs.tab("top", "Top"),
    tabs.tab("middle", "Middle"),
    tabs.tab("bottom", "Bottom"),
  ])
  |> tabs.value(Some(model.align))
  |> tabs.on_change(UserPickedAlign)
  |> tabs.orientation(tabs.Vertical)
  |> tabs.size(tabs.Sm)
  |> tabs.view
}
