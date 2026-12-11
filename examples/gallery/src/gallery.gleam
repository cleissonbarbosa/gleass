// The gallery: one page per phase of the port, each a check of what it brings.
//
// Phase 0, the bridge between Lustre and the glass:
// 1. The glass draws: the host gets `data-glass-ready`.
// 2. A Lustre re-render (the counter in the label, a size change on the host)
//    keeps the same canvas and its glass.
// 3. UI SDK's `action` event reaches `update`.
//
// Phase 1, the building blocks: a label and an icon that change come in out of
// a blur (swap), an icon opens into its word (reveal) and the glass beside it
// follows (follow), and the page's tempo.
//
// Phase 2, the light components: Card and Badge on a busy backdrop, Tabs with
// their sliding lens (side by side and stacked), and a Dialog and an alert.

import gleam/float
import gleam/int
import gleam/list
import gleam/option.{None, Some}
import gleass
import gleass/badge
import gleass/button
import gleass/card
import gleass/dialog
import gleass/glass
import gleass/tabs
import lustre
import lustre/attribute.{attribute}
import lustre/effect.{type Effect}
import lustre/element.{type Element}
import lustre/element/html
import lustre/element/svg
import lustre/event

pub fn main() -> Nil {
  gleass.register()
  let app = lustre.application(init, update, view)
  let assert Ok(_) = lustre.start(app, "#app", Nil)
  Nil
}

type Model {
  Model(
    presses: Int,
    big: Bool,
    last: String,
    playing: Bool,
    words: Bool,
    quick: Bool,
    range: String,
    align: String,
    renaming: Bool,
    said: String,
  )
}

fn init(_: Nil) -> #(Model, Effect(Msg)) {
  #(
    Model(
      presses: 0,
      big: False,
      last: "nenhum",
      playing: False,
      words: False,
      quick: False,
      range: "week",
      align: "middle",
      renaming: False,
      said: "nada",
    ),
    effect.none(),
  )
}

type Msg {
  UserPressedGlass
  UserToggledSize
  UserPressedTinted(String)
  UserToggledPlay
  UserToggledWords
  UserToggledTempo
  UserPickedRange(String)
  UserPickedAlign(String)
  RenameOpenChanged(Bool)
  UserSaved
  UserDeleted
}

fn update(model: Model, msg: Msg) -> #(Model, Effect(Msg)) {
  case msg {
    UserPressedGlass -> #(
      Model(..model, presses: model.presses + 1, last: "vidro claro"),
      effect.none(),
    )
    UserToggledSize -> #(Model(..model, big: !model.big), effect.none())
    UserPressedTinted(name) -> #(
      Model(..model, presses: model.presses + 1, last: name),
      effect.none(),
    )
    UserToggledPlay -> #(Model(..model, playing: !model.playing), effect.none())
    // The buttons grow and push the one beside them: its glass follows.
    UserToggledWords -> #(
      Model(..model, words: !model.words),
      glass.follow("#reveal-row"),
    )
    UserPickedRange(range) -> #(Model(..model, range:), effect.none())
    UserPickedAlign(align) -> #(Model(..model, align:), effect.none())
    RenameOpenChanged(renaming) -> #(Model(..model, renaming:), effect.none())
    UserSaved -> #(Model(..model, said: "salvou"), effect.none())
    UserDeleted -> #(Model(..model, said: "apagou"), effect.none())
    UserToggledTempo -> {
      let quick = !model.quick
      #(
        Model(..model, quick:),
        glass.set_tempo(case quick {
          True -> glass.Quick
          False -> glass.Default
        }),
      )
    }
  }
}

fn view(model: Model) -> Element(Msg) {
  html.main(
    [attribute.class("min-h-screen bg-neutral-100 px-6 py-10 text-neutral-900")],
    [
      html.div([attribute.class("mx-auto flex max-w-3xl flex-col gap-10")], [
        html.header([attribute.class("flex flex-col gap-1")], [
          html.h1([attribute.class("text-2xl font-semibold")], [
            html.text("gleass · galeria"),
          ]),
          html.p([attribute.class("text-sm text-neutral-600")], [
            html.text(
              "Liquid Glass em Lustre: o motor WebGL2 original, o GlassLayer portado e o botão da UI SDK web.",
            ),
          ]),
        ]),
        heading("Fase 0 · Botão"),
        clear_stage(model),
        tinted_row(),
        heading("Fase 1 · Swap, reveal, follow e tempo"),
        blocks_stage(model),
        heading("Fase 2 · Card, Badge, Tabs e Dialog"),
        surfaces_stage(model),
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
            glass.swap_text("Apertado " <> int.to_string(model.presses) <> "×"),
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

/// Phase 2: a frosted card with a badge on its corner and a tinted one over
/// the stripes, tabs side by side and stacked, and a dialog and an alert.
fn surfaces_stage(model: Model) -> Element(Msg) {
  let rename =
    dialog.new()
    |> dialog.open(model.renaming)
    |> dialog.on_open_change(RenameOpenChanged)
  let ask = dialog.new() |> dialog.alert
  html.section([attribute.class("flex flex-col items-center gap-6")], [
    html.div(
      [
        attribute.class(
          "relative isolate flex h-80 w-full items-center justify-center gap-8 overflow-hidden rounded-3xl bg-white",
        ),
      ],
      [
        backdrop(),
        html.div([attribute.class("relative")], [
          card.new()
            |> card.class("w-64 p-5")
            |> card.view([attribute.id("glass-card")], [
              html.p([attribute.class("text-sm font-semibold")], [
                html.text("Cartão de vidro"),
              ]),
              html.p([attribute.class("mt-1 text-sm opacity-70")], [
                html.text(
                  "O vidro fosco deixa o texto legível sobre qualquer fundo.",
                ),
              ]),
            ]),
          badge.new("Novo")
            |> badge.class("absolute -top-2 -right-2")
            |> badge.view,
        ]),
        card.new()
          |> card.material(glass.Tinted)
          |> card.class("w-48 bg-sky-500 p-5 text-white")
          |> card.view([attribute.id("glass-card-tinted")], [
            html.p([attribute.class("text-sm font-semibold")], [
              html.text("Tingido"),
            ]),
            html.p([attribute.class("mt-1 text-sm opacity-80")], [
              html.text("Na cor do próprio cartão."),
            ]),
          ]),
      ],
    ),
    html.div(
      [attribute.class("flex flex-wrap items-start justify-center gap-8")],
      [
        tabs.new("Intervalo", [
          tabs.tab("day", "Dia"),
          tabs.tab("week", "Semana"),
          tabs.tab("month", "Mês"),
          tabs.tab("year", "Ano"),
        ])
          |> tabs.value(Some(model.range))
          |> tabs.on_change(UserPickedRange)
          |> tabs.view,
        tabs.new("Alinhamento", [
          tabs.tab("top", "Topo"),
          tabs.tab("middle", "Meio"),
          tabs.tab("bottom", "Base"),
        ])
          |> tabs.value(Some(model.align))
          |> tabs.on_change(UserPickedAlign)
          |> tabs.orientation(tabs.Vertical)
          |> tabs.size(tabs.Sm)
          |> tabs.view,
      ],
    ),
    html.div(
      [attribute.class("flex flex-wrap items-center justify-center gap-3")],
      [
        dialog.view(rename, [
          dialog.trigger(
            rename,
            button.new()
              |> button.material(glass.Tinted)
              |> button.class("bg-neutral-900 text-white"),
            [attribute.id("open-dialog")],
            [html.text("Renomear")],
          ),
          dialog.content(rename, [attribute.id("glass-dialog")], [
            dialog.title(rename, [], [html.text("Renomear quadro")]),
            dialog.description(rename, [], [
              html.text("Todos do time verão o novo nome."),
            ]),
            dialog.footer(False, [], [
              dialog.close(rename, dialog.Quiet, None, [], [
                html.text("Cancelar"),
              ]),
              dialog.close(
                rename,
                dialog.Solid,
                None,
                [event.on_click(UserSaved)],
                [
                  html.text("Salvar"),
                ],
              ),
            ]),
          ]),
        ]),
        dialog.view(ask, [
          dialog.trigger(
            ask,
            button.new()
              |> button.material(glass.Tinted)
              |> button.class("bg-rose-600 text-white"),
            [attribute.id("open-alert")],
            [html.text("Apagar")],
          ),
          dialog.content(ask, [attribute.id("glass-alert")], [
            dialog.title(ask, [], [html.text("Apagar este quadro?")]),
            dialog.description(ask, [], [
              html.text("Os cartões e o histórico somem para todo o time."),
            ]),
            dialog.footer(False, [], [
              dialog.close(ask, dialog.Quiet, None, [], [html.text("Cancelar")]),
              dialog.close(
                ask,
                dialog.Solid,
                Some("confirm"),
                [event.on_click(UserDeleted)],
                [html.text("Apagar")],
              ),
            ]),
          ]),
        ]),
      ],
    ),
    html.p(
      [attribute.id("surfaces-status"), attribute.class("font-mono text-sm")],
      [
        html.text(
          "intervalo: "
          <> model.range
          <> " · alinhamento: "
          <> model.align
          <> " · diálogo: "
          <> case model.renaming {
            True -> "aberto"
            False -> "fechado"
          }
          <> " · resposta: "
          <> model.said,
        ),
      ],
    ),
  ])
}

fn heading(text: String) -> Element(msg) {
  html.h2([attribute.class("text-sm font-semibold text-neutral-500")], [
    html.text(text),
  ])
}

/// Phase 1: a play button whose icon and label change (swap), two buttons that
/// open into their words (reveal, `keep` and not) pushing the glass beside
/// them (follow), and the page's tempo.
fn blocks_stage(model: Model) -> Element(Msg) {
  let #(icon_key, icon, label) = case model.playing {
    True -> #("pause", pause_icon(), "Pausar")
    False -> #("play", play_icon(), "Tocar")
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
        html.div(
          [
            attribute.id("reveal-row"),
            attribute.class("flex items-center gap-3"),
          ],
          [
            button.new()
              |> button.size(button.Lg)
              |> button.icon(glass.swap(icon_key, icon), button.IconStart)
              |> button.on_press(UserToggledPlay)
              |> button.view([attribute.id("glass-play")], [
                glass.swap_text(label),
              ]),
            button.new()
              |> button.size(button.Lg)
              |> button.view(
                [
                  attribute.id("glass-share"),
                  attribute("aria-label", "Compartilhar"),
                ],
                [
                  glass.reveal(
                    word: html.text("Compartilhar"),
                    shown: model.words,
                    keep: True,
                    icon: [share_icon()],
                  ),
                ],
              ),
            button.new()
              |> button.size(button.Lg)
              |> button.view([attribute.id("glass-less")], [
                glass.reveal(
                  word: html.text("Mostrar menos"),
                  shown: model.words,
                  keep: False,
                  icon: [minus_icon()],
                ),
              ]),
          ],
        ),
      ],
    ),
    html.div([attribute.class("flex gap-2")], [
      control("toggle-words", UserToggledWords, case model.words {
        True -> "Palavras: sim (trocar)"
        False -> "Palavras: não (trocar)"
      }),
      control("toggle-tempo", UserToggledTempo, case model.quick {
        True -> "Tempo: quick (trocar)"
        False -> "Tempo: default (trocar)"
      }),
    ]),
  ])
}

fn control(id: String, msg: Msg, label: String) -> Element(Msg) {
  html.button(
    [
      attribute.id(id),
      attribute.class(
        "rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-sm",
      ),
      event.on_click(msg),
    ],
    [html.text(label)],
  )
}

fn icon(children: List(Element(msg))) -> Element(msg) {
  svg.svg(
    [
      attribute("viewBox", "0 0 24 24"),
      attribute("fill", "none"),
      attribute("stroke", "currentColor"),
      attribute("stroke-width", "2"),
      attribute("stroke-linecap", "round"),
      attribute("stroke-linejoin", "round"),
      attribute.aria_hidden(True),
    ],
    children,
  )
}

fn play_icon() -> Element(msg) {
  icon([
    svg.path([
      attribute("d", "M8 5.5v13l10.5-6.5z"),
      attribute("fill", "currentColor"),
    ]),
  ])
}

fn pause_icon() -> Element(msg) {
  icon([
    svg.rect([
      attribute("x", "6.5"),
      attribute("y", "5"),
      attribute("width", "3.5"),
      attribute("height", "14"),
      attribute("rx", "1"),
      attribute("fill", "currentColor"),
    ]),
    svg.rect([
      attribute("x", "14"),
      attribute("y", "5"),
      attribute("width", "3.5"),
      attribute("height", "14"),
      attribute("rx", "1"),
      attribute("fill", "currentColor"),
    ]),
  ])
}

fn share_icon() -> Element(msg) {
  icon([
    svg.path([attribute("d", "M12 15V3")]),
    svg.path([attribute("d", "M7.5 7.5 12 3l4.5 4.5")]),
    svg.path([
      attribute(
        "d",
        "M5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12",
      ),
    ]),
  ])
}

fn minus_icon() -> Element(msg) {
  icon([svg.path([attribute("d", "M5 12h14")])])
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
