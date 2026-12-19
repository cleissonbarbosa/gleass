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

/// Puts the kit's CSS on the page, starts watching it for glass (every
/// `glass.view` canvas gets its glass when it appears and lets go of it when it
/// leaves) and registers the UI SDK elements the kit is built on. Safe to call
/// more than once, and on the server, where it does nothing.
///
@external(javascript, "./gleass/ffi.mjs", "register")
pub fn register() -> Nil
