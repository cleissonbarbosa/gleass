// A component with its own model, shadow tree and glass.
import gleass
import gleass/accordion
import gleass/button
import gleass/input
import lustre
import lustre/attribute
import lustre/component
import lustre/effect
import lustre/element.{type Element}
import lustre/element/html

pub fn register() -> Nil {
  let widget =
    lustre.component(
      init: fn(_) { #(False, gleass.observe()) },
      update: fn(shown, _) { #(!shown, effect.none()) },
      view: view,
      options: [component.adopt_styles(True), component.open_shadow_root(True)],
    )
  let assert Ok(_) = lustre.register(widget, "gallery-shadow")
  Nil
}

fn view(shown: Bool) -> Element(Nil) {
  let pills = accordion.new()
  html.div([attribute.class("flex flex-wrap items-center gap-4")], [
    button.new()
      |> button.on_press(Nil)
      |> button.view([], [
        html.text(case shown {
          True -> "Ocultar campo"
          False -> "Mostrar campo"
        }),
      ]),
    case shown {
      True ->
        input.new()
        |> input.clearable(True)
        |> input.view([attribute.aria_label("Nome")])
      False -> element.none()
    },
    accordion.view(pills, [
      accordion.pills("", [
        accordion.item(pills, "help", [html.text("Ajuda")], [
          html.text("Pressione Esc para fechar."),
        ]),
      ]),
    ]),
  ])
}
