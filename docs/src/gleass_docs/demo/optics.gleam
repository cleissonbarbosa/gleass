import gleam/list
import gleass/card
import gleass/optics
import gleass_docs/app.{type Model, type Msg}
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

/// Tuning the glass
///
/// The same card four times: as it comes, with a bright line at the rim, with
/// what shows through more vivid, and tinted blue.
pub fn tuned(_model: Model) -> Element(Msg) {
  let looks = [
    #("As it comes", []),
    #("Rim line", [optics.BorderColor("#ffffff"), optics.BorderAlpha(0.6)]),
    #("Vivid", [optics.Saturation(2.0)]),
    #("Blue tint", [optics.TintColor("#0ea5e9")]),
  ]
  html.div(
    [attribute.class("grid grid-cols-2 gap-4 sm:grid-cols-4")],
    list.map(looks, fn(look) {
      card.new()
      |> card.optics(look.1)
      |> card.class("flex h-28 w-36 items-end p-3")
      |> card.view([], [
        html.p([attribute.class("text-sm font-semibold")], [html.text(look.0)]),
      ])
    }),
  )
}
