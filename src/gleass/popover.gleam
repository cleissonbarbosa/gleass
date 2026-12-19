//// A small surface its button unfolds into, right where the button is
//// (GlassPopover). The popover grows around the button (`over(OverEdge)`:
//// from its edge), thrown a little way by its own weight and coming up into
//// place from below, then settled. The button lets go of its label, its glass
//// gives way to the card, and the content fades up and comes into focus
//// inside, moving with the glass. Closing is a calmer motion of its own: the
//// content fades first, the surface slides back into the button, and the
//// button's label comes back letter by letter.
////
//// ```gleam
//// popover.new("Remind me")
//// |> popover.view([
////   popover.title([], [html.text("Remind me")]),
////   popover.close(popover.Quiet, [event.on_click(UserReminds("1h"))], [html.text("In an hour")]),
////   popover.close(popover.Solid, [event.on_click(UserReminds("tomorrow"))], [html.text("Tomorrow morning")]),
//// ])
//// ```
////
//// UI SDK owns the behaviour (the top layer, positioning, focus, Escape, the
//// outside press, ARIA). Without WebGL2 it is a plain frosted panel; with
//// `solid(True)`, an opaque one.

import gleam/dynamic/decode
import gleam/int
import gleam/list
import gleam/option.{type Option, None, Some}
import gleass/glass
import gleass/internal/control
import gleass/popup
import lustre/attribute.{type Attribute, attribute}
import lustre/element.{type Element}
import lustre/element/html

/// A Close part's look. `Quiet`: a soft button in the popover's own tone.
/// `Solid`: the main action.
pub type Variant {
  Quiet
  Solid
}

/// How the popover shares the page (`modal`).
pub type Modal {
  /// The page stays usable, and focus leaving the popover closes it
  /// (default).
  NotModal
  /// Traps focus, locks scroll and makes the rest of the page inert; a press
  /// outside only closes the popover.
  Modal
  /// Traps focus, and leaves the page scrollable and clickable.
  TrapFocus
}

pub opaque type Popover(msg) {
  Popover(
    label: String,
    aria_label: Option(String),
    modal: Modal,
    icon: Option(Element(msg)),
    from: popup.From,
    tempo: Option(glass.Tempo),
    over: popup.Over,
    side: popup.Side,
    align: popup.Align,
    side_offset: Option(Int),
    trigger_class: String,
    attributes: List(Attribute(msg)),
    class: String,
    open: Option(Bool),
    on_open_change: Option(fn(Bool) -> msg),
    solid: Bool,
  )
}

/// A popover whose button says `label`. It lies around the button, coming
/// up from below.
pub fn new(label: String) -> Popover(msg) {
  Popover(
    label:,
    aria_label: None,
    modal: NotModal,
    icon: None,
    from: popup.FromBottom,
    tempo: None,
    over: popup.OverCenter,
    side: popup.Bottom,
    align: popup.Center,
    side_offset: None,
    trigger_class: "",
    attributes: [],
    class: "",
    open: None,
    on_open_change: None,
    solid: False,
  )
}

/// How it shares the page. Default `NotModal`.
pub fn modal(popover: Popover(msg), modal: Modal) -> Popover(msg) {
  Popover(..popover, modal:)
}

/// The button's name for screen readers, when it shows only an icon (give
/// `new` an empty label).
pub fn aria_label(popover: Popover(msg), label: String) -> Popover(msg) {
  Popover(..popover, aria_label: Some(label))
}

/// An icon before the button's label.
pub fn icon(popover: Popover(msg), icon: Element(msg)) -> Popover(msg) {
  Popover(..popover, icon: Some(icon))
}

/// Which way the popover comes into place. `FromBottom` (default): the button
/// is thrown up and the popover comes up from below. `FromTop`: the button is
/// thrown down and it comes down from above.
pub fn from(popover: Popover(msg), from: popup.From) -> Popover(msg) {
  Popover(..popover, from:)
}

/// `Quick`: it opens in 250 ms and shuts in 200, the same motion played
/// faster. Left out: the page's tempo.
pub fn tempo(popover: Popover(msg), tempo: glass.Tempo) -> Popover(msg) {
  Popover(..popover, tempo: Some(tempo))
}

/// Where the popover lies over its button. `OverCenter` (default): around
/// it, the button in its middle. `OverEdge`: from the button's own edge,
/// growing away from it (see `side`).
pub fn over(popover: Popover(msg), over: popup.Over) -> Popover(msg) {
  Popover(..popover, over:)
}

/// With `OverEdge`: which way the popover grows from its button, down
/// (`Bottom`) or up (`Top`). It flips when there is no room.
pub fn side(popover: Popover(msg), side: popup.Side) -> Popover(msg) {
  Popover(..popover, side:)
}

/// How the popover lines up with its button (default `Center`).
pub fn align(popover: Popover(msg), align: popup.Align) -> Popover(msg) {
  Popover(..popover, align:)
}

/// Places the popover yourself: its gap from the button, in px.
pub fn side_offset(popover: Popover(msg), px: Int) -> Popover(msg) {
  Popover(..popover, side_offset: Some(px))
}

/// Classes for the button.
pub fn trigger_class(popover: Popover(msg), class: String) -> Popover(msg) {
  Popover(
    ..popover,
    trigger_class: glass.add_class(popover.trigger_class, class),
  )
}

/// Classes for the popover (`w-72` and `p-4` unless you say otherwise).
/// Each call adds to the classes already given.
pub fn class(popover: Popover(msg), class: String) -> Popover(msg) {
  Popover(..popover, class: glass.add_class(popover.class, class))
}

/// Adds attributes to the button that opens the popover.
pub fn attributes(
  popover: Popover(msg),
  attributes: List(Attribute(msg)),
) -> Popover(msg) {
  Popover(..popover, attributes: list.append(popover.attributes, attributes))
}

/// Whether it is open, from your model: keep it in step with
/// `on_open_change`.
pub fn open(popover: Popover(msg), open: Bool) -> Popover(msg) {
  Popover(..popover, open: Some(open))
}

/// The message sent when it opens or closes (its button, a Close part,
/// Escape, a press outside).
pub fn on_open_change(
  popover: Popover(msg),
  on_open_change: fn(Bool) -> msg,
) -> Popover(msg) {
  Popover(..popover, on_open_change: Some(on_open_change))
}

/// `True`: no glass, for a visitor who asks for less transparency. The popover
/// is an opaque panel in the page's colours that bends and frosts nothing
/// behind it, and fades in and out; the button keeps its CSS look. The keys,
/// the roles and how it closes stay the same, and it can change while it is
/// open without losing the highlighted item or the focus. Default `False`.
pub fn solid(popover: Popover(msg), solid: Bool) -> Popover(msg) {
  Popover(..popover, solid:)
}

/// The button: Select's button, in Button's glass with its light and shadow.
const trigger =
  "inline-flex h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-black/10 bg-white/60 px-5 text-[15px] font-medium whitespace-nowrap text-neutral-900 outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900 [&_svg]:size-4 [&_svg]:shrink-0"

/// The popover, its button and its content (yours: a title, a description,
/// Close parts, anything else).
pub fn view(
  popover: Popover(msg),
  content: List(Element(msg)),
) -> Element(msg) {
  let glass_popup =
    popup.new(popup.Morph)
    |> popup.from(popover.from)
    |> popup.solid(popover.solid)
  let glass_popup = case popover.tempo {
    Some(tempo) -> popup.tempo(glass_popup, tempo)
    None -> glass_popup
  }
  let side = case popover.over {
    popup.OverCenter -> popup.Bottom
    popup.OverEdge -> popover.side
  }
  let #(offset, over) = case popover.side_offset {
    Some(px) -> #(px, "")
    None -> #(0, popup.over_class(popover.over))
  }
  element.element(
    ui_tag(),
    list.flatten([
      popup.root(glass_popup),
      case popover.open {
        Some(True) -> [attribute("open", "true")]
        Some(False) -> [attribute("open", "false")]
        None -> []
      },
      case popover.on_open_change {
        Some(on_open_change) -> [
          control.change(
            "openchange",
            decode.at(["detail", "value"], decode.bool)
              |> decode.map(on_open_change),
            controlled: option.is_some(popover.open),
          ),
        ]
        None -> []
      },
      case popover.modal {
        NotModal -> []
        Modal -> [attribute("modal", "true")]
        TrapFocus -> [attribute("modal", "trap-focus")]
      },
    ]),
    [
      element.element("ui-popover-trigger", [], [
        html.button(
          [
            attribute.type_("button"),
            glass.host(),
            attribute.class(trigger <> " " <> popover.trigger_class),
            ..list.append(
              option.values([
                option.map(popover.aria_label, attribute.aria_label),
              ]),
              popover.attributes,
            )
          ],
          [
            popup.anchor(),
            // One element: the label goes as the glass leaves, and its text
            // comes back letter by letter.
            html.span(
              [attribute.class("inline-flex items-center gap-[inherit]")],
              list.append(option.values([popover.icon]), [
                popup.text(popover.label),
              ]),
            ),
          ],
        ),
      ]),
      element.element(
        "ui-popover-content",
        list.flatten([
          popup.content(),
          [
            attribute("side", popup.side_name(side)),
            attribute("align", popup.align_name(popover.align)),
            attribute("side-offset", int.to_string(offset)),
            attribute.class(
              "group/glass w-72 max-w-[calc(100vw-1rem)] rounded-[26px] p-4 text-[15px] text-neutral-900 outline-none data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900 "
              <> over
              <> " "
              <> popover.class,
            ),
          ],
        ]),
        list.append(popup.surface(), [
          html.div(
            [
              attribute("data-glass-list", ""),
              attribute.class("flex flex-col gap-3"),
            ],
            content,
          ),
        ]),
      ),
    ],
  )
}

/// Names the popover (an `h2`).
pub fn title(
  attributes: List(Attribute(msg)),
  children: List(Element(msg)),
) -> Element(msg) {
  element.element(
    "ui-popover-title",
    [
      attribute.class("px-1 text-base font-semibold tracking-tight"),
      ..attributes
    ],
    children,
  )
}

/// Says what the popover is for (a `p`).
pub fn description(
  attributes: List(Attribute(msg)),
  children: List(Element(msg)),
) -> Element(msg) {
  element.element(
    "ui-popover-description",
    [
      attribute.class("-mt-2 px-1 text-sm leading-relaxed opacity-70"),
      ..attributes
    ],
    children,
  )
}

/// A button that closes the popover; `attributes` go on the button (its
/// `event.on_click`). A press lights the surface where it lands, as a choice
/// in a menu does.
pub fn close(
  variant: Variant,
  attributes: List(Attribute(msg)),
  children: List(Element(msg)),
) -> Element(msg) {
  let look = case variant {
    Solid ->
      "bg-neutral-900 text-white hover:bg-neutral-800 group-data-[glass-tone=dark]/glass:bg-white group-data-[glass-tone=dark]/glass:text-neutral-900 group-data-[glass-tone=dark]/glass:hover:bg-neutral-200"
    Quiet -> "bg-current/10 hover:bg-current/15"
  }
  element.element("ui-popover-close", [], [
    html.button(
      [
        attribute.type_("button"),
        attribute("data-glass-pick", ""),
        attribute.class(
          "inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold whitespace-nowrap outline-none transition-[background-color,scale] duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] active:scale-[0.97] motion-reduce:active:scale-100 [&_svg]:size-4 [&_svg]:shrink-0 "
          <> look,
        ),
        ..attributes
      ],
      children,
    ),
  ])
}

@external(javascript, "./ui/popover.mjs", "tag")
fn ui_tag() -> String
