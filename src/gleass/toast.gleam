//// Toasts of glass: notifications that stand over the page in a stack, as a
//// phone has them. The newest is a pane of glass; the ones behind it show
//// past its edge, a little smaller each. Press the stack (or bring the
//// keyboard's focus into it) and it opens into a list under a header with the
//// list's name, a button that folds it back and one that clears it. As a
//// toast arrives the page leans in towards it, and it comes up on a spring.
////
//// ```gleam
//// // Once, near the root of the page:
//// toast.toaster() |> toast.title("Notifications") |> toast.view
////
//// // From `update`:
//// #(model, toast.new("Event created")
////   |> toast.description("Friday at 10:00 AM")
////   |> toast.action("Undo", UserUndid)
////   |> toast.show)
//// ```
////
//// UI SDK's `ui-toast-region` owns the queue and its behaviour (timers that
//// wait while the stack is hovered or focused, swiping, Escape, F6 into the
//// stack, screen reader announcements); it builds each toast from the
//// template this module renders. The kit's engine owns the glass, and its
//// toaster (js/toast.ts) the pile, the list and the header. All the toasters
//// on a page show the one queue of `show`. Independent queues
//// (`createToaster`) and a custom portal `container` are not exposed. Use
//// `icon`, `with_title` and `with_description` for static markup. The React
//// kit's render-function children are not part of this API.

import gleam/float
import gleam/int
import gleam/json
import gleam/list
import gleam/option.{type Option, None, Some}
import gleam/string
import gleass/button
import gleass/glass
import gleass/optics.{type Optic}
import lustre/attribute.{type Attribute, attribute}
import lustre/effect.{type Effect}
import lustre/element.{type Element}
import lustre/element/html
import lustre/element/svg

// THE TOASTER -----------------------------------------------------------------

/// The edge of the screen the stack stands at.
pub type Side {
  Top
  Bottom
}

/// Where along that edge: `Start` and `End` follow the writing direction.
pub type Align {
  Start
  Center
  End
}

pub opaque type Toaster {
  Toaster(
    side: Side,
    align: Align,
    gather: Bool,
    offset: Int,
    title: String,
    less: String,
    clear: String,
    close: String,
    tint: Float,
    blur: Float,
    optics: List(Optic),
    expanded: Bool,
    max_visible: Option(Int),
    shortcut: Option(String),
    pending_announcement: Option(String),
    label: String,
    class: String,
    toast_class: String,
  )
}

/// A toaster at the top right of the screen (the end of a left-to-right
/// page), 16 px from its edges.
pub fn toaster() -> Toaster {
  Toaster(
    side: Top,
    align: End,
    gather: True,
    offset: 16,
    title: "",
    less: "Show less",
    clear: "Clear",
    close: "Close",
    tint: 0.6,
    blur: 10.25,
    optics: [],
    expanded: False,
    max_visible: None,
    shortcut: None,
    pending_announcement: None,
    label: "",
    class: "",
    toast_class: "",
  )
}

/// The edge it stands at (default `Top`). Swiping a toast towards it
/// dismisses it. Set it once: toasts already shown keep the side they came
/// in on.
pub fn side(toaster: Toaster, side: Side) -> Toaster {
  Toaster(..toaster, side:)
}

/// Where along the edge (default `End`).
pub fn align(toaster: Toaster, align: Align) -> Toaster {
  Toaster(..toaster, align:)
}

/// Whether the page leans in towards a toast as it arrives and ripples as it
/// lets go (default `True`).
pub fn gather(toaster: Toaster, gather: Bool) -> Toaster {
  Toaster(..toaster, gather:)
}

/// How far the stack keeps from the edges of the screen, in px (default 16).
pub fn offset(toaster: Toaster, px: Int) -> Toaster {
  Toaster(..toaster, offset: px)
}

/// The list's name, at the start of its header while the stack is open
/// (Notifications, an app's name). Without one the header is its buttons.
pub fn title(toaster: Toaster, title: String) -> Toaster {
  Toaster(..toaster, title:)
}

/// The words of the header's buttons and the toasts' close button, in the
/// page's language (default "Show less", "Clear" and "Close").
pub fn labels(
  toaster: Toaster,
  less less: String,
  clear clear: String,
  close close: String,
) -> Toaster {
  Toaster(..toaster, less:, clear:, close:)
}

/// How much tint covers the page under a toast (0–1, default 0.6: white on a
/// light page, black on a dark one).
pub fn tint(toaster: Toaster, tint: Float) -> Toaster {
  Toaster(..toaster, tint:)
}

/// How much a toast frosts the page, in px like CSS `blur()` (default 10.25).
pub fn blur(toaster: Toaster, blur: Float) -> Toaster {
  Toaster(..toaster, blur:)
}

/// Fine-tuning of the toasts' glass, over their own. A line colour or
/// opacity of yours applies to dark glass too.
pub fn optics(toaster: Toaster, optics: List(Optic)) -> Toaster {
  Toaster(..toaster, optics:)
}

/// Keeps the stack open as a list (default `False`: a pile until pressed).
pub fn expanded(toaster: Toaster, expanded: Bool) -> Toaster {
  Toaster(..toaster, expanded:)
}

/// How many toasts show at once; older ones wait, their timers stopped.
pub fn max_visible(toaster: Toaster, count: Int) -> Toaster {
  Toaster(..toaster, max_visible: Some(count))
}

/// The key that moves focus into the stack and back (`"F6"`, `"alt+t"`), or
/// `""` for none.
pub fn shortcut(toaster: Toaster, key: String) -> Toaster {
  Toaster(..toaster, shortcut: Some(key))
}

/// What screen readers hear if an action is still pending after one
/// second. UI SDK says "Loading" by default.
pub fn pending_announcement(toaster: Toaster, text: String) -> Toaster {
  Toaster(..toaster, pending_announcement: Some(text))
}

/// The stack's name for screen readers.
pub fn label(toaster: Toaster, label: String) -> Toaster {
  Toaster(..toaster, label:)
}

/// Classes for the stack (`w-[min(22.5rem,calc(100vw-2rem))]` by default).
/// Each call adds to the classes already given.
pub fn class(toaster: Toaster, class: String) -> Toaster {
  Toaster(..toaster, class: glass.add_class(toaster.class, class))
}

/// Classes for each toast (`rounded-[22px]` unless they round it).
pub fn toast_class(toaster: Toaster, class: String) -> Toaster {
  Toaster(..toaster, toast_class: glass.add_class(toaster.toast_class, class))
}

/// The stack. Place it once, near the root of the page.
///
/// Its region is UI SDK's and the toaster's: don't set its `style` or
/// `expanded` yourself.
pub fn view(toaster: Toaster) -> Element(msg) {
  let attributes =
    list.flatten([
      [
        glass.marker("data-glass-toaster"),
        // No glass pictures the toasts: they stand over the page, and they move.
        attribute("data-glass-skip", ""),
        attribute("side", side_name(toaster.side)),
        attribute("align", align_name(toaster.align)),
        attribute("data-glass-toast-offset", int.to_string(toaster.offset)),
        attribute("data-glass-toast-tint", float.to_string(toaster.tint)),
        attribute("data-glass-toast-blur", float.to_string(toaster.blur)),
        // (`text-start`: its `align` attribute would otherwise align the text
        // of the toasts to that side.)
        attribute.class(region <> " text-start " <> toaster.class),
      ],
      case toaster.gather {
        True -> []
        False -> [attribute("data-glass-toast-gather", "false")]
      },
      case toaster.expanded {
        True -> [attribute("data-glass-toast-expanded", "")]
        False -> []
      },
      case toaster.max_visible {
        Some(count) -> [attribute("max-visible", int.to_string(count))]
        None -> []
      },
      case toaster.shortcut {
        Some("") -> [attribute("shortcut", "none")]
        Some(key) -> [attribute("shortcut", key)]
        None -> []
      },
      option.values([
        option.map(toaster.pending_announcement, attribute(
          "pending-announcement",
          _,
        )),
      ]),
      case toaster.label {
        "" -> []
        label -> [attribute.aria_label(label)]
      },
    ])
  // (Both are templates: UI SDK clones the first for each toast, the toaster
  // the second for the list's header. Their markup is written whole into
  // them, as a template's content is not its children.)
  element.element(ui_tag(), attributes, [
    template([], one(toaster)),
    template(
      [
        attribute(
          "data-glass-toast-head",
          string.join(
            [
              side_name(toaster.side),
              toaster.title,
              toaster.less,
              toaster.clear,
            ],
            "|",
          ),
        ),
      ],
      head(toaster),
    ),
  ])
}

fn template(
  attributes: List(Attribute(msg)),
  content: Element(Nil),
) -> Element(msg) {
  element.unsafe_raw_html(
    "",
    "template",
    attributes,
    element.to_string(content),
  )
}

fn side_name(side: Side) -> String {
  case side {
    Top -> "top"
    Bottom -> "bottom"
  }
}

fn align_name(align: Align) -> String {
  case align {
    Start -> "start"
    Center -> "center"
    End -> "end"
  }
}

// SHOWING ---------------------------------------------------------------------

/// What a toast is about: its icon, and how screen readers are told. An
/// `Error` is announced at once, the rest at a pause; a `Loading` toast stays
/// until it is updated (`show` with its `id`) or dismissed.
pub type Kind {
  Plain
  Success
  Info
  Warning
  Error
  Loading
}

/// How screen readers are told of a toast (`priority`).
pub type Priority {
  /// At the next pause in what they are saying.
  Polite
  /// At once, cutting in.
  Assertive
}

/// What stands at a toast's leading edge.
type Icon {
  KindIcon
  OwnIcon(markup: String)
  NoIcon
}

/// How long a toast stays visible while its timer is running.
pub type Duration {
  /// Let UI SDK choose the duration for this kind of toast.
  Default
  /// Keep the toast until it is dismissed or updated.
  Forever
  /// Milliseconds before expiry. Zero or less expires immediately.
  After(ms: Int)
}

pub opaque type Toast(msg) {
  Toast(
    kind: Kind,
    title: String,
    title_markup: String,
    description: String,
    description_markup: String,
    icon: Icon,
    priority: Option(Priority),
    id: String,
    duration: Duration,
    action: Option(#(String, msg)),
    wait_for_update: Bool,
    link: Option(#(String, String)),
    cancel: Option(#(String, msg)),
    dismissible: Bool,
  )
}

/// A toast that says `title`.
pub fn new(title: String) -> Toast(msg) {
  Toast(
    kind: Plain,
    title:,
    title_markup: "",
    description: "",
    description_markup: "",
    icon: KindIcon,
    priority: None,
    id: "",
    duration: Default,
    action: None,
    wait_for_update: False,
    link: None,
    cancel: None,
    dismissible: True,
  )
}

/// The title as markup of yours (a name in bold), in place of `new`'s text.
/// Screen readers hear its text. It is a copy of the markup, as a toast lives
/// outside your view: what is in it can't be pressed.
pub fn with_title(toast: Toast(msg), title: Element(msg)) -> Toast(msg) {
  Toast(..toast, title_markup: element.to_string(title))
}

/// The description as markup of yours, as `with_title`.
pub fn with_description(
  toast: Toast(msg),
  description: Element(msg),
) -> Toast(msg) {
  Toast(..toast, description_markup: element.to_string(description))
}

/// An icon of yours at the toast's leading edge (an avatar, an app's mark),
/// in place of its kind's. A copy of the markup, as `with_title`.
pub fn icon(toast: Toast(msg), icon: Element(msg)) -> Toast(msg) {
  Toast(..toast, icon: OwnIcon(element.to_string(icon)))
}

/// No icon, not even its kind's.
pub fn no_icon(toast: Toast(msg)) -> Toast(msg) {
  Toast(..toast, icon: NoIcon)
}

/// How screen readers are told: by default an `Error` at once and the rest
/// at a pause.
pub fn priority(toast: Toast(msg), priority: Priority) -> Toast(msg) {
  Toast(..toast, priority: Some(priority))
}

pub fn kind(toast: Toast(msg), kind: Kind) -> Toast(msg) {
  Toast(..toast, kind:)
}

/// More detail, under the title.
pub fn description(toast: Toast(msg), description: String) -> Toast(msg) {
  Toast(..toast, description:)
}

/// Its id: showing a toast with the id of one still there updates that one,
/// and `dismiss` takes it away.
pub fn id(toast: Toast(msg), id: String) -> Toast(msg) {
  Toast(..toast, id:)
}

/// Set the toast timer with `Default`, `Forever` or `After(3000)`.
pub fn lifetime(toast: Toast(msg), duration: Duration) -> Toast(msg) {
  let duration = case duration {
    After(ms) -> After(int.max(0, ms))
    _ -> duration
  }
  Toast(..toast, duration:)
}

/// Shorthand for `lifetime(After(ms))`. Zero or less expires immediately.
pub fn duration(toast: Toast(msg), ms: Int) -> Toast(msg) {
  lifetime(toast, After(ms))
}

/// It stays until it is dismissed.
pub fn persistent(toast: Toast(msg)) -> Toast(msg) {
  lifetime(toast, Forever)
}

/// A button that does something, like Undo: a soft pill. Pressing it sends
/// `msg` and dismisses the toast.
pub fn action(toast: Toast(msg), label: String, msg: msg) -> Toast(msg) {
  Toast(
    ..toast,
    action: Some(#(label, msg)),
    link: None,
    wait_for_update: False,
  )
}

/// An action whose work finishes later. A press sends `msg` once, pauses
/// the timer and keeps the button pending until the toast is updated or
/// dismissed. Give it a non-empty id. Return `dismiss(id)` or `update`
/// with that id when the work ends. To let the user try again, put an
/// action on the updated toast too.
///
/// ```gleam
/// toast.new("Upload paused")
/// |> toast.action_until_update("Retry", UserRetried, id: "upload")
/// |> toast.show
///
/// // When the work is done:
/// toast.new("Uploaded") |> toast.kind(toast.Success) |> toast.update("upload")
/// ```
pub fn action_until_update(
  toast: Toast(msg),
  label: String,
  msg: msg,
  id id: String,
) -> Toast(msg) {
  Toast(
    ..toast,
    id:,
    action: Some(#(label, msg)),
    link: None,
    wait_for_update: True,
  )
}

/// The action as a link, in place of `action`: it goes to `href` as any link
/// does (a new tab too), and dismisses the toast.
pub fn action_link(
  toast: Toast(msg),
  label: String,
  href: String,
) -> Toast(msg) {
  Toast(
    ..toast,
    link: Some(#(label, href)),
    action: None,
    wait_for_update: False,
  )
}

/// A button that dismisses it, as plain text beside the action (Dismiss, Got
/// it). Pressing it sends `msg`.
pub fn cancel(toast: Toast(msg), label: String, msg: msg) -> Toast(msg) {
  Toast(..toast, cancel: Some(#(label, msg)))
}

/// Whether it can be swiped away, closed with Escape or its buttons
/// (default `True`). Its timer and `dismiss` still close it.
pub fn dismissible(toast: Toast(msg), dismissible: Bool) -> Toast(msg) {
  Toast(..toast, dismissible:)
}

/// Shows the toast on the page's toasters.
pub fn show(toast: Toast(msg)) -> Effect(msg) {
  send(toast, update_only: False)
}

/// Replace an existing toast by id. The new toast brings its own actions,
/// duration and priority. If the old one was dismissed while its work ran,
/// it stays dismissed. An empty id does nothing.
pub fn update(toast: Toast(msg), id: String) -> Effect(msg) {
  send(Toast(..toast, id:), update_only: True)
}

fn send(toast: Toast(msg), update_only update_only: Bool) -> Effect(msg) {
  use dispatch <- effect.from
  let #(action, on_action) = button_of(toast.action, dispatch)
  let #(action, href) = case toast.link {
    Some(#(label, href)) -> #(label, href)
    None -> #(action, "")
  }
  let #(cancel, on_cancel) = button_of(toast.cancel, dispatch)
  show_toast(
    kind_name(toast.kind),
    toast.title,
    toast.description,
    toast.id,
    case toast.duration {
      Forever -> json.string("forever")
      After(ms) -> json.int(ms)
      Default -> json.null()
    },
    action,
    on_action,
    cancel,
    on_cancel,
    toast.dismissible,
    Extra(
      title: toast.title_markup,
      description: toast.description_markup,
      icon: case toast.icon {
        KindIcon -> "kind"
        NoIcon -> ""
        OwnIcon(markup) -> markup
      },
      priority: case toast.priority {
        None -> ""
        Some(Polite) -> "polite"
        Some(Assertive) -> "assertive"
      },
      href:,
      wait_for_update: toast.wait_for_update,
      update_only:,
    ),
  )
  Nil
}

/// What a toast says beyond UI SDK's own options, read by ffi.mjs: markup
/// for its title, description and icon (`"kind"`: its kind's), how it is
/// announced and where its action goes. `""` is nothing.
type Extra {
  Extra(
    title: String,
    description: String,
    icon: String,
    priority: String,
    href: String,
    wait_for_update: Bool,
    update_only: Bool,
  )
}

/// Takes the toast with this id away.
pub fn dismiss(id: String) -> Effect(msg) {
  use _ <- effect.from
  case id {
    "" -> Nil
    id -> dismiss_toast(id)
  }
}

/// Takes every toast away.
pub fn dismiss_all() -> Effect(msg) {
  use _ <- effect.from
  dismiss_toast("")
}

fn button_of(
  button: Option(#(String, msg)),
  dispatch: fn(msg) -> Nil,
) -> #(String, fn() -> Nil) {
  case button {
    Some(#(label, msg)) -> #(label, fn() { dispatch(msg) })
    None -> #("", fn() { Nil })
  }
}

fn kind_name(kind: Kind) -> String {
  case kind {
    Plain -> "plain"
    Success -> "success"
    Info -> "info"
    Warning -> "warning"
    Error -> "error"
    Loading -> "loading"
  }
}

@external(javascript, "../gleass/ffi.mjs", "show_toast")
fn show_toast(
  kind: String,
  title: String,
  description: String,
  id: String,
  duration: json.Json,
  action: String,
  on_action: fn() -> Nil,
  cancel: String,
  on_cancel: fn() -> Nil,
  dismissible: Bool,
  extra: Extra,
) -> String

@external(javascript, "../gleass/ffi.mjs", "dismiss_toast")
fn dismiss_toast(id: String) -> Nil

// ONE TOAST -------------------------------------------------------------------

/// One toast, as UI SDK clones it: a pane of glass, a soft shadow under it,
/// what it says, and the close button in its corner.
fn one(toaster: Toaster) -> Element(Nil) {
  let corners = case glass.has_corners(toaster.toast_class) {
    True -> ""
    False -> " rounded-[22px]"
  }
  let from = case toaster.side {
    Top -> from_top
    Bottom -> from_bottom
  }
  element.element(
    "ui-toast",
    [
      glass.host(),
      attribute("data-glass-toast", ""),
      attribute.class(
        "group/toast "
        <> from
        <> " "
        <> place
        <> " "
        <> motion
        <> corners
        <> " "
        <> fallback
        <> " text-sm outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] "
        <> toaster.toast_class,
      ),
    ],
    [
      // The glass layer must be the host's first child.
      glass.layer()
        |> glass.material(glass.Clear)
        |> glass.tint(toaster.tint)
        |> glass.blur(toaster.blur)
        |> glass.swell(False)
        |> glass.slack(x: 96, y: 240)
        |> glass.fixed_width(True)
        |> glass.optics(toast_optics(toaster.optics))
        |> glass.view,
      // A soft shadow under the glass: the toast stands off the page.
      html.span(
        [
          attribute.aria_hidden(True),
          attribute.class(
            "pointer-events-none absolute inset-0 rounded-[inherit] shadow-[0_10px_30px_rgb(0_0_0/0.1)]",
          ),
          attribute.style("z-index", "-2"),
        ],
        [],
      ),
      // What it says, cut to the toast's height: a toast behind the newest
      // says nothing until the pile opens into a list. It blurs away as it
      // goes.
      html.div([attribute.class(inner)], [
        // Its kind's icon, or the toast's own: js/toast.ts marks the toast
        // `data-glass-toast-icon` (`own`, `none`) from `icon` and `no_icon`.
        html.span(
          [
            attribute.class(
              "contents group-data-[glass-toast-icon]/toast:hidden",
            ),
          ],
          [type_icons()],
        ),
        html.span(
          [
            attribute("data-glass-toast-own-icon", ""),
            attribute.aria_hidden(True),
            attribute.class(
              "hidden shrink-0 items-center group-data-[glass-toast-icon=own]/toast:flex",
            ),
          ],
          [],
        ),
        html.div(
          [attribute.class("flex min-w-0 flex-1 flex-col gap-0.5 py-0.5")],
          [
            element.element(
              "ui-toast-title",
              [attribute.class("leading-snug font-semibold")],
              [],
            ),
            element.element(
              "ui-toast-description",
              [attribute.class("leading-snug opacity-70")],
              [],
            ),
          ],
        ),
        // Empty, UI SDK fills it with the toast's cancel, and hides it
        // when there is none.
        element.element("ui-toast-close", [], [
          html.button(
            [
              attribute.type_("button"),
              attribute("data-glass-pick", ""),
              attribute.class(
                buttons <> " -mx-1.5 px-2.5 opacity-70 hover:opacity-100",
              ),
            ],
            [],
          ),
        ]),
        element.element("ui-toast-action", [], [
          html.button(
            [
              attribute.type_("button"),
              attribute("data-glass-pick", ""),
              attribute.class(buttons <> " bg-current/10 hover:bg-current/15"),
            ],
            [],
          ),
        ]),
      ]),
      corner(toaster.close),
    ],
  )
}

/// The toast's glass: that of every surface that opens over the page. A line
/// colour or opacity of yours applies to dark glass too.
fn toast_optics(yours: List(Optic)) -> List(Optic) {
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
      optics.BendMode(optics.Radial),
      optics.BorderColor("#000000"),
      optics.BorderAlpha(0.08),
      optics.BorderWidth(0.3),
      optics.FrostMix(0.89),
      optics.FrostEdge(1.15),
      optics.Saturation(1.5),
      optics.Refraction(1.0),
      optics.BendDepth(0.7),
      optics.BendCurve(12.0),
      optics.Dispersion(0.0),
      optics.Magnify(0.0),
      optics.Light(0.0),
      optics.CursorLight(False),
      optics.Shadow(0.0),
    ],
    list.filter(yours, fn(optic) {
      case optic {
        optics.Dark(_) -> False
        _ -> True
      }
    }),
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

/// The close button in the toast's corner, as a notification has it: it
/// shows while the pointer is on the toast or the keyboard's focus is in it,
/// and always where there is no pointer to hover with.
fn corner(label: String) -> Element(Nil) {
  element.element("ui-toast-close", [], [
    html.button(
      [
        attribute.type_("button"),
        attribute.aria_label(label),
        attribute.class(corner_button),
      ],
      [
        svg.svg(
          [
            attribute.aria_hidden(True),
            attribute("viewBox", "0 0 24 24"),
            attribute("fill", "none"),
            attribute("stroke", "currentColor"),
            attribute("stroke-width", "2.75"),
            attribute("stroke-linecap", "round"),
            attribute.class("pointer-events-none size-2.5"),
          ],
          [svg.path([attribute("d", "M6 6l12 12M18 6L6 18")])],
        ),
      ],
    ),
  ])
}

/// The icon of the toast's type: only the one that matches `data-type`
/// shows. A plain toast has none.
fn type_icons() -> Element(Nil) {
  let icon = fn(show: String, extra: List(Attribute(Nil)), paths) {
    svg.svg(
      [
        attribute.aria_hidden(True),
        attribute("viewBox", "0 0 24 24"),
        attribute("fill", "none"),
        attribute("stroke", "currentColor"),
        attribute("stroke-width", "2"),
        attribute("stroke-linecap", "round"),
        attribute("stroke-linejoin", "round"),
        attribute.class("hidden size-5 shrink-0 " <> show),
        ..extra
      ],
      paths,
    )
  }
  let ring = fn(opacity: String) {
    svg.circle([
      attribute("cx", "12"),
      attribute("cy", "12"),
      attribute("r", "9"),
      attribute("opacity", opacity),
    ])
  }
  let path = fn(d: String) { svg.path([attribute("d", d)]) }
  element.fragment([
    icon("group-data-[type=success]/toast:block", [], [
      ring("0.35"),
      svg.path([
        attribute("data-glass-draw", ""),
        attribute("d", "M8 12.5l2.75 2.75L16 9.5"),
      ]),
    ]),
    icon("group-data-[type=info]/toast:block", [], [
      ring("0.35"),
      path("M12 11v5.5M12 7.75v.01"),
    ]),
    icon("group-data-[type=warning]/toast:block", [], [
      svg.path([
        attribute("d", "M12 4.5l8.5 14.5h-17z"),
        attribute("opacity", "0.35"),
      ]),
      path("M12 10.5v3.75M12 16.9v.01"),
    ]),
    icon("group-data-[type=error]/toast:block", [], [
      ring("0.35"),
      path("M9 9l6 6M15 9l-6 6"),
    ]),
    icon(
      "group-data-[type=loading]/toast:block",
      [attribute("data-glass-spin", "")],
      [ring("0.2"), path("M21 12a9 9 0 0 0-9-9")],
    ),
  ])
}

// THE HEADER ------------------------------------------------------------------

/// The header of an open list, as a notification centre has it: the list's
/// name, a button that folds the list back into a pile, and one that clears
/// it. The clear button is a cross until the pointer or focus is on it; then
/// it opens into its word, and the other folds into an arrow. The row frosts
/// the page behind it, with no edge where the frost begins. (js/toast.ts
/// clones it, shows it and writes its frost.)
fn head(toaster: Toaster) -> Element(Nil) {
  let at = case toaster.side {
    Top -> "top-0 not-data-[shown]:translate-y-2"
    Bottom -> "bottom-0"
  }
  let fade =
    "transition-opacity duration-300 ease-out opacity-0 group-data-[shown]/toasthead:opacity-100"
  let pill = "gap-0! transition-[padding] " <> glass.reveal_transition
  let arrow = case toaster.side {
    Top -> "M6 15l6-6 6 6"
    Bottom -> "M6 9l6 6 6-6"
  }
  html.div(
    [
      attribute.class(
        "group/toasthead absolute inset-x-0 h-11 transition-[translate] duration-300 ease-out motion-reduce:transition-none not-data-[shown]:pointer-events-none "
        <> at,
      ),
    ],
    [
      html.span(
        [
          attribute.aria_hidden(True),
          attribute("data-glass-toast-haze", ""),
          attribute.class("pointer-events-none absolute"),
        ],
        list.repeat(
          html.span([attribute.class("absolute inset-0 " <> fade)], []),
          4,
        ),
      ),
      // The name in the tone of the toasts' glass.
      html.div(
        [
          attribute.class(
            "relative flex h-full items-center gap-2 pr-1.5 pl-4 group-has-[[data-glass-toast][data-glass-tone=dark]]/toaster:text-white group-has-[[data-glass-toast][data-glass-tone=light]]/toaster:text-neutral-900 "
            <> fade,
          ),
        ],
        [
          html.span(
            [
              attribute.class(
                "min-w-0 flex-1 truncate text-[15px] font-semibold",
              ),
            ],
            [html.text(toaster.title)],
          ),
          button.new()
            |> button.size(button.Sm)
            |> button.tint(1.0)
            |> button.pull(False)
            |> button.class(
              pill <> " px-3.5! group-data-[clearing]/toasthead:px-2.5!",
            )
            |> button.view(
              [
                attribute.aria_label(toaster.less),
                attribute("data-glass-toast-less", ""),
              ],
              [
                glass.reveal(
                  word: html.text(toaster.less),
                  shown: True,
                  keep: False,
                  icon: [head_icon(arrow)],
                ),
              ],
            ),
          button.new()
            |> button.size(button.Sm)
            |> button.tint(1.0)
            |> button.pull(False)
            |> button.class(
              pill <> " px-2.5! group-data-[clearing]/toasthead:px-3.5!",
            )
            |> button.view(
              [
                attribute.aria_label(toaster.clear),
                attribute("data-glass-toast-clear", ""),
              ],
              [
                glass.reveal(
                  word: html.text(toaster.clear),
                  shown: False,
                  keep: False,
                  icon: [head_icon("M6 6l12 12M18 6L6 18")],
                ),
              ],
            ),
        ],
      ),
    ],
  )
}

fn head_icon(d: String) -> Element(Nil) {
  svg.svg(
    [
      attribute.aria_hidden(True),
      attribute("viewBox", "0 0 24 24"),
      attribute("fill", "none"),
      attribute("stroke", "currentColor"),
      attribute("stroke-width", "2.5"),
      attribute("stroke-linecap", "round"),
      attribute("stroke-linejoin", "round"),
      attribute.class("pointer-events-none size-3"),
    ],
    [svg.path([attribute("d", d)])],
  )
}

// THE LOOK --------------------------------------------------------------------
// (Each class string is one literal: Tailwind reads class names from the
// source as they are written.)

/// The region: as tall as the newest toast (a pile), or as the list and its
/// header. `contain: layout` keeps what reaches past it out of the page's
/// width; `interpolate-size: numeric-only` keeps UI SDK's measure of a toast
/// true on a page that animates to `auto`.
const region =
  "group/toaster m-0 h-(--toast-front-height) [contain:layout] [-webkit-tap-highlight-color:transparent] [interpolate-size:numeric-only] w-[min(22.5rem,calc(100vw-2rem))] overflow-visible border-0 bg-transparent p-0 text-inherit data-[listed]:h-[calc(var(--toast-stack-height)+(var(--toast-count)-1)*var(--glass-toast-gap)+var(--glass-toast-head))]"

/// What the toast says, cut to the toast's height.
const inner =
  "flex h-full items-center gap-3 overflow-hidden rounded-[inherit] py-3 pr-3 pl-4 transition-opacity duration-200 group-[:not([data-front])]/toast:opacity-(--glass-toast-open) group-[:not([data-front])]/toast:[transition-delay:calc((1-var(--glass-toast-open))*300ms)] motion-safe:group-data-[ending-style]/toast:[filter:blur(var(--glass-toast-leave-blur,10px))] motion-safe:group-data-[ending-style]/toast:[transition:filter_var(--glass-toast-leave,.15s)_linear(0.2,0.55,0.8,0.93,1)]"

/// The close button in the corner.
const corner_button =
  "absolute -top-1.5 -left-1.5 z-[1] grid size-5.5 cursor-pointer place-items-center rounded-full bg-white text-neutral-600 opacity-0 shadow-[0_0_0_0.5px_rgb(0_0_0/0.12),0_2px_6px_rgb(0_0_0/0.12)] outline-none transition-[opacity,scale] duration-150 group-hover/toast:opacity-100 group-focus-visible/toast:opacity-100 group-has-[:focus-visible]/toast:opacity-100 hover:text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] active:scale-[0.92] motion-reduce:active:scale-100 group-[:not([data-front])]/toast:[visibility:var(--glass-toast-behind)] group-data-[ending-style]/toast:invisible! group-data-[glass-tone=dark]/toast:bg-neutral-800 group-data-[glass-tone=dark]/toast:text-neutral-300 group-data-[glass-tone=dark]/toast:shadow-[0_0_0_0.5px_rgb(255_255_255/0.2),0_2px_6px_rgb(0_0_0/0.3)] group-data-[glass-tone=dark]/toast:hover:text-white [@media(hover:none)]:opacity-100"

/// The look before the glass draws (first paint, and without WebGL2).
const fallback =
  "border border-black/8 bg-white/(--glass-toast-tint) text-neutral-900 backdrop-blur-(--glass-toast-blur) backdrop-saturate-150 dark:border-white/8 dark:bg-black/(--glass-toast-tint) dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900"

/// A toast's place in the stack, from what UI SDK measures, mixed by
/// `--glass-toast-open` (0: a pile, 1: a list).
const place =
  "absolute inset-x-0 origin-bottom z-[calc(100-var(--glass-toast-index,var(--toast-index)))] h-[calc(var(--glass-toast-open)*var(--toast-height)+(1-var(--glass-toast-open))*var(--toast-front-height))] data-[front]:h-(--toast-height) [translate:var(--toast-swipe-x,0px)_calc(var(--y)+var(--toast-swipe-y,0px))] [scale:calc(1-(1-var(--glass-toast-open))*var(--glass-toast-index,var(--toast-index))*0.05)]"

/// From the top of the region, downwards.
const from_top =
  "top-0 [--y:calc(var(--glass-toast-open)*(var(--glass-toast-offset,var(--toast-offset))+var(--glass-toast-index,var(--toast-index))*var(--glass-toast-gap)+var(--glass-toast-head))+(1-var(--glass-toast-open))*var(--glass-toast-index,var(--toast-index))*10px)]"

/// From the bottom of the region, upwards.
const from_bottom =
  "bottom-0 [--glass-toast-after:max(0,var(--glass-toast-count,var(--toast-count))-1-var(--glass-toast-index,var(--toast-index)))] [--y:calc(-1*(var(--glass-toast-open)*(var(--glass-toast-stack,var(--toast-stack-height))-var(--glass-toast-offset,var(--toast-offset))-var(--toast-height,0px)+var(--glass-toast-after)*var(--glass-toast-gap))+(1-var(--glass-toast-open))*var(--glass-toast-after)*10px))]"

/// How a toast moves in the stack, arrives on its spring and leaves.
const motion =
  "[transition:translate_.45s_cubic-bezier(.22,1,.36,1),scale_.45s_cubic-bezier(.22,1,.36,1),height_.45s_cubic-bezier(.22,1,.36,1),opacity_.25s_ease-out] data-[arriving]:[transition:opacity_.2s_ease-out_var(--glass-toast-wait),scale_var(--glass-toast-time,.6s)_var(--glass-toast-spring,linear(0,0.094,0.303,0.54,0.752,0.914,1.02,1.076,1.094,1.089,1.07,1.048,1.027,1.011,1,0.993,0.991,0.991,0.993,0.995,1))_var(--glass-toast-wait),translate_.45s_cubic-bezier(.22,1,.36,1),height_.45s_cubic-bezier(.22,1,.36,1)] data-[starting-style]:opacity-0 data-[starting-style]:[transition:none] data-[starting-style]:data-[front]:[scale:var(--glass-toast-from,0.8)] data-[ending-style]:opacity-0 motion-safe:data-[ending-style]:[scale:calc((1-(1-var(--glass-toast-open))*var(--glass-toast-index,var(--toast-index))*0.05)*var(--glass-toast-leave-scale,1.03))] data-[ending-style]:[transition:opacity_var(--glass-toast-leave,.15s)_ease-out,scale_var(--glass-toast-leave,.15s)_ease-out,translate_.3s_cubic-bezier(.32,.72,0,1)] data-[ending-style]:data-[swipe-direction=left]:[translate:-110%_var(--y)] data-[ending-style]:data-[swipe-direction=right]:[translate:110%_var(--y)] data-[ending-style]:data-[swipe-direction=up]:[translate:0_calc(var(--y)-100%)] data-[ending-style]:data-[swipe-direction=down]:[translate:0_calc(var(--y)+100%)] data-[swiping]:[transition:none] motion-reduce:[transition-property:opacity]! motion-reduce:[transition-delay:0s]!"

/// The buttons on a toast: the action a soft pill, the cancel plain text.
const buttons =
  "inline-flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-full px-3.5 text-[13px] font-semibold whitespace-nowrap outline-none transition-[background-color,scale,opacity] duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] active:scale-[0.97] motion-reduce:active:scale-100 data-[pending]:opacity-60"

@external(javascript, "./ui/toast.mjs", "tag")
fn ui_tag() -> String
