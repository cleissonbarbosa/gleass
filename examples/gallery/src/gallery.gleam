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
//
// Phase 3, the controls: Switch, Checkbox, RangeSlider, Input (and its field's
// errors), ActionButton and SlideToConfirm.
//
// Phase 4, the popups: a Select, two DropdownMenus (on a neck, and over their
// control), a Popover, a Menu its button grows into (checkbox, radios, a
// submenu), and ButtonGroups (nested, an icon that shows its word, and one that
// a menu swells out of).

import gleam/float
import gleam/int
import gleam/list
import gleam/option.{type Option, None, Some}
import gleass
import gleass/action_button
import gleass/badge
import gleass/button
import gleass/button_group
import gleass/card
import gleass/checkbox
import gleass/dialog
import gleass/dropdown_menu
import gleass/field
import gleass/glass
import gleass/input
import gleass/menu
import gleass/popover
import gleass/popup
import gleass/range_slider
import gleass/select
import gleass/slide_to_confirm
import gleass/switch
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
    notify: Bool,
    remember: Bool,
    volume: Float,
    deploy: action_button.State,
    sync: action_button.State,
    sync_failed: Bool,
    email: String,
    taken: Bool,
    sent: String,
    send: slide_to_confirm.State,
    wipe: slide_to_confirm.State,
    wipe_failed: Bool,
    role: Option(String),
    chose: String,
    pinned: Bool,
    density: String,
    reminded: String,
    pressed: String,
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
      notify: True,
      remember: False,
      volume: 40.0,
      deploy: action_button.Idle,
      sync: action_button.Idle,
      sync_failed: False,
      email: "",
      taken: False,
      sent: "nada",
      send: slide_to_confirm.Idle,
      wipe: slide_to_confirm.Idle,
      wipe_failed: False,
      role: None,
      chose: "nada",
      pinned: False,
      density: "comfortable",
      reminded: "nada",
      pressed: "nada",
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
  UserToggledNotify(Bool)
  UserToggledRemember(Bool)
  UserSetVolume(Float)
  UserPressedDeploy
  DeployFinished
  UserResetDeploy
  UserPressedSync
  SyncFailed
  UserTypedEmail(String)
  UserToggledTaken
  UserSubmittedEmail
  UserConfirmedSend
  SendFinished
  SendReset
  UserConfirmedWipe
  WipeFailed
  UserPickedRole(Option(String))
  UserChose(String)
  UserPinned(Bool)
  UserPickedDensity(String)
  UserReminded(String)
  UserPressedItem(String)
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
    UserToggledNotify(notify) -> #(Model(..model, notify:), effect.none())
    UserToggledRemember(remember) -> #(Model(..model, remember:), effect.none())
    UserSetVolume(volume) -> #(Model(..model, volume:), effect.none())
    UserPressedDeploy -> #(
      Model(..model, deploy: action_button.Pending),
      later(1500, DeployFinished),
    )
    DeployFinished -> #(
      Model(..model, deploy: action_button.Success),
      effect.none(),
    )
    UserResetDeploy -> #(
      Model(..model, deploy: action_button.Idle),
      effect.none(),
    )
    UserPressedSync -> #(
      Model(..model, sync: action_button.Pending, sync_failed: False),
      later(1200, SyncFailed),
    )
    SyncFailed -> #(
      Model(..model, sync: action_button.Idle, sync_failed: True),
      effect.none(),
    )
    UserTypedEmail(email) -> #(Model(..model, email:), effect.none())
    UserToggledTaken -> #(Model(..model, taken: !model.taken), effect.none())
    UserSubmittedEmail -> #(Model(..model, sent: model.email), effect.none())
    UserConfirmedSend -> #(
      Model(..model, send: slide_to_confirm.Pending),
      later(1500, SendFinished),
    )
    SendFinished -> #(
      Model(..model, send: slide_to_confirm.Success),
      later(2000, SendReset),
    )
    SendReset -> #(Model(..model, send: slide_to_confirm.Idle), effect.none())
    UserConfirmedWipe -> #(
      Model(..model, wipe: slide_to_confirm.Pending, wipe_failed: False),
      later(1200, WipeFailed),
    )
    WipeFailed -> #(
      Model(..model, wipe: slide_to_confirm.Idle, wipe_failed: True),
      effect.none(),
    )
    UserPickedRole(role) -> #(Model(..model, role:), effect.none())
    UserChose(chose) -> #(Model(..model, chose:), effect.none())
    UserPinned(pinned) -> #(Model(..model, pinned:), effect.none())
    UserPickedDensity(density) -> #(Model(..model, density:), effect.none())
    UserReminded(reminded) -> #(Model(..model, reminded:), effect.none())
    UserPressedItem(pressed) -> #(Model(..model, pressed:), effect.none())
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
        heading("Fase 3 · Controles"),
        controls_stage(model),
        heading("Fase 4 · Popups"),
        popups_stage(model),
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
/// Phase 3: the controls the kit's own renderer draws, and its form parts.
fn controls_stage(model: Model) -> Element(Msg) {
  html.section([attribute.class("flex flex-col items-center gap-6")], [
    html.div(
      [attribute.class("flex flex-wrap items-start justify-center gap-10")],
      [
        html.div([attribute.class("flex flex-col gap-4")], [
          switch.new("Notificações")
            |> switch.description("Avisos de novos cartões")
            |> switch.checked(model.notify)
            |> switch.on_change(UserToggledNotify)
            |> switch.view([attribute.id("glass-switch")]),
          switch.new("Pequeno") |> switch.size(switch.Sm) |> switch.view([]),
          switch.new("Grande, verde")
            |> switch.size(switch.Lg)
            |> switch.color("#34c759")
            |> switch.default_checked(True)
            |> switch.view([]),
          switch.new("Desligado") |> switch.disabled(True) |> switch.view([]),
        ]),
        html.div([attribute.class("flex flex-col gap-4")], [
          checkbox.new("Lembrar este aparelho")
            |> checkbox.checked(model.remember)
            |> checkbox.on_change(UserToggledRemember)
            |> checkbox.view([attribute.id("glass-checkbox")]),
          checkbox.new("Redondo")
            |> checkbox.shape(checkbox.Circle)
            |> checkbox.default_checked(True)
            |> checkbox.view([]),
          checkbox.new("Grande, rosa")
            |> checkbox.size(checkbox.Lg)
            |> checkbox.color("#ff2d55")
            |> checkbox.default_checked(True)
            |> checkbox.view([]),
        ]),
      ],
    ),
    html.div(
      [attribute.class("flex flex-wrap items-center justify-center gap-4")],
      [
        action_button.new("Publicar")
          |> action_button.state(model.deploy)
          |> action_button.pending_label("Publicando")
          |> action_button.success_label("Publicado")
          |> action_button.on_press(UserPressedDeploy)
          |> action_button.view([attribute.id("glass-action")]),
        action_button.new("Sincronizar")
          |> action_button.material(glass.Tinted)
          |> action_button.class("bg-neutral-900 text-white")
          |> action_button.state(model.sync)
          |> action_button.failed(model.sync_failed)
          |> action_button.pending_label("Sincronizando")
          |> action_button.error_label("Falhou, tentar de novo")
          |> action_button.on_press(UserPressedSync)
          |> action_button.view([attribute.id("glass-action-fail")]),
        html.button(
          [
            attribute.id("reset-deploy"),
            attribute.class("rounded-full border px-3 py-1 text-sm"),
            event.on_click(UserResetDeploy),
          ],
          [html.text("Recomeçar")],
        ),
      ],
    ),
    html.form(
      [
        attribute.id("email-form"),
        attribute.class("flex w-full max-w-md flex-col items-start gap-6"),
        event.on_submit(fn(_) { UserSubmittedEmail }),
      ],
      [
        field.view(
          [
            field.name("email"),
            attribute.class("flex flex-col gap-1.5"),
            ..case model.taken {
              True -> [field.invalid(True)]
              False -> []
            }
          ],
          [
            field.label([attribute.class("px-1 text-[13px] font-medium")], [
              html.text("Email"),
            ]),
            input.new()
              |> input.value(model.email)
              |> input.on_change(UserTypedEmail)
              |> input.clear_label("Limpar email")
              |> input.view([
                attribute.id("glass-input"),
                attribute.type_("email"),
                attribute.required(True),
                attribute.placeholder("voce@exemplo.com"),
              ]),
            input.error(input.ValueMissing, "Digite seu email."),
            input.error(input.TypeMismatch, "Isso não é um email."),
            ..case model.taken {
              True -> [input.error(input.Own, "Esse email já está em uso.")]
              False -> []
            }
          ],
        ),
        html.div([attribute.class("flex flex-wrap items-center gap-3")], [
          html.button(
            [
              attribute.id("email-submit"),
              attribute.type_("submit"),
              attribute.class(
                "rounded-full bg-neutral-900 px-4 py-2 text-sm font-semibold text-white",
              ),
            ],
            [html.text("Enviar")],
          ),
          html.button(
            [
              attribute.id("email-taken"),
              attribute.type_("button"),
              attribute.class("rounded-full border px-3 py-1 text-sm"),
              event.on_click(UserToggledTaken),
            ],
            [
              html.text(case model.taken {
                True -> "Liberar email"
                False -> "Marcar como em uso"
              }),
            ],
          ),
        ]),
        input.new()
          |> input.size(input.Lg)
          |> input.start(html.text("https://"))
          |> input.end(html.text(".com"))
          |> input.default_value("exemplo")
          |> input.clear_label("Limpar site")
          |> input.view([
            attribute.id("glass-input-site"),
            attribute.aria_label("Site"),
          ]),
        input.new()
          |> input.size(input.Sm)
          |> input.material(glass.Tinted)
          |> input.class("bg-neutral-900 text-white")
          |> input.default_value("somente leitura")
          |> input.view([attribute.readonly(True), attribute.aria_label("Fixo")]),
      ],
    ),
    html.div([attribute.class("flex w-full max-w-md flex-col gap-8")], [
      slide_to_confirm.new("Deslize para enviar R$ 240")
        |> slide_to_confirm.state(model.send)
        |> slide_to_confirm.pending_label("Enviando")
        |> slide_to_confirm.success_label("Enviado")
        |> slide_to_confirm.on_confirm(UserConfirmedSend)
        |> slide_to_confirm.view([attribute.id("glass-slide")]),
      slide_to_confirm.new("Deslize para apagar tudo")
        |> slide_to_confirm.size(slide_to_confirm.Sm)
        |> slide_to_confirm.fill_class("bg-[#e5484d] text-white")
        |> slide_to_confirm.state(model.wipe)
        |> slide_to_confirm.failed(model.wipe_failed)
        |> slide_to_confirm.pending_label("Apagando")
        |> slide_to_confirm.error_label("Falhou, deslize de novo")
        |> slide_to_confirm.on_confirm(UserConfirmedWipe)
        |> slide_to_confirm.view([attribute.id("glass-slide-fail")]),
    ]),
    html.div([attribute.class("flex w-full max-w-md flex-col gap-6")], [
      range_slider.new("Volume")
        |> range_slider.value(model.volume)
        |> range_slider.on_change(UserSetVolume)
        |> range_slider.start_icon(speaker(False))
        |> range_slider.end_icon(speaker(True))
        |> range_slider.view([attribute.id("glass-range")]),
      range_slider.new("Brilho, grande e verde")
        |> range_slider.size(range_slider.Lg)
        |> range_slider.color("#34c759")
        |> range_slider.default_value(70.0)
        |> range_slider.view([]),
      range_slider.new("Fino, em vidro claro")
        |> range_slider.size(range_slider.Sm)
        |> range_slider.rest_frost(0.0)
        |> range_slider.default_value(20.0)
        |> range_slider.view([]),
    ]),
    html.p(
      [attribute.id("controls-status"), attribute.class("font-mono text-sm")],
      [
        html.text(
          "notificações: "
          <> bool_text(model.notify)
          <> " · lembrar: "
          <> bool_text(model.remember)
          <> " · volume: "
          <> float.to_string(model.volume),
        ),
      ],
    ),
    html.p(
      [attribute.id("email-status"), attribute.class("font-mono text-sm")],
      [
        html.text("email: " <> model.email <> " · enviado: " <> model.sent),
      ],
    ),
  ])
}

fn speaker(loud: Bool) -> Element(msg) {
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
    [
      svg.path([attribute("d", "M11 5 6 9H2v6h4l5 4V5Z")]),
      ..case loud {
        True -> [
          svg.path([attribute("d", "M15.5 8.5a5 5 0 0 1 0 7")]),
          svg.path([attribute("d", "M19 5a10 10 0 0 1 0 14")]),
        ]
        False -> []
      }
    ],
  )
}

/// The gallery's stand-in for an async action: `msg`, `ms` later.
fn later(ms: Int, msg: msg) -> Effect(msg) {
  effect.from(fn(dispatch) { after(ms, fn() { dispatch(msg) }) })
}

@external(javascript, "./gallery_ffi.mjs", "after")
fn after(ms: Int, callback: fn() -> Nil) -> Nil

fn bool_text(value: Bool) -> String {
  case value {
    True -> "sim"
    False -> "não"
  }
}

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

/// Phase 4: every popup of the kit, and the button groups (one of them the
/// anchor a menu swells out of).
fn popups_stage(model: Model) -> Element(Msg) {
  let actions = [
    menu.item("rename", "Renomear"),
    menu.item("duplicate", "Duplicar") |> menu.shortcut("⌘D"),
    menu.separator(),
    menu.item("delete", "Apagar") |> menu.destructive,
  ]
  html.section([attribute.class("flex flex-col items-center gap-8")], [
    html.div(
      [attribute.class("flex flex-wrap items-end justify-center gap-6")],
      [
        html.div([attribute.id("demo-select")], [
          select.new("Função", [
            select.option("admin", "Administrador"),
            select.option("editor", "Editor"),
            select.option("viewer", "Leitor"),
            select.disabled_option("owner", "Dono"),
          ])
          |> select.placeholder("Escolha uma função")
          |> select.value(model.role)
          |> select.on_change(UserPickedRole)
          |> select.view,
        ]),
        html.div([attribute.id("demo-dropdown")], [
          dropdown_menu.new("Opções")
          |> dropdown_menu.on_action(UserChose)
          |> dropdown_menu.view(actions),
        ]),
        html.div([attribute.id("demo-dropdown-over")], [
          dropdown_menu.new("Ordenar")
          |> dropdown_menu.over(popup.OverCenter)
          |> dropdown_menu.on_action(UserChose)
          |> dropdown_menu.view([
            menu.item("name", "Por nome"),
            menu.item("date", "Por data"),
            menu.item("size", "Por tamanho"),
          ]),
        ]),
      ],
    ),
    html.div(
      [attribute.class("flex flex-wrap items-center justify-center gap-6")],
      [
        html.div([attribute.id("demo-popover")], [
          popover.new("Lembrar-me")
          |> popover.view([
            popover.title([], [html.text("Lembrar-me")]),
            popover.description([], [
              html.text("Quando devo trazer isto de volta?"),
            ]),
            popover.close(popover.Quiet, [event.on_click(UserReminded("1h"))], [
              html.text("Em uma hora"),
            ]),
            popover.close(
              popover.Solid,
              [event.on_click(UserReminded("amanhã"))],
              [html.text("Amanhã cedo")],
            ),
          ]),
        ]),
        html.div([attribute.id("demo-menu")], [
          menu.new([ellipsis_icon()])
          |> menu.aria_label("Mais")
          |> menu.trigger_class("w-12 px-0")
          |> menu.align(popup.End)
          |> menu.on_action(UserChose)
          |> menu.view([
            menu.item("save", "Salvar na biblioteca") |> menu.shortcut("⌘S"),
            menu.checkbox(
              "pinned",
              "Fixado",
              checked: model.pinned,
              on_change: UserPinned,
            ),
            menu.group("Densidade", [
              menu.radios(
                value: model.density,
                on_change: UserPickedDensity,
                choices: [
                  #("compact", "Compacta"),
                  #("comfortable", "Confortável"),
                ],
              ),
            ]),
            menu.separator(),
            menu.sub("Mover para", [
              menu.item("archive", "Arquivo"),
              menu.item("trash", "Lixeira"),
            ]),
            menu.item("remove", "Apagar") |> menu.destructive,
          ]),
        ]),
      ],
    ),
    html.div(
      [attribute.class("flex flex-wrap items-center justify-center gap-6")],
      [
        html.div([attribute.id("demo-group")], [
          button_group.new()
          |> button_group.label("Mensagem")
          |> button_group.view([
            button_group.group(button_group.new(), [
              button_group.item([back_icon()])
              |> button_group.reveal("Voltar")
              |> button_group.on_press(UserPressedItem("voltar")),
            ]),
            button_group.group(button_group.new(), [
              button_group.item([html.text("Arquivar")])
                |> button_group.on_press(UserPressedItem("arquivar")),
              button_group.item([html.text("Denunciar")])
                |> button_group.on_press(UserPressedItem("denunciar")),
              button_group.separator(),
              button_group.item([minus_icon()])
                |> button_group.item_label("Silenciar")
                |> button_group.on_press(UserPressedItem("silenciar")),
            ]),
          ]),
        ]),
        html.div([attribute.id("demo-group-menu")], [
          dropdown_menu.new("Mais")
          |> dropdown_menu.on_action(UserChose)
          |> dropdown_menu.view_on(
            button_group.new()
              |> button_group.label("Lembrete")
              |> button_group.popup_anchor
              |> button_group.view([
                button_group.item([html.text("Adiar")])
                  |> button_group.on_press(UserPressedItem("adiar")),
                button_group.item([ellipsis_icon()])
                  |> button_group.item_label("Mais")
                  |> button_group.menu_trigger,
              ]),
            actions,
          ),
        ]),
        html.div([attribute.id("demo-group-stack")], [
          button_group.new()
          |> button_group.vertical(True)
          |> button_group.material(glass.Clear)
          |> button_group.label("Zoom")
          |> button_group.view([
            button_group.item([html.text("+")])
              |> button_group.item_label("Aproximar")
              |> button_group.on_press(UserPressedItem("aproximar")),
            button_group.separator(),
            button_group.item([minus_icon()])
              |> button_group.item_label("Afastar")
              |> button_group.on_press(UserPressedItem("afastar")),
          ]),
        ]),
      ],
    ),
    html.p(
      [attribute.id("popups-status"), attribute.class("font-mono text-sm")],
      [
        html.text(
          "função: "
          <> option.unwrap(model.role, "nenhuma")
          <> " · menu: "
          <> model.chose
          <> " · fixado: "
          <> bool_text(model.pinned)
          <> " · densidade: "
          <> model.density
          <> " · lembrete: "
          <> model.reminded
          <> " · grupo: "
          <> model.pressed,
        ),
      ],
    ),
  ])
}

fn ellipsis_icon() -> Element(msg) {
  icon([
    svg.circle([
      attribute("cx", "5"),
      attribute("cy", "12"),
      attribute("r", "1"),
    ]),
    svg.circle([
      attribute("cx", "12"),
      attribute("cy", "12"),
      attribute("r", "1"),
    ]),
    svg.circle([
      attribute("cx", "19"),
      attribute("cy", "12"),
      attribute("r", "1"),
    ]),
  ])
}

fn back_icon() -> Element(msg) {
  icon([
    svg.path([attribute("d", "M19 12H5")]),
    svg.path([attribute("d", "m12 19-7-7 7-7")]),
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
