import gleam/string
import gleass/button
import lustre
import lustre/attribute
import lustre/dev/query
import lustre/dev/simulate
import lustre/element
import lustre/element/html
import lustre/event

fn clicks(disabled: Bool) -> Int {
  lustre.simple(
    init: fn(_) { 0 },
    update: fn(count, by) { count + by },
    view: fn(_) {
      button.new()
      |> button.disabled(disabled)
      |> button.on_press(1)
      |> button.view_as(html.button, [], [html.text("Save")])
    },
  )
  |> simulate.start(Nil)
  |> simulate.click(query.element(query.tag("button")))
  |> simulate.model
}

pub fn disabled_view_as_omits_the_press_handler_test() {
  let html =
    button.new()
    |> button.disabled(True)
    |> button.view_as(html.button, [], [html.text("Save")])
    |> element.to_string

  assert string.contains(html, " disabled tabindex=")
  assert clicks(True) == 0
  assert clicks(False) == 1
}

pub fn disabled_links_cannot_navigate_or_send_a_click_test() {
  let app =
    lustre.simple(
      init: fn(_) { False },
      update: fn(_, pressed) { pressed },
      view: fn(_) {
        button.new()
        |> button.disabled(True)
        |> button.on_press(True)
        |> button.view_as(
          html.a,
          [attribute.href("/docs"), attribute.id("link"), event.on_click(True)],
          [html.text("Docs")],
        )
      },
    )
    |> simulate.start(Nil)
  let html = app |> simulate.view |> element.to_string

  assert string.contains(html, " aria-disabled=\"true\"")
  assert string.contains(html, " tabindex=\"-1\"")
  assert string.contains(html, " role=\"link\"")
  assert string.contains(html, " id=\"link\"")
  assert !string.contains(html, " href=")
  assert !{
    app |> simulate.click(query.element(query.id("link"))) |> simulate.model
  }
}
