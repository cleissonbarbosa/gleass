# State and effects

gleass is written for Lustre's architecture, so a few things work differently
from the React kit it comes from.

## The model owns the state

Components keep no state of their own that your app depends on. Your model
holds it, and the view renders it: whether a switch is on, the open card of an
accordion, the chosen layer of a search, an action button's `Pending` and
`Success`. Each component that can change says so with an `on_…` message.

Some components can also run on their own, from a `default_…` value, when your
app doesn't need to know: a switch with `default_checked(True)`, an accordion
with `default_value(["hours"])`.

## Accepting or refusing an edit

With a controlled checkbox, switch, segmented control or range slider, use
`on_change` to receive the proposed value. Your update can keep the current
value, accept the new one or clamp it. The control and its accessible state
follow the next render.

The handler cancels UI SDK's proposed change before it commits. This can also
suppress the DOM `input` and `change` events that a surrounding form would
otherwise receive, even when the model accepts the edit. Run any dependent
work in your update. Form submission still uses the value the model accepted.

## Imperative calls are effects

What the React kit did by calling a function, you do by returning an `Effect`
from `update`:

| Effect | What it does |
| --- | --- |
| `toast.show` | Shows a toast on the page's toaster |
| `toast.dismiss_all` | Clears every toast |
| `glass.follow` | Keeps the glass under a selector in step while CSS moves it |
| `glass.light` | Lights the glass under a selector once, for glass that landed by itself |
| `glass.set_tempo` | Makes labels and icons change quicker, or back |
| `sweep.begin`, `sweep.land` | Turns the page behind a wave |

```gleam
fn update(model: Model, msg: Msg) -> #(Model, Effect(Msg)) {
  case msg {
    UserSaved -> #(
      model,
      toast.new("Saved")
        |> toast.kind(toast.Success)
        |> toast.show,
    )
  }
}
```

## Async actions

An action button or a slide to confirm shows an action from start to end. Your
model holds its `State`: `Idle`, `Pending` while the work runs, `Success` when
it is done. A failure goes back to `Idle` with `failed(True)`, and the
component shakes and says so.

```gleam
fn update(model: Model, msg: Msg) -> #(Model, Effect(Msg)) {
  case msg {
    UserPressedDeploy -> #(Model(..model, deploy: action_button.Pending), deploy())
    DeployFinished(Ok(_)) -> #(Model(..model, deploy: action_button.Success), effect.none())
    DeployFinished(Error(_)) ->
      #(Model(..model, deploy: action_button.Idle, deploy_failed: True), effect.none())
  }
}
```

## Turning the page

A page sweep is begun at the action that starts it, and landed with the
message that changes the page, so the change happens behind the wave:

```gleam
UserPressedSign -> #(
  Model(..model, sign: action_button.Pending),
  effect.batch([
    sign_document(),
    sweep.new() |> sweep.from(sweep.Center) |> sweep.begin("sign", at: "#sign"),
  ]),
)
DocumentSigned -> #(model, sweep.land("sign", PageSigned))
PageSigned -> #(Model(..model, sign: action_button.Success), effect.none())
```

## How it works

The engine has no React in it, so it was not ported: it is copied as it is and
bundled with small bridges into the package. Lustre renders plain markup: a
glass element has a `<canvas data-glass-layer>` as its first child, and
components name their parts with `data-glass-…` attributes. One
`MutationObserver` attaches the engine and each component's bridge as those
elements come and go.

What JavaScript writes, Lustre never renders: a glass element's `style`, and
its canvas's `style`, `width` and `height`. Don't set those yourself, or
Lustre's next render would undo the motion.
