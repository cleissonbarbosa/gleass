import gleam/int
import gleam/json
import gleass/button
import gleass/counter
import gleass_docs/app.{type Model, type Msg, UserCounted}
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

/// A counter
///
/// Each press rolls the digits that change, each column a little after the
/// one to its left; the others stay still. Press again before they land and
/// the drums carry on from where they are.
///
/// stage: plain
pub fn count(model: Model) -> Element(Msg) {
  html.div([attribute.class("flex flex-col items-center gap-6")], [
    counter.new(int.to_float(model.count))
      |> counter.view([
        attribute.class(
          "text-6xl font-semibold tracking-tight text-neutral-900 dark:text-white",
        ),
      ]),
    html.div([attribute.class("flex gap-3")], [
      button.new()
        |> button.on_press(UserCounted(-1))
        |> button.view([attribute.aria_label("One less")], [html.text("−1")]),
      button.new()
        |> button.on_press(UserCounted(1))
        |> button.view([attribute.aria_label("One more")], [html.text("+1")]),
      button.new()
        |> button.on_press(UserCounted(25))
        |> button.view([attribute.aria_label("25 more")], [html.text("+25")]),
    ]),
  ])
}

/// Onward, or the way it went
///
/// A counter turns onward, so one step down goes nine numbers round. With
/// `follow`, the drums turn the way the value went, as a slider's value does.
///
/// stage: plain
pub fn follow(model: Model) -> Element(Msg) {
  let figure = fn(follow, label) {
    html.div([attribute.class("flex flex-col items-center gap-1")], [
      counter.new(int.to_float(model.count))
        |> counter.follow(follow)
        |> counter.view([
          attribute.class(
            "text-5xl font-semibold text-neutral-900 dark:text-white",
          ),
        ]),
      html.span([attribute.class("text-sm text-neutral-500")], [
        html.text(label),
      ]),
    ])
  }
  html.div([attribute.class("flex flex-col items-center gap-6")], [
    html.div([attribute.class("flex gap-12")], [
      figure(False, "Onward"),
      figure(True, "follow(True)"),
    ]),
    html.div([attribute.class("flex gap-3")], [
      button.new()
        |> button.on_press(UserCounted(-1))
        |> button.view([attribute.aria_label("One less")], [html.text("−1")]),
      button.new()
        |> button.on_press(UserCounted(1))
        |> button.view([attribute.aria_label("One more")], [html.text("+1")]),
    ]),
  ])
}

/// Prices, shares and big numbers
///
/// The number is written as `Intl.NumberFormat` writes it for the locale and
/// options you give. Only the digits turn: signs, separators and words change
/// in place.
///
/// stage: plain
pub fn formats(model: Model) -> Element(Msg) {
  let count = int.to_float(model.count)
  html.div([attribute.class("flex flex-col items-center gap-6")], [
    html.div(
      [
        attribute.class(
          "flex flex-col items-center gap-2 text-3xl font-semibold text-neutral-900 dark:text-white",
        ),
      ],
      [
        counter.new(count *. 19.99)
          |> counter.locale("de-DE")
          |> counter.format("style", json.string("currency"))
          |> counter.format("currency", json.string("EUR"))
          |> counter.view([]),
        counter.new(count /. 40.0)
          |> counter.locale("en-US")
          |> counter.format("style", json.string("percent"))
          |> counter.fraction_digits(1, 1)
          |> counter.view([]),
        counter.new(count *. 12_345.0)
          |> counter.locale("en-US")
          |> counter.format("notation", json.string("compact"))
          |> counter.view([]),
      ],
    ),
    html.div([attribute.class("flex gap-3")], [
      button.new()
        |> button.on_press(UserCounted(-1))
        |> button.view([attribute.aria_label("One less")], [html.text("−1")]),
      button.new()
        |> button.on_press(UserCounted(1))
        |> button.view([attribute.aria_label("One more")], [html.text("+1")]),
    ]),
  ])
}
