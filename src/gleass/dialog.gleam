//// A pane of glass that rises over the whole page (GlassDialog). The page dims
//// and waits behind it; the pane comes up in the middle of the screen, a
//// little past its size, then settled, in Card's glass frosted further, so
//// what is on it reads over a page of text, and bends the page it covers.
//// Closing lets it sink back, faster than it came.
////
//// Inside, it is laid out as Apple's alerts are: the title and the message
//// lead, the buttons are capsules side by side and of one width, the main one
//// trailing; three of them, or two that do not fit, stack.
////
//// ```gleam
//// let rename = dialog.new()
//// dialog.view(rename, [
////   dialog.trigger(rename, button.new(), [], [html.text("Rename")]),
////   dialog.content(rename, [], [
////     dialog.title(rename, [], [html.text("Rename Board")]),
////     dialog.description(rename, [], [html.text("Everyone on the team will see the new name.")]),
////     dialog.footer(False, [], [
////       dialog.close(rename, dialog.Quiet, None, [], [html.text("Cancel")]),
////       dialog.close(rename, dialog.Solid, None, [event.on_click(UserSaved)], [html.text("Save")]),
////     ]),
////   ]),
//// ])
//// ```
////
//// UI SDK owns the behaviour (the top layer, the inert page, the focus trap,
//// Escape, the outside press, ARIA); the glass is the kit's. Command-Period
//// cancels, as Escape does. Without WebGL2 it is a plain frosted panel.
////
//// `alert` makes it an alert dialog, for a question that must be answered
//// ("Delete this board?"): a press outside does not close it, the pane is
//// narrower, and focus starts on its first Close part, the least destructive
//// answer.

import gleam/dynamic/decode
import gleam/float
import gleam/list
import gleam/option.{type Option, None, Some}
import gleam/string
import gleass/button.{type Button}
import gleass/card
import gleass/optics.{type Optic}
import lustre/attribute.{type Attribute, attribute}
import lustre/element.{type Element}
import lustre/element/html
import lustre/event

/// How the dialog shares the page.
pub type Modal {
  /// The rest of the page is inert and doesn't scroll, focus is trapped, and
  /// an outside press only closes the dialog (default).
  Modal
  /// Traps focus, and leaves the page scrollable and clickable.
  TrapFocus
  /// A dialog beside the page, which Tab can leave and outside presses don't
  /// close. Nothing is dimmed.
  Beside
}

/// The look of a Close part.
pub type Variant {
  /// A soft button in the pane's own tone (Cancel, and every other answer).
  Quiet
  /// The main action, in Apple's blue.
  Solid
  /// Apple's red, in words on the soft button, for an answer that destroys
  /// something the visitor did not set out to destroy ("Don't Save").
  Destructive
}

/// An opening or a closing, as `on_change` tells it.
pub type Change {
  Change(
    /// Whether it is open now.
    open: Bool,
    /// Why: `"trigger-press"`, `"close-press"`, `"outside-press"`,
    /// `"escape-key"`, `"back"`, `"action"` (a Close part's work is done),
    /// `"shortcut"`, `"swipe"`, `"imperative"` (your `open`)…
    reason: String,
    /// The `value` of the Close part that closed it (an alert's
    /// `"confirm"`), if one did.
    return_value: Option(String),
  )
}

/// Why a dismissal was refused (`on_dismiss_attempt`).
pub type DismissReason {
  EscapeKey
  OutsidePress
  /// Android's back button or gesture.
  Back
  Swipe
  OtherReason(String)
}

/// The work a Close part's press started (`close_action`), from your model.
pub type Work {
  /// Nothing runs: a press closes the dialog, unless your update starts work.
  Idle
  /// The work runs: the dialog stays open and the part is pending. Set
  /// `Idle` when it is done, and the dialog closes.
  Running
  /// The work failed: the dialog stays open, ready for another press.
  Failed
}

/// When the answers stack (`footer_with`).
pub type Stack {
  /// Three, or two that do not fit (default).
  StackAuto
  StackAlways
  /// Never: two or three stay in a row, one width each.
  StackNever
}

pub opaque type Dialog(msg) {
  Dialog(
    alert: Bool,
    open: Option(Bool),
    default_open: Bool,
    on_open_change: Option(fn(Bool) -> msg),
    on_change: Option(fn(Change) -> msg),
    on_dismiss_attempt: Option(fn(DismissReason) -> msg),
    shortcut: Option(String),
    modal: Modal,
    dismissible: Bool,
    close_on_outside_press: Option(Bool),
    dim: Option(Float),
    tint: Option(Float),
    blur: Option(Float),
    optics: List(Optic),
    solid: Bool,
    inline: Bool,
    attributes: List(Attribute(msg)),
    class: String,
  )
}

/// A dialog, closed until its trigger opens it.
pub fn new() -> Dialog(msg) {
  Dialog(
    alert: False,
    open: None,
    default_open: False,
    on_open_change: None,
    on_change: None,
    on_dismiss_attempt: None,
    shortcut: None,
    modal: Modal,
    dismissible: True,
    close_on_outside_press: None,
    dim: None,
    tint: None,
    blur: None,
    optics: [],
    solid: False,
    inline: False,
    attributes: [],
    class: "",
  )
}

/// An alert dialog: always modal, a press outside does not close it, the pane
/// is narrower, and focus starts on its first Close part.
pub fn alert(dialog: Dialog(msg)) -> Dialog(msg) {
  Dialog(..dialog, alert: True)
}

/// Whether it is open, from your model: keep it in step with
/// `on_open_change`.
pub fn open(dialog: Dialog(msg), open: Bool) -> Dialog(msg) {
  Dialog(..dialog, open: Some(open))
}

/// Open from the start, when you don't set `open`.
pub fn default_open(dialog: Dialog(msg), open: Bool) -> Dialog(msg) {
  Dialog(..dialog, default_open: open)
}

/// The message sent when it opens or closes (a trigger, a Close part, Escape,
/// a press outside).
pub fn on_open_change(
  dialog: Dialog(msg),
  on_open_change: fn(Bool) -> msg,
) -> Dialog(msg) {
  Dialog(..dialog, on_open_change: Some(on_open_change))
}

/// `on_open_change`, told why and with what: the reason, and the `value` of
/// the Close part that closed it (an alert's answer). It takes the place of
/// `on_open_change`.
///
/// ```gleam
/// dialog.on_change(fn(change) {
///   case change.return_value {
///     Some("confirm") -> UserConfirmed
///     _ -> UserLeftTheDialog(change.open)
///   }
/// })
/// ```
pub fn on_change(
  dialog: Dialog(msg),
  on_change: fn(Change) -> msg,
) -> Dialog(msg) {
  Dialog(..dialog, on_change: Some(on_change))
}

/// The message sent when a dismissal was refused: `dismissible(False)`, an
/// alert's outside press, or a Close part whose work runs. Ask "Discard
/// changes?" here.
pub fn on_dismiss_attempt(
  dialog: Dialog(msg),
  on_dismiss_attempt: fn(DismissReason) -> msg,
) -> Dialog(msg) {
  Dialog(..dialog, on_dismiss_attempt: Some(on_dismiss_attempt))
}

/// Keys that open it from anywhere on the page, as `mod+k` (`mod`: Command
/// on Apple platforms, Control elsewhere). They go on its triggers, which
/// say them to screen readers; `keys` shows them inside one. A modal dialog
/// pauses the page's shortcuts while it is open.
pub fn shortcut(dialog: Dialog(msg), keys: String) -> Dialog(msg) {
  Dialog(..dialog, shortcut: Some(keys))
}

/// How it shares the page (not for an alert, which is always modal).
pub fn modal(dialog: Dialog(msg), modal: Modal) -> Dialog(msg) {
  Dialog(..dialog, modal:)
}

/// Set this to `False` to block Escape, Android's back gesture and outside
/// presses together. Close parts still work. Use `close_on_outside_press`
/// to block only outside presses.
pub fn dismissible(dialog: Dialog(msg), dismissible: Bool) -> Dialog(msg) {
  Dialog(..dialog, dismissible:)
}

/// Whether a press outside closes the dialog. Set this to `False` for a form
/// that should close on Escape but stay open on a stray click. Listen for
/// `on_dismiss_attempt` to hear about a refused press on the backdrop.
///
/// By default a press outside closes a modal or focus-trapping dialog and
/// leaves a `Beside` dialog open. Alerts and `dismissible(False)` always
/// ignore outside presses.
pub fn close_on_outside_press(dialog: Dialog(msg), close: Bool) -> Dialog(msg) {
  Dialog(..dialog, close_on_outside_press: Some(close))
}

/// How dark the page goes behind the dialog, 0–1 (default 0.3). `0.0` leaves
/// it as it is.
pub fn dim(dialog: Dialog(msg), dim: Float) -> Dialog(msg) {
  Dialog(..dialog, dim: Some(dim))
}

/// The pane's glass: how much tint covers the page (0–1, default 0.6: white on
/// a light page, black on a dark one).
pub fn tint(dialog: Dialog(msg), tint: Float) -> Dialog(msg) {
  Dialog(..dialog, tint: Some(tint))
}

/// The pane's glass: how much the page is frosted, in px like CSS `blur()`
/// (default 10.25).
pub fn blur(dialog: Dialog(msg), blur: Float) -> Dialog(msg) {
  Dialog(..dialog, blur: Some(blur))
}

/// Fine-tuning of the pane's glass, over its own. A line colour or opacity of
/// yours applies to dark glass too.
pub fn optics(dialog: Dialog(msg), optics: List(Optic)) -> Dialog(msg) {
  Dialog(..dialog, optics: list.append(dialog.optics, optics))
}

/// Make the pane and its `trigger` button opaque. The dialog can stay
/// open as this changes. Set `solid` separately on the fields inside the
/// pane and on any custom button you pass to `trigger_as`.
pub fn solid(dialog: Dialog(msg), solid: Bool) -> Dialog(msg) {
  Dialog(..dialog, solid:)
}

/// Keep the dialog and its dim inside the positioned box around it (an app
/// preview) instead of over the page. Pair it with `modal(TrapFocus)`.
pub fn inline(dialog: Dialog(msg), inline: Bool) -> Dialog(msg) {
  Dialog(..dialog, inline:)
}

/// Classes of your own on the pane. It is never a scroll box itself (the glass
/// is drawn a little past its edge), so long content scrolls in an element of
/// its own inside (`min-h-0 overflow-y-auto`).
/// Each call adds to the classes already given.
pub fn class(dialog: Dialog(msg), class: String) -> Dialog(msg) {
  Dialog(..dialog, class: string.trim(dialog.class <> " " <> class))
}

/// Adds attributes to the `ui-dialog` or `ui-alert-dialog` around the trigger
/// and content.
pub fn attributes(
  dialog: Dialog(msg),
  attributes: List(Attribute(msg)),
) -> Dialog(msg) {
  Dialog(..dialog, attributes: list.append(dialog.attributes, attributes))
}

/// The dialog, around its trigger and its content.
pub fn view(dialog: Dialog(msg), children: List(Element(msg))) -> Element(msg) {
  let open = case dialog.open {
    Some(True) -> [attribute("open", "true")]
    Some(False) -> [attribute("open", "false")]
    None -> []
  }
  let open = list.append(open, dialog.attributes)
  let default_open = case dialog.default_open {
    True -> [attribute("default-open", "true")]
    False -> []
  }
  let modal = case dialog.alert, dialog.modal {
    True, _ | False, Modal -> []
    False, TrapFocus -> [attribute("modal", "trap-focus")]
    False, Beside -> [attribute("modal", "false")]
  }
  let dismissible = case dialog.dismissible {
    True -> []
    False -> [attribute("dismissible", "false")]
  }
  let outside = case dialog.alert, dialog.close_on_outside_press {
    False, Some(False) -> [attribute("close-on-outside-press", "false")]
    False, Some(True) -> [attribute("close-on-outside-press", "true")]
    _, _ -> []
  }
  let change = case dialog.on_change, dialog.on_open_change {
    Some(on_change), _ -> [
      event.on("openchange", {
        use open <- decode.subfield(["detail", "value"], decode.bool)
        use reason <- decode.then(decode.optionally_at(
          ["detail", "reason"],
          "",
          decode.string,
        ))
        use return_value <- decode.then(decode.optionally_at(
          ["detail", "returnValue"],
          None,
          decode.optional(decode.string),
        ))
        decode.success(on_change(Change(open:, reason:, return_value:)))
      }),
    ]
    None, Some(on_open_change) -> [
      event.on(
        "openchange",
        decode.at(["detail", "value"], decode.bool)
          |> decode.map(on_open_change),
      ),
    ]
    None, None -> []
  }
  // Neither decoder should let the SDK commit before the model accepts.
  let change = case dialog.open {
    Some(_) -> list.map(change, event.prevent_default)
    None -> change
  }
  let refused = case dialog.on_dismiss_attempt {
    Some(on_dismiss_attempt) -> [
      event.on(
        "dismissattempt",
        decode.optionally_at(["detail", "reason"], "", decode.string)
          |> decode.map(fn(reason) {
            on_dismiss_attempt(case reason {
              "escape-key" -> EscapeKey
              "outside-press" -> OutsidePress
              "back" -> Back
              "swipe" -> Swipe
              other -> OtherReason(other)
            })
          }),
      ),
    ]
    None -> []
  }
  element.element(
    tag(dialog, ""),
    list.flatten([
      open,
      default_open,
      modal,
      dismissible,
      outside,
      change,
      refused,
    ]),
    children,
  )
}

fn trigger_attributes(dialog: Dialog(msg)) -> List(Attribute(msg)) {
  option.values([option.map(dialog.shortcut, attribute("shortcut", _))])
}

/// The keys of `shortcut`, as each platform writes them (`⌘K`, `Ctrl+K`):
/// put it inside a trigger's button, after its label.
pub fn keys(
  dialog: Dialog(msg),
  attributes: List(Attribute(msg)),
) -> Element(msg) {
  element.element(
    tag(dialog, "-shortcut"),
    [
      attribute.class("text-[13px] font-normal tracking-wide opacity-60"),
      ..attributes
    ],
    [],
  )
}

/// The button that opens the dialog: a glass button, with yours on it.
pub fn trigger(
  dialog: Dialog(msg),
  button: Button(msg),
  attributes: List(Attribute(msg)),
  children: List(Element(msg)),
) -> Element(msg) {
  // UI SDK checks the trigger itself when handling a keyboard shortcut.
  let attrs = [
    attribute.disabled(button.is_disabled(button)),
    ..trigger_attributes(dialog)
  ]
  element.element(tag(dialog, "-trigger"), attrs, [
    button.view_as(
      case dialog.solid {
        True -> button.solid(button, True)
        False -> button
      },
      html.button,
      [attribute.type_("button"), ..attributes],
      children,
    ),
  ])
}

/// A trigger on a button of your own (a `<button>`, or a group's item).
pub fn trigger_as(dialog: Dialog(msg), button: Element(msg)) -> Element(msg) {
  element.element(tag(dialog, "-trigger"), trigger_attributes(dialog), [button])
}

/// The pane, in the middle of the page (of its frame with `inline`), and the
/// dim behind it. 28rem wide at most (20rem for an alert).
pub fn content(
  dialog: Dialog(msg),
  attributes: List(Attribute(msg)),
  children: List(Element(msg)),
) -> Element(msg) {
  let place = case dialog.inline {
    True -> "absolute z-50"
    False -> "fixed"
  }
  let within = case dialog.inline {
    True -> "max-h-[calc(100%-2rem)]"
    False -> "max-h-[calc(100dvh-2rem)]"
  }
  let width = case dialog.alert {
    True -> "w-[min(20rem,calc(100%-2rem))]"
    False -> "w-[min(28rem,calc(100%-2rem))]"
  }
  let dims =
    { dialog.alert || dialog.modal != Beside }
    && option.unwrap(dialog.dim, 0.3) >. 0.0
  // The dim's default is in the page's glass styles: only yours is written.
  let dim = case dialog.dim {
    Some(dim) -> [
      attribute.style(
        "--glass-dialog-dim",
        float.to_string(float.clamp(dim, 0.0, 1.0) *. 100.0) <> "%",
      ),
    ]
    None -> []
  }
  let backdrop = case dims {
    True -> [
      element.element(
        tag(dialog, "-backdrop"),
        [
          attribute("hidden", ""),
          // The glass pictures the page as it is, not its dim.
          attribute("data-glass-skip", ""),
          attribute.class(
            place
            <> " inset-0 m-0 size-auto border-0 bg-black/(--glass-dialog-dim) p-0 transition-opacity duration-200 ease-out data-[ending-style]:opacity-0 data-[ending-style]:duration-150 data-[starting-style]:opacity-0",
          ),
          attribute("data-glass-dim", ""),
          ..dim
        ],
        [],
      ),
    ]
    False -> []
  }
  let inline = case dialog.inline {
    True -> [attribute("inline", "")]
    False -> []
  }
  let pane =
    card.new()
    // The pane's own tint and frost are in the page's glass styles, under
    // data-glass-dialog: UI SDK writes its own properties in the pane's
    // `style`, which is left alone unless you set a tint or a frost of yours.
    |> card.solid(dialog.solid)
    |> card.defaults(tint: 0.6, dark_tint: 0.6, blur: 10.25)
    |> maybe(dialog.tint, card.tint)
    |> maybe(dialog.blur, card.blur)
    |> card.optics(pane_optics(dialog.optics))
    |> card.class(
      [
        "group/glass",
        place,
        "inset-0 m-auto flex h-fit",
        within,
        width,
        pane_layout,
        "overflow-visible! text-[15px] outline-none",
        motion,
        dialog.class,
      ]
      |> string.join(" "),
    )
    |> card.view_as(
      fn(attributes, children) {
        element.element(tag(dialog, "-content"), attributes, children)
      },
      list.flatten([
        [
          attribute("hidden", ""),
          attribute("data-glass-skip", ""),
          attribute("data-glass-dialog", ""),
        ],
        inline,
        attributes,
      ]),
      [
        // A deeper shadow than a card's, under it: the pane stands off the page.
        html.span(
          [
            attribute.aria_hidden(True),
            attribute.class(
              "pointer-events-none absolute inset-0 -z-[3] rounded-[inherit] shadow-[0_28px_70px_rgb(0_0_0/0.16)]",
            ),
          ],
          [],
        ),
        ..children
      ],
    )
  element.fragment(list.append(backdrop, [pane]))
}

/// An icon over the title, at its leading edge, as a Mac shows the app's icon
/// in an alert: your app's mark, or a symbol of what the alert is about.
pub fn icon(
  attributes: List(Attribute(msg)),
  children: List(Element(msg)),
) -> Element(msg) {
  html.div(
    [
      attribute.aria_hidden(True),
      attribute.class(
        "-mb-1 flex size-12 shrink-0 items-center justify-center rounded-full bg-current/8 [&_svg]:size-6 [&_svg]:shrink-0",
      ),
      ..attributes
    ],
    children,
  )
}

/// Names the dialog (an `h2`): what happened, in two lines at most.
pub fn title(
  dialog: Dialog(msg),
  attributes: List(Attribute(msg)),
  children: List(Element(msg)),
) -> Element(msg) {
  element.element(
    tag(dialog, "-title"),
    [
      attribute.class("text-[17px] leading-[22px] font-semibold text-pretty"),
      ..attributes
    ],
    children,
  )
}

/// Says what the title cannot (a `p`): short, in whole sentences.
pub fn description(
  dialog: Dialog(msg),
  attributes: List(Attribute(msg)),
  children: List(Element(msg)),
) -> Element(msg) {
  element.element(
    tag(dialog, "-description"),
    [
      attribute.class("-mt-2.5 text-[15px] leading-5 text-pretty opacity-70"),
      ..attributes
    ],
    children,
  )
}

/// The answers, at the end of the pane, no more than three, in the order of a
/// row: Cancel first, the main action last. One or two sit side by side, one
/// width each; two that do not fit, or three, stack, the main one on top.
/// `stack: True` stacks them always.
pub fn footer(
  stack: Bool,
  attributes: List(Attribute(msg)),
  children: List(Element(msg)),
) -> Element(msg) {
  let stack = case stack {
    True -> StackAlways
    False -> StackAuto
  }
  footer_with(stack, attributes, children)
}

/// `footer`, saying when the answers stack: `StackNever` keeps three in a
/// row.
pub fn footer_with(
  stack: Stack,
  attributes: List(Attribute(msg)),
  children: List(Element(msg)),
) -> Element(msg) {
  let stacked = case stack {
    StackAlways -> True
    StackNever -> False
    StackAuto -> list.length(children) > 2
  }
  // A row that wraps backwards. Each button starts at half the row (less half
  // the gap) and never narrower than its words, so the two share it in one
  // width until either needs more than half; then they wrap, and the first
  // (Cancel) goes to the bottom line. One alone fills the row. (A Close part
  // shows only its button, marked data-slot=dialog-close: that is the row's item.)
  let layout = case stacked {
    True -> "flex-col-reverse"
    False ->
      "flex-wrap-reverse *:grow *:basis-[calc(50%-5px)] [&>*>[data-slot$=dialog-close]]:grow [&>*>[data-slot$=dialog-close]]:basis-[calc(50%-5px)]"
  }
  html.div(
    [attribute.class("-mx-2 mt-2.5 flex gap-2.5 " <> layout), ..attributes],
    children,
  )
}

/// A button that closes the dialog. Its `value` is what it closes with (an
/// alert's `"confirm"`). A press lights the pane where it lands.
pub fn close(
  dialog: Dialog(msg),
  variant: Variant,
  value: Option(String),
  attributes: List(Attribute(msg)),
  children: List(Element(msg)),
) -> Element(msg) {
  element.element(
    tag(dialog, "-close"),
    option.values([option.map(value, attribute("value", _))]),
    [
      html.button(
        [
          attribute.type_("button"),
          attribute("data-glass-pick", ""),
          attribute.class(action <> " " <> look(variant)),
          ..attributes
        ],
        children,
      ),
    ],
  )
}

/// A Close part whose press starts work (saving, deleting) and closes the
/// dialog only once it is done. The press sends `on_press`; your update sets
/// `work` to `Running` and starts the work, then to `Idle` when it is done
/// (the dialog closes, with reason `"action"`) or to `Failed` (it stays open,
/// for another press). While it runs the part is pending (`data-pending`,
/// `aria-busy`) and nothing but your `open` closes the dialog. An update that
/// starts no work lets the dialog close, as a plain Close part does.
///
/// ```gleam
/// dialog.close_action(rename, dialog.Solid, None, model.saving, UserSaved, [], [
///   html.text("Save"),
/// ])
/// ```
pub fn close_action(
  dialog: Dialog(msg),
  variant: Variant,
  value: Option(String),
  work: Work,
  on_press: msg,
  attributes: List(Attribute(msg)),
  children: List(Element(msg)),
) -> Element(msg) {
  element.element(
    tag(dialog, "-close"),
    [
      // UI SDK's `action`: a press fires a cancelable `action` event, whose
      // work js/dialog.ts hands over from `data-glass-work`.
      attribute("action", ""),
      attribute("data-glass-work", case work {
        Idle -> "idle"
        Running -> "running"
        Failed -> "failed"
      }),
      event.on("action", decode.success(on_press)),
      ..option.values([option.map(value, attribute("value", _))])
    ],
    [
      html.button(
        [
          attribute.type_("button"),
          attribute("data-glass-pick", ""),
          attribute.class(action <> " " <> look(variant)),
          ..attributes
        ],
        children,
      ),
    ],
  )
}

fn maybe(card: a, value: Option(b), set: fn(a, b) -> a) -> a {
  case value {
    Some(value) -> set(card, value)
    None -> card
  }
}

fn tag(dialog: Dialog(msg), part: String) -> String {
  case dialog.alert {
    True -> "ui-alert-dialog" <> part
    False -> ui_tag() <> part
  }
}

/// The pane's own glass, and that of every surface that opens over the page:
/// Card's saturation with a 60% tint, a 10.25 px frost that lets 11% of the
/// sharp page through and is a little heavier at the rim, a bend that stays
/// close to the edge, and a 0.3 px line: black at 8% on light glass, white at
/// 79% on dark.
fn pane_optics(yours: List(Optic)) -> List(Optic) {
  let line =
    option.values([
      optics.border_color(yours)
        |> option.from_result
        |> option.map(optics.DarkBorderColor),
      optics.border_alpha(yours)
        |> option.from_result
        |> option.map(optics.DarkBorderAlpha),
    ])
  list.flatten([
    [
      optics.BorderColor("#000000"),
      optics.BorderAlpha(0.08),
      optics.BorderWidth(0.3),
      optics.FrostMix(0.89),
      optics.FrostEdge(1.15),
      optics.BendDepth(0.7),
      optics.BendCurve(12.0),
    ],
    yours,
    [
      optics.Dark(
        list.flatten([
          [
            optics.DarkTintColor("#000000"),
            optics.DarkBorderColor("#ffffff"),
            optics.DarkBorderAlpha(0.79),
          ],
          line,
          list.flat_map(yours, fn(optic) {
            case optic {
              optics.Dark(dark) -> dark
              _ -> []
            }
          }),
        ]),
      ),
    ],
  ])
}

/// The pane's way in and out. It only fades and grows about its own middle,
/// so the page the glass pictured behind it is the page behind it at every
/// size. In: up from 92% on a spring, so it lands a little past its size and
/// settles, while it fades up. Out: it sinks to 97% and goes, in a quarter of
/// the time.
const motion =
  "[transition:opacity_.2s_ease-out,scale_.6s_linear(0,0.094,0.303,0.54,0.752,0.914,1.02,1.076,1.094,1.089,1.07,1.048,1.027,1.011,1,0.993,0.991,0.991,0.993,0.995,1)] data-[starting-style]:scale-[0.92] data-[starting-style]:opacity-0 data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 data-[ending-style]:[transition:opacity_.15s_cubic-bezier(0.23,1,0.32,1),scale_.15s_cubic-bezier(0.23,1,0.32,1)] motion-reduce:scale-100!"

/// The pane's layout, measured on Apple's alert: the title and message 22 px
/// in from the edge, the buttons 14 px, 48 px tall capsules 10 px apart, and
/// corners of 14 + 24 = 38 px.
const pane_layout = "flex-col gap-4 rounded-[38px] px-[22px] pt-[23px] pb-3.5"

/// The buttons inside the pane: capsules as tall as a finger needs.
const action =
  "inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold whitespace-nowrap outline-none transition-[background-color,scale] duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] active:scale-[0.97] motion-reduce:active:scale-100 disabled:cursor-not-allowed disabled:opacity-40 data-[pending]:opacity-60 [&_svg]:size-4 [&_svg]:shrink-0"

/// Apple's system colours (iOS 26), each with its dark-mode value.
fn look(variant: Variant) -> String {
  case variant {
    Quiet -> "bg-current/10 hover:bg-current/15"
    Solid ->
      "bg-[#0088ff] text-white hover:brightness-95 group-data-[glass-tone=dark]/glass:bg-[#0091ff] group-data-[glass-tone=dark]/glass:hover:brightness-110"
    // The soft button's grey under red words: the pane's ink at 10%.
    Destructive ->
      "bg-neutral-900/10 text-[#ff383c] hover:bg-neutral-900/15 group-data-[glass-tone=dark]/glass:bg-white/10 group-data-[glass-tone=dark]/glass:text-[#ff4245] group-data-[glass-tone=dark]/glass:hover:bg-white/15"
  }
}

@external(javascript, "./ui/dialog.mjs", "tag")
fn ui_tag() -> String
