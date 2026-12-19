//// Related actions in one body of liquid glass (GlassButtonGroup). The
//// buttons share a single lens: point at any of them and the whole body
//// swells, press one and it grows.
////
//// ```gleam
//// button_group.new()
//// |> button_group.label("Message")
//// |> button_group.view([
////   button_group.item([html.text("Archive")]) |> button_group.on_press(UserArchived),
////   button_group.item([html.text("Report")]) |> button_group.on_press(UserReported),
////   button_group.separator(),
////   button_group.item([icon.ellipsis()]) |> button_group.item_label("More"),
//// ])
//// ```
////
//// Nest groups (`group`) to keep some actions together and some apart: the
//// outer group only spaces them. An item that is an icon can show its word
//// under the pointer or the keyboard's focus (`reveal`): the icon stays, the
//// word comes in beside it and the body grows with it.
////
//// The glass is Button's. It is tinted white unless you colour it with a
//// `bg-*` class of your own (`class("bg-blue-600 text-white")`);
//// `material(glass.Clear)` bends the page behind it instead. The items are
//// plain buttons with no glass of their own. The group is a toolbar: one tab
//// stop for all of it, the arrow keys (Home and End too) move between its
//// items, and a group nested in it is a group of the same toolbar. UI SDK owns
//// that (the roving focus, disabled items that stay reachable, ARIA); the
//// glass is the kit's.

import gleam/int
import gleam/list
import gleam/option.{type Option, None, Some}
import gleam/string
import gleass/glass
import gleass/optics
import gleass/popup
import lustre/attribute.{attribute}
import lustre/element.{type Element}
import lustre/element/html
import lustre/event

/// Height of a horizontal group: 32, 40 or 48 px. Its items follow.
pub type Size {
  Sm
  Md
  Lg
}

pub opaque type ButtonGroup {
  ButtonGroup(
    label: Option(String),
    vertical: Bool,
    size: Size,
    material: glass.Material,
    tint: Option(Float),
    disabled: Bool,
    loop: Bool,
    tempo: Option(glass.Tempo),
    class: String,
    anchor: Bool,
  )
}

/// A group, side by side, 40 px tall, in white tinted glass.
pub fn new() -> ButtonGroup {
  ButtonGroup(
    label: None,
    vertical: False,
    size: Md,
    material: glass.Tinted,
    tint: None,
    disabled: False,
    loop: True,
    tempo: None,
    class: "",
    anchor: False,
  )
}

/// The group's name, read aloud (`aria-label`).
pub fn label(group: ButtonGroup, label: String) -> ButtonGroup {
  ButtonGroup(..group, label: Some(label))
}

/// Stacked, instead of side by side.
pub fn vertical(group: ButtonGroup, vertical: Bool) -> ButtonGroup {
  ButtonGroup(..group, vertical:)
}

/// Its height, and its items'.
pub fn size(group: ButtonGroup, size: Size) -> ButtonGroup {
  ButtonGroup(..group, size:)
}

/// `Tinted` (default): white, or the colour of your own `bg-*` class.
/// `Clear` bends the page behind it.
pub fn material(group: ButtonGroup, material: glass.Material) -> ButtonGroup {
  ButtonGroup(..group, material:)
}

/// Clear glass: how much tint covers the backdrop (0–1).
pub fn tint(group: ButtonGroup, tint: Float) -> ButtonGroup {
  ButtonGroup(..group, tint: Some(tint))
}

/// Stops every item from being used. They stay reachable with the arrow
/// keys, so the group keeps its tab stop.
pub fn disabled(group: ButtonGroup, disabled: Bool) -> ButtonGroup {
  ButtonGroup(..group, disabled:)
}

/// Whether the arrow keys wrap from the last item to the first (default
/// `True`). Set on the outermost group.
pub fn loop(group: ButtonGroup, loop: Bool) -> ButtonGroup {
  ButtonGroup(..group, loop:)
}

/// `Quick`: a label or an icon that changes comes in over 250 ms instead of
/// about 400. Set on the outermost group.
pub fn tempo(group: ButtonGroup, tempo: glass.Tempo) -> ButtonGroup {
  ButtonGroup(..group, tempo: Some(tempo))
}

/// Classes for the group's body: a `bg-*` class colours its glass, a
/// `rounded-*` class replaces its corners.
/// Each call adds to the classes already given.
pub fn class(group: ButtonGroup, class: String) -> ButtonGroup {
  ButtonGroup(..group, class: string.trim(group.class <> " " <> class))
}

/// The group is the anchor of the popup around it (a `dropdown_menu` or a
/// `menu` with `view_on`): the list swells out of its body, or its glass grows
/// into the menu. A tinted group gives the list its colour.
pub fn popup_anchor(group: ButtonGroup) -> ButtonGroup {
  ButtonGroup(..group, anchor: True)
}

// PARTS -----------------------------------------------------------------------

/// What a group holds: items, hairlines, text and other groups.
pub opaque type Part(msg) {
  Item(
    content: List(Element(msg)),
    key: String,
    on_press: Option(msg),
    reveal: Option(String),
    label: Option(String),
    disabled: Bool,
    class: String,
    trigger: Bool,
  )
  Separator
  Text(content: List(Element(msg)))
  Group(group: ButtonGroup, parts: List(Part(msg)))
}

/// One action of the group: a plain button that lies in the group's glass.
pub fn item(content: List(Element(msg))) -> Part(msg) {
  Item(
    content:,
    key: "",
    on_press: None,
    reveal: None,
    label: None,
    disabled: False,
    class: "",
    trigger: False,
  )
}

/// The message an item sends when it is pressed.
pub fn on_press(part: Part(msg), msg: msg) -> Part(msg) {
  case part {
    Item(..) -> Item(..part, on_press: Some(msg))
    _ -> part
  }
}

/// The item's word, for an item that is an icon: under the pointer or with
/// the keyboard's focus on it the word comes in beside the icon, and goes
/// again after; under a finger it stays a moment. It is the item's
/// `aria-label` too, unless you give one. `--glass-open: 1` on the item keeps
/// the word shown: `item_class("sm:[--glass-open:1]")` is a label where there
/// is room and an icon that shows its word where there is not.
pub fn reveal(part: Part(msg), word: String) -> Part(msg) {
  case part {
    Item(..) -> Item(..part, reveal: Some(word))
    _ -> part
  }
}

/// The item's name, read aloud (an item that is an icon needs one).
pub fn item_label(part: Part(msg), label: String) -> Part(msg) {
  case part {
    Item(..) -> Item(..part, label: Some(label))
    _ -> part
  }
}

/// Stops the item from being used. It stays focusable, so the arrow keys
/// still reach it.
pub fn item_disabled(part: Part(msg), disabled: Bool) -> Part(msg) {
  case part {
    Item(..) -> Item(..part, disabled:)
    _ -> part
  }
}

/// Classes for the item.
pub fn item_class(part: Part(msg), class: String) -> Part(msg) {
  case part {
    Item(..) -> Item(..part, class:)
    _ -> part
  }
}

/// What the item shows, changing as one piece that rises out of a soft blur
/// (GlassSwap): give another key and the new content comes in.
pub fn swap_key(part: Part(msg), key: String) -> Part(msg) {
  case part {
    Item(..) -> Item(..part, key:)
    _ -> part
  }
}

/// The item opens the menu around the group (a `dropdown_menu` or a `menu`
/// with `view_on`).
pub fn menu_trigger(part: Part(msg)) -> Part(msg) {
  case part {
    Item(..) -> Item(..part, trigger: True)
    _ -> part
  }
}

/// A hairline between two items. It turns with the group.
pub fn separator() -> Part(msg) {
  Separator
}

/// Text that is not a button: a unit, a count, a label for the items next
/// to it.
pub fn text(content: List(Element(msg))) -> Part(msg) {
  Text(content:)
}

/// A group of its own inside this one: some actions together, some apart.
pub fn group(group: ButtonGroup, parts: List(Part(msg))) -> Part(msg) {
  Group(group:, parts:)
}

// VIEW ------------------------------------------------------------------------

/// The group and what it holds.
pub fn view(group: ButtonGroup, parts: List(Part(msg))) -> Element(msg) {
  frame(group, parts, False)
}

/// The group's element: the toolbar itself, or a group of the toolbar it is
/// nested in.
fn frame(
  group: ButtonGroup,
  parts: List(Part(msg)),
  nested: Bool,
) -> Element(msg) {
  let tag = case nested {
    True -> "ui-toolbar-group"
    False -> ui_tag()
  }
  let own = case nested {
    True -> []
    False ->
      list.flatten([
        case group.label {
          Some(label) -> [attribute.aria_label(label)]
          None -> []
        },
        case group.vertical {
          True -> [attribute("orientation", "vertical")]
          False -> []
        },
        case group.loop {
          True -> []
          False -> [attribute("loop", "false")]
        },
      ])
  }
  let shared =
    list.flatten([
      own,
      case group.disabled {
        True -> [attribute("disabled", "")]
        False -> []
      },
      case group.tempo {
        Some(tempo) -> [glass.tempo(tempo)]
        None -> []
      },
    ])
  let direction = case group.vertical {
    True -> "flex-col items-stretch"
    False -> "items-center"
  }
  // A group of groups is only a row (or a stack) with space between them:
  // each inner group is its own body of glass.
  case list.any(parts, is_group) {
    True ->
      element.element(
        tag,
        [
          attribute.class(
            "inline-flex shrink-0 gap-2 " <> direction <> " " <> group.class,
          ),
          ..shared
        ],
        list.map(parts, render(_, group)),
      )
    False -> {
      let white = case group.material, has_fill(group.class) {
        glass.Tinted, False -> "bg-white text-neutral-900"
        _, _ -> ""
      }
      let corners = case glass.has_corners(group.class), group.vertical {
        True, _ -> ""
        False, True -> stacked(group.size)
        False, False -> "rounded-full"
      }
      let fallback = case group.material {
        glass.Clear ->
          "border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900"
        glass.Tinted -> ""
      }
      let fill = case group.anchor, group.material {
        True, glass.Tinted -> [attribute("data-glass-fill", "")]
        _, _ -> []
      }
      element.element(
        tag,
        list.flatten([
          [
            glass.host(),
            attribute.class(string.join(
              [
                "inline-flex shrink-0",
                direction,
                corners,
                pad(group.size),
                "font-semibold whitespace-nowrap select-none",
                fallback,
                white,
                group.class,
              ],
              " ",
            )),
          ],
          fill,
          shared,
        ]),
        // The glass layer must be the host's first child.
        [glass_of(group), ..list.map(parts, render(_, group))],
      )
    }
  }
}

fn glass_of(group: ButtonGroup) -> Element(msg) {
  case group.anchor {
    True -> popup.anchor()
    False -> {
      let layer = glass.layer() |> glass.material(group.material)
      let layer = case group.tint {
        Some(tint) -> glass.tint(layer, tint)
        None -> layer
      }
      // The glass sizes its shadow by its height. A stack is several items
      // tall: bring the shadow back to about one item's.
      let layer = case group.vertical {
        True ->
          glass.optics(layer, [
            optics.ShadowOffset(0.35),
            optics.ShadowSoftness(0.35),
          ])
        False -> layer
      }
      glass.view(layer)
    }
  }
}

fn render(part: Part(msg), group: ButtonGroup) -> Element(msg) {
  case part {
    Group(group: inner, parts:) -> frame(inner, parts, True)
    Separator ->
      element.element(
        "ui-toolbar-separator",
        [
          attribute.class(
            "shrink-0 bg-current opacity-20 "
            <> case group.vertical {
              True -> "mx-2.5 my-0.5 h-px"
              False -> "mx-0.5 " <> rule(group.size) <> " w-px"
            },
          ),
        ],
        [],
      )
    Text(content:) ->
      html.span(
        [
          attribute.class(
            "inline-flex shrink-0 items-center justify-center "
            <> items(group.size)
            <> " font-medium opacity-70",
          ),
        ],
        content,
      )
    Item(
      content:,
      key:,
      on_press:,
      reveal:,
      label:,
      disabled:,
      class:,
      trigger:,
    ) -> {
      let size = group.size
      // No fill of its own, under the pointer either: the glass answers for
      // the whole group.
      let classes =
        "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full "
        <> items(size)
        <> " outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40 [&_svg]:shrink-0"
      let #(reach, face) = case reveal {
        // An icon whose word comes in beside it: square at rest, with its
        // padding once open (js/group.ts opens it).
        Some(word) -> #(
          [
            attribute("data-glass-group-reveal", ""),
            attribute.aria_label(option.unwrap(label, word)),
            attribute.style("--glass-gap", int.to_string(gap(size)) <> "px"),
            attribute.style("--glass-pad", int.to_string(pad_px(size)) <> "px"),
            attribute.class(
              classes
              <> " transition-[padding] "
              <> glass.reveal_transition
              <> " "
              <> class,
            ),
          ],
          glass.reveal_owned(word: html.text(word), keep: True, icon: content),
        )
        None -> #(
          list.flatten([
            [attribute.class(classes <> " " <> class)],
            case label {
              Some(label) -> [attribute.aria_label(label)]
              None -> []
            },
          ]),
          glass.swap(
            key,
            html.span(
              [attribute.class("inline-flex items-center " <> gap_class(size))],
              content,
            ),
          ),
        )
      }
      let button =
        html.button(
          list.flatten([
            [attribute.type_("button")],
            reach,
            case on_press {
              Some(msg) -> [event.on_click(msg)]
              None -> []
            },
          ]),
          [face],
        )
      let button = case trigger {
        True -> element.element("ui-menu-trigger", [], [button])
        False -> button
      }
      // An item of the toolbar: the arrow keys reach it, and it holds the
      // tab stop when it was focused last.
      element.element(
        "ui-toolbar-button",
        case disabled {
          True -> [attribute("disabled", "")]
          False -> []
        },
        [button],
      )
    }
  }
}

fn is_group(part: Part(msg)) -> Bool {
  case part {
    Group(..) -> True
    _ -> False
  }
}

/// Whether classes bring their own fill (`bg-*`, `!bg-*`).
fn has_fill(class: String) -> Bool {
  class
  |> string.split(" ")
  |> list.any(fn(name) {
    string.starts_with(name, "bg-") || string.starts_with(name, "!bg-")
  })
}

// The body: its padding, and its corners when stacked (an item's half height
// plus the padding, so the items sit concentric in the corners). Side by side
// it is a pill.
fn pad(size: Size) -> String {
  case size {
    Sm -> "p-0.5"
    Md | Lg -> "p-1"
  }
}

fn stacked(size: Size) -> String {
  case size {
    Sm -> "rounded-[16px]"
    Md -> "rounded-[20px]"
    Lg -> "rounded-[24px]"
  }
}

// A separator in a row is half an item tall.
fn rule(size: Size) -> String {
  case size {
    Sm -> "h-3.5"
    Md -> "h-4"
    Lg -> "h-5"
  }
}

fn items(size: Size) -> String {
  case size {
    Sm -> "h-7 min-w-7 gap-1.5 px-3 text-[13px] [&_svg]:size-3.5"
    Md -> "h-8 min-w-8 gap-2 px-3.5 text-sm [&_svg]:size-4"
    Lg -> "h-10 min-w-10 gap-2 px-4.5 text-[15px] [&_svg]:size-[18px]"
  }
}

fn gap_class(size: Size) -> String {
  case size {
    Sm -> "gap-1.5"
    Md | Lg -> "gap-2"
  }
}

// An item's padding at each end (px), as `items` has it: an item with
// `reveal` goes between none and this.
fn pad_px(size: Size) -> Int {
  case size {
    Sm -> 12
    Md -> 14
    Lg -> 18
  }
}

/// The space between an item's icon and its word (px), as `items` has it.
fn gap(size: Size) -> Int {
  case size {
    Sm -> 6
    Md | Lg -> 8
  }
}

@external(javascript, "./ui/toolbar.mjs", "tag")
fn ui_tag() -> String
