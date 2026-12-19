//// A menu of actions that is one body of liquid glass with the control that
//// opens it (GlassDropdownMenu): the list swells out of the control, holds on
//// by a neck that thins and snaps, and closes by the same motion played
//// backwards. Its items are `gleass/menu`'s, and they arrive one after
//// another.
////
//// ```gleam
//// dropdown_menu.new("Options")
//// |> dropdown_menu.on_action(UserChose)
//// |> dropdown_menu.view([
////   menu.item("rename", "Rename"),
////   menu.separator(),
////   menu.item("delete", "Delete") |> menu.destructive,
//// ])
//// ```
////
//// With `over`, the control itself unfolds into the menu (Popover's
//// opening) and its label comes back letter by letter. Out of a button group:
//// `view_on` with the group as the control (`button_group.popup_anchor`, and a
//// `button_group.menu_trigger` item): the list swells out of the whole group
//// and takes its colour. UI SDK owns the behaviour (keyboard, typeahead,
//// focus, the top layer, positioning, ARIA). Without WebGL2 it is a plain
//// frosted list.

import gleam/int
import gleam/list
import gleam/option.{type Option, None, Some}
import gleass/glass
import gleass/menu.{type Item}
import gleass/popup
import lustre/attribute.{type Attribute, attribute}
import lustre/element.{type Element}
import lustre/element/html

pub opaque type DropdownMenu(msg) {
  DropdownMenu(
    label: String,
    icon: Option(Element(msg)),
    over: Option(popup.Over),
    from: popup.From,
    tempo: Option(glass.Tempo),
    side: popup.Side,
    align: popup.Align,
    side_offset: Option(Int),
    aria_label: Option(String),
    trigger_class: String,
    attributes: List(Attribute(msg)),
    class: String,
    on_action: Option(fn(String) -> msg),
    open: Option(Bool),
    on_open_change: Option(fn(Bool) -> msg),
    solid: Bool,
  )
}

/// A dropdown menu whose button says `label`; the list swells out of it on a
/// neck, centred under it.
pub fn new(label: String) -> DropdownMenu(msg) {
  DropdownMenu(
    label:,
    icon: None,
    over: None,
    from: popup.FromTop,
    tempo: None,
    side: popup.Bottom,
    align: popup.Center,
    side_offset: None,
    aria_label: None,
    trigger_class: "",
    attributes: [],
    class: "",
    on_action: None,
    open: None,
    on_open_change: None,
    solid: False,
  )
}

/// The side of the button the list swells out on: `Bottom` (default) or
/// `Top`, for a button near the bottom of the screen. (With `over` the list
/// lies over the button and `from` says which way it comes.)
pub fn side(menu: DropdownMenu(msg), side: popup.Side) -> DropdownMenu(msg) {
  DropdownMenu(..menu, side:)
}

/// The button's name for screen readers, when it shows only an icon (give
/// `new` an empty label).
pub fn aria_label(menu: DropdownMenu(msg), label: String) -> DropdownMenu(msg) {
  DropdownMenu(..menu, aria_label: Some(label))
}

/// An icon before the button's label.
pub fn icon(menu: DropdownMenu(msg), icon: Element(msg)) -> DropdownMenu(msg) {
  DropdownMenu(..menu, icon: Some(icon))
}

/// The control itself unfolds into the menu (Popover's opening).
/// `OverCenter`: the menu lies around it. `OverEdge`: from the control's own
/// edge, growing away from it.
pub fn over(menu: DropdownMenu(msg), over: popup.Over) -> DropdownMenu(msg) {
  DropdownMenu(..menu, over: Some(over))
}

/// With `over`: which way the menu comes into place (default `FromTop`: the
/// control is thrown down and the menu comes down from above).
pub fn from(menu: DropdownMenu(msg), from: popup.From) -> DropdownMenu(msg) {
  DropdownMenu(..menu, from:)
}

/// `Quick`: it opens in 250 ms and shuts in 200, the same motion played
/// faster. Left out: the page's tempo.
pub fn tempo(menu: DropdownMenu(msg), tempo: glass.Tempo) -> DropdownMenu(msg) {
  DropdownMenu(..menu, tempo: Some(tempo))
}

/// How the list lines up with its control (default `Center`).
pub fn align(menu: DropdownMenu(msg), align: popup.Align) -> DropdownMenu(msg) {
  DropdownMenu(..menu, align:)
}

/// The gap between the control and the list, in px, placing it yourself
/// (default 12, or over the control with `over`).
pub fn side_offset(menu: DropdownMenu(msg), px: Int) -> DropdownMenu(msg) {
  DropdownMenu(..menu, side_offset: Some(px))
}

/// Classes for the button.
pub fn trigger_class(
  menu: DropdownMenu(msg),
  class: String,
) -> DropdownMenu(msg) {
  DropdownMenu(
    ..menu,
    trigger_class: glass.add_class(menu.trigger_class, class),
  )
}

/// Classes for the list's surface.
/// Each call adds to the classes already given.
pub fn class(menu: DropdownMenu(msg), class: String) -> DropdownMenu(msg) {
  DropdownMenu(..menu, class: glass.add_class(menu.class, class))
}

/// Adds attributes to the trigger button in `view`. In `view_on`, put them on
/// your own control.
pub fn attributes(
  menu: DropdownMenu(msg),
  attributes: List(Attribute(msg)),
) -> DropdownMenu(msg) {
  DropdownMenu(..menu, attributes: list.append(menu.attributes, attributes))
}

/// The message sent with an action's `value` when it is chosen.
pub fn on_action(
  menu: DropdownMenu(msg),
  on_action: fn(String) -> msg,
) -> DropdownMenu(msg) {
  DropdownMenu(..menu, on_action: Some(on_action))
}

/// Whether it is open, from your model: keep it in step with
/// `on_open_change`.
pub fn open(menu: DropdownMenu(msg), open: Bool) -> DropdownMenu(msg) {
  DropdownMenu(..menu, open: Some(open))
}

/// The message sent when it opens or closes.
pub fn on_open_change(
  menu: DropdownMenu(msg),
  on_open_change: fn(Bool) -> msg,
) -> DropdownMenu(msg) {
  DropdownMenu(..menu, on_open_change: Some(on_open_change))
}

/// `True`: no glass, for a visitor who asks for less transparency. The list
/// is an opaque panel in the page's colours that bends and frosts nothing
/// behind it, and fades in and out; the button keeps its CSS look. The keys,
/// the roles and how it closes stay the same, and it can change while the
/// list is open without losing the highlighted item or the focus. Default
/// `False`.
pub fn solid(menu: DropdownMenu(msg), solid: Bool) -> DropdownMenu(msg) {
  DropdownMenu(..menu, solid:)
}

const trigger =
  "inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-black/10 bg-white/60 px-5 text-sm font-semibold whitespace-nowrap text-neutral-900 outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900 [&_svg]:size-4 [&_svg]:shrink-0"

/// The menu and its glass button.
pub fn view(
  dropdown: DropdownMenu(msg),
  items: List(Item(msg)),
) -> Element(msg) {
  let label = case dropdown.over {
    // With `over` the label leaves, and its text comes back letter by letter.
    Some(_) -> popup.text(dropdown.label)
    None -> html.text(dropdown.label)
  }
  let button =
    element.element("ui-menu-trigger", [], [
      html.button(
        [
          attribute.type_("button"),
          glass.host(),
          attribute.class(trigger <> " " <> dropdown.trigger_class),
          ..list.append(
            option.values([
              option.map(dropdown.aria_label, attribute.aria_label),
            ]),
            dropdown.attributes,
          )
        ],
        [
          popup.anchor(),
          // One element, so the label sways with the glass when the neck
          // pulls and snaps.
          html.span(
            [attribute.class("inline-flex items-center gap-[inherit]")],
            list.append(option.values([dropdown.icon]), [label]),
          ),
        ],
      ),
    ])
  view_on(dropdown, button, items)
}

/// The menu out of a control of your own: a `button_group` made the popup's
/// anchor, with a `menu_trigger` item. The list swells out of the whole group.
pub fn view_on(
  dropdown: DropdownMenu(msg),
  control: Element(msg),
  items: List(Item(msg)),
) -> Element(msg) {
  let opening = case dropdown.over {
    Some(_) -> popup.Morph
    None -> popup.Stretch
  }
  let glass_popup =
    popup.new(opening)
    |> popup.from(dropdown.from)
    |> popup.solid(dropdown.solid)
  let glass_popup = case dropdown.tempo {
    Some(tempo) -> popup.tempo(glass_popup, tempo)
    None -> glass_popup
  }
  let offset = case dropdown.side_offset, dropdown.over {
    Some(px), _ -> px
    None, Some(_) -> 0
    None, None -> 12
  }
  let over = case dropdown.side_offset, dropdown.over {
    None, Some(over) -> popup.over_class(over)
    _, _ -> ""
  }
  element.element(
    ui_tag(),
    list.flatten([
      popup.root(glass_popup),
      menu.root_state(
        dropdown.open,
        dropdown.on_open_change,
        dropdown.on_action,
      ),
    ]),
    [
      control,
      element.element(
        "ui-menu-content",
        list.flatten([
          popup.content(),
          [
            attribute("side-offset", int.to_string(offset)),
            attribute("align", popup.align_name(dropdown.align)),
            attribute.class(
              "group/glass min-w-44 rounded-3xl p-1.5 text-[15px] text-neutral-900 outline-none data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900 "
              <> over
              <> " "
              <> dropdown.class,
            ),
          ],
          case dropdown.over, dropdown.side {
            Some(popup.OverCenter), _ -> [attribute("side", "bottom")]
            _, popup.Bottom -> []
            _, side -> [attribute("side", popup.side_name(side))]
          },
        ]),
        list.append(popup.surface(), [
          html.div(
            [attribute("data-glass-list", ""), attribute.class("flex flex-col")],
            // Each item's place in the queue.
            menu.render(items, True, dropdown.solid),
          ),
        ]),
      ),
    ],
  )
}

@external(javascript, "./ui/menu.mjs", "tag")
fn ui_tag() -> String
