# Getting started

gleass is liquid glass for [Lustre](https://hexdocs.pm/lustre/): a port of the
[liquid-glass](https://github.com/bilalgursen/liquid-glass) React kit to Gleam,
drawn by that kit's own WebGL2 engine. What the components do (focus, keys,
ARIA, popups) comes from the web components of [UI SDK](https://ui-sdk.dev).

gleass runs in the browser only, on Gleam's JavaScript target, through a
bundler that resolves npm packages, such as [Vite](https://vite.dev) with
[vite-gleam](https://www.npmjs.com/package/vite-gleam).

gleass is licensed under [GPL-3.0-only](https://spdx.org/licenses/GPL-3.0-only.html).
If you distribute a frontend that combines your app and gleass into one program,
license that program under GPLv3 and make its corresponding source available to
recipients. See sections 5 and 6 of the licence.

## Install

```sh
gleam add gleass
npm install --save-exact @ui-sdk/web@0.1.0-beta.13 @ui-sdk/core@0.1.0-beta.13
```

Pin **both** packages. A different beta may change the methods used to clear
inputs or remove files, or change event details so a decoder drops the message.
`gleass.register()` warns once if the installed versions differ.

## Register, then start

Call `gleass.register()` once, before you start your app. It puts the kit's CSS
on the page, registers the UI SDK elements, and starts watching the page for
glass. Without it, the clear button and slide confirmation cannot send their
messages. A component that needs the watcher warns once if rendered first.

Registration, sweeps and toast effects do nothing on the server. Start those
effects in the browser so each page has its own queue.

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

## Inside a Lustre component

A `lustre.component` renders in its own shadow root. Neither the page
observer nor page styles cross that boundary. Return `gleass.observe()`
from each such component's `init` to attach its glass, including any added
later. Keep the page's `gleass.register()` call.

```gleam
import lustre/component

let widget = lustre.component(
  init: fn(_) { #(initial_model, gleass.observe()) },
  update: update,
  view: view,
  options: [component.adopt_styles(True)],
)
```

The effect adopts the glass styles. Here `component.adopt_styles(True)`
also brings the page's Tailwind or prebuilt CSS into the component.
You can instead supply those styles in the component itself.

The default picture behind clear glass is the document outside the shadow
tree. To draw a backdrop from inside it, use `glass.backdrop` with an
ancestor in the same tree. Effects that look up a selector in the document,
including `glass.follow`, `glass.light` and `sweep.begin`, cannot select
elements inside a shadow root.

## The examples' backdrop

Glass needs something behind it to bend. The examples here stand on a fine
grid and three coloured stripes, plain DOM: the engine takes its picture of
the page from the DOM, and it sees flat colours and borders, not gradients or
images.
