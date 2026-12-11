//// The glass layer: what turns an element into liquid glass (GlassLayer in the
//// original kit).
////
//// Put `view(layer())` as the FIRST child of the element that becomes glass,
//// and give that element `host()`:
////
//// ```gleam
//// html.a([glass.host(), attribute.href("/start"), attribute.class("rounded-full px-6 h-12")], [
////   glass.view(glass.layer() |> glass.material(glass.Clear)),
////   html.text("Get started"),
//// ])
//// ```
////
//// The host keeps its own CSS look until the first glass frame is drawn; then
//// it gets `data-glass-ready` and drops its background, border and shadow. With
//// no WebGL2 nothing changes and the CSS look stays.
////
//// The engine writes `style` on the host (its `scale` and `translate`) and
//// `style`, `width` and `height` on the canvas: don't set those yourself.

import gleam/float
import gleam/int
import gleam/list
import gleam/option.{type Option, None, Some}
import lustre/attribute.{type Attribute, attribute}
import lustre/element.{type Element}
import lustre/element/html

/// `Clear`: transparent glass that bends the page behind it. `Tinted`: glass
/// painted in the host's own CSS background colour, with light and shadow.
pub type Material {
  Clear
  Tinted
}

/// The host's child marked `data-glass-drop` as a gooey droplet: `Apart`
/// (separated; it melts in while pressed) or `Merged` (one body). Changing it
/// animates the split or the merge.
pub type Droplet {
  NoDroplet
  Apart
  Merged
}

/// `Quick`: a label or an icon that changes comes in over 250 ms instead of
/// about 400 (Emil Kowalski's timings).
pub type Tempo {
  Default
  Quick
}

pub opaque type Layer {
  Layer(
    material: Material,
    droplet: Droplet,
    tint: Option(Float),
    blur: Option(Float),
    backdrop: Option(String),
    live: Bool,
    except: Option(String),
    trigger: Option(String),
    disabled: Bool,
    swell: Bool,
    pull: Bool,
    pulse: Option(Int),
    pulse_hold: Option(Float),
    rest_height: Option(Float),
  )
}

/// Clear glass that swells under the pointer and can be pulled: a button's.
pub fn layer() -> Layer {
  Layer(
    material: Clear,
    droplet: NoDroplet,
    tint: None,
    blur: None,
    backdrop: None,
    live: False,
    except: None,
    trigger: None,
    disabled: False,
    swell: True,
    pull: True,
    pulse: None,
    pulse_hold: None,
    rest_height: None,
  )
}

pub fn material(layer: Layer, material: Material) -> Layer {
  Layer(..layer, material:)
}

pub fn droplet(layer: Layer, droplet: Droplet) -> Layer {
  Layer(..layer, droplet:)
}

/// Clear glass: how much of the tint covers the backdrop (0 = invisible,
/// 1 = solid). Default 0.6.
pub fn tint(layer: Layer, tint: Float) -> Layer {
  Layer(..layer, tint: Some(tint))
}

/// Clear glass: frost the backdrop with a blur of this many px, like CSS
/// `blur()`. Default 0: sharp.
pub fn blur(layer: Layer, blur: Float) -> Layer {
  Layer(..layer, blur: Some(blur))
}

/// Clear glass: CSS selector of the ancestor whose content is refracted.
/// Default: the page.
pub fn backdrop(layer: Layer, selector: String) -> Layer {
  Layer(..layer, backdrop: Some(selector))
}

/// Clear glass: repaint the backdrop every frame, for animated content behind
/// the glass.
pub fn live(layer: Layer, live: Bool) -> Layer {
  Layer(..layer, live:)
}

/// Clear glass: CSS selector of elements left out of what it bends (glass that
/// moves alongside it).
pub fn except(layer: Layer, selector: String) -> Layer {
  Layer(..layer, except: Some(selector))
}

/// Listen for hover and press on this ancestor instead of the host (a whole
/// card link).
pub fn trigger(layer: Layer, selector: String) -> Layer {
  Layer(..layer, trigger: Some(selector))
}

/// Turn the glass off and keep the host's CSS look.
pub fn disabled(layer: Layer, disabled: Bool) -> Layer {
  Layer(..layer, disabled:)
}

/// Swell on hover and grow when pressed (default). `False` keeps the glass
/// still under the pointer, as a card's is.
pub fn swell(layer: Layer, swell: Bool) -> Layer {
  Layer(..layer, swell:)
}

/// Hold and drag: the glass follows the pointer a little way, stretches along
/// the pull and swings back when let go. Default `True`.
pub fn pull(layer: Layer, pull: Bool) -> Layer {
  Layer(..layer, pull:)
}

/// Change it (a counter) and the glass answers once, as if hovered and pressed
/// for a moment. Nothing happens for the value it first appears with.
pub fn pulse(layer: Layer, pulse: Int) -> Layer {
  Layer(..layer, pulse: Some(pulse))
}

/// How long a pulse stays swollen before it lets go, in seconds. Default 0.16.
pub fn pulse_hold(layer: Layer, seconds: Float) -> Layer {
  Layer(..layer, pulse_hold: Some(seconds))
}

/// Shade the glass as if it were this tall, in px. Default: its own height.
pub fn rest_height(layer: Layer, px: Float) -> Layer {
  Layer(..layer, rest_height: Some(px))
}

/// The layer's canvas. It must be the host's first child.
pub fn view(layer: Layer) -> Element(msg) {
  html.canvas([
    attribute("data-glass-layer", ""),
    attribute.aria_hidden(True),
    ..options(layer)
  ])
}

/// Marks the element the glass is drawn for.
pub fn host() -> Attribute(msg) {
  attribute("data-glass-host", "")
}

/// The tempo of this glass and everything in it, over the page's.
pub fn tempo(tempo: Tempo) -> Attribute(msg) {
  attribute("data-glass-tempo", case tempo {
    Default -> "default"
    Quick -> "quick"
  })
}

/// Only what differs from the defaults is written: the canvas says as little
/// as it can, and an unchanged layer is never patched.
fn options(layer: Layer) -> List(Attribute(msg)) {
  [
    case layer.material {
      Clear -> None
      Tinted -> Some(#("material", "tinted"))
    },
    case layer.droplet {
      NoDroplet -> None
      Apart -> Some(#("droplet", "apart"))
      Merged -> Some(#("droplet", "merged"))
    },
    option.map(layer.tint, fn(v) { #("tint", float.to_string(v)) }),
    option.map(layer.blur, fn(v) { #("blur", float.to_string(v)) }),
    option.map(layer.backdrop, fn(v) { #("backdrop", v) }),
    flag("live", layer.live, False),
    option.map(layer.except, fn(v) { #("except", v) }),
    option.map(layer.trigger, fn(v) { #("trigger", v) }),
    flag("disabled", layer.disabled, False),
    flag("swell", layer.swell, True),
    flag("pull", layer.pull, True),
    option.map(layer.pulse, fn(v) { #("pulse", int.to_string(v)) }),
    option.map(layer.pulse_hold, fn(v) { #("pulse-hold", float.to_string(v)) }),
    option.map(layer.rest_height, fn(v) { #("rest-height", float.to_string(v)) }),
  ]
  |> option.values
  |> list.map(fn(pair) { attribute("data-layer-" <> pair.0, pair.1) })
}

fn flag(name: String, value: Bool, default: Bool) -> Option(#(String, String)) {
  case value == default, value {
    True, _ -> None
    False, True -> Some(#(name, "true"))
    False, False -> Some(#(name, "false"))
  }
}
