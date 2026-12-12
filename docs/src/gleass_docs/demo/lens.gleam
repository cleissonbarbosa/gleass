import gleam/list
import gleam/option.{Some}
import gleass/glass
import gleass/lens
import gleass_docs/app.{type Model, type Msg, UserSorted}
import gleass_docs/ui
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html
import lustre/event

/// A radio group of your own
///
/// Three buttons with `role="radio"`, and the lens first in their row. The
/// selected one holds the flat highlight; when the sort changes, the lens
/// lifts off it as clear glass and settles on the new one. Drag it, too.
///
/// stage: backdrop
pub fn sort(model: Model) -> Element(Msg) {
  let sorts = [#("new", "Newest"), #("top", "Top rated"), #("old", "Oldest")]
  html.div([attribute.class("flex flex-col items-center gap-4")], [
    html.div(
      [
        glass.host(),
        attribute.role("radiogroup"),
        attribute.aria_label("Sort by"),
        attribute.class(
          "relative isolate inline-flex gap-1 rounded-full bg-white/50 p-1 dark:bg-white/10",
        ),
      ],
      [
        lens.new() |> lens.value(Some(model.sort)) |> lens.view,
        ..list.map(sorts, fn(sort) {
          let #(value, label) = sort
          let on = value == model.sort
          html.button(
            [
              attribute.type_("button"),
              attribute.role("radio"),
              attribute.aria_checked(case on {
                True -> "true"
                False -> "false"
              }),
              attribute.class(
                "relative h-9 cursor-pointer rounded-full px-4 text-sm font-medium text-neutral-900 outline-none focus-visible:outline-2 focus-visible:outline-[#3291FF] dark:text-white",
              ),
              event.on_click(UserSorted(value)),
            ],
            [
              case on {
                True ->
                  lens.highlight("rounded-full bg-white dark:bg-neutral-700")
                False -> element.none()
              },
              html.span([attribute.class("relative z-20")], [html.text(label)]),
            ],
          )
        })
      ],
    ),
    ui.status("Sorted by: " <> model.sort),
  ])
}
