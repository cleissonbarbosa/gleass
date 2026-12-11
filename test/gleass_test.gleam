import gleam/string
import gleass/button
import gleass/glass
import gleeunit
import lustre/attribute
import lustre/element
import lustre/element/html

pub fn main() -> Nil {
  gleeunit.main()
}

// The engine takes the host to be the canvas's parent: the canvas must be the
// host's first child, as GlassLayer was.
pub fn clear_button_puts_its_glass_first_test() {
  let html =
    button.new()
    |> button.view([], [html.text("Save")])
    |> element.to_string

  assert string.starts_with(html, "<ui-button><button ")
  assert string.contains(
    html,
    " data-glass-host><canvas aria-hidden=\"true\" data-glass-layer></canvas>Save</button></ui-button>",
  )
  assert string.contains(html, " rounded-full ")
  assert string.contains(html, " backdrop-blur-md ")
}

// A layer with nothing changed says nothing: it is never patched.
pub fn default_layer_writes_no_options_test() {
  assert glass.layer() |> glass.view |> element.to_string
    == "<canvas aria-hidden=\"true\" data-glass-layer></canvas>"
}

pub fn tinted_button_passes_its_options_to_the_layer_test() {
  let html =
    button.new()
    |> button.material(glass.Tinted)
    |> button.tint(0.2)
    |> button.pull(False)
    |> button.class("bg-sky-500 rounded-lg")
    |> button.view([], [html.text("Go")])
    |> element.to_string

  assert string.contains(html, " data-layer-material=\"tinted\"")
  assert string.contains(html, " data-layer-pull=\"false\"")
  assert string.contains(html, " data-layer-tint=\"0.2\"")
  // Your own corners replace the pill; tinted glass has no fallback look of its own.
  assert !string.contains(html, "rounded-full")
  assert string.contains(html, " bg-sky-500 rounded-lg\"")
  assert !string.contains(html, "backdrop-blur-md")
}

pub fn icon_goes_where_it_is_asked_test() {
  let icon = html.span([attribute.class("icon")], [])
  let start =
    button.new()
    |> button.icon(icon, button.IconStart)
    |> button.view([], [html.text("Play")])
    |> element.to_string
  let end =
    button.new()
    |> button.icon(icon, button.IconEnd)
    |> button.view([], [html.text("Play")])
    |> element.to_string

  assert string.contains(
    start,
    "</canvas><span class=\"icon\"></span>Play</button>",
  )
  assert string.contains(
    end,
    "</canvas>Play<span class=\"icon\"></span></button>",
  )
}

pub fn disabled_goes_on_the_ui_button_test() {
  let html =
    button.new()
    |> button.disabled(True)
    |> button.view([], [html.text("Save")])
    |> element.to_string

  assert string.starts_with(html, "<ui-button disabled><button ")
}

// asChild: the glass on your own element, with no ui-button around it.
pub fn view_as_puts_the_glass_on_your_element_test() {
  let html =
    button.new()
    |> button.view_as(html.a, [attribute.href("/docs")], [html.text("Docs")])
    |> element.to_string

  assert string.starts_with(html, "<a ")
  assert !string.contains(html, "ui-button")
  assert string.contains(html, " href=\"/docs\"")
  assert string.contains(
    html,
    "<canvas aria-hidden=\"true\" data-glass-layer></canvas>Docs</a>",
  )
}
