//// A segmented control whose selection slides as a liquid glass lens
//// (GlassTabs).
////
//// ```gleam
//// tabs.new("Range", [tabs.tab("day", "Day"), tabs.tab("week", "Week"), tabs.tab("month", "Month")])
//// |> tabs.value(Some(model.range))
//// |> tabs.on_change(UserPickedRange)
//// |> tabs.view
//// ```
////
//// Behaviour comes from UI SDK's segmented control: a radiogroup with one tab
//// stop, arrow keys that move the selection, and the value submitted with a
//// form under `name`. Colours come from the classes below: change
//// `highlight` to recolour the lens.
////
//// The lens is its own glass (GlassLens): when the selection changes it
//// leaves the old highlight, swells into clear glass that bends and magnifies
//// the options it passes, then settles into the flat highlight again. Press
//// and hold to open it where the press lands; drag it and let go to choose.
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
  Horizontal
  Vertical
}

pub type Size {
  Sm
  Md
  Lg
}

/// One option: its value, and a label, an icon or both.
pub opaque type Tab(msg) {
  Tab(
    value: String,
    label: Option(Element(msg)),
    icon: Option(Element(msg)),
    aria_label: Option(String),
  )
}

/// An option with a text label.
pub fn tab(value: String, label: String) -> Tab(msg) {
  Tab(value:, label: Some(html.text(label)), icon: None, aria_label: None)
}

/// An option with a label of any content.
pub fn tab_element(value: String, label: Element(msg)) -> Tab(msg) {
  Tab(value:, label: Some(label), icon: None, aria_label: None)
}

/// An option that is only an icon: `aria_label` names it.
pub fn icon_tab(
  value: String,
  icon: Element(msg),
  aria_label: String,
) -> Tab(msg) {
  Tab(value:, label: None, icon: Some(icon), aria_label: Some(aria_label))
}

/// An icon before the option's label.
pub fn with_icon(tab: Tab(msg), icon: Element(msg)) -> Tab(msg) {
  Tab(..tab, icon: Some(icon))
}

/// What screen readers call the option, in place of its label.
pub fn with_aria_label(tab: Tab(msg), aria_label: String) -> Tab(msg) {
  Tab(..tab, aria_label: Some(aria_label))
}

pub opaque type Tabs(msg) {
  Tabs(
    aria_label: String,
    tabs: List(Tab(msg)),
    value: Option(String),
    on_change: Option(fn(String) -> msg),
    orientation: Orientation,
    name: Option(String),
    size: Size,
    solid: Bool,
    highlight: String,
    attributes: List(Attribute(msg)),
    class: String,
  )
}

/// Options named by `aria_label`, nothing selected yet.
/// When tab values repeat, only the first tab for each value is shown.
pub fn new(aria_label: String, tabs: List(Tab(msg))) -> Tabs(msg) {
  Tabs(
    aria_label:,
    tabs: lens.unique(tabs, by: fn(tab) { tab.value }),
    value: None,
    on_change: None,
    orientation: Horizontal,
    name: None,
    size: Md,
    solid: False,
    highlight: "bg-white dark:bg-neutral-700",
    attributes: [],
    class: "",
  )
}

/// The selected value (any change slides the lens). `None` selects nothing.
pub fn value(tabs: Tabs(msg), value: Option(String)) -> Tabs(msg) {
  Tabs(..tabs, value:)
}

/// The message sent with the value the visitor chose (press, arrow keys, a
/// drag of the lens). The selection follows `value`, so set it from your model.
pub fn on_change(tabs: Tabs(msg), on_change: fn(String) -> msg) -> Tabs(msg) {
  Tabs(..tabs, on_change: Some(on_change))
}

/// Side by side (default) or stacked.
pub fn orientation(tabs: Tabs(msg), orientation: Orientation) -> Tabs(msg) {
  Tabs(..tabs, orientation:)
}

/// Submits the selected value under this name with the form around it.
pub fn name(tabs: Tabs(msg), name: String) -> Tabs(msg) {
  Tabs(..tabs, name: Some(name))
}

pub fn size(tabs: Tabs(msg), size: Size) -> Tabs(msg) {
  Tabs(..tabs, size:)
}

/// Make the strip opaque and turn off the sliding lens. The selected
/// option keeps its `highlight`. Focus and the selection stay in place
/// when you change this.
pub fn solid(tabs: Tabs(msg), solid: Bool) -> Tabs(msg) {
  Tabs(..tabs, solid:)
}

/// Classes of the selected (resting) pill; its background colour is the
/// lens's colour and its corners the lens's corners. Default
/// `bg-white dark:bg-neutral-700`.
pub fn highlight(tabs: Tabs(msg), class: String) -> Tabs(msg) {
  Tabs(..tabs, highlight: class)
}

/// Classes of your own on the control. Only these are read for corners.
/// Each call adds to the classes already given.
pub fn class(tabs: Tabs(msg), class: String) -> Tabs(msg) {
  Tabs(..tabs, class: string.trim(tabs.class <> " " <> class))
}

/// Adds attributes to the `ui-segmented-control` (the radio group).
pub fn attributes(
  tabs: Tabs(msg),
  attributes: List(Attribute(msg)),
) -> Tabs(msg) {
  Tabs(..tabs, attributes: list.append(tabs.attributes, attributes))
}

pub fn view(tabs: Tabs(msg)) -> Element(msg) {
  let vertical = tabs.orientation == Vertical
  let corners = case glass.has_corners(tabs.class), vertical {
    True, _ -> ""
    False, True -> stacked(tabs.size)
    False, False -> "rounded-full"
  }
  let layout = case vertical {
    True -> "flex-col items-stretch"
    False -> "items-center"
  }
  let orientation = case vertical {
    True -> "vertical"
    False -> "horizontal"
  }
  let change = case tabs.on_change {
    Some(on_change) -> [
      control.change(
        "valuechange",
        decode.at(["detail", "value"], decode.string) |> decode.map(on_change),
        controlled: True,
      ),
    ]
    None -> []
  }
  keyed.element(
    ui_tag(),
    list.flatten([
      [
        attribute("aria-label", tabs.aria_label),
        attribute("orientation", orientation),
        glass.host(),
        attribute.class(
          "relative isolate inline-flex "
          <> layout
          <> " gap-1 "
          <> corners
          <> " "
          <> lens.strip_face(tabs.solid)
          <> " "
          <> tabs.class,
        ),
      ],
      option.values([
        option.map(tabs.value, attribute("value", _)),
        option.map(tabs.name, attribute.name),
      ]),
      change,
      tabs.attributes,
    ]),
    [
      #(
        "lens",
        lens.new()
          |> lens.disabled(tabs.solid)
          |> lens.value(tabs.value)
          |> lens.orientation(case vertical {
            True -> lens.Vertical
            False -> lens.Horizontal
          })
          |> lens.view,
      ),
      ..list.map(tabs.tabs, fn(tab) {
        #("tab:" <> tab.value, item(tabs, tab, Some(tab.value) == tabs.value))
      })
    ],
  )
}

fn item(tabs: Tabs(msg), tab: Tab(msg), selected: Bool) -> Element(msg) {
  let colour = case selected {
    True ->
      "text-neutral-900 dark:text-white [[data-glass-traveling]_&]:text-neutral-500 dark:[[data-glass-traveling]_&]:text-neutral-400"
    False ->
      "text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white"
  }
  keyed.element(
    "ui-segmented-control-item",
    option.values([
      Some(attribute("value", tab.value)),
      option.map(tab.aria_label, attribute.aria_label),
      Some(attribute.class(
        "relative inline-flex cursor-pointer items-center justify-center rounded-full font-semibold whitespace-nowrap transition-colors duration-200 outline-none [[data-glass-moving]_&]:transition-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] [&_svg]:shrink-0 "
        <> sizes(tabs.size)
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
                  <> tabs.highlight,
                ),
              ],
              [],
            ),
          ))
        False -> None
      },
      option.map(tab.icon, fn(icon) {
        #("icon", html.span([attribute.class("relative z-20 flex")], [icon]))
      }),
      option.map(tab.label, fn(label) {
        #("label", html.span([attribute.class("relative z-20")], [label]))
      }),
    ]),
  )
}

fn sizes(size: Size) -> String {
  case size {
    Sm -> "h-7 px-3 text-xs gap-1.5 [&_svg]:size-3.5"
    Md -> "h-8 px-3.5 text-[13px] gap-1.5 [&_svg]:size-4"
    Lg -> "h-10 px-4 text-sm gap-2 [&_svg]:size-4"
  }
}

/// Outer corners concentric with the pill items (item half-height + p-1).
fn stacked(size: Size) -> String {
  case size {
    Sm -> "rounded-[18px]"
    Md -> "rounded-[20px]"
    Lg -> "rounded-[24px]"
  }
}

@external(javascript, "./ui/segmented_control.mjs", "tag")
fn ui_tag() -> String
