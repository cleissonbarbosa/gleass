# Accessibility and motion

The glass is drawn on a canvas that screen readers skip (`aria-hidden`). What
a component is and does lives in the DOM under it, in UI SDK's web
components.

## Keyboard and screen readers

UI SDK gives each component the roles, states and keys of its WAI-ARIA
pattern: a switch takes the space bar, tabs and a slider the arrow keys, a
dialog traps focus and closes on Escape, a select and a menu open from the
keyboard and jump to what you type, and F6 moves focus into the toasts and
back.

What only your app knows, you say:

- **Icon-only controls need a name.** Give an icon button an `aria_label`, a
  button group's icon item an `item_label`, a menu's trigger an `aria_label`.
- **Every control has a label.** Switches, checkboxes, sliders, selects,
  tabs and tab panels take theirs in `new`. A field ties its label,
  description and errors to its input, its text area or its file picker's
  button.
- **Messages your app shows go through the components.** An input's error is
  read out with the input, and a toast is announced.

## Reduced motion

With `prefers-reduced-motion: reduce`:

- the engine's springs go straight to where they're going, so glass no longer
  swells, stretches or wobbles;
- labels and icons that change fade in instead of rising out of a blur, and a
  spinner breathes instead of turning;
- the page sweep doesn't play: the page just changes.

Nothing else needs to be done in your app.

## Less transparency

Pass `solid(True)` to a button, input, text area, card, tab strip, dialog,
select, menu, dropdown menu or popover for an opaque surface. The glass
stops drawing. Tinted surfaces keep the `bg-*` colour you supplied. Both
`tabs` and `tab_panels` keep the selected highlight without the sliding lens.

You can change this setting while editing a field or using an open dialog.
The text, selection and focus stay in place. A dialog applies its setting
to the pane and its trigger button. Pass the same setting to the controls
inside it, for example with `input.solid(model.prefers_less_transparency)`.

```gleam
menu.new([html.text("Settings")])
|> menu.solid(model.prefers_less_transparency)
|> menu.view(items)
```

(`@media (prefers-reduced-transparency: reduce)` says what the system asks
for, where the browser supports it.)

## Forced colours

With `forced-colors: active`, glass canvases are hidden. Controls and panels
use the system palette and visible borders. Switches, checkboxes and sliders
use the same CSS as when WebGL2 is unavailable. Each switch's knob,
checkbox mark and slider thumb follows its control's state even while its
canvas is blank.

## Without WebGL2

Every glass element wears a CSS look of its own (a frosted fill, a border and
a shadow) until the glass draws its first frame. If WebGL2 is missing, or the
browser takes the context away, the CSS look keeps the page readable
and the controls usable.

## Shared contexts and recovery

A browser allows a page only a few WebGL contexts. The glass engine uses one
shared WebGL2 context and copies each result to the surface's own 2D canvas.
The controls share another, and all bent carousels share one for their ends.
At rest the engine stops drawing.

If the browser restores a lost context, the engine rebuilds its resources
and draws the glass again, including any surfaces mounted in the meantime.
If the shader cannot link, the CSS look stays for the rest of the page's
lifetime.
