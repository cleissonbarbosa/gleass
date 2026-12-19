//// The site's model: where the reader is, the theme, and the state of every
//// demo. As in any Lustre app using gleass, the components keep no state of
//// their own: it all lives here.

import gleam/int
import gleam/list
import gleam/option.{type Option, None, Some}
import gleam/string
import gleass/action_button
import gleass/dialog
import gleass/file_picker.{type File, type Rejection}
import gleass/glass
import gleass/slide_to_confirm
import gleass/sweep
import gleass/toast
import gleass_docs/route.{type Route}
import lustre/effect.{type Effect}

pub type Model {
  Model(
    route: Route,
    dark: Bool,
    menu_open: Bool,
    presses: Int,
    big: Bool,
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
    sync: action_button.State,
    sync_failed: Bool,
    email: String,
    taken: Bool,
    sent: String,
    profile_valid: Bool,
    send: slide_to_confirm.State,
    wipe: slide_to_confirm.State,
    wipe_failed: Bool,
    role: Option(String),
    chose: String,
    pinned: Bool,
    density: String,
    sort: String,
    publishing: dialog.Work,
    published: Int,
    reminded: String,
    pressed: String,
    opened: List(String),
    query: String,
    layer: Option(String),
    found: List(#(String, String)),
    looking: Bool,
    opened_result: String,
    opening_music: Bool,
    toasts: Int,
    toasts_below: Bool,
    toasted: String,
    picked: String,
    slide: Int,
    turned: Int,
    sign: action_button.State,
    unlock: slide_to_confirm.State,
    solid: Bool,
    note: String,
    note_sent: String,
    item_tab: String,
    item_note: String,
    avatar: List(File),
    avatar_error: Option(String),
    attachments: List(File),
  )
}

pub type Msg {
  UserNavigated(Route)
  UserToggledTheme
  UserToggledMenu
  UserPressed
  UserToggledSize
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
  ProfileChecked(Bool)
  UserConfirmedSend
  SendFinished
  SendReset
  UserConfirmedWipe
  WipeFailed
  UserPickedRole(Option(String))
  UserChose(String)
  UserPinned(Bool)
  UserPickedDensity(String)
  UserSorted(String)
  UserPublished
  PublishDone(ok: Bool)
  PublishOpenChanged(Bool)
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
  UserTurnedSlide(Int)
  UserPressedSign
  SignFinished
  PageSigned
  UserResetSign
  UserConfirmedUnlock
  UnlockFinished
  PageUnlocked
  UserToggledSolid(Bool)
  UserTypedNote(String)
  UserSentNote
  UserPickedItemTab(String)
  UserTypedItemNote(String)
  UserChoseAvatar(List(File))
  PickerRejectedAvatar(List(Rejection))
  UserAttached(List(File))
}

/// Where the reader starts, and whether the page starts dark (the script in
/// index.html decides that before the first paint).
pub fn init(flags: #(Route, Bool)) -> #(Model, Effect(Msg)) {
  let #(route, dark) = flags
  #(
    Model(
      route:,
      dark:,
      menu_open: False,
      presses: 0,
      big: False,
      playing: False,
      words: False,
      quick: False,
      range: "week",
      align: "middle",
      renaming: False,
      said: "nothing yet",
      notify: True,
      remember: False,
      volume: 40.0,
      count: 7,
      deploy: action_button.Idle,
      sync: action_button.Idle,
      sync_failed: False,
      email: "",
      taken: False,
      sent: "nothing yet",
      profile_valid: False,
      send: slide_to_confirm.Idle,
      wipe: slide_to_confirm.Idle,
      wipe_failed: False,
      role: None,
      chose: "nothing yet",
      pinned: False,
      density: "comfortable",
      sort: "new",
      publishing: dialog.Idle,
      published: 0,
      reminded: "nothing yet",
      pressed: "nothing yet",
      opened: [],
      query: "",
      layer: None,
      found: [],
      looking: False,
      opening_music: False,
      opened_result: "nothing yet",
      toasts: 0,
      toasts_below: False,
      toasted: "nothing yet",
      picked: "2026-12-10T09:00",
      slide: 1,
      turned: 0,
      sign: action_button.Idle,
      unlock: slide_to_confirm.Idle,
      solid: False,
      note: "",
      note_sent: "nothing yet",
      item_tab: "overview",
      item_note: "",
      avatar: [],
      avatar_error: None,
      attachments: [],
    ),
    on_hash_change(),
  )
}

pub fn update(model: Model, msg: Msg) -> #(Model, Effect(Msg)) {
  case msg {
    UserNavigated(route) -> #(
      Model(..model, route:, menu_open: False),
      effect.from(fn(_) { scroll_to_top() }),
    )
    UserToggledTheme -> {
      let dark = !model.dark
      #(Model(..model, dark:), effect.from(fn(_) { set_dark(dark) }))
    }
    UserToggledMenu -> #(
      Model(..model, menu_open: !model.menu_open),
      effect.none(),
    )
    UserPressed -> #(Model(..model, presses: model.presses + 1), effect.none())
    UserToggledSize -> #(Model(..model, big: !model.big), effect.none())
    UserToggledPlay -> #(Model(..model, playing: !model.playing), effect.none())
    // The buttons grow and push the one beside them: its glass follows.
    UserToggledWords -> #(
      Model(..model, words: !model.words),
      glass.follow("#reveal-row"),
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
    UserPickedRange(range) -> #(Model(..model, range:), effect.none())
    UserPickedAlign(align) -> #(Model(..model, align:), effect.none())
    RenameOpenChanged(renaming) -> #(Model(..model, renaming:), effect.none())
    UserSaved -> #(Model(..model, said: "saved"), effect.none())
    UserDeleted -> #(Model(..model, said: "deleted"), effect.none())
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
    ProfileChecked(valid) -> #(
      Model(..model, profile_valid: valid),
      effect.none(),
    )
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
    UserSorted(sort) -> #(Model(..model, sort:), effect.none())
    // Every other publish fails, so the dialog shows both ends of its work.
    UserPublished -> #(
      Model(..model, publishing: dialog.Running),
      later(1400, PublishDone(ok: model.published % 2 == 0)),
    )
    // A failure is forgotten once the dialog closes.
    PublishOpenChanged(_) ->
      case model.publishing {
        dialog.Failed -> #(
          Model(..model, publishing: dialog.Idle),
          effect.none(),
        )
        _ -> #(model, effect.none())
      }
    PublishDone(ok: True) -> #(
      Model(..model, publishing: dialog.Idle, published: model.published + 1),
      effect.none(),
    )
    PublishDone(ok: False) -> #(
      Model(..model, publishing: dialog.Failed, published: model.published + 1),
      effect.none(),
    )
    UserReminded(reminded) -> #(Model(..model, reminded:), effect.none())
    UserPressedItem(pressed) -> #(Model(..model, pressed:), effect.none())
    UserOpened(opened) -> #(Model(..model, opened:), effect.none())
    // A timer stands in for a server that answers late.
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
    UserOpenedResult("music", "apps") -> #(
      Model(..model, opening_music: True),
      later(1800, MusicOpened),
    )
    MusicOpened -> #(
      Model(..model, opening_music: False, opened_result: "apps:music"),
      effect.none(),
    )
    UserRetriedToast -> #(
      Model(..model, toasted: "syncing"),
      later(1800, RetryFinished),
    )
    RetryFinished -> #(
      Model(..model, toasted: "synced"),
      toast.new("Synced") |> toast.kind(toast.Success) |> toast.update("sync"),
    )
    UserOpenedResult(item, layer) -> #(
      Model(..model, opened_result: layer <> ": " <> item, query: ""),
      effect.none(),
    )
    UserToasted(kind) -> toasted(model, kind)
    UserUndid -> #(Model(..model, toasted: "undone"), effect.none())
    UserDismissedToast -> #(Model(..model, toasted: "dismissed"), effect.none())
    UploadFinished -> #(
      Model(..model, toasted: "uploaded"),
      toast.new("Photos uploaded")
        |> toast.kind(toast.Success)
        |> toast.id("upload")
        |> toast.show,
    )
    UserClearedToasts -> #(model, toast.dismiss_all())
    UserFlippedToasts -> #(
      Model(..model, toasts_below: !model.toasts_below),
      toast.dismiss_all(),
    )
    UserPickedDate(value) -> #(
      Model(..model, picked: option.unwrap(value, "empty")),
      effect.none(),
    )
    UserTurnedSlide(slide) -> #(Model(..model, slide:), effect.none())
    // A turn of the page begins at the button and lands with the message
    // that changes the page, so the change happens behind the wave.
    UserPressedSign -> #(
      Model(..model, sign: action_button.Pending),
      effect.batch([
        later(1200, SignFinished),
        sweep.new()
          |> sweep.from(sweep.Center)
          |> sweep.begin("sign", at: "#sweep-sign"),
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
          |> sweep.begin("unlock", at: "#sweep-slide"),
      ]),
    )
    UnlockFinished -> #(model, sweep.land("unlock", PageUnlocked))
    PageUnlocked -> #(
      Model(..model, unlock: slide_to_confirm.Success, turned: model.turned + 1),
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
    // A new image clears the error; the picker's own checks bring it back.
    UserChoseAvatar(avatar) -> #(
      Model(..model, avatar:, avatar_error: None),
      effect.none(),
    )
    PickerRejectedAvatar(rejected) -> #(
      Model(..model, avatar_error: Some(rejection_message(rejected))),
      effect.none(),
    )
    UserAttached(attachments) -> #(Model(..model, attachments:), effect.none())
  }
}

/// What to say about a file the picker turned down.
fn rejection_message(rejected: List(Rejection)) -> String {
  case rejected {
    [file_picker.Rejection(file:, reasons: [file_picker.TooLarge, ..])] ->
      file_picker.file_name(file) <> " is larger than 2 MB."
    [file_picker.Rejection(file:, ..)] ->
      file_picker.file_name(file) <> " is not a PNG or a JPEG."
    _ -> "Choose one image."
  }
}

fn toasted(model: Model, kind: toast.Kind) -> #(Model, Effect(Msg)) {
  let count = model.toasts + 1
  let model = Model(..model, toasts: count)
  case kind {
    toast.Loading -> #(
      model,
      effect.batch([
        toast.new("Uploading photos…")
          |> toast.kind(toast.Loading)
          |> toast.id("upload")
          |> toast.show,
        later(2000, UploadFinished),
      ]),
    )
    toast.Plain -> #(
      model,
      toast.new("Event created")
        |> toast.description("Friday, June 12 at 10:00")
        |> toast.action("Undo", UserUndid)
        |> toast.show,
    )
    toast.Warning -> #(
      model,
      toast.new("Sync paused")
        |> toast.kind(toast.Warning)
        |> toast.action_until_update("Retry", UserRetriedToast, id: "sync")
        |> toast.show,
    )
    toast.Error -> #(
      model,
      toast.new("Couldn't save")
        |> toast.kind(toast.Error)
        |> toast.description("The server can't be reached.")
        |> toast.cancel("Dismiss", UserDismissedToast)
        |> toast.persistent
        |> toast.show,
    )
    kind -> #(
      model,
      toast.new(kind_name(kind) <> " #" <> int.to_string(count))
        |> toast.kind(kind)
        |> toast.description("A notification, for the demo.")
        |> toast.show,
    )
  }
}

pub fn kind_name(kind: toast.Kind) -> String {
  case kind {
    toast.Plain -> "Plain"
    toast.Success -> "Success"
    toast.Info -> "Info"
    toast.Warning -> "Warning"
    toast.Error -> "Error"
    toast.Loading -> "Loading"
  }
}

/// The people a slow server finds for what was typed.
fn people(query: String) -> List(#(String, String)) {
  [#("ana", "Ana Souza"), #("bruno", "Bruno Lima"), #("carla", "Carla Nunes")]
  |> list.filter(fn(person) {
    string.contains(string.lowercase(person.1), string.lowercase(query))
  })
}

/// The site's stand-in for an async action: `msg`, `ms` later.
fn later(ms: Int, msg: msg) -> Effect(msg) {
  effect.from(fn(dispatch) { after(ms, fn() { dispatch(msg) }) })
}

fn on_hash_change() -> Effect(Msg) {
  effect.from(fn(dispatch) {
    listen_hash(fn(hash) { dispatch(UserNavigated(route.parse(hash))) })
  })
}

@external(javascript, "./ffi.mjs", "after")
fn after(ms: Int, callback: fn() -> Nil) -> Nil

@external(javascript, "./ffi.mjs", "listen_hash")
fn listen_hash(callback: fn(String) -> Nil) -> Nil

@external(javascript, "./ffi.mjs", "scroll_to_top")
fn scroll_to_top() -> Nil

@external(javascript, "./ffi.mjs", "set_dark")
fn set_dark(dark: Bool) -> Nil
