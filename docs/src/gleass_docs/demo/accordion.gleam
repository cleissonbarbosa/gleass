import gleam/list
import gleass/accordion
import gleass_docs/app.{type Model, type Msg, UserOpened}
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

/// Pills that grow into cards
///
/// A pill opens into a card that pushes the others aside. The buttons above
/// step through them and close the open one.
pub fn pills(model: Model) -> Element(Msg) {
  let drinks = [
    #("coffee", "Coffee", "Medium roast, ground fresh and poured over."),
    #("tea", "Tea", "Whole green leaves, three minutes in water at 80 °C."),
    #("mate", "Mate", "Iced yerba mate with lime, for hot afternoons."),
    #(
      "chocolate",
      "Hot chocolate",
      "70% cocoa, whole milk and a pinch of cinnamon, stirred until thick.",
    ),
  ]
  let pills =
    accordion.new()
    |> accordion.value(model.opened)
    |> accordion.on_change(UserOpened)
  accordion.view(pills |> accordion.class("w-full max-w-xl"), [
    html.div([attribute.class("mb-4 flex gap-2")], [
      accordion.previous("Previous", ""),
      accordion.next("Next", ""),
      accordion.close("Close", ""),
    ]),
    accordion.pills(
      "",
      list.map(drinks, fn(drink) {
        accordion.item(pills, drink.0, [html.text(drink.1)], [
          html.p([], [html.text(drink.2)]),
        ])
      }),
    ),
  ])
}

/// Tiles that part
///
/// A block of tiles that part to let one open. This one keeps its own state,
/// from `default_value`, and has an item that can't be opened.
pub fn tiles(_model: Model) -> Element(Msg) {
  let faq =
    accordion.new()
    |> accordion.variant(accordion.Tiles)
    |> accordion.default_value(["hours"])
  html.div([attribute.class("w-full max-w-md")], [
    accordion.view(faq, [
      accordion.item(faq, "hours", [html.text("When are you open?")], [
        html.text("Monday to Saturday, 9 am to 7 pm."),
      ]),
      accordion.item(faq, "delivery", [html.text("Do you deliver?")], [
        html.text("Yes, the same day for orders placed before 2 pm."),
      ]),
      accordion.disabled_item(
        faq,
        "returns",
        [html.text("Can I return a gift?")],
        [html.text("Within 30 days, with the receipt.")],
      ),
      accordion.item(faq, "cards", [html.text("Do you take cards?")], [
        html.text("Credit, debit and contactless."),
      ]),
    ]),
  ])
}
