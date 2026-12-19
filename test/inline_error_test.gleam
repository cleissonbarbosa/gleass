import gleam/string
import gleass/input
import lustre/attribute
import lustre/element
import lustre/element/html

pub fn inline_error_stays_in_the_field_test() {
  let html =
    input.inline_error(input.ValueMissing, "Required")
    |> element.to_string
  assert string.starts_with(html, "<ui-field-error ")
  assert string.contains(html, "match=\"valueMissing\"")
  assert string.ends_with(html, ">Required</ui-field-error>")
  assert !string.contains(html, "sr-only")
  assert !string.contains(html, "data-glass-error")
  let any =
    input.inline_error(input.AnyProblem, "Check it") |> element.to_string
  assert !string.contains(any, "match=")
}

pub fn custom_inline_error_takes_an_icon_and_colour_test() {
  let html =
    input.inline_error_element(input.Own, [attribute.class("text-rose-700")], [
      html.span([attribute.aria_hidden(True)], [html.text("!")]),
      html.text("Already taken"),
    ])
    |> element.to_string
  assert string.contains(html, "match=\"true\"")
  assert string.contains(html, "class=\"text-rose-700\"")
  assert string.contains(
    html,
    "<span aria-hidden=\"true\">!</span>Already taken",
  )
}
