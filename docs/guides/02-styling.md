# Styling

The components are styled with [Tailwind CSS](https://tailwindcss.com) v4
classes, and every builder takes a `class` of your own on top. Pick one of two
setups.

## With Tailwind

Point Tailwind at the package's source, relative to your CSS file:

```css
@import "tailwindcss";
@source "../build/packages/gleass/src";

/* Optional: dark looks follow a `dark` class instead of the system's theme. */
@custom-variant dark (&:where(.dark, .dark *));
```

This site is set up this way.

## Without Tailwind

Load the prebuilt `build/packages/gleass/priv/static/gleass.css`. Copy it next
to your page, or import it through your bundler:

```js
import "../build/packages/gleass/priv/static/gleass.css"
```

It holds the classes the kit uses, and Tailwind's reset (preflight) scoped to
the kit's own elements, so the rest of your page keeps its styles. Classes you
pass to a component yourself must then come from your own CSS.

The kit's CSS sits in cascade layers (`theme`, `base`, `utilities`), and CSS
outside a layer always wins over CSS inside one. A rule of your own on a bare
element, such as `button { padding: 1rem }`, would restyle the kit's buttons:
scope those rules with a class, or put them in a layer.

## Clear and tinted glass

Most components come in two materials:

- **`glass.Clear`** is transparent glass that bends the page behind it.
- **`glass.Tinted`** is glass painted in the element's own CSS background
  colour, with light and shadow. Give it a class with a background, such as
  `bg-neutral-900 text-white`.

```gleam
button.new()
|> button.material(glass.Tinted)
|> button.class("bg-blue-600 text-white")
|> button.view([], [html.text("Continue")])
```

Until the glass has drawn its first frame, an element wears its own CSS look
(a frosted fill and a border); then the glass takes over. A browser without
WebGL2 keeps the CSS look.

## Dark looks

Dark looks follow a `dark` class on an ancestor, such as `<html class="dark">`.
The controls (switch, checkbox, slider) also follow a `data-theme="dark"` or
`data-theme="light"` around them, so a part of a page can be dark on its own:

```gleam
html.div([attribute.class("dark"), attribute("data-theme", "dark")], [
  switch.new("Wi-Fi") |> switch.view([]),
])
```

Switch, checkbox and slider also take `theme(glass.Dark)` or
`theme(glass.Light)` to fix their look whatever the page is.

## Fine-tuning the glass

`gleass/optics` tunes the glass itself: its tint colour, a line at the rim,
the frost, the bend, light and shadow. Most components take a list of optics,
later ones over earlier ones:

```gleam
card.new()
|> card.optics([optics.BorderAlpha(0.4), optics.Saturation(1.6)])
|> card.view([], [html.text("Vivid")])
```

## Tempo

Labels and icons that change come in over about 400 ms. `glass.set_tempo` is
an effect that makes it 250 ms for every glass on the page that has no `tempo`
of its own (buttons, button groups, menus, popovers, accordions and search
take one):

```gleam
fn update(model: Model, msg: Msg) -> #(Model, Effect(Msg)) {
  case msg {
    UserChoseQuick -> #(model, glass.set_tempo(glass.Quick))
  }
}
```
