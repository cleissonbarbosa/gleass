//// Tabs that name and show panels: a strip of tabs, the selected one under the
//// glass lens of `gleass/tabs`, and the panel each tab shows.
////
//// ```gleam
//// tab_panels.new("Book", [
////   tab_panels.tab("overview", "Overview", [html.p([], [html.text("…")])]),
////   tab_panels.tab("notes", "Notes", [notes(model)]),
//// ])
//// |> tab_panels.value(model.section)
//// |> tab_panels.on_change(UserPickedSection)
//// |> tab_panels.view
//// ```
////
//// Behaviour comes from UI SDK's tabs, after the WAI-ARIA tabs pattern: the
//// strip is a `tablist` named by `aria_label`, each tab a `tab` that controls
//// its panel, and each panel a `tabpanel` named by its tab. Tab enters the
//// strip at the selected tab and goes on into its panel. The arrow keys move
//// between the tabs (up and down when stacked), Home and End to the first and
//// last, and choose the tab they land on; with `activation(Manual)` Enter or
//// Space chooses it.
////
//// Use it to show one of several sections of a page; to choose one value of
//// a few (a range, a view), `gleass/tabs` is the segmented control. Every
//// panel stays in the page while it is hidden, so what was typed in one is
//// still there on the way back. The lens is GlassLens, as in `gleass/tabs`:
//// it slides to the chosen tab, and a press held on a tab opens it there.
//// Without WebGL2 or with reduced motion the highlight simply jumps.

import gleam/dynamic/decode
import gleam/list
import gleam/option.{type Option, None, Some}
import gleam/string
import gleass/glass
import gleass/internal/control
import gleass/lens
import lustre/attribute.{type Attribute, attribute}
import lustre/element.{type Element}
import lustre/element/html
import lustre/element/keyed

pub type Orientation {
  /// Tabs side by side, over their panels (default).
  Horizontal
  /// Tabs stacked, beside their panels.
  Vertical
}

/// What the arrow keys do.
pub type Activation {
  /// They choose the tab they land on (default).
  Automatic
  /// They only move the focus; Enter or Space chooses. For panels that take
  /// time to show (they fetch what they show).
  Manual
}

pub type Size {
  Sm
  Md
  Lg
}

/// One tab and its panel.
pub opaque type Tab(msg) {
  Tab(
    value: String,
    label: Option(Element(msg)),
    icon: Option(Element(msg)),
    aria_label: Option(String),
    disabled: Bool,
    panel: List(Element(msg)),
  )
}

/// A tab with a text label, and what its panel shows.
pub fn tab(
  value: String,
  label: String,
  panel: List(Element(msg)),
) -> Tab(msg) {
  Tab(
    value:,
    label: Some(html.text(label)),
    icon: None,
    aria_label: None,
    disabled: False,
    panel:,
  )
}

/// A tab with a label of any content, and what its panel shows.
pub fn tab_element(
  value: String,
  label: Element(msg),
  panel: List(Element(msg)),
) -> Tab(msg) {
  Tab(
    value:,
    label: Some(label),
    icon: None,
    aria_label: None,
    disabled: False,
    panel:,
  )
}

/// A tab that is only an icon, named by `aria_label`, and what its panel
/// shows.
pub fn icon_tab(
  value: String,
  icon: Element(msg),
  aria_label: String,
  panel: List(Element(msg)),
) -> Tab(msg) {
  Tab(
    value:,
    label: None,
    icon: Some(icon),
    aria_label: Some(aria_label),
    disabled: False,
    panel:,
  )
}

/// An icon before the tab's label.
pub fn with_icon(tab: Tab(msg), icon: Element(msg)) -> Tab(msg) {
  Tab(..tab, icon: Some(icon))
}

/// What screen readers call the tab, and its panel, in place of its label.
pub fn with_aria_label(tab: Tab(msg), aria_label: String) -> Tab(msg) {
  Tab(..tab, aria_label: Some(aria_label))
}

/// A tab that can't be chosen. The arrow keys still reach it, so it can be
/// found.
pub fn disabled(tab: Tab(msg)) -> Tab(msg) {
  Tab(..tab, disabled: True)
}

pub opaque type TabPanels(msg) {
  TabPanels(
    aria_label: String,
    tabs: List(Tab(msg)),
    value: Option(String),
    on_change: Option(fn(String) -> msg),
    orientation: Orientation,
    activation: Activation,
    size: Size,
    solid: Bool,
    highlight: String,
    attributes: List(Attribute(msg)),
    class: String,
    list_class: String,
    panel_class: String,
  )
}

/// Tabs named by `aria_label`, the first one that can be chosen selected
/// until you say otherwise.
/// When tab values repeat, only the first tab for each value is shown.
pub fn new(aria_label: String, tabs: List(Tab(msg))) -> TabPanels(msg) {
  TabPanels(
    aria_label:,
    tabs: lens.unique(tabs, by: fn(tab) { tab.value }),
    value: None,
    on_change: None,
    orientation: Horizontal,
    activation: Automatic,
    size: Md,
    solid: False,
    highlight: "bg-white dark:bg-neutral-700",
    attributes: [],
    class: "",
    list_class: "",
    panel_class: "",
  )
}

/// The selected tab's value, kept in step with `on_change`. When the value
/// is missing, disabled or omitted, the first enabled tab shows its panel.
/// If all tabs are disabled, none is selected.
pub fn value(panels: TabPanels(msg), value: String) -> TabPanels(msg) {
  TabPanels(..panels, value: Some(value))
}

/// The message sent with the value of the tab the visitor chose (a press, the
/// arrow keys, a drag of the lens). The selection follows `value`, so set it
/// from your model.
pub fn on_change(
  panels: TabPanels(msg),
  on_change: fn(String) -> msg,
) -> TabPanels(msg) {
  TabPanels(..panels, on_change: Some(on_change))
}

/// Tabs over their panels (default), or stacked beside them.
pub fn orientation(
  panels: TabPanels(msg),
  orientation: Orientation,
) -> TabPanels(msg) {
  TabPanels(..panels, orientation:)
}

/// Whether the arrow keys choose the tab they land on (default) or only
/// move the focus.
pub fn activation(
  panels: TabPanels(msg),
  activation: Activation,
) -> TabPanels(msg) {
  TabPanels(..panels, activation:)
}

pub fn size(panels: TabPanels(msg), size: Size) -> TabPanels(msg) {
  TabPanels(..panels, size:)
}

/// Make the strip opaque and turn off the sliding lens. The selected tab
/// keeps its `highlight`. The panels and focus stay in place when you
/// change this.
pub fn solid(panels: TabPanels(msg), solid: Bool) -> TabPanels(msg) {
  TabPanels(..panels, solid:)
}

/// Classes of the selected (resting) pill; its background colour is the
/// lens's colour and its corners the lens's corners. Default
/// `bg-white dark:bg-neutral-700`.
pub fn highlight(panels: TabPanels(msg), class: String) -> TabPanels(msg) {
  TabPanels(..panels, highlight: class)
}

/// Classes of your own on the whole: its width, the gap between the strip and
/// the panels (`gap-4` by default).
/// Each call adds to the classes already given.
pub fn class(panels: TabPanels(msg), class: String) -> TabPanels(msg) {
  TabPanels(..panels, class: string.trim(panels.class <> " " <> class))
}

/// Adds attributes to the `ui-tabs-list` (the tab list).
pub fn attributes(
  panels: TabPanels(msg),
  attributes: List(Attribute(msg)),
) -> TabPanels(msg) {
  TabPanels(..panels, attributes: list.append(panels.attributes, attributes))
}

/// Classes of your own on the strip of tabs. Only these are read for its
/// corners.
pub fn list_class(panels: TabPanels(msg), class: String) -> TabPanels(msg) {
  TabPanels(
    ..panels,
    list_class: string.trim(panels.list_class <> " " <> class),
  )
}

/// Classes of your own on every panel: its padding, its type.
pub fn panel_class(panels: TabPanels(msg), class: String) -> TabPanels(msg) {
  TabPanels(
    ..panels,
    panel_class: string.trim(panels.panel_class <> " " <> class),
  )
}

/// The strip of tabs, and the panels under it (beside it, stacked).
pub fn view(panels: TabPanels(msg)) -> Element(msg) {
  let vertical = panels.orientation == Vertical
  let orientation = case vertical {
    True -> "vertical"
    False -> "horizontal"
  }
  // UI SDK rejects a change to a disabled tab. Give it and the lens the
  // same enabled fallback when the model still names an unavailable tab.
  let enabled = list.filter(panels.tabs, fn(tab) { !tab.disabled })
  let selected = case
    list.find(enabled, fn(tab) { Some(tab.value) == panels.value }),
    enabled
  {
    Ok(tab), _ -> tab.value
    Error(_), [first, ..] -> first.value
    Error(_), [] -> ""
  }
  let change = case panels.on_change {
    Some(on_change) -> [
      control.change(
        "valuechange",
        decode.at(["detail", "value"], decode.string) |> decode.map(on_change),
        controlled: option.is_some(panels.value),
      ),
    ]
    None -> []
  }
  let layout = case vertical {
    True -> "flex items-start gap-4"
    False -> "flex flex-col items-start gap-4"
  }
  element.element(
    ui_tag(),
    list.flatten([
      [
        case enabled {
          [] -> attribute.none()
          _ -> attribute("value", selected)
        },
        attribute("orientation", orientation),
        attribute.class(string.trim(layout <> " " <> panels.class)),
      ],
      case panels.activation {
        Manual -> [attribute("activation", "manual")]
        Automatic -> []
      },
      change,
    ]),
    [
      strip(panels, selected),
      // The panels share one cell: the one that leaves fades out over the one
      // that comes in.
      keyed.div(
        [attribute.class("grid min-w-0 flex-1 self-stretch")],
        list.map(panels.tabs, fn(tab) {
          #("panel:" <> tab.value, panel(panels, tab))
        }),
      ),
    ],
  )
}

fn strip(panels: TabPanels(msg), selected: String) -> Element(msg) {
  let vertical = panels.orientation == Vertical
  let corners = case glass.has_corners(panels.list_class), vertical {
    True, _ -> ""
    False, True -> stacked(panels.size)
    False, False -> "rounded-full"
  }
  let layout = case vertical {
    True -> "flex-col items-stretch"
    False -> "items-center"
  }
  keyed.element(
    "ui-tabs-list",
    [
      attribute.aria_label(panels.aria_label),
      glass.host(),
      attribute.class(
        [
          "relative isolate inline-flex max-w-full shrink-0",
          layout,
          "gap-1",
          corners,
          lens.strip_face(panels.solid),
          panels.list_class,
        ]
        |> list.filter(fn(part) { part != "" })
        |> string.join(" "),
      ),
      ..panels.attributes
    ],
    [
      // The lens: the strip's first child, as GlassLens is the control's.
      #(
        "lens",
        lens.new()
          |> lens.disabled(panels.solid)
          |> lens.value(Some(selected))
          |> lens.orientation(case vertical {
            True -> lens.Vertical
            False -> lens.Horizontal
          })
          |> lens.view,
      ),
      ..list.map(panels.tabs, fn(tab) {
        #(
          "tab:" <> tab.value,
          item(panels, tab, tab.value == selected && !tab.disabled),
        )
      })
    ],
  )
}

fn item(panels: TabPanels(msg), tab: Tab(msg), selected: Bool) -> Element(msg) {
  let colour = case selected {
    True ->
      "text-neutral-900 dark:text-white [[data-glass-traveling]_&]:text-neutral-500 dark:[[data-glass-traveling]_&]:text-neutral-400"
    False ->
      "text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white"
  }
  // UI SDK puts the tab's role, state and keys on the button inside it.
  element.element(
    "ui-tabs-tab",
    list.flatten([
      [attribute("value", tab.value)],
      case tab.disabled {
        True -> [attribute("disabled", "")]
        False -> []
      },
    ]),
    [
      keyed.element(
        "button",
        option.values([
          Some(attribute.type_("button")),
          option.map(tab.aria_label, attribute.aria_label),
          Some(attribute.class(
            "relative inline-flex cursor-pointer items-center justify-center rounded-full font-semibold whitespace-nowrap transition-colors duration-200 outline-none [[data-glass-moving]_&]:transition-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 [&_svg]:shrink-0 "
            <> sizes(panels.size)
            <> " "
            <> colour,
          )),
        ]),
        option.values([
          case selected {
            True ->
              Some(#(
                "highlight",
                html.span(
                  [
                    attribute.aria_hidden(True),
                    attribute("data-glass-highlight", ""),
                    attribute.class(
                      "absolute inset-0 rounded-full [[data-glass-moving]_&]:opacity-0 "
                      <> panels.highlight,
                    ),
                  ],
                  [],
                ),
              ))
            False -> None
          },
          option.map(tab.icon, fn(icon) {
            #(
              "icon",
              html.span([attribute.class("relative z-20 flex")], [icon]),
            )
          }),
          option.map(tab.label, fn(label) {
            #("label", html.span([attribute.class("relative z-20")], [label]))
          }),
        ]),
      ),
    ],
  )
}

fn panel(panels: TabPanels(msg), tab: Tab(msg)) -> Element(msg) {
  element.element(
    "ui-tabs-panel",
    [
      attribute("value", tab.value),
      // Hidden panels keep their role, and the tab that controls them.
      attribute("keep-mounted", ""),
      attribute.class(
        [
          "min-w-0 rounded-2xl outline-none [grid-area:1/1] transition-opacity duration-200 ease-out focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 motion-reduce:transition-none",
          panels.panel_class,
        ]
        |> list.filter(fn(part) { part != "" })
        |> string.join(" "),
      ),
    ],
    tab.panel,
  )
}

// The tabs' own sizes, as gleass/tabs's options.
fn sizes(size: Size) -> String {
  case size {
    Sm -> "h-7 px-3 text-xs gap-1.5 [&_svg]:size-3.5"
    Md -> "h-8 px-3.5 text-[13px] gap-1.5 [&_svg]:size-4"
    Lg -> "h-10 px-4 text-sm gap-2 [&_svg]:size-4"
  }
}

// Outer corners concentric with the pill tabs (tab half-height + p-1).
fn stacked(size: Size) -> String {
  case size {
    Sm -> "rounded-[18px]"
    Md -> "rounded-[20px]"
    Lg -> "rounded-[24px]"
  }
}

@external(javascript, "./ui/tabs.mjs", "tag")
fn ui_tag() -> String
