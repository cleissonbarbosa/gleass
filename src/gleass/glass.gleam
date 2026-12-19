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
//// it gets `data-glass-ready`. The glass makes the background and border
//// colour transparent and removes the backdrop filter with `!important`.
//// The host keeps its box shadow, including any focus ring. Without WebGL2
//// the whole CSS look stays.
////
//// The engine writes `style` on the host (its `scale` and `translate`) and
//// `style`, `width` and `height` on the canvas: don't set those yourself.

import gleam/float
import gleam/int
import gleam/list
import gleam/option.{type Option, None, Some}
import gleam/string
import gleass/optics.{type Optic}
import lustre/attribute.{type Attribute, attribute}
import lustre/effect.{type Effect}
import lustre/element.{type Element}
import lustre/element/html
import lustre/element/keyed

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

/// A control's own look, over the page's: its glass, track and text light or
/// dark whatever the page is. Left out, a control follows the page (a
/// `data-theme` around it, or `class="dark"` on `<html>`).
pub type Theme {
  Light
  Dark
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
    slack: Option(#(Int, Int)),
    fixed_width: Bool,
    optics: List(Optic),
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
    slack: None,
    fixed_width: False,
    optics: [],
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

/// Clear glass that travels over a page that stays still (an accordion's
/// tile): its picture of the page is taken this many px wider on each side
/// (`x`) and taller above and below (`y`), and read from while it moves,
/// instead of picturing the page again on every frame.
pub fn slack(layer: Layer, x x: Int, y y: Int) -> Layer {
  Layer(..layer, slack: Some(#(x, y)))
}

/// With `slack`: the glass never changes width (a toast), so its picture
/// keeps no room for it to grow sideways and its canvas ends 8 px past it.
pub fn fixed_width(layer: Layer, fixed_width: Bool) -> Layer {
  Layer(..layer, fixed_width:)
}

/// Fine-tuning of the glass: tint colour, lines at the rim, frost, bend,
/// light and shadow (see `gleass/optics`). Added over the optics it has.
pub fn optics(layer: Layer, optics: List(Optic)) -> Layer {
  Layer(..layer, optics: list.append(layer.optics, optics))
}

/// The layer's canvas. It must be the host's first child.
pub fn view(layer: Layer) -> Element(msg) {
  html.canvas([
    marker("data-glass-layer"),
    attribute.aria_hidden(True),
    ..options(layer)
  ])
}

@internal
pub fn add_class(existing: String, class: String) -> String {
  string.trim(existing <> " " <> class)
}

/// A width of yours: a class that starts with `w-` or `max-w-full` (`!` first
/// counts too).
@internal
pub fn has_width(class: String) -> Bool {
  string.split(class, " ")
  |> list.any(fn(word) {
    let word = case word {
      "!" <> rest -> rest
      word -> word
    }
    string.starts_with(word, "w-") || string.starts_with(word, "max-w-full")
  })
}

/// Whether classes bring their own corners (`rounded-*`, `!rounded-*`): a
/// glass component's default corners give way to them.
@internal
pub fn has_corners(class: String) -> Bool {
  class
  |> string.split(" ")
  |> list.any(fn(name) {
    string.starts_with(name, "rounded-")
    || string.starts_with(name, "!rounded-")
  })
}

/// Opaque face shared by clear buttons and text fields.
@internal
pub const solid_control =
  "border border-black/10 bg-white text-neutral-900 shadow-sm dark:border-white/15 dark:bg-neutral-800 dark:text-white"

/// Marks the element the glass is drawn for.
pub fn host() -> Attribute(msg) {
  marker("data-glass-host")
}

@external(javascript, "./setup.mjs", "check_setup")
fn check_setup() -> Nil

// An element the watcher needs to attach, including controls with no layer.
@internal
pub fn marker(name: String) -> Attribute(msg) {
  marker_with(name, "")
}

@internal
pub fn marker_with(name: String, value: String) -> Attribute(msg) {
  check_setup()
  attribute(name, value)
}

/// The theme of a control and everything in it (`data-theme`).
@internal
pub fn theme(theme: Option(Theme)) -> List(Attribute(msg)) {
  case theme {
    Some(Light) -> [attribute("data-theme", "light")]
    Some(Dark) -> [attribute("data-theme", "dark")]
    None -> []
  }
}

/// The tempo of this glass and everything in it, over the page's.
pub fn tempo(tempo: Tempo) -> Attribute(msg) {
  attribute("data-glass-tempo", tempo_name(tempo))
}

@internal
pub fn tempo_name(tempo: Tempo) -> String {
  case tempo {
    Default -> "default"
    Quick -> "quick"
  }
}

// SWAP ------------------------------------------------------------------------

/// Text a glass button says, changing as it does in every glass button
/// (GlassSwap): when it becomes something else, it comes in letter by letter,
/// each letter out of a blur and the dark. Nothing plays for the text it first
/// appears with. Screen readers hear the text once, as it is. A
/// `gleass/button` does this to its label by itself: this is for glass of
/// your own.
///
/// ```gleam
/// html.a([glass.host(), attribute.href("/inbox")], [
///   glass.view(glass.layer()),
///   glass.swap_text(label),
/// ])
/// ```
pub fn swap_text(text: String) -> Element(msg) {
  keyed.element("span", [marker("data-glass-swap")], [
    #("face:" <> text, html.span([attribute.aria_hidden(True)], letters(text))),
    #(
      "name:" <> text,
      html.span([attribute.class("sr-only")], [html.text(text)]),
    ),
  ])
}

/// Text that comes in letter by letter whenever `key` changes, even to the
/// same text (a button's label for each of its states). Screen readers don't
/// hear it: name what it is part of yourself.
@internal
pub fn swap_letters(key: String, text: String) -> Element(msg) {
  keyed.element("span", [marker("data-glass-swap")], [
    #(key, html.span([], letters(text))),
  ])
}

fn letters(text: String) -> List(Element(msg)) {
  text
  |> string.to_graphemes
  |> list.index_map(fn(char, i) {
    html.span(
      [
        attribute("data-glass-letter", ""),
        attribute.style("--glass-c", int.to_string(i)),
      ],
      [html.text(char)],
    )
  })
}

/// Anything else a glass button shows (an icon), changing as one piece that
/// rises out of a soft blur (GlassSwap). `key` says what it is: give another
/// key and the new content comes in. Nothing plays for what it first appears
/// with.
///
/// ```gleam
/// glass.swap(case playing { True -> "pause" False -> "play" }, icon)
/// ```
pub fn swap(key: String, content: Element(msg)) -> Element(msg) {
  keyed.element("span", [marker("data-glass-swap")], [
    #(
      key,
      html.span(
        [
          attribute("data-glass-in", ""),
          attribute.style("display", "inline-flex"),
        ],
        [content],
      ),
    ),
  ])
}

// REVEAL ----------------------------------------------------------------------

/// How a button changes between its icon and its word (`reveal`): 320 ms that
/// begin as gently as they end. Put it on whatever else of the button changes
/// with it, its padding: `"transition-[padding] " <> glass.reveal_transition`.
pub const reveal_transition =
  "duration-[320ms] ease-[cubic-bezier(0.4,0,0.6,1)] motion-reduce:transition-none"

/// An icon that opens into its word, and back (GlassReveal). The button grows
/// or shrinks to what it shows (the word is measured) and its far edge cuts
/// the word; nothing slides.
///
/// - `keep: True`: the icon stays where it is and the word comes in beside it,
///   out of nothing. `--glass-open: 1` on anything around it keeps the word
///   shown whatever `shown` says (set it from a breakpoint).
/// - `keep: False`: the word takes the icon's place; the two lie one over the
///   other at the button's leading edge and fade through each other.
///
/// Glass beside a button that grows is pushed along: start `follow` on their
/// common parent when `shown` changes.
pub fn reveal(
  word word: Element(msg),
  shown shown: Bool,
  keep keep: Bool,
  icon icon: List(Element(msg)),
) -> Element(msg) {
  reveal_with(word, Some(shown), keep, icon)
}

/// A reveal whose `data-glass-shown` is someone else's to write (a button
/// group's item: js/group.ts opens it under the pointer). Until then it is
/// shut.
@internal
pub fn reveal_owned(
  word word: Element(msg),
  keep keep: Bool,
  icon icon: List(Element(msg)),
) -> Element(msg) {
  reveal_with(word, None, keep, icon)
}

fn reveal_with(
  word: Element(msg),
  told: Option(Bool),
  keep: Bool,
  icon: List(Element(msg)),
) -> Element(msg) {
  let shown = option.unwrap(told, False)
  let state = case told {
    Some(True) -> [attribute("data-glass-shown", "true")]
    Some(False) -> [attribute("data-glass-shown", "false")]
    None -> []
  }
  case keep {
    True ->
      html.span(
        [
          marker_with("data-glass-reveal", "keep"),
          attribute.class("inline-flex items-center"),
          ..state
        ],
        list.append(icon, [
          html.span(
            [
              attribute("data-glass-reveal-clip", ""),
              attribute.aria_hidden(!shown),
              attribute.class(
                "block overflow-hidden [interpolate-size:numeric-only] transition-[width,opacity] duration-[320ms] ease-[cubic-bezier(0.4,0,0.6,1)] motion-reduce:transition-none",
              ),
            ],
            [
              // (The space between the icon and the word is the word's own, so it opens with it: `--glass-gap`, else half an em.)
              html.span(
                [
                  attribute("data-glass-reveal-word", ""),
                  attribute.class(
                    "block w-max ps-[var(--glass-gap,0.5em)] whitespace-nowrap",
                  ),
                ],
                [word],
              ),
            ],
          ),
        ]),
      )
    False -> {
      let fade =
        "col-start-1 row-start-1 transition-opacity duration-[320ms] ease-[cubic-bezier(0.4,0,0.6,1)] motion-reduce:transition-none"
      html.span(
        [
          marker_with("data-glass-reveal", "swap"),
          attribute.class(
            "relative grid items-center overflow-hidden [interpolate-size:numeric-only] transition-[width] duration-[320ms] ease-[cubic-bezier(0.4,0,0.6,1)] motion-reduce:transition-none",
          ),
          ..state
        ],
        [
          html.span(
            [
              attribute("data-glass-reveal-face", ""),
              attribute.aria_hidden(!shown),
              attribute.class("block " <> fade),
            ],
            [
              html.span(
                [
                  attribute("data-glass-reveal-word", ""),
                  attribute.class("block w-max whitespace-nowrap"),
                ],
                [word],
              ),
            ],
          ),
          html.span(
            [
              attribute("data-glass-reveal-mark", ""),
              attribute.aria_hidden(shown),
              attribute.class(
                "flex w-max items-center justify-self-start " <> fade,
              ),
            ],
            icon,
          ),
        ],
      )
    }
  }
}

// EFFECTS ---------------------------------------------------------------------

/// Sets the page's tempo, for every glass that has no `tempo` of its own
/// (`setGlassTempo`). It also marks `<html data-glass-tempo>`.
pub fn set_tempo(tempo: Tempo) -> Effect(msg) {
  effect.from(fn(_) { do_set_tempo(tempo_name(tempo)) })
}

/// Glass that CSS moves (a button that grows pushes the ones beside it) is told
/// nothing: for as long as anything under the elements `selector` finds moves,
/// every glass host in them is measured at the start of the engine's frame and
/// drawn where it is on that same frame (`followGlass`). Return it from
/// `update` when the move begins.
pub fn follow(selector: String) -> Effect(msg) {
  effect.before_paint(fn(_, _) { do_follow(selector) })
}

/// Lights the glass of the hosts `selector` finds once, at their centre, with
/// no press behind it: for glass that has landed by itself (`lightGlass`). A
/// button takes the light of a press, a surface the soft light of a choice.
pub fn light(selector: String) -> Effect(msg) {
  effect.before_paint(fn(_, _) { do_light(selector) })
}

@external(javascript, "./ffi.mjs", "set_tempo")
fn do_set_tempo(tempo: String) -> Nil

@external(javascript, "./ffi.mjs", "follow")
fn do_follow(selector: String) -> Nil

@external(javascript, "./ffi.mjs", "light")
fn do_light(selector: String) -> Nil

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
    option.map(layer.slack, fn(v) {
      #(
        "slack",
        "{\"x\":"
          <> int.to_string(v.0)
          <> ",\"y\":"
          <> int.to_string(v.1)
          <> case layer.fixed_width {
          True -> ",\"fixedWidth\":true"
          False -> ""
        }
          <> "}",
      )
    }),
    case optics.to_json(layer.optics) {
      "" -> None
      json -> Some(#("optics", json))
    },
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

/// Start the glass with only the UI SDK elements imported by the component
/// modules in your app. Call once before `lustre.start`. Use `gleass.register()`
/// if you also use raw UI SDK tags and want all of gleass's elements defined.
/// Both entry points use the same WebGL2 engine and watcher.
@external(javascript, "./ffi.mjs", "register")
pub fn register() -> Nil
