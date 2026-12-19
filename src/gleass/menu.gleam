//// A menu its button grows into (GlassMenu). The button's glass is the menu:
//// pressed, its outline pours towards where the menu lies (below, above or
//// beside it), the label goes, and the items show as the glass opens over
//// them. Closing runs the same path back, and a close turned round half way
//// carries on from where it is.
////
//// ```gleam
//// menu.new([icon.ellipsis()])
//// |> menu.aria_label("More")
//// |> menu.trigger_class("w-12 px-0")
//// |> menu.align(popup.End)
//// |> menu.on_action(UserChose)
//// |> menu.view([
////   menu.item("save", "Save to library") |> menu.shortcut("⌘S"),
////   menu.checkbox("pinned", "Pinned", checked: model.pinned, on_change: UserPinned),
////   menu.separator(),
////   menu.sub("Move to", [menu.item("archive", "Archive")]),
////   menu.item("delete", "Delete") |> menu.destructive,
//// ])
//// ```
////
//// Out of a button group: `view_on` with the group as the control (a
//// `button_group.popup_anchor` group whose trigger is a
//// `button_group.menu_trigger` item): the whole group's glass grows into the
//// menu. UI SDK owns the behaviour (keyboard, typeahead, focus, submenus, the
//// top layer, positioning, ARIA); the glass is the kit's. Without WebGL2 it is
//// a plain frosted list; with `solid(True)`, an opaque one.

import gleam/dynamic/decode
import gleam/int
import gleam/list
import gleam/option.{type Option, None, Some}
import gleass/card
import gleass/glass
import gleass/internal/control
import gleass/popup
import lustre/attribute.{type Attribute, attribute}
import lustre/element.{type Element}
import lustre/element/html
import lustre/element/svg
import lustre/event

// ITEMS -----------------------------------------------------------------------

/// One entry of a menu: an action, a checkbox, a set of radios, a group, a
/// hairline or a submenu. GlassDropdownMenu takes them too.
pub opaque type Item(msg) {
  Action(
    value: String,
    label: Element(msg),
    icon: Option(Element(msg)),
    shortcut: Option(String),
    keys: Option(String),
    destructive: Bool,
    disabled: Bool,
    keep_open: Bool,
  )
  Checkbox(
    value: String,
    label: Element(msg),
    icon: Option(Element(msg)),
    checked: Bool,
    on_change: fn(Bool) -> msg,
    disabled: Bool,
    keep_open: Bool,
  )
  Radios(value: String, on_change: fn(String) -> msg, items: List(Item(msg)))
  Radio(
    value: String,
    label: Element(msg),
    icon: Option(Element(msg)),
    disabled: Bool,
    keep_open: Bool,
  )
  Group(label: String, items: List(Item(msg)))
  Separator
  Sub(
    label: Element(msg),
    icon: Option(Element(msg)),
    items: List(Item(msg)),
    disabled: Bool,
    place: Option(Placement),
  )
}

/// Where a submenu stands beside its row (`sub_placement`).
type Placement {
  Placement(
    side: popup.Side,
    align: popup.Align,
    side_offset: Int,
    align_offset: Int,
  )
}

/// An action. Choosing it sends the menu's `on_action` with `value`, and
/// closes the menu.
pub fn item(value: String, label: String) -> Item(msg) {
  Action(
    value:,
    label: html.text(label),
    icon: None,
    shortcut: None,
    keys: None,
    destructive: False,
    disabled: False,
    keep_open: False,
  )
}

/// An option that is on or off, from your model. The menu stays open.
pub fn checkbox(
  value: String,
  label: String,
  checked checked: Bool,
  on_change on_change: fn(Bool) -> msg,
) -> Item(msg) {
  Checkbox(
    value:,
    label: html.text(label),
    icon: None,
    checked:,
    on_change:,
    disabled: False,
    keep_open: True,
  )
}

/// Radio items that share one value, from your model: `choices` are
/// `#(value, label)`. For choices of their own (one disabled, an icon), use
/// `radio_group`.
pub fn radios(
  value value: String,
  on_change on_change: fn(String) -> msg,
  choices choices: List(#(String, String)),
) -> Item(msg) {
  Radios(
    value:,
    on_change:,
    items: list.map(choices, fn(choice) { radio(choice.0, choice.1) }),
  )
}

/// Radio items that share one value, from your model, each a `radio` that
/// takes `icon`, `disabled`, `closes` and `with_label`. Choosing one keeps
/// the menu open.
///
/// ```gleam
/// menu.radio_group(value: model.sort, on_change: UserSorted, items: [
///   menu.radio("date", "Date"),
///   menu.radio("size", "Size") |> menu.disabled,
/// ])
/// ```
pub fn radio_group(
  value value: String,
  on_change on_change: fn(String) -> msg,
  items items: List(Item(msg)),
) -> Item(msg) {
  Radios(value:, on_change:, items:)
}

/// One choice of a `radio_group`.
pub fn radio(value: String, label: String) -> Item(msg) {
  Radio(
    value:,
    label: html.text(label),
    icon: None,
    disabled: False,
    keep_open: True,
  )
}

/// Items that belong together, named by a quiet heading.
pub fn group(label: String, items: List(Item(msg))) -> Item(msg) {
  Group(label:, items:)
}

/// A hairline between items.
pub fn separator() -> Item(msg) {
  Separator
}

/// A submenu: a row that opens it (on hover, a press or the arrow key) and a
/// card of the same glass beside it.
pub fn sub(label: String, items: List(Item(msg))) -> Item(msg) {
  Sub(label: html.text(label), icon: None, items:, disabled: False, place: None)
}

/// Where a submenu stands beside its row: the side (`Right` by default:
/// the far side of the menu, `Left` in a right-to-left page), how it lines up
/// along it, and its distances, in px, from the row (`side_offset`, 14 by
/// default: 8 clear of the menu's edge) and along it (`align_offset`, -6 by
/// default: the first rows level).
pub fn sub_placement(
  item: Item(msg),
  side side: popup.Side,
  align align: popup.Align,
  side_offset side_offset: Int,
  align_offset align_offset: Int,
) -> Item(msg) {
  case item {
    Sub(..) ->
      Sub(
        ..item,
        place: Some(Placement(side:, align:, side_offset:, align_offset:)),
      )
    _ -> item
  }
}

/// An icon before the label of an action, a checkbox, a radio or a
/// submenu's row.
pub fn icon(item: Item(msg), icon: Element(msg)) -> Item(msg) {
  case item {
    Action(..) -> Action(..item, icon: Some(icon))
    Checkbox(..) -> Checkbox(..item, icon: Some(icon))
    Radio(..) -> Radio(..item, icon: Some(icon))
    Sub(..) -> Sub(..item, icon: Some(icon))
    _ -> item
  }
}

/// The label of an action, a checkbox, a radio or a submenu's row as any
/// markup (a word in bold, a badge after it), in place of its text. Typing
/// a letter still finds the row by its text.
pub fn with_label(item: Item(msg), label: Element(msg)) -> Item(msg) {
  case item {
    Action(..) -> Action(..item, label:)
    Checkbox(..) -> Checkbox(..item, label:)
    Radio(..) -> Radio(..item, label:)
    Sub(..) -> Sub(..item, label:)
    _ -> item
  }
}

/// An action's shortcut, at its end, written as you give it: `⌘S`.
pub fn shortcut(item: Item(msg), keys: String) -> Item(msg) {
  case item {
    Action(..) -> Action(..item, shortcut: Some(keys))
    _ -> item
  }
}

/// An action's keys, as `Mod+S` (`Mod`: Command on Apple platforms, Control
/// elsewhere), shown at its end as each platform writes them (`⌘S`,
/// `Ctrl+S`), and given to screen readers (`aria-keyshortcuts`). It shows the
/// keys; pressing them is yours to listen for.
pub fn keys(item: Item(msg), keys: String) -> Item(msg) {
  case item {
    Action(..) -> Action(..item, keys: Some(keys))
    _ -> item
  }
}

/// Paints an action red: it destroys something.
pub fn destructive(item: Item(msg)) -> Item(msg) {
  case item {
    Action(..) -> Action(..item, destructive: True)
    _ -> item
  }
}

/// Keeps an action, a checkbox, a radio or a submenu's row focusable but
/// stops it from running, as the menu pattern asks.
pub fn disabled(item: Item(msg)) -> Item(msg) {
  case item {
    Action(..) -> Action(..item, disabled: True)
    Checkbox(..) -> Checkbox(..item, disabled: True)
    Radio(..) -> Radio(..item, disabled: True)
    Sub(..) -> Sub(..item, disabled: True)
    _ -> item
  }
}

/// Whether choosing an action, a checkbox or a radio closes the menu (an
/// action does, a checkbox and a radio don't).
pub fn closes(item: Item(msg), closes: Bool) -> Item(msg) {
  case item {
    Action(..) -> Action(..item, keep_open: !closes)
    Checkbox(..) -> Checkbox(..item, keep_open: !closes)
    Radio(..) -> Radio(..item, keep_open: !closes)
    _ -> item
  }
}

/// One row of the menu: an action, a checkbox, a radio or the trigger of a
/// submenu.
const row =
  "relative flex h-10 cursor-pointer items-center gap-2.5 rounded-2xl px-3.5 font-medium whitespace-nowrap outline-none select-none data-[disabled]:cursor-not-allowed data-[highlighted]:bg-current/10 [&_svg]:size-4 [&_svg]:shrink-0"

/// The keys at an action's end, as `shortcut` writes them; also on the
/// `ui-menu-shortcut` UI SDK writes for `keys`, which has no class of ours.
const glyph =
  "[&>ui-menu-shortcut]:ml-auto [&>ui-menu-shortcut]:pl-6 [&>ui-menu-shortcut]:text-[13px] [&>ui-menu-shortcut]:font-normal [&>ui-menu-shortcut]:tracking-wide [&>ui-menu-shortcut]:opacity-50"

const red =
  "data-[destructive]:text-red-600 group-data-[glass-tone=dark]/glass:data-[destructive]:text-red-400"

/// The surface's own words: the menu's, and a submenu's.
@internal
pub const surface =
  "min-w-44 rounded-3xl p-1.5 text-[15px] text-neutral-900 outline-none data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900"

/// The items, each in its place in the queue when `queue` (they come in one
/// after another: GlassDropdownMenu's). `solid`: their submenus are opaque
/// cards, as the menu is.
@internal
pub fn render(
  items: List(Item(msg)),
  queue: Bool,
  solid: Bool,
) -> List(Element(msg)) {
  list.index_map(items, fn(item, i) {
    let place = case queue {
      True -> [attribute.style("--glass-i", int.to_string(i))]
      False -> []
    }
    render_one(item, place, queue, solid)
  })
}

fn render_one(
  item: Item(msg),
  place: List(Attribute(msg)),
  queue: Bool,
  solid: Bool,
) -> Element(msg) {
  case item {
    Action(
      value:,
      label:,
      icon:,
      shortcut:,
      keys:,
      destructive:,
      disabled:,
      keep_open:,
    ) ->
      element.element(
        "ui-menu-item",
        list.flatten([
          [
            attribute("value", value),
            attribute.class(row <> " " <> red <> " " <> glyph),
          ],
          // UI SDK writes the keys' glyph itself, in a ui-menu-shortcut of
          // its own (styled by the row's `[&>ui-menu-shortcut]`).
          option.values([option.map(keys, attribute("shortcut", _))]),
          flag("destructive", destructive),
          flag("disabled", disabled),
          case keep_open {
            True -> [attribute("close-on-select", "false")]
            False -> []
          },
          place,
        ]),
        list.flatten([
          option.values([icon]),
          [label],
          case shortcut {
            Some(keys) -> [
              element.element(
                "ui-menu-shortcut",
                [
                  attribute.class(
                    "ml-auto pl-6 text-[13px] font-normal tracking-wide opacity-50",
                  ),
                ],
                [html.text(keys)],
              ),
            ]
            None -> []
          },
        ]),
      )
    Checkbox(value:, label:, icon:, checked:, on_change:, disabled:, keep_open:) ->
      element.element(
        "ui-menu-checkbox-item",
        list.flatten([
          [
            attribute("data-glass-item", ""),
            attribute("value", value),
            attribute.checked(checked),
            attribute("close-on-select", bool_name(!keep_open)),
            attribute.class(row),
            event.on(
              "checkedchange",
              decode.at(["detail", "value"], decode.bool)
                |> decode.map(on_change),
            ),
          ],
          flag("disabled", disabled),
          place,
        ]),
        list.flatten([
          option.values([icon]),
          [
            label,
            indicator([
              mark(
                [svg.path([attribute("d", "M5 12.5l4.5 4.5L19 7.5")])],
                "2.4",
              ),
            ]),
          ],
        ]),
      )
    Radios(value:, on_change:, items:) ->
      element.element(
        "ui-menu-radio-group",
        [
          attribute("value", value),
          attribute.class("flex flex-col"),
          event.on(
            "valuechange",
            decode.at(["detail", "value"], decode.string)
              |> decode.map(on_change),
          ),
          ..place
        ],
        list.map(items, render_one(_, [], False, solid)),
      )
    Radio(value:, label:, icon:, disabled:, keep_open:) ->
      element.element(
        "ui-menu-radio-item",
        list.flatten([
          [
            attribute("data-glass-item", ""),
            attribute("value", value),
            attribute.class(row),
          ],
          case keep_open {
            True -> []
            False -> [attribute("close-on-select", "true")]
          },
          flag("disabled", disabled),
          place,
        ]),
        list.flatten([
          option.values([icon]),
          [
            label,
            indicator([
              html.span(
                [
                  attribute.aria_hidden(True),
                  attribute.class("block size-2 rounded-full bg-current"),
                ],
                [],
              ),
            ]),
          ],
        ]),
      )
    Group(label:, items:) ->
      element.element(
        "ui-menu-group",
        [attribute.class("flex flex-col"), ..place],
        [
          element.element(
            "ui-menu-group-label",
            [
              attribute.class(
                "px-3.5 pt-2 pb-1 text-xs font-medium opacity-55 select-none",
              ),
            ],
            [html.text(label)],
          ),
          ..list.map(items, render_one(_, [], False, solid))
        ],
      )
    Separator ->
      element.element(
        "ui-menu-separator",
        list.flatten([
          [attribute.class("mx-3.5 my-1 h-px shrink-0 bg-current/15")],
          case queue {
            True -> [attribute("data-glass-item", "")]
            False -> []
          },
          place,
        ]),
        [],
      )
    Sub(label:, icon:, items:, disabled:, place: placement) ->
      element.element("ui-menu-sub", place, [
        element.element(
          "ui-menu-sub-trigger",
          [
            attribute("data-glass-item", ""),
            attribute.class(row <> " data-[open]:bg-current/10"),
            ..flag("disabled", disabled)
          ],
          list.flatten([
            option.values([icon]),
            [
              label,
              mark([svg.path([attribute("d", "M9 6l6 6-6 6")])], "2")
                |> wrap("ml-auto opacity-50 rtl:-scale-x-100"),
            ],
          ]),
        ),
        // The glass of the menu it lies beside, not a card's own. (Never a
        // scroll box: the glass is drawn a little past the card's own box.)
        popup.surface_card()
          |> card.solid(solid)
          |> card.class(
            surface
            <> " overflow-visible! origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-[ending-style]:duration-100 data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 data-[starting-style]:scale-[0.97] data-[starting-style]:opacity-0 motion-reduce:scale-100! data-[glass-tone=dark]:[&_[data-destructive]]:text-red-400",
          )
          |> card.view_as(
            fn(attributes, children) {
              element.element("ui-menu-sub-content", attributes, children)
            },
            [
              attribute("data-glass-skip", ""),
              ..case placement {
                Some(Placement(side:, align:, side_offset:, align_offset:)) -> [
                  attribute("side", popup.side_name(side)),
                  attribute("align", popup.align_name(align)),
                  attribute("side-offset", int.to_string(side_offset)),
                  attribute("align-offset", int.to_string(align_offset)),
                ]
                // Measured from the row, which lies 6px inside its menu: 8px
                // clear of the menu's edge, the first rows level.
                None -> [
                  attribute("side-offset", "14"),
                  attribute("align-offset", "-6"),
                ]
              }
            ],
            [
              html.div(
                [attribute.class("flex flex-col")],
                render(items, False, solid),
              ),
            ],
          ),
      ])
  }
}

fn indicator(children: List(Element(msg))) -> Element(msg) {
  element.element(
    "ui-menu-item-indicator",
    [attribute.class("ml-auto pl-4")],
    children,
  )
}

fn mark(paths: List(Element(msg)), width: String) -> Element(msg) {
  svg.svg(
    [
      attribute.aria_hidden(True),
      attribute("viewBox", "0 0 24 24"),
      attribute("fill", "none"),
      attribute("stroke", "currentColor"),
      attribute("stroke-width", width),
      attribute("stroke-linecap", "round"),
      attribute("stroke-linejoin", "round"),
    ],
    paths,
  )
}

fn wrap(svg: Element(msg), class: String) -> Element(msg) {
  html.span([attribute.class("inline-flex " <> class)], [svg])
}

fn flag(name: String, on: Bool) -> List(Attribute(msg)) {
  case on {
    True -> [attribute(name, "")]
    False -> []
  }
}

fn bool_name(on: Bool) -> String {
  case on {
    True -> "true"
    False -> "false"
  }
}

// MENU ------------------------------------------------------------------------

pub opaque type Menu(msg) {
  Menu(
    label: List(Element(msg)),
    aria_label: Option(String),
    tempo: Option(glass.Tempo),
    side: popup.Side,
    align: popup.Align,
    side_offset: Int,
    trigger_class: String,
    attributes: List(Attribute(msg)),
    class: String,
    on_action: Option(fn(String) -> msg),
    open: Option(Bool),
    on_open_change: Option(fn(Bool) -> msg),
    solid: Bool,
  )
}

/// A menu whose button shows `label` (text, an icon, both). It lies below
/// the button, lined up with its start.
pub fn new(label: List(Element(msg))) -> Menu(msg) {
  Menu(
    label:,
    aria_label: None,
    tempo: None,
    side: popup.Bottom,
    align: popup.Start,
    side_offset: 8,
    trigger_class: "",
    attributes: [],
    class: "",
    on_action: None,
    open: None,
    on_open_change: None,
    solid: False,
  )
}

/// The button's name, for a button that is an icon.
pub fn aria_label(menu: Menu(msg), label: String) -> Menu(msg) {
  Menu(..menu, aria_label: Some(label))
}

/// `Quick`: it opens in 250 ms and shuts in 200, the same motion played
/// faster. Left out: the page's tempo.
pub fn tempo(menu: Menu(msg), tempo: glass.Tempo) -> Menu(msg) {
  Menu(..menu, tempo: Some(tempo))
}

/// Which side of the button the menu lies on (default `Bottom`). It flips
/// when there is no room; the glass finds its own way there.
pub fn side(menu: Menu(msg), side: popup.Side) -> Menu(msg) {
  Menu(..menu, side:)
}

/// How the menu lines up with the button (default `Start`).
pub fn align(menu: Menu(msg), align: popup.Align) -> Menu(msg) {
  Menu(..menu, align:)
}

/// The gap between the button and the menu, in px (default 8).
pub fn side_offset(menu: Menu(msg), px: Int) -> Menu(msg) {
  Menu(..menu, side_offset: px)
}

/// Classes for the button: round it for a single icon (`"w-12 px-0"`, with
/// an `aria_label`).
pub fn trigger_class(menu: Menu(msg), class: String) -> Menu(msg) {
  Menu(..menu, trigger_class: glass.add_class(menu.trigger_class, class))
}

/// Classes for the menu's surface.
/// Each call adds to the classes already given.
pub fn class(menu: Menu(msg), class: String) -> Menu(msg) {
  Menu(..menu, class: glass.add_class(menu.class, class))
}

/// Adds attributes to the trigger button in `view`. In `view_on`, put them on
/// your own control.
pub fn attributes(
  menu: Menu(msg),
  attributes: List(Attribute(msg)),
) -> Menu(msg) {
  Menu(..menu, attributes: list.append(menu.attributes, attributes))
}

/// The message sent with an action's `value` when it is chosen (in a
/// submenu too).
pub fn on_action(menu: Menu(msg), on_action: fn(String) -> msg) -> Menu(msg) {
  Menu(..menu, on_action: Some(on_action))
}

/// Whether it is open, from your model: keep it in step with
/// `on_open_change`.
pub fn open(menu: Menu(msg), open: Bool) -> Menu(msg) {
  Menu(..menu, open: Some(open))
}

/// The message sent when it opens or closes.
pub fn on_open_change(
  menu: Menu(msg),
  on_open_change: fn(Bool) -> msg,
) -> Menu(msg) {
  Menu(..menu, on_open_change: Some(on_open_change))
}

/// `True`: no glass, for a visitor who asks for less transparency. The menu
/// and every submenu are opaque panels in the page's colours that bend and
/// frost nothing behind them, and fade in and out; the button keeps its CSS
/// look. The keys, the roles and how it closes stay the same, and it can
/// change while the menu is open without losing the highlighted item or the
/// focus. Default `False`.
pub fn solid(menu: Menu(msg), solid: Bool) -> Menu(msg) {
  Menu(..menu, solid:)
}

/// The classes of a glass button that opens a popup (Select's button).
@internal
pub const trigger =
  "inline-flex h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-black/10 bg-white/60 px-5 text-[15px] font-medium whitespace-nowrap text-neutral-900 outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900 [&_svg]:size-4 [&_svg]:shrink-0"

/// The menu and its button.
pub fn view(menu: Menu(msg), items: List(Item(msg))) -> Element(msg) {
  let button =
    element.element("ui-menu-trigger", [], [
      html.button(
        [
          attribute.type_("button"),
          glass.host(),
          attribute.class(trigger <> " " <> menu.trigger_class),
          ..list.append(
            option.values([
              option.map(menu.aria_label, attribute.aria_label),
            ]),
            menu.attributes,
          )
        ],
        [
          popup.anchor(),
          // One element: the label softens and goes as the glass leaves it,
          // and is back as the glass lands.
          html.span(
            [attribute.class("inline-flex items-center gap-[inherit]")],
            menu.label,
          ),
        ],
      ),
    ])
  view_on(menu, button, items)
}

/// The menu out of a control of your own: a `button_group` made the popup's
/// anchor, with a `menu_trigger` item. The whole group's glass grows into the
/// menu.
pub fn view_on(
  menu: Menu(msg),
  control: Element(msg),
  items: List(Item(msg)),
) -> Element(msg) {
  let glass_popup = case menu.tempo {
    Some(tempo) -> popup.new(popup.Grow) |> popup.tempo(tempo)
    None -> popup.new(popup.Grow)
  }
  let glass_popup = popup.solid(glass_popup, menu.solid)
  element.element(
    ui_tag(),
    list.flatten([
      popup.root(glass_popup),
      root_state(menu.open, menu.on_open_change, menu.on_action),
    ]),
    [
      control,
      element.element(
        "ui-menu-content",
        list.flatten([
          popup.content(),
          [
            attribute("side", popup.side_name(menu.side)),
            attribute("align", popup.align_name(menu.align)),
            attribute("side-offset", int.to_string(menu.side_offset)),
            attribute.class("group/glass " <> surface <> " " <> menu.class),
          ],
        ]),
        list.append(popup.surface(), [
          // (A submenu inside is a surface of its own, not this menu's.)
          html.div(
            [attribute("data-glass-list", ""), attribute.class("flex flex-col")],
            render(items, False, menu.solid),
          ),
        ]),
      ),
    ],
  )
}

/// A menu root's `open`, `openchange` and `action`.
@internal
pub fn root_state(
  open: Option(Bool),
  on_open_change: Option(fn(Bool) -> msg),
  on_action: Option(fn(String) -> msg),
) -> List(Attribute(msg)) {
  list.flatten([
    case open {
      Some(open) -> [attribute("open", bool_name(open))]
      None -> []
    },
    case on_open_change {
      Some(on_open_change) -> [
        control.change(
          "openchange",
          decode.at(["detail", "value"], decode.bool)
            |> decode.map(on_open_change),
          controlled: option.is_some(open),
        ),
      ]
      None -> []
    },
    case on_action {
      Some(on_action) -> [
        event.on(
          "action",
          decode.at(["detail", "value"], decode.string) |> decode.map(on_action),
        ),
      ]
      None -> []
    },
  ])
}

@external(javascript, "./ui/menu.mjs", "tag")
fn ui_tag() -> String
