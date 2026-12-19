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
//
// Phase 5, the heavy ones: an Accordion of pills that grow into cards (with its
// up, down and close buttons) and one of tiles that part; a Search over three
// layers, one of which answers late (a timer stands in for a server); toasts of
// every kind on a stack that opens into a list under its header; DateReels
// (date and time, the date alone, the time alone on a five-minute step).

import gallery/shadow
import gleam/float
import gleam/int
import gleam/json
import gleam/list
import gleam/option.{type Option, None, Some}
import gleam/string
import gleass
import gleass/accordion
import gleass/action_button
import gleass/badge
import gleass/button
import gleass/button_group
import gleass/card
import gleass/carousel
import gleass/checkbox
import gleass/counter
import gleass/date_reel
import gleass/dialog
import gleass/dropdown_menu
import gleass/field
import gleass/file_picker.{type File}
import gleass/glass
import gleass/input
import gleass/menu
import gleass/popover
import gleass/popup
import gleass/range_slider
import gleass/search
import gleass/select
import gleass/slide_to_confirm
import gleass/sweep
import gleass/switch
import gleass/tab_panels
import gleass/tabs
import gleass/textarea
import gleass/toast
import lustre
import lustre/attribute.{attribute}
import lustre/effect.{type Effect}
import lustre/element.{type Element}
import lustre/element/html
import lustre/element/svg
import lustre/event

pub fn main() -> Nil {
  gleass.register()
  shadow.register()
  let app = lustre.application(init, update, view)
  let assert Ok(_) = lustre.start(app, "#app", Nil)
  Nil
}

type Model {
  Model(
    refusals: Int,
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
    count: Int,
    deploy: action_button.State,
    sync: action_button.Phase,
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
    opened: List(String),
    query: String,
    layer: Option(String),
    found: List(#(String, String)),
    looking: Bool,
    opened_result: String,
    opening_music: Bool,
    toasted: String,
    toasts: Int,
    toasts_below: Bool,
    picked: String,
    day: Option(String),
    slide: Int,
    settled: Int,
    sign: action_button.State,
    turned: Int,
    unlock: slide_to_confirm.State,
    solid: Bool,
    note: String,
    note_sent: String,
    item_tab: String,
    item_note: String,
    avatar: List(File),
    avatar_error: String,
    attachments: List(File),
  )
}

fn init(_: Nil) -> #(Model, Effect(Msg)) {
  #(
    Model(
      refusals: 0,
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
      count: 7,
      deploy: action_button.Idle,
      sync: action_button.Ready,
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
      opened: [],
      query: "",
      layer: None,
      found: [],
      looking: False,
      opening_music: False,
      opened_result: "nada",
      toasted: "nada",
      toasts: 0,
      toasts_below: False,
      picked: "2026-12-10T09:00",
      day: None,
      slide: 1,
      settled: 1,
      sign: action_button.Idle,
      turned: 0,
      unlock: slide_to_confirm.Idle,
      solid: False,
      note: "",
      note_sent: "nada",
      item_tab: "overview",
      item_note: "",
      avatar: [],
      avatar_error: "nenhum",
      attachments: [],
    ),
    effect.none(),
  )
}

type Msg {
  ChangeRefused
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
  UserCounted(Int)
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
  UserOpened(List(String))
  UserTyped(String)
  UserChoseLayer(Option(String))
  ServerFound(String, List(#(String, String)))
  UserOpenedResult(String, String)
  MusicOpened
  UserRetriedToast
  RetryFinished
  UserToasted(toast.Kind)
  UserUndid
  UserDismissedToast
  UploadFinished
  UserClearedToasts
  UserFlippedToasts
  UserPickedDate(Option(String))
  UserPickedDay(Option(String))
  UserTurnedSlide(Int)
  UserPressedSign
  SignFinished
  PageSigned
  UserResetSign
  UserConfirmedUnlock
  UnlockFinished
  PageUnlocked
  SlidesSettled(Int)
  UserToggledSolid(Bool)
  UserTypedNote(String)
  UserSentNote
  UserPickedItemTab(String)
  UserTypedItemNote(String)
  UserChoseAvatar(List(File))
  PickerRejectedAvatar(List(file_picker.Rejection))
  UserAttached(List(File))
}

fn update(model: Model, msg: Msg) -> #(Model, Effect(Msg)) {
  case msg {
    ChangeRefused -> #(
      Model(..model, refusals: model.refusals + 1),
      effect.none(),
    )
    UserToggledSolid(solid) -> #(Model(..model, solid:), effect.none())
    UserTypedNote(note) -> #(Model(..model, note:), effect.none())
    UserSentNote -> #(
      Model(..model, note_sent: model.note, note: ""),
      effect.none(),
    )
    UserPickedItemTab(item_tab) -> #(Model(..model, item_tab:), effect.none())
    UserTypedItemNote(item_note) -> #(Model(..model, item_note:), effect.none())
    UserChoseAvatar(avatar) -> #(
      Model(..model, avatar:, avatar_error: "nenhum"),
      effect.none(),
    )
    PickerRejectedAvatar(rejected) -> #(
      Model(..model, avatar_error: rejection_text(rejected)),
      effect.none(),
    )
    UserAttached(attachments) -> #(Model(..model, attachments:), effect.none())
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
    UserCounted(by) -> #(Model(..model, count: model.count + by), effect.none())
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
      Model(..model, sync: action_button.Running),
      later(1200, SyncFailed),
    )
    SyncFailed -> #(Model(..model, sync: action_button.Failed), effect.none())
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
    UserOpened(opened) -> #(Model(..model, opened:), effect.none())
    UserTyped(query) -> #(
      Model(..model, query:, looking: query != ""),
      case query {
        "" -> effect.none()
        _ -> later(600, ServerFound(query, people(query)))
      },
    )
    UserChoseLayer(layer) -> #(Model(..model, layer:), effect.none())
    // Only the answer to what is typed now counts.
    ServerFound(query, found) ->
      case query == model.query {
        True -> #(Model(..model, found:, looking: False), effect.none())
        False -> #(model, effect.none())
      }
    UserOpenedResult("musica", "apps") -> #(
      Model(..model, opening_music: True),
      later(1800, MusicOpened),
    )
    MusicOpened -> #(
      Model(..model, opening_music: False, opened_result: "apps:musica"),
      effect.none(),
    )
    UserRetriedToast -> #(
      Model(..model, toasted: "sincronizando"),
      later(1800, RetryFinished),
    )
    RetryFinished -> #(
      Model(..model, toasted: "sincronizado"),
      toast.new("Sincronizado")
        |> toast.kind(toast.Success)
        |> toast.update("sync"),
    )
    UserOpenedResult(item, layer) -> #(
      Model(..model, opened_result: layer <> ":" <> item, query: ""),
      effect.none(),
    )
    UserToasted(kind) -> {
      let count = model.toasts + 1
      let model = Model(..model, toasts: count)
      case kind {
        toast.Loading -> #(
          model,
          effect.batch([
            toast.new("Enviando fotos…")
              |> toast.kind(toast.Loading)
              |> toast.id("upload")
              |> toast.show,
            later(2000, UploadFinished),
          ]),
        )
        toast.Plain -> #(
          model,
          toast.new("Evento criado")
            |> toast.description("Sexta, 12 de junho, às 10:00")
            |> toast.action("Desfazer", UserUndid)
            |> toast.show,
        )
        toast.Success -> #(
          model,
          toast.new("Sincronização concluída")
            |> toast.kind(toast.Success)
            |> toast.id("sync")
            |> toast.action_link("Ver detalhes", "#toast-status")
            |> toast.persistent
            |> toast.show,
        )
        toast.Warning -> #(
          model,
          toast.new("Sincronização pausada")
            |> toast.kind(toast.Warning)
            |> toast.action_until_update(
              "Tentar novamente",
              UserRetriedToast,
              id: "sync",
            )
            |> toast.show,
        )
        toast.Error -> #(
          model,
          toast.new("Não foi possível salvar")
            |> toast.kind(toast.Error)
            |> toast.description("Sem conexão com o servidor.")
            |> toast.cancel("Dispensar", UserDismissedToast)
            |> toast.persistent
            |> toast.show,
        )
        kind -> #(
          model,
          toast.new(kind_word(kind) <> " #" <> int.to_string(count))
            |> toast.kind(kind)
            |> toast.description("Um aviso de exemplo.")
            |> toast.show,
        )
      }
    }
    UserUndid -> #(Model(..model, toasted: "desfeito"), effect.none())
    UserDismissedToast -> #(
      Model(..model, toasted: "dispensado"),
      effect.none(),
    )
    UploadFinished -> #(
      Model(..model, toasted: "enviado"),
      toast.new("Fotos enviadas")
        |> toast.kind(toast.Success)
        |> toast.id("upload")
        |> toast.show,
    )
    UserClearedToasts -> #(model, toast.dismiss_all())
    UserPickedDay(day) -> #(Model(..model, day:), effect.none())
    UserPickedDate(value) -> #(
      Model(..model, picked: option.unwrap(value, "vazio")),
      effect.none(),
    )
    UserTurnedSlide(slide) -> #(Model(..model, slide:), effect.none())
    UserPressedSign -> #(
      Model(..model, sign: action_button.Pending),
      effect.batch([
        later(1200, SignFinished),
        sweep.new()
          |> sweep.from(sweep.Center)
          |> sweep.begin("sign", at: "#demo-sweep-sign"),
      ]),
    )
    SignFinished -> #(model, sweep.land("sign", PageSigned))
    PageSigned -> #(
      Model(..model, sign: action_button.Success, turned: model.turned + 1),
      effect.none(),
    )
    UserResetSign -> #(
      Model(..model, sign: action_button.Idle, unlock: slide_to_confirm.Idle),
      effect.none(),
    )
    UserConfirmedUnlock -> #(
      Model(..model, unlock: slide_to_confirm.Pending),
      effect.batch([
        later(900, UnlockFinished),
        sweep.new()
          |> sweep.from(sweep.Left)
          |> sweep.begin("unlock", at: "#demo-sweep-slide"),
      ]),
    )
    UnlockFinished -> #(model, sweep.land("unlock", PageUnlocked))
    PageUnlocked -> #(
      Model(..model, unlock: slide_to_confirm.Success, turned: model.turned + 1),
      effect.none(),
    )
    SlidesSettled(slide) -> #(Model(..model, settled: slide), effect.none())
    UserFlippedToasts -> #(
      Model(..model, toasts_below: !model.toasts_below),
      toast.dismiss_all(),
    )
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
        heading("Fase 5 · Accordion, Search, Toast, DateReel, Carousel e Sweep"),
        heavy_stage(model),
        toast_stage(model),
        reel_stage(model),
        carousel_stage(model),
        sweep_stage(model),
        heading("Fase 6 · Textarea, Tab panels e File picker"),
        forms_stage(model),
        heading("Componente Lustre · Shadow DOM"),
        element.element("gallery-shadow", [], []),
        heading("Fase 7 · Contador"),
        counter_stage(model),
        heading("Controles com alterações recusadas pelo modelo"),
        refused_changes(model),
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
            |> checkbox.description("Somente em dispositivos pessoais")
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
          |> action_button.phase(model.sync)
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
              |> input.solid(model.solid)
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
      range_slider.new("")
        |> range_slider.aria_label("Volume secundário")
        |> range_slider.start_icon(speaker(False))
        |> range_slider.end_icon(speaker(True))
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
    |> dialog.solid(model.solid)
    |> dialog.open(model.renaming)
    |> dialog.close_on_outside_press(False)
    |> dialog.on_open_change(RenameOpenChanged)
  let ask = dialog.new() |> dialog.alert |> dialog.shortcut("mod+k")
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
    button.new()
      |> button.solid(model.solid)
      |> button.on_press(UserToggledSolid(!model.solid))
      |> button.view(
        [
          attribute.id("reduce-glass"),
          attribute.aria_pressed(case model.solid {
            True -> "true"
            False -> "false"
          }),
        ],
        [html.text("Reduzir transparência")],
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
          |> tabs.solid(model.solid)
          |> tabs.value(Some(model.range))
          |> tabs.on_change(UserPickedRange)
          |> tabs.view,
        tabs.new("Alinhamento", [
          tabs.tab("top", "Topo"),
          tabs.tab("middle", "Meio"),
          tabs.tab("bottom", "Base"),
        ])
          |> tabs.solid(model.solid)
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
              |> button.disabled(model.said == "apagou")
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
            |> select.class("w-48")
            |> select.class("max-w-full")
            |> select.attributes([attribute.id("role-picker")])
            |> select.attributes([attribute.aria_describedby("role-help")])
            |> select.required(True)
            |> select.value(model.role)
            |> select.on_change(UserPickedRole)
            |> select.view,
          html.span([attribute.id("role-help"), attribute.class("sr-only")], [
            html.text("Escolha a permissão de acesso."),
          ]),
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
        html.div([attribute.id("demo-menu-solid")], [
          menu.new([html.text("Ajustes")])
          |> menu.solid(model.solid)
          |> menu.on_action(UserChose)
          |> menu.view([
            menu.checkbox(
              "solid",
              "Menus opacos",
              checked: model.solid,
              on_change: UserToggledSolid,
            ),
            menu.separator(),
            menu.item("account", "Conta"),
            menu.item("privacy", "Privacidade"),
            menu.sub("Aparência", [
              menu.item("light", "Clara"),
              menu.item("dark", "Escura"),
            ]),
          ]),
        ]),
        html.div([attribute.id("demo-select-solid")], [
          select.new("Função opaca", [
            select.option("admin", "Administrador"),
            select.option("editor", "Editor"),
          ])
          |> select.solid(True)
          |> select.placeholder("Escolha")
          |> select.value(model.role)
          |> select.on_change(UserPickedRole)
          |> select.view,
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
          <> model.pressed
          <> " · opaco: "
          <> bool_text(model.solid),
        ),
      ],
    ),
  ])
}

fn heavy_stage(model: Model) -> Element(Msg) {
  let pills =
    accordion.new()
    |> accordion.value(model.opened)
    |> accordion.on_change(UserOpened)
  let drinks = [
    #("cafe", "Café", "Torrado médio, moído na hora e passado no coador."),
    #(
      "cha",
      "Chá",
      "Folhas inteiras de chá verde, em água a 80 °C por três minutos.",
    ),
    #(
      "mate",
      "Mate",
      "Erva-mate gelada com limão, o tereré das tardes quentes.",
    ),
    #(
      "chocolate",
      "Chocolate quente",
      "Cacau 70%, leite integral e uma pitada de canela, mexido até engrossar.",
    ),
  ]
  let faq =
    accordion.new()
    |> accordion.variant(accordion.Tiles)
    |> accordion.default_value(["horario"])
  html.section([attribute.class("flex flex-col items-center gap-8")], [
    html.div(
      [
        attribute.id("demo-accordion"),
        attribute.class(
          "relative isolate flex min-h-[26rem] w-full items-start justify-center overflow-hidden rounded-3xl bg-white p-8",
        ),
      ],
      [
        backdrop(),
        accordion.view(pills |> accordion.class("max-w-xl"), [
          html.div([attribute.class("mb-4 flex gap-2")], [
            accordion.previous("Anterior", ""),
            accordion.next("Próximo", ""),
            accordion.close("Fechar", ""),
          ]),
          accordion.pills(
            "",
            list.map(drinks, fn(drink) {
              accordion.item(pills, drink.0, [html.text(drink.1)], [
                html.p([], [html.text(drink.2)]),
              ])
            }),
          ),
        ]),
      ],
    ),
    html.div(
      [
        attribute.id("demo-tiles"),
        attribute.class(
          "relative isolate flex w-full justify-center overflow-hidden rounded-3xl bg-white p-8",
        ),
      ],
      [
        backdrop(),
        html.div([attribute.class("relative w-full max-w-md")], [
          accordion.view(faq, [
            accordion.item(faq, "horario", [html.text("Quando a loja abre?")], [
              html.text("De segunda a sábado, das 9h às 19h."),
            ]),
            accordion.item(faq, "entrega", [html.text("Vocês entregam?")], [
              html.text("Sim, no mesmo dia para pedidos feitos até as 14h."),
            ]),
            accordion.disabled_item(
              faq,
              "troca",
              [html.text("Posso trocar um presente?")],
              [html.text("Em até 30 dias, com a nota.")],
            ),
            accordion.item(faq, "cartao", [html.text("Aceitam cartão?")], [
              html.text("Crédito, débito e Pix."),
            ]),
          ]),
        ]),
      ],
    ),
    html.div(
      [
        attribute.id("demo-search"),
        attribute.class(
          "relative isolate flex min-h-[30rem] w-full justify-center overflow-hidden rounded-3xl bg-white pt-10",
        ),
      ],
      [
        backdrop(),
        search.new("Buscar", query: model.query, on_query: UserTyped)
          |> search.placeholder("Buscar apps, arquivos e pessoas")
          |> search.layers([
            search.layer("apps", "Apps", grid_icon(), [
              search.item("notas", "Notas"),
              search.item("calendario", "Calendário"),
              search.item("musica", "Música")
                |> search.keywords(["som"])
                |> search.item_pending(model.opening_music),
              search.item("fotos", "Fotos"),
            ]),
            search.layer("arquivos", "Arquivos", folder_icon(), [
              search.item("notas-reuniao", "Notas da reunião.pdf")
                |> search.description("Documentos"),
              search.item("orcamento", "Orçamento 2026.xlsx")
                |> search.description("Planilhas"),
            ]),
            search.layer("pessoas", "Pessoas", person_icon(), [])
              |> search.results(
                list.map(model.found, fn(person) {
                  search.item(person.0, person.1)
                }),
              )
              |> search.pending(model.looking),
          ])
          |> search.chosen(model.layer, UserChoseLayer)
          |> search.on_action(UserOpenedResult)
          |> search.empty([html.text("Nada encontrado")])
          |> search.layers_after(800)
          |> search.class("w-96")
          |> search.view,
      ],
    ),
    html.p(
      [attribute.id("heavy-status"), attribute.class("font-mono text-sm")],
      [
        html.text(
          "aberto: "
          <> string.join(model.opened, ",")
          <> " · busca: "
          <> model.query
          <> " · resultado: "
          <> model.opened_result,
        ),
      ],
    ),
  ])
}

fn toast_stage(model: Model) -> Element(Msg) {
  let kinds = [
    toast.Plain,
    toast.Success,
    toast.Info,
    toast.Warning,
    toast.Error,
    toast.Loading,
  ]
  html.section([attribute.class("flex flex-col items-center gap-4")], [
    html.div(
      [
        attribute.id("demo-toast"),
        attribute.class("flex flex-wrap justify-center gap-2"),
      ],
      list.append(
        list.map(kinds, fn(kind) {
          button.new()
          |> button.on_press(UserToasted(kind))
          |> button.view([attribute("data-kind", kind_word(kind))], [
            html.text(kind_word(kind)),
          ])
        }),
        [
          button.new()
            |> button.on_press(UserClearedToasts)
            |> button.view([], [html.text("Limpar")]),
          button.new()
            |> button.on_press(UserFlippedToasts)
            |> button.view([attribute.id("toast-side")], [
              html.text(case model.toasts_below {
                True -> "Embaixo"
                False -> "Em cima"
              }),
            ]),
        ],
      ),
    ),
    html.p(
      [attribute.id("toast-status"), attribute.class("font-mono text-sm")],
      [
        html.text(
          "toasts: "
          <> int.to_string(model.toasts)
          <> " · último: "
          <> model.toasted,
        ),
      ],
    ),
    toast.toaster()
      |> toast.side(case model.toasts_below {
        True -> toast.Bottom
        False -> toast.Top
      })
      |> toast.title("Notificações")
      |> toast.pending_announcement("Aguarde")
      |> toast.labels(less: "Mostrar menos", clear: "Limpar", close: "Fechar")
      |> toast.label("Notificações")
      |> toast.view,
  ])
}

fn reel_stage(model: Model) -> Element(Msg) {
  html.section([attribute.class("flex flex-col items-center gap-6")], [
    html.div(
      [
        attribute.id("demo-reel"),
        attribute.class(
          "flex w-full flex-wrap items-start justify-center gap-8 rounded-3xl bg-white p-8",
        ),
      ],
      [
        date_reel.new()
          |> date_reel.label("Enviar em")
          |> date_reel.default_value("2026-12-10T09:00")
          |> date_reel.locale("pt-BR")
          |> date_reel.on_change(UserPickedDate)
          |> date_reel.class("demo-reel-datetime")
          |> date_reel.view,
        date_reel.new()
          |> date_reel.mode(date_reel.Date)
          |> date_reel.label("Data")
          |> date_reel.attributes([attribute.id("optional-date")])
          |> date_reel.value(model.day)
          |> date_reel.on_change(UserPickedDay)
          |> date_reel.min("2026-01-01")
          |> date_reel.max("2027-12-31")
          |> date_reel.locale("en-US")
          |> date_reel.class("demo-reel-date")
          |> date_reel.view,
        date_reel.new()
          |> date_reel.mode(date_reel.Time)
          |> date_reel.label("Hora")
          |> date_reel.default_value("18:30")
          |> date_reel.minutes(date_reel.Every5)
          |> date_reel.clock(date_reel.H12)
          |> date_reel.locale("en-US")
          |> date_reel.class("demo-reel-time")
          |> date_reel.view,
      ],
    ),
    html.div([attribute.class("flex gap-4")], [
      control("set-date", UserPickedDay(Some("2026-06-12")), "Definir data"),
      control("clear-date", UserPickedDay(None), "Limpar data"),
    ]),
    html.p([attribute.id("reel-status"), attribute.class("font-mono text-sm")], [
      html.text("data: " <> model.picked),
    ]),
  ])
}

fn kind_word(kind: toast.Kind) -> String {
  case kind {
    toast.Plain -> "Simples"
    toast.Success -> "Sucesso"
    toast.Info -> "Info"
    toast.Warning -> "Atenção"
    toast.Error -> "Erro"
    toast.Loading -> "Carregando"
  }
}

/// The people a slow server finds for what was typed.
fn people(query: String) -> List(#(String, String)) {
  [#("ana", "Ana Souza"), #("bruno", "Bruno Lima"), #("carla", "Carla Nunes")]
  |> list.filter(fn(person) {
    string.contains(string.lowercase(person.1), string.lowercase(query))
  })
}

fn grid_icon() -> Element(msg) {
  icon([
    svg.rect([
      attribute("x", "3"),
      attribute("y", "3"),
      attribute("width", "7"),
      attribute("height", "7"),
      attribute("rx", "1.5"),
    ]),
    svg.rect([
      attribute("x", "14"),
      attribute("y", "3"),
      attribute("width", "7"),
      attribute("height", "7"),
      attribute("rx", "1.5"),
    ]),
    svg.rect([
      attribute("x", "3"),
      attribute("y", "14"),
      attribute("width", "7"),
      attribute("height", "7"),
      attribute("rx", "1.5"),
    ]),
    svg.rect([
      attribute("x", "14"),
      attribute("y", "14"),
      attribute("width", "7"),
      attribute("height", "7"),
      attribute("rx", "1.5"),
    ]),
  ])
}

fn folder_icon() -> Element(msg) {
  icon([
    svg.path([
      attribute(
        "d",
        "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
      ),
    ]),
  ])
}

fn person_icon() -> Element(msg) {
  icon([
    svg.circle([
      attribute("cx", "12"),
      attribute("cy", "8"),
      attribute("r", "4"),
    ]),
    svg.path([attribute("d", "M4 21a8 8 0 0 1 16 0")]),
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
              |> button.view(
                [
                  attribute.id("glass-less"),
                  attribute.aria_label("Mostrar menos"),
                ],
                [
                  glass.reveal(
                    word: html.text("Mostrar menos"),
                    shown: model.words,
                    keep: False,
                    icon: [minus_icon()],
                  ),
                ],
              ),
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

/// Gradient slides, numbered.
fn carousel_slides(count: Int) -> List(Element(Msg)) {
  let looks = [
    "from-sky-400 to-indigo-600",
    "from-amber-300 to-rose-500",
    "from-emerald-300 to-teal-700",
    "from-fuchsia-400 to-purple-700",
    "from-orange-300 to-red-600",
    "from-cyan-300 to-blue-700",
  ]
  list.take(looks, count)
  |> list.index_map(fn(look, i) {
    html.div(
      [
        attribute.class(
          "grid aspect-[4/3] size-full place-items-center rounded-[20px] bg-linear-to-br text-3xl font-semibold text-white "
          <> look,
        ),
      ],
      [html.text(int.to_string(i + 1))],
    )
  })
}

fn carousel_stage(model: Model) -> Element(Msg) {
  html.section([attribute.class("flex w-full flex-col items-center gap-6")], [
    html.div(
      [
        attribute.id("demo-carousel"),
        attribute.class("w-full max-w-2xl rounded-3xl bg-white p-6"),
      ],
      [
        carousel.new()
        |> carousel.label("Destaques")
        |> carousel.interval(4000)
        |> carousel.loop(True)
        |> carousel.on_page_change(UserTurnedSlide)
        |> carousel.on_page_settle(SlidesSettled)
        |> carousel.dot_label(fn(n) { "Slide " <> int.to_string(n) })
        |> carousel.play_labels(play: "Girar slides", pause: "Pausar slides")
        |> carousel.step_labels(
          previous: "Slide anterior",
          next: "Próximo slide",
        )
        |> carousel.view(carousel_slides(6)),
      ],
    ),
    html.p(
      [attribute.id("carousel-status"), attribute.class("font-mono text-sm")],
      [
        html.text(
          "slide: "
          <> int.to_string(model.slide)
          <> " · repouso: "
          <> int.to_string(model.settled),
        ),
      ],
    ),
    html.div(
      [
        attribute.id("demo-carousel-bend"),
        attribute.class("w-full max-w-2xl rounded-3xl bg-neutral-900 p-6"),
      ],
      [
        carousel.new()
        |> carousel.label("Vidro nas pontas")
        |> carousel.bend(carousel.glass_ends())
        |> carousel.default_page(2)
        |> carousel.view(carousel_slides(5)),
      ],
    ),
    html.div(
      [
        attribute.id("demo-carousel-vertical"),
        attribute.class("w-full max-w-md rounded-3xl bg-white p-6"),
      ],
      [
        carousel.new()
        |> carousel.label("Em pé")
        |> carousel.orientation(carousel.Vertical)
        |> carousel.height("26rem")
        |> carousel.slide_size("min(60cqh, 220px)")
        |> carousel.view(carousel_slides(4)),
      ],
    ),
  ])
}

/// The page sweep: a button and a slide that turn the page behind a wave.
fn sweep_stage(model: Model) -> Element(Msg) {
  let page = case model.turned % 2 {
    0 -> "bg-white"
    _ -> "bg-linear-to-br from-sky-100 to-indigo-200"
  }
  html.section(
    [
      attribute.id("demo-sweep"),
      attribute.class(
        "flex w-full max-w-2xl flex-col items-center gap-6 rounded-3xl p-8 "
        <> page,
      ),
    ],
    [
      html.p(
        [attribute.id("sweep-status"), attribute.class("font-mono text-sm")],
        [
          html.text("páginas viradas: " <> int.to_string(model.turned)),
        ],
      ),
      html.div([attribute.class("flex flex-wrap items-center gap-4")], [
        action_button.new("Assinar")
          |> action_button.state(model.sign)
          |> action_button.pending_label("Assinando")
          |> action_button.success_label("Assinado")
          |> action_button.on_press(UserPressedSign)
          |> action_button.view([attribute.id("demo-sweep-sign")]),
        button.new()
          |> button.size(button.Sm)
          |> button.on_press(UserResetSign)
          |> button.view([attribute.id("demo-sweep-reset")], [
            html.text("De novo"),
          ]),
      ]),
      slide_to_confirm.new("Deslize para desbloquear")
        |> slide_to_confirm.state(model.unlock)
        |> slide_to_confirm.pending_label("Desbloqueando")
        |> slide_to_confirm.success_label("Desbloqueado")
        |> slide_to_confirm.on_confirm(UserConfirmedUnlock)
        |> slide_to_confirm.view([
          attribute.id("demo-sweep-slide"),
          sweep.new() |> sweep.from(sweep.Left) |> sweep.pull,
        ]),
    ],
  )
}

// ── Fase 6 ───────────────────────────────────────────────────────────────────

fn rejection_text(rejected: List(file_picker.Rejection)) -> String {
  rejected
  |> list.map(fn(rejection) {
    file_picker.file_name(rejection.file)
    <> " ("
    <> rejection.reasons
    |> list.map(fn(reason) {
      case reason {
        file_picker.NotAccepted -> "tipo"
        file_picker.TooLarge -> "grande"
        file_picker.TooSmall -> "pequeno"
        file_picker.TooMany -> "demais"
        file_picker.Other(other) -> other
      }
    })
    |> string.join(", ")
    <> ")"
  })
  |> string.join("; ")
}

/// Phase 7 (upstream 3.4.8): a number whose digits roll on drums, onward and
/// the way the value went (a range slider's value rolls the same way).
fn counter_stage(model: Model) -> Element(Msg) {
  let value = int.to_float(model.count)
  let step = fn(by, label, name) {
    button.new()
    |> button.on_press(UserCounted(by))
    |> button.view([attribute.aria_label(name)], [html.text(label)])
  }
  html.section([attribute.class("flex flex-col items-center gap-6")], [
    html.div([attribute.class("flex items-end gap-12")], [
      counter.new(value)
        |> counter.view([
          attribute.id("demo-counter"),
          attribute.class("text-6xl font-semibold tracking-tight"),
        ]),
      counter.new(value)
        |> counter.follow(True)
        |> counter.view([
          attribute.id("demo-counter-follow"),
          attribute.class("text-6xl font-semibold tracking-tight"),
        ]),
      counter.new(value *. 19.99)
        |> counter.locale("pt-BR")
        |> counter.format("style", json.string("currency"))
        |> counter.format("currency", json.string("BRL"))
        |> counter.view([
          attribute.id("demo-counter-price"),
          attribute.class("text-3xl font-semibold"),
        ]),
    ]),
    html.div([attribute.class("flex gap-3")], [
      step(-1, "−1", "Um a menos"),
      step(1, "+1", "Um a mais"),
      step(25, "+25", "Mais 25"),
    ]),
  ])
}

fn forms_stage(model: Model) -> Element(Msg) {
  html.section([attribute.class("flex flex-col items-center gap-8")], [
    html.form(
      [
        attribute.id("note-form"),
        attribute.class("flex w-full max-w-md flex-col items-start gap-3"),
        event.on_submit(fn(_) { UserSentNote }),
      ],
      [
        field.view([attribute.class("flex w-full flex-col gap-1.5")], [
          field.label([attribute.class("px-1 text-[13px] font-medium")], [
            html.text("O que pode melhorar?"),
          ]),
          textarea.new()
            |> textarea.solid(model.solid)
            |> textarea.value(model.note)
            |> textarea.on_change(UserTypedNote)
            |> textarea.class("w-full")
            |> textarea.view([
              attribute.id("glass-textarea"),
              attribute.rows(3),
              attribute.required(True),
              attribute("minlength", "10"),
            ]),
          input.inline_error(input.ValueMissing, "Escreva uma nota."),
          input.inline_error(input.TooShort, "Mais algumas palavras."),
        ]),
        html.button(
          [
            attribute.id("note-submit"),
            attribute.type_("submit"),
            attribute.class("rounded-full bg-white px-4 py-2 text-sm shadow"),
          ],
          [html.text("Enviar")],
        ),
      ],
    ),
    html.div(
      [attribute.id("demo-tab-panels"), attribute.class("w-full max-w-lg")],
      [
        tab_panels.new("O Pomar de Vidro", [
          tab_panels.tab("overview", "Resumo", [
            html.p([attribute.class("text-sm")], [
              html.text("Inês Varela · 2019 · Estante 4B"),
            ]),
          ]),
          tab_panels.tab("notes", "Notas", [
            textarea.new()
            |> textarea.value(model.item_note)
            |> textarea.on_change(UserTypedItemNote)
            |> textarea.class("w-full")
            |> textarea.view([
              attribute.id("item-note"),
              attribute.aria_label("Suas notas"),
              attribute.rows(3),
            ]),
          ]),
          tab_panels.tab("loans", "Empréstimos", []) |> tab_panels.disabled,
          tab_panels.tab("history", "Histórico", [
            html.p([attribute.class("text-sm")], [html.text("Nenhum ainda.")]),
          ]),
        ])
        |> tab_panels.solid(model.solid)
        |> tab_panels.value(model.item_tab)
        |> tab_panels.on_change(UserPickedItemTab)
        |> tab_panels.view,
      ],
    ),
    html.div(
      [
        attribute.id("demo-file-picker"),
        attribute.class("flex w-full max-w-md items-start gap-4"),
      ],
      [
        case model.avatar {
          [image, ..] ->
            file_picker.preview(image, [
              attribute.id("avatar-preview"),
              attribute.class("size-14 rounded-full object-cover"),
            ])
          [] ->
            html.div([attribute.class("size-14 rounded-full bg-black/10")], [])
        },
        field.view(
          [
            attribute.class("flex min-w-0 flex-1 flex-col items-start gap-1.5"),
            field.invalid(model.avatar_error != "nenhum"),
          ],
          [
            field.label([attribute.class("px-1 text-[13px] font-medium")], [
              html.text("Foto de perfil"),
            ]),
            file_picker.new("Escolher imagem")
              |> file_picker.accept(["image/png", "image/jpeg"])
              |> file_picker.max_size(2_000_000)
              |> file_picker.files(model.avatar)
              |> file_picker.on_change(UserChoseAvatar)
              |> file_picker.on_reject(PickerRejectedAvatar)
              |> file_picker.remove_label(fn(name) { "Remover " <> name })
              |> file_picker.class("w-full")
              |> file_picker.view([]),
            input.error(input.Own, "Arquivo recusado: " <> model.avatar_error),
          ],
        ),
      ],
    ),
    html.div(
      [attribute.id("demo-file-drop"), attribute.class("w-full max-w-md")],
      [
        file_picker.new("Escolher arquivos")
        |> file_picker.multiple(True)
        |> file_picker.max_files(3)
        |> file_picker.files(model.attachments)
        |> file_picker.on_change(UserAttached)
        |> file_picker.previews(True)
        |> file_picker.drop_zone([
          html.p([attribute.class("text-sm font-semibold")], [
            html.text("Solte arquivos aqui"),
          ]),
        ])
        |> file_picker.class("w-full")
        |> file_picker.view([]),
      ],
    ),
    html.p(
      [attribute.id("forms-status"), attribute.class("font-mono text-sm")],
      [
        html.text(
          "nota: "
          <> string.replace(model.note_sent, "\n", "⏎")
          <> " · aba: "
          <> model.item_tab
          <> " · foto: "
          <> case model.avatar {
            [image, ..] -> file_picker.file_name(image)
            [] -> "nenhuma"
          }
          <> " · recusado: "
          <> model.avatar_error
          <> " · anexos: "
          <> int.to_string(list.length(model.attachments)),
        ),
      ],
    ),
  ])
}

// Count every request but keep the values the controls were given.
fn refused_changes(model: Model) -> Element(Msg) {
  html.div(
    [
      attribute.id("refused"),
      attribute.class("flex flex-col items-start gap-4"),
    ],
    [
      checkbox.new("Lembrar")
        |> checkbox.checked(False)
        |> checkbox.on_change(fn(_) { ChangeRefused })
        |> checkbox.view([]),
      switch.new("Avisos")
        |> switch.checked(True)
        |> switch.on_change(fn(_) { ChangeRefused })
        |> switch.view([]),
      tabs.new("Período", [tabs.tab("day", "Dia"), tabs.tab("month", "Mês")])
        |> tabs.value(Some("day"))
        |> tabs.on_change(fn(_) { ChangeRefused })
        |> tabs.view,
      range_slider.new("Volume fixo")
        |> range_slider.value(50.0)
        |> range_slider.on_change(fn(_) { ChangeRefused })
        |> range_slider.view([]),
      html.p([attribute.id("refused-count")], [
        html.text(int.to_string(model.refusals)),
      ]),
    ],
  )
}
