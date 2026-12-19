//// The page sweep: for the one moment a page is asked for something and
//// becomes another (Publish, Pay, Sign in, a slide that opens the next step).
//// While the work runs, the page leans in towards what was pressed; when it is
//// done, a wave of colour crosses the screen, bending the page as it passes,
//// and the new page is there behind it. It is a moment, not a habit: one place
//// in an app, not every link.
////
//// A turn has a name, and your update drives it: `begin` when the work starts,
//// then `land` with the message that turns the page when it succeeds (it is
//// dispatched behind the wave), or `let_go` when it fails.
////
//// ```gleam
//// UserPressedPublish -> #(
////   Model(..model, publish: action_button.Pending),
////   effect.batch([
////     publish(model.draft),
////     sweep.new() |> sweep.begin("publish", at: "#publish"),
////   ]),
//// )
//// ApiPublished(Ok(_)) -> #(model, sweep.land("publish", PagePublished))
//// // Dispatched behind the wave: the button's success lands there, with the new page.
//// PagePublished -> #(
////   Model(..model, publish: action_button.Success, page: Published),
////   effect.none(),
//// )
//// ApiPublished(Error(_)) -> #(
////   Model(..model, publish: action_button.Idle, publish_failed: True),
////   sweep.let_go("publish"),
//// )
//// ```
////
//// Nothing plays under reduced motion, without WebGL2, or in a browser
//// without view transitions: `land` then dispatches its message at once, and
//// the page turns as it would without a sweep.
////
//// The kit's glass-sweep.ts runs it, as it is (`SWEEP` holds its numbers).

import gleam/json.{type Json}
import gleam/list
import gleam/string
import lustre/attribute.{type Attribute}
import lustre/effect.{type Effect}

/// Where the wave comes from: a side of the screen, or `Center`, a ring that
/// opens from what was pressed.
pub type From {
  Top
  Bottom
  Left
  Right
  Center
}

type Colors {
  KitColors
  Palette
  Own(List(String))
}

pub opaque type Sweep {
  Sweep(from: String, colors: Colors, tune: List(#(String, Json)))
}

/// A turn with the kit's numbers.
pub fn new() -> Sweep {
  Sweep(from: "", colors: KitColors, tune: [])
}

/// Where the wave comes from (default: the kit's, `SWEEP.from`).
pub fn from(sweep: Sweep, from: From) -> Sweep {
  Sweep(..sweep, from: from_word(from))
}

/// Four colours of your own (hex), from the back of the wave's wake to its
/// front: deep, vivid, light, pale.
pub fn colors(sweep: Sweep, colors: List(String)) -> Sweep {
  Sweep(..sweep, colors: Own(colors))
}

/// The kit's cosine palette in place of colours.
pub fn palette(sweep: Sweep) -> Sweep {
  Sweep(..sweep, colors: Palette)
}

/// One of `SWEEP`'s numbers for this turn alone, as glass-sweep.ts names it:
/// `tune(sweep, "gather", json.int(620))`. `from` and `colors` win over it.
pub fn tune(sweep: Sweep, name: String, value: Json) -> Sweep {
  Sweep(..sweep, tune: [
    #(name, value),
    ..list.filter(sweep.tune, fn(pair) { pair.0 != name })
  ])
}

/// Begins the turn `name`: the page leans in towards the element `selector`
/// finds (what was pressed) while the work runs, and waits for `land` or
/// `let_go`. What was pressed takes no second press until the page has turned.
/// A clear glass control lets the ring cross it, as it crosses the page.
pub fn begin(sweep: Sweep, name: String, at selector: String) -> Effect(msg) {
  let colors = case sweep.colors {
    KitColors -> ""
    Palette -> "palette"
    Own(colors) -> string.join(colors, ",")
  }
  let tune = case sweep.tune {
    [] -> ""
    numbers -> json.object(numbers) |> json.to_string
  }
  effect.from(fn(_) { do_begin(name, selector, sweep.from, colors, tune) })
}

/// The work of the turn `name` is done: the wave crosses the screen, and `msg`
/// is dispatched behind it, inside the view transition. Let it turn the page
/// (and land the success of what was pressed). The wave waits for Lustre to
/// render. If the browser pauses frames during a transition, the wave plays
/// over the new page alone. Where no sweep plays, `msg` is dispatched at once.
pub fn land(name: String, msg: msg) -> Effect(msg) {
  effect.from(fn(dispatch) { do_land(name, fn() { dispatch(msg) }) })
}

/// The work of the turn `name` failed: the page lets go of its lean, and
/// nothing turns.
pub fn let_go(name: String) -> Effect(msg) {
  effect.from(fn(_) { do_let_go(name) })
}

/// Makes ahead, while the page is idle, what a sweep from the element
/// `selector` finds makes the first time it plays (the lean's first picture
/// and the wave's programs), so the first press does not stutter.
pub fn warm(sweep: Sweep, at selector: String) -> Effect(msg) {
  effect.from(fn(_) { do_warm(selector, sweep.from) })
}

/// On a slide (`slide_to_confirm`'s attributes): the page leans in as the
/// thumb is pulled, and goes back with it when it is let go early. The `begin`
/// that its confirm runs takes the lean from where the slide left it.
pub fn pull(sweep: Sweep) -> Attribute(msg) {
  attribute.attribute("data-glass-sweep-pull", sweep.from)
}

fn from_word(from: From) -> String {
  case from {
    Top -> "top"
    Bottom -> "bottom"
    Left -> "left"
    Right -> "right"
    Center -> "center"
  }
}

@external(javascript, "./ffi.mjs", "begin_sweep")
fn do_begin(
  name: String,
  selector: String,
  from: String,
  colors: String,
  tune: String,
) -> Nil

@external(javascript, "./ffi.mjs", "land_sweep")
fn do_land(name: String, turn: fn() -> Nil) -> Nil

@external(javascript, "./ffi.mjs", "let_go_sweep")
fn do_let_go(name: String) -> Nil

@external(javascript, "./ffi.mjs", "warm_sweep")
fn do_warm(selector: String, from: String) -> Nil
