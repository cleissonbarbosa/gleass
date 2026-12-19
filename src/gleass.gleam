//// Liquid glass for Lustre: a port of [bilalgursen/liquid-glass](https://github.com/bilalgursen/liquid-glass)
//// (MIT), drawn by the same WebGL2 engine, with behaviour from UI SDK's web components.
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

/// Puts the kit's CSS on the page, starts watching it for glass (every
/// `glass.view` canvas gets its glass when it appears and lets go of it when it
/// leaves) and registers the UI SDK elements the kit is built on. Safe to call
/// more than once, and on the server, where it does nothing.
///
/// For a smaller bundle, import `gleass/glass` and call `glass.register()`. It loads
/// only the elements brought in by your component modules.
///
@external(javascript, "./gleass/all.mjs", "register")
pub fn register() -> Nil
