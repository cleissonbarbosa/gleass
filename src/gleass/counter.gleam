//// A number whose digits roll to their new value, each on a drum of 0 to 9
//// (GlassCounter). A digit that changes turns through the numbers up to its
//// new one, its neighbours passing smaller, dimmer and blurred, and lands with
//// a small bounce; each column starts a little after the one to its left, and
//// a digit that does not change stays still. A number that changes again while
//// the drums still turn carries on from where they are. The roll is the
//// "Spinning counter" of Transitions.dev. Not glass: no engine, no picture of
//// the page.
////
//// ```gleam
//// counter.new(model.distance)
//// |> counter.locale("en-US")
//// |> counter.view([attribute.class("text-6xl font-semibold")])
//// ```
////
//// The number comes from your model, and it is written with the browser's
//// `Intl.NumberFormat`: `locale`, `fraction_digits` and `format` take what it
//// takes. It takes the size, weight and colour of the text around it, and its
//// digits are all one width. Screen readers read it as one text. With reduced
//// motion the new number is simply there. A range slider shows its value with
//// it.

import gleam/float
import gleam/json.{type Json}
import gleam/list
import gleass/glass
import lustre/attribute.{type Attribute, attribute}
import lustre/element.{type Element}
import lustre/element/html

pub opaque type Counter {
  Counter(
    value: Float,
    follow: Bool,
    locale: String,
    format: List(#(String, Json)),
  )
}

/// A counter showing `value`. Give it the new value from your model and its
/// digits roll to it.
pub fn new(value: Float) -> Counter {
  Counter(value:, follow: False, locale: "", format: [])
}

/// The value it shows.
pub fn value(counter: Counter, value: Float) -> Counter {
  Counter(..counter, value:)
}

/// The drums turn the way the value went: up for a larger number, down for a
/// smaller one, as under a slider's thumb. Default `False`: always onward, as
/// a counter turns, so one step down goes nine numbers round.
pub fn follow(counter: Counter, follow: Bool) -> Counter {
  Counter(..counter, follow:)
}

/// How the number is written, as a BCP 47 language tag (`"en-US"`, `"pt-BR"`,
/// `"de"`): its separators and its digits. Default: the browser's.
pub fn locale(counter: Counter, locale: String) -> Counter {
  Counter(..counter, locale:)
}

/// At least `min` and at most `max` digits after the decimal point. Default:
/// none to three, as the number needs.
pub fn fraction_digits(counter: Counter, min: Int, max: Int) -> Counter {
  counter
  |> format("minimumFractionDigits", json.int(min))
  |> format("maximumFractionDigits", json.int(max))
}

/// Any other option of `Intl.NumberFormat`, by its name:
/// `format("style", json.string("percent"))`,
/// `format("style", json.string("currency")) |> format("currency", json.string("EUR"))`,
/// `format("notation", json.string("compact"))` (`gleam/json`, of the
/// `gleam_json` package). Options the browser refuses are left out, and so is
/// a locale it doesn't know. Only digits 0 to 9 turn: signs, separators and
/// words change in place.
pub fn format(counter: Counter, option: String, value: Json) -> Counter {
  Counter(..counter, format: list.key_set(counter.format, option, value))
}

/// The counter: the drums, which the page's script draws, and the number as
/// one text for screen readers. Your attributes go on the `span` around them:
/// a class for its size and colour.
pub fn view(
  counter: Counter,
  attributes: List(Attribute(msg)),
) -> Element(msg) {
  let text =
    format_number(
      counter.value,
      counter.locale,
      json.to_string(json.object(counter.format)),
    )
  html.span(attributes, [
    reel([
      attribute("data-glass-counter-text", text),
      attribute("data-glass-counter-value", float.to_string(counter.value)),
      ..case counter.follow {
        True -> [attribute("data-glass-counter-follow", "")]
        False -> []
      }
    ]),
    html.span([attribute.class("sr-only")], [html.text(text)]),
  ])
}

/// A range slider's value on drums: the drums take the text UI SDK writes in
/// the `ui-slider-value` beside them, and turn the way the value went.
@internal
pub fn slider_reel() -> Element(msg) {
  reel([attribute("data-glass-counter-follow", "")])
}

// The drums' place: js/counter.ts writes the digits in it, so Lustre renders
// no children there.
fn reel(attributes: List(Attribute(msg))) -> Element(msg) {
  html.span(
    [
      attribute.aria_hidden(True),
      attribute.class("t-reel"),
      glass.marker("data-glass-counter"),
      ..attributes
    ],
    [],
  )
}

@external(javascript, "./format.mjs", "format_number")
fn format_number(value: Float, locale: String, options: String) -> String
