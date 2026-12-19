//// The sliding glass lens of a segmented control (GlassLens), for options of
//// your own: a radiogroup, a tab list, a toolbar of filters. `gleass/tabs`
//// and `gleass/tab_panels` are built on it.
////
//// ```gleam
//// html.div(
////   [
////     glass.host(),
////     attribute.role("radiogroup"),
////     attribute.aria_label("Sort by"),
////     attribute.class("relative isolate inline-flex gap-1 rounded-full bg-black/5 p-1"),
////   ],
////   [
////     lens.new() |> lens.value(Some(model.sort)) |> lens.view,
////     ..list.map(["new", "top", "old"], fn(sort) {
////       let on = sort == model.sort
////       html.button(
////         [
////           attribute.role("radio"),
////           attribute.aria_checked(case on { True -> "true" False -> "false" }),
////           attribute.class("relative h-9 rounded-full px-4"),
////           event.on_click(UserSorted(sort)),
////         ],
////         [
////           case on {
////             True -> lens.highlight("rounded-full bg-white")
////             False -> element.none()
////           },
////           html.span([attribute.class("relative z-20")], [html.text(sort)]),
////         ],
////       )
////     })
////   ],
//// )
//// ```
////
//// The contract is the original kit's: the lens is the container's first
//// child, the options carry `role="radio"` or `role="tab"`, and the selected
//// one holds the flat highlight (`highlight`). The highlight's background is
//// the lens's colour and its corners the lens's corners: `rounded-full`
//// travels as a pill, `rounded-lg` as a rounded rectangle. When the
//// selection changes the lens leaves the old highlight, swells into clear
//// glass that bends and magnifies the options it passes, and settles into
//// the new one. A press and hold opens the glass where it lands; a drag and
//// release selects (the option's own click: press, let go, it is chosen).
////
//// While the lens shows, the container carries `data-glass-moving` (hide the
//// flat highlight: `highlight` does) and `data-glass-traveling` (paint the
//// selected label as an unselected one, so it reads under clear glass).
//// Without WebGL2, with reduced motion or `disabled`, the highlight jumps.

import gleam/dict
import gleam/list
import gleam/option.{type Option, None, Some}
import gleass/glass
import lustre/attribute.{attribute}
import lustre/element.{type Element}
import lustre/element/html

/// The axis a drag of the lens follows.
pub type Orientation {
  Horizontal
  Vertical
}

pub opaque type Lens {
  Lens(value: Option(String), orientation: Option(Orientation), disabled: Bool)
}

/// A lens that selects nothing yet.
pub fn new() -> Lens {
  Lens(value: None, orientation: None, disabled: False)
}

/// The selected value: any change slides the lens to the option that now
/// holds the highlight. `None`: nothing is selected.
pub fn value(lens: Lens, value: Option(String)) -> Lens {
  Lens(..lens, value:)
}

/// The axis a drag follows. Left out, it follows `aria-orientation` (or
/// `data-orientation`) on the container, or else how the options are laid
/// out.
pub fn orientation(lens: Lens, orientation: Orientation) -> Lens {
  Lens(..lens, orientation: Some(orientation))
}

/// No lens: the highlight just jumps to the selected option.
pub fn disabled(lens: Lens, disabled: Bool) -> Lens {
  Lens(..lens, disabled:)
}

/// The lens's canvas. It must be the first child of the container, which has
/// `glass.host()` and `position: relative` (`relative isolate`).
pub fn view(lens: Lens) -> Element(msg) {
  html.canvas(
    option.values([
      Some(glass.marker("data-glass-lens")),
      Some(attribute.aria_hidden(True)),
      option.map(lens.orientation, fn(orientation) {
        attribute("data-lens-orientation", case orientation {
          Horizontal -> "horizontal"
          Vertical -> "vertical"
        })
      }),
      case lens.disabled {
        // The watcher uses the attribute's value to detect a change, and
        // treats an empty string as absent in its key.
        True -> Some(attribute("data-lens-disabled", "true"))
        False -> None
      },
      option.map(lens.value, attribute("data-lens-value", _)),
    ]),
  )
}

/// The surface under a segmented control or a tab strip.
@internal
pub fn strip_face(solid: Bool) -> String {
  case solid {
    True -> "bg-neutral-100 p-1 dark:bg-neutral-800"
    False -> "bg-black/[0.05] p-1 dark:bg-white/[0.08]"
  }
}

/// The flat highlight of the selected option, inside it and behind its label
/// (give the label `relative z-20`). Its background is the lens's colour and
/// its corners the lens's corners. It hides while the lens travels.
pub fn highlight(class: String) -> Element(msg) {
  html.span(
    [
      attribute.aria_hidden(True),
      attribute("data-glass-highlight", ""),
      attribute.class(
        "absolute inset-0 [[data-glass-moving]_&]:opacity-0 " <> class,
      ),
    ],
    [],
  )
}

// Each value names one option in UI SDK and one keyed child in Lustre.
// Keep the first occurrence, in the caller's order.
@internal
pub fn unique(tabs: List(a), by value: fn(a) -> String) -> List(a) {
  let #(items, _) =
    list.fold(tabs, #([], dict.new()), fn(acc, tab) {
      let #(items, seen) = acc
      let key = value(tab)
      case dict.has_key(seen, key) {
        True -> acc
        False -> #([tab, ..items], dict.insert(seen, key, Nil))
      }
    })
  list.reverse(items)
}
