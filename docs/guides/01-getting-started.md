# Getting started

gleass is liquid glass for [Lustre](https://hexdocs.pm/lustre/): a port of the
[liquid-glass](https://github.com/bilalgursen/liquid-glass) React kit to Gleam,
drawn by that kit's own WebGL2 engine. What the components do (focus, keys,
ARIA, popups) comes from the web components of [UI SDK](https://ui-sdk.dev).

gleass runs in the browser only, on Gleam's JavaScript target, through a
bundler that resolves npm packages, such as [Vite](https://vite.dev) with
[vite-gleam](https://www.npmjs.com/package/vite-gleam).

## Install

```sh
gleam add gleass
npm install @ui-sdk/web@0.1.0-beta.13 @ui-sdk/core@0.1.0-beta.13
```

UI SDK is in beta, so gleass pins the exact version that the original kit pins.

## Register, then start

Call `gleass.register()` once, before you start your app. It puts the kit's CSS
on the page, registers the UI SDK elements, and starts watching the page for
glass. It is safe to call more than once, and does nothing on the server.

```gleam
import gleass
import lustre

pub fn main() {
  gleass.register()
  let app = lustre.application(init, update, view)
  let assert Ok(_) = lustre.start(app, "#app", Nil)
}
```

The components are styled with Tailwind CSS classes. Point Tailwind at the
package, or load the prebuilt stylesheet instead: [Styling](#/guides/styling)
shows both.

## Register only the components you import

For a smaller bundle, import `gleass/glass` and call `glass.register()` before
`lustre.start`. Omit the root `gleass` import. The component modules bring
their own UI SDK definitions, including the ones they use internally. A
button-only app brings in just `@ui-sdk/web/button`. A slider brings in the
slider and field definitions. A date reel supports both date and time inputs.

```gleam
import gleass/glass
import lustre

pub fn main() {
  glass.register()
  let assert Ok(_) = lustre.start(lustre.simple(init, update, view), "#app", Nil)
}
```

If you also write raw UI SDK tags, import their definitions in your JavaScript
entry or keep `gleass.register()` for the complete set used by gleass.

Both registration functions include the shared glass engine and its bridges.
The glass and sweep effects, toast queue and file keys use the same bundle.
Number formatting and search text folding have no engine or registration imports.
To compare the compiled button example with both entry points in this repository,
run `gleam build` followed by `node scripts/check-registration.mjs`.

## A first component

Every component is a builder: start with `new`, set what you need, and end with
`view`. A switch whose state lives in your model:

```gleam
import gleass/switch
import lustre/element.{type Element}

type Model {
  Model(notify: Bool)
}

type Msg {
  UserToggledNotify(Bool)
}

fn update(model: Model, msg: Msg) -> Model {
  case msg {
    UserToggledNotify(notify) -> Model(notify:)
  }
}

fn view(model: Model) -> Element(Msg) {
  switch.new("Notifications")
  |> switch.checked(model.notify)
  |> switch.on_change(UserToggledNotify)
  |> switch.view([])
}
```

Each component's page here has live examples, the code that runs them, and its
API. The same documentation is on [HexDocs](https://hexdocs.pm/gleass/).

## The examples' backdrop

Glass needs something behind it to bend. The examples here stand on a fine
grid and three coloured stripes, plain DOM: the engine takes its picture of
the page from the DOM, and it sees flat colours and borders, not gradients or
images.
