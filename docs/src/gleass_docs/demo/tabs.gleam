import gleam/option.{Some}
import gleass/button
import gleass/counter
import gleass/input
import gleass/switch
import gleass/tabs
import gleass_docs/app.{
  type Model, type Msg, UserPickedAlign, UserPickedRange, UserToggledSolid,
}
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

/// Tabs
///
/// The selection is a lens that slides from tab to tab. The arrow keys move
/// it too. The figure rolls to its new value on drums (`gleass/counter`).
///
/// stage: plain
pub fn range(model: Model) -> Element(Msg) {
  let distance = case model.range {
    "day" -> 8.4
    "month" -> 214.0
    "year" -> 2480.0
    _ -> 52.1
  }
  html.div([attribute.class("flex flex-col items-center gap-8")], [
    html.div([attribute.class("text-center")], [
      html.p(
        [
          attribute.class(
            "text-6xl font-semibold tracking-tight text-neutral-900 dark:text-white",
          ),
        ],
        [
          counter.new(distance) |> counter.locale("en-US") |> counter.view([]),
          html.span(
            [attribute.class("ml-1.5 text-2xl font-medium text-neutral-500")],
            [html.text("km")],
          ),
        ],
      ),
      html.p(
        [attribute.class("mt-2 text-sm text-neutral-600 dark:text-neutral-400")],
        [html.text("Distance this " <> model.range)],
      ),
    ]),
    tabs.new("Range", [
      tabs.tab("day", "Day"),
      tabs.tab("week", "Week"),
      tabs.tab("month", "Month"),
      tabs.tab("year", "Year"),
    ])
      |> tabs.value(Some(model.range))
      |> tabs.on_change(UserPickedRange)
      |> tabs.view,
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

/// Reduce transparency
///
/// Type a note and choose a period, then turn on Reduce transparency.
/// One setting turns the strip, field and button opaque. The selection
/// and note stay where they were.
///
/// stage: backdrop
pub fn opaque_controls(model: Model) -> Element(Msg) {
  html.div([attribute.class("flex flex-col items-center gap-4")], [
    switch.new("Reduce transparency")
      |> switch.checked(model.solid)
      |> switch.on_change(UserToggledSolid)
      |> switch.view([]),
    tabs.new("Period", [
      tabs.tab("day", "Day"),
      tabs.tab("week", "Week"),
      tabs.tab("month", "Month"),
      tabs.tab("year", "Year"),
    ])
      |> tabs.solid(model.solid)
      |> tabs.value(Some(model.range))
      |> tabs.on_change(UserPickedRange)
      |> tabs.view,
    input.new()
      |> input.solid(model.solid)
      |> input.view([
        attribute.aria_label("Note"),
        attribute.placeholder("Your note"),
      ]),
    button.new()
      |> button.solid(model.solid)
      |> button.on_press(UserPickedRange("week"))
      |> button.view([], [html.text("Choose this week")]),
  ])
}
