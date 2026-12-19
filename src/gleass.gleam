//// Liquid glass for Lustre: a port of [bilalgursen/liquid-glass](https://github.com/bilalgursen/liquid-glass)
//// (MIT), drawn by the same WebGL2 engine, with behaviour from UI SDK's web components.
////
//// gleass is licensed under [GPL-3.0-only](https://spdx.org/licenses/GPL-3.0-only.html).
//// If you distribute a frontend that combines your app and gleass into one program,
//// license that program under GPLv3 and make its corresponding source available to
//// recipients. See sections 5 and 6 of the licence.
////
//// Call `register()` once, before `lustre.start`:
////
//// ```gleam
//// pub fn main() {
////   gleass.register()
////   let app = lustre.simple(init, update, view)
////   let assert Ok(_) = lustre.start(app, "#app", Nil)
//// }
//// ```

import gleam/dynamic.{type Dynamic}
import lustre/effect.{type Effect}

/// Puts the kit's CSS on the page, starts watching it for glass (every
/// `glass.view` canvas gets its glass when it appears and lets go of it when it
/// leaves) and registers the UI SDK elements the kit is built on. For a smaller
/// bundle, import `gleass/glass` and call `glass.register()` to include only the
/// elements brought in by your component modules. Safe to call
/// more than once, and on the server, where it does nothing.
///
@external(javascript, "./gleass/all.mjs", "register")
pub fn register() -> Nil

/// Watch the shadow root of a `lustre.component`. Return this effect from
/// the component's `init`, for example `#(model, gleass.observe())`. It runs
/// after the first render and works with both open and closed shadow roots.
/// Call `register()` once for the page as usual.
///
/// This adds the glass styles to the root. Make your Tailwind utilities or
/// the prebuilt stylesheet available there too, for example with Lustre's
/// `component.adopt_styles(True)`. The default glass backdrop is the page
/// outside the component. The browser keeps each shadow tree separate, so
/// document selectors such as `glass.follow` don't reach inside.
pub fn observe() -> Effect(msg) {
  effect.before_paint(fn(_, root) { observe_root(root) })
}

@external(javascript, "./gleass/glass_core.mjs", "observe")
fn observe_root(root: Dynamic) -> Nil
