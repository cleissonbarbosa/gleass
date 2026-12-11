// Phase 0 spike: one page that checks the bridge between Lustre and the glass.
//
// 1. The glass draws: the host gets `data-glass-ready`.
// 2. A Lustre re-render (the counter in the label, a size change on the host)
//    keeps the same canvas and its glass.
// 3. UI SDK's `action` event reaches `update`.

import gleam/float
import gleam/int
import gleam/list
import gleass
import gleass/button
import gleass/glass
import lustre
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html
import lustre/event

pub fn main() -> Nil {
  gleass.register()
  let app = lustre.simple(init, update, view)
  let assert Ok(_) = lustre.start(app, "#app", Nil)
  Nil
}

type Model {
  Model(presses: Int, big: Bool, last: String)
}

fn init(_: Nil) -> Model {
  Model(presses: 0, big: False, last: "nenhum")
}

type Msg {
  UserPressedGlass
  UserToggledSize
  UserPressedTinted(String)
}

fn update(model: Model, msg: Msg) -> Model {
  case msg {
    UserPressedGlass ->
      Model(..model, presses: model.presses + 1, last: "vidro claro")
    UserToggledSize -> Model(..model, big: !model.big)
    UserPressedTinted(name) ->
      Model(..model, presses: model.presses + 1, last: name)
  }
}

fn view(model: Model) -> Element(Msg) {
  html.main(
    [attribute.class("min-h-screen bg-neutral-100 px-6 py-10 text-neutral-900")],
    [
      html.div([attribute.class("mx-auto flex max-w-3xl flex-col gap-10")], [
        html.header([attribute.class("flex flex-col gap-1")], [
          html.h1([attribute.class("text-2xl font-semibold")], [
            html.text("gleass · Fase 0"),
          ]),
          html.p([attribute.class("text-sm text-neutral-600")], [
            html.text(
              "Liquid Glass em Lustre: o motor WebGL2 original, o GlassLayer portado e o botão da UI SDK web.",
            ),
          ]),
        ]),
        clear_stage(model),
        tinted_row(),
        html.p([attribute.id("status"), attribute.class("font-mono text-sm")], [
          html.text(
            "toques: "
            <> int.to_string(model.presses)
            <> " · último: "
            <> model.last,
          ),
        ]),
      ]),
    ],
  )
}

/// Clear glass over flat colour and a fine grid: plain DOM, as the kit's demos
/// are (the picture of the page can't see gradients or images).
fn clear_stage(model: Model) -> Element(Msg) {
  let size = case model.big {
    True -> button.Xl
    False -> button.Lg
  }
  html.section([attribute.class("flex flex-col items-center gap-4")], [
    html.div(
      [
        attribute.class(
          "relative isolate flex h-72 w-full items-center justify-center overflow-hidden rounded-3xl bg-white",
        ),
      ],
      [
        backdrop(),
        button.new()
          |> button.size(size)
          |> button.on_press(UserPressedGlass)
          |> button.view([attribute.id("glass-clear")], [
            html.text("Apertado " <> int.to_string(model.presses) <> "×"),
          ]),
      ],
    ),
    html.button(
      [
        attribute.id("toggle-size"),
        attribute.class(
          "rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-sm",
        ),
        event.on_click(UserToggledSize),
      ],
      [
        html.text(case model.big {
          True -> "Tamanho: XL (trocar)"
          False -> "Tamanho: LG (trocar)"
        }),
      ],
    ),
  ])
}

const cols = 13

const rows = 7

fn backdrop() -> Element(msg) {
  let stripes = [
    #("top-[22%] h-10 bg-amber-400", "-rotate-6"),
    #("top-[44%] h-8 bg-sky-500", "rotate-3"),
    #("top-[64%] h-12 bg-rose-500", "-rotate-2"),
  ]
  html.div(
    [attribute.aria_hidden(True), attribute.class("absolute inset-0 -z-10")],
    [
      html.div(
        [
          attribute.class(
            "absolute top-1/2 left-1/2 grid -translate-x-1/2 -translate-y-1/2 grid-cols-[repeat(13,40px)]",
          ),
        ],
        int.range(from: cols * rows - 1, to: -1, with: [], run: list.prepend)
          |> list.map(grid_cell),
      ),
      ..list.map(stripes, fn(stripe) {
        html.div(
          [
            attribute.class(
              "absolute inset-x-[-10%] " <> stripe.0 <> " " <> stripe.1,
            ),
          ],
          [],
        )
      })
    ],
  )
}

/// Each cell draws its own top and left line, fainter the further it is from
/// the middle (the upstream Press demo's grid).
fn grid_cell(i: Int) -> Element(msg) {
  let col = int.to_float(i % cols)
  let row = int.to_float(i / cols)
  let dx =
    { col -. { int.to_float(cols) -. 1.0 } /. 2.0 }
    /. { int.to_float(cols) /. 2.0 }
  let dy =
    { row -. { int.to_float(rows) -. 1.0 } /. 2.0 }
    /. { int.to_float(rows) /. 2.0 }
  let distance = case float.square_root(dx *. dx +. dy *. dy) {
    Ok(d) -> d
    Error(_) -> 0.0
  }
  let fade = float.min(1.0, float.max(0.0, { 1.0 -. distance } /. 0.45))
  html.span(
    [
      attribute.class("relative size-10"),
      attribute.style("opacity", float.to_string(fade)),
    ],
    [
      html.span(
        [attribute.class("absolute inset-x-0 top-0 h-px bg-black/10")],
        [],
      ),
      html.span(
        [attribute.class("absolute inset-y-0 left-0 w-px bg-black/10")],
        [],
      ),
    ],
  )
}

/// Tinted glass takes the button's own background class (the upstream demo's
/// first row).
fn tinted_row() -> Element(Msg) {
  let buttons = [
    #("Continue", "bg-blue-600 text-white"),
    #("Publish", "bg-neutral-900 text-white"),
    #("Delete", "bg-rose-600 text-white"),
    #("Cancel", "border border-black/15 bg-white text-neutral-900"),
  ]
  html.section(
    [attribute.class("flex flex-wrap items-center justify-center gap-3")],
    list.map(buttons, fn(b) {
      button.new()
      |> button.material(glass.Tinted)
      |> button.size(button.Lg)
      |> button.class(b.1)
      |> button.on_press(UserPressedTinted(b.0))
      |> button.view([], [html.text(b.0)])
    }),
  )
}
