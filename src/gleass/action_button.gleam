//// A button for one async action, whose arrow is a separate glass droplet
//// (GlassActionButton). Pressed, the droplet melts into the body and stays
//// merged while the action runs and after it succeeds:
////
//// ```text
//// idle      [ Deploy ]  ( → )      the arrow floats apart as a droplet
//// pending   [ Deploying     ◌ ]    merged; a spinner turns where the arrow was
//// success   [ Deployed      ✓ ]    still merged; a check draws itself in, and
////                                  the glass swells, stretching the label
//// ```
////
//// Use `phase` to track `Ready`, `Running`, `Succeeded` and `Failed` in a single
//// model field. A failed action shows `error_label` and can be retried.
////
//// With the original `state` API the button sends `on_press` from `Idle`, your update
//// sets `Pending` and runs it, then `Success`, or `Idle` with `failed` when it
//// fails (`error_label` takes the label's place until the next press). Set
//// `Idle` again to split the droplet off ("Start over"), on a timer of yours
//// to do it a while after a success.
////
//// ```gleam
//// action_button.new("Deploy")
//// |> action_button.state(model.deploy)
//// |> action_button.pending_label("Deploying")
//// |> action_button.success_label("Deployed")
//// |> action_button.on_press(UserPressedDeploy)
//// |> action_button.view([])
//// ```
////
//// To turn the page on a success (the original's `sweep`), begin a
//// `gleass/sweep` turn at the button as you set `Pending`, and `land` it with
//// the message that sets `Success`: the success lands behind the wave, with
//// whatever that message changes on the page.
////
//// ```gleam
//// UserPressedDeploy -> #(
////   Model(..model, deploy: action_button.Pending),
////   effect.batch([deploy(), sweep.new() |> sweep.begin("deploy", at: "#deploy")]),
//// )
//// DeployDone(Ok(_)) -> #(model, sweep.land("deploy", DeployLanded))
//// DeployLanded -> #(Model(..model, deploy: action_button.Success), effect.none())
//// ```
////
//// A label changes letter by letter, each letter out of a blur and the dark.
//// Without WebGL2 it is a plain button with a divider.

import gleam/float
import gleam/int
import gleam/list
import gleam/option.{type Option, None, Some}
import gleam/string
import gleass/glass
import lustre/attribute.{type Attribute, attribute}
import lustre/element.{type Element}
import lustre/element/html
import lustre/element/svg
import lustre/event

/// All four phases of an action. Use this with `phase` to include failure
/// in the model without a separate flag.
pub type Phase {
  Ready
  Running
  Succeeded
  Failed
}

/// The original three states. Use `Phase` when you need to show failure.
pub type State {
  Idle
  Pending
  Success
}

pub type Size {
  /// 32 px tall.
  Sm
  /// 40 px tall (default).
  Md
  /// 48 px tall.
  Lg
}

pub opaque type ActionButton(msg) {
  ActionButton(
    label: String,
    phase: Phase,
    on_press: Option(msg),
    pending_label: Option(String),
    success_label: Option(String),
    error_label: Option(String),
    icon: Option(Element(msg)),
    material: glass.Material,
    size: Size,
    tint: Option(Float),
    disabled: Bool,
    class: String,
  )
}

/// A button whose idle label, also its accessible name, is `label`.
pub fn new(label: String) -> ActionButton(msg) {
  ActionButton(
    label:,
    phase: Ready,
    on_press: None,
    pending_label: None,
    success_label: None,
    error_label: None,
    icon: None,
    material: glass.Clear,
    size: Md,
    tint: None,
    disabled: False,
    class: "",
  )
}

/// Render the phase from your model. Both `Ready` and `Failed` accept a press.
pub fn phase(button: ActionButton(msg), phase: Phase) -> ActionButton(msg) {
  ActionButton(..button, phase:)
}

/// The three-state form of `phase`. For a retry, combine `state(Idle)` with
/// `failed(True)` or use `phase(Failed)` on its own.
pub fn state(button: ActionButton(msg), state: State) -> ActionButton(msg) {
  phase(button, case state {
    Idle if button.phase == Failed -> Failed
    Idle -> Ready
    Pending -> Running
    Success -> Succeeded
  })
}

/// The last action failed: the idle label gives way to `error_label` until
/// the next press.
pub fn failed(button: ActionButton(msg), failed: Bool) -> ActionButton(msg) {
  case button.phase, failed {
    Ready, True -> phase(button, Failed)
    Failed, False -> phase(button, Ready)
    _, _ -> button
  }
}

/// The message sent when it is pressed while idle.
pub fn on_press(button: ActionButton(msg), msg: msg) -> ActionButton(msg) {
  ActionButton(..button, on_press: Some(msg))
}

/// The label while the action runs. Default: the idle label.
pub fn pending_label(
  button: ActionButton(msg),
  label: String,
) -> ActionButton(msg) {
  ActionButton(..button, pending_label: Some(label))
}

/// The label after the action succeeds. Default: the idle label.
pub fn success_label(
  button: ActionButton(msg),
  label: String,
) -> ActionButton(msg) {
  ActionButton(..button, success_label: Some(label))
}

/// The idle label after a failure, until the next press: say what went wrong
/// and that a press tries again. Default: the idle label.
pub fn error_label(
  button: ActionButton(msg),
  label: String,
) -> ActionButton(msg) {
  ActionButton(..button, error_label: Some(label))
}

/// The droplet's idle icon. Default: an arrow.
pub fn icon(
  button: ActionButton(msg),
  icon: Element(msg),
) -> ActionButton(msg) {
  ActionButton(..button, icon: Some(icon))
}

/// `Clear` (default) or `Tinted`, which takes the button's own `bg-*` class.
pub fn material(
  button: ActionButton(msg),
  material: glass.Material,
) -> ActionButton(msg) {
  ActionButton(..button, material:)
}

pub fn size(button: ActionButton(msg), size: Size) -> ActionButton(msg) {
  ActionButton(..button, size:)
}

/// Clear glass: how much tint covers the backdrop (0–1).
pub fn tint(button: ActionButton(msg), tint: Float) -> ActionButton(msg) {
  ActionButton(..button, tint: Some(tint))
}

pub fn disabled(
  button: ActionButton(msg),
  disabled: Bool,
) -> ActionButton(msg) {
  ActionButton(..button, disabled:)
}

/// Classes of your own: a `bg-*` and `text-*` for tinted glass.
/// Each call adds to the classes already given.
pub fn class(button: ActionButton(msg), class: String) -> ActionButton(msg) {
  ActionButton(..button, class: string.trim(button.class <> " " <> class))
}

/// The button. Your attributes go on the `<button>`.
pub fn view(
  button: ActionButton(msg),
  attributes: List(Attribute(msg)),
) -> Element(msg) {
  let s = sizes(button.size)
  let label = case button.phase {
    Running -> option.unwrap(button.pending_label, button.label)
    Succeeded -> option.unwrap(button.success_label, button.label)
    Failed -> option.unwrap(button.error_label, button.label)
    Ready -> button.label
  }
  let key = case button.phase {
    Ready -> "idle"
    Running -> "pending"
    Succeeded -> "success"
    Failed -> "failed"
  }
  // The two phases that can be pressed share the same idle glass.
  let state = case button.phase {
    Ready | Failed -> Idle
    Running -> Pending
    Succeeded -> Success
  }
  let layer =
    glass.layer()
    |> glass.material(button.material)
    |> glass.droplet(case state {
      Idle -> glass.Apart
      _ -> glass.Merged
    })
    // A success swells the glass once, and it stays swollen until the label
    // and the check are in, and this much longer.
    |> glass.pulse_hold(swollen(label))
  let layer = case state {
    Success -> glass.pulse(layer, 1)
    _ -> layer
  }
  let layer = case button.tint {
    Some(tint) -> glass.tint(layer, tint)
    None -> layer
  }
  let status = case button.phase {
    Running -> option.unwrap(button.pending_label, "")
    Succeeded -> option.unwrap(button.success_label, "")
    Failed -> option.unwrap(button.error_label, "")
    Ready -> ""
  }
  html.button(
    list.flatten([
      [
        attribute.type_("button"),
        glass.host(),
        attribute("data-glass-action", ""),
        // Always the quick tempo: the label and the check come in over 250 ms
        // on a strong ease-out.
        glass.tempo(glass.Quick),
        attribute("data-state", case state {
          Idle -> "idle"
          Pending -> "pending"
          Success -> "success"
        }),
        attribute("aria-busy", case state {
          Pending -> "true"
          _ -> "false"
        }),
        attribute.class(
          [
            "inline-flex shrink-0 cursor-pointer items-center rounded-full font-semibold whitespace-nowrap outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:cursor-default",
            s.host,
            s.merged_pad,
            fallback(button.material),
            button.class,
          ]
          |> list.filter(fn(part) { part != "" })
          |> string.join(" "),
        ),
      ],
      case state {
        Idle -> []
        _ -> [attribute("aria-disabled", "true")]
      },
      case button.disabled {
        True -> [attribute.disabled(True)]
        False -> []
      },
      case button.on_press, state, button.disabled {
        Some(msg), Idle, False -> [event.on_click(msg)]
        _, _, _ -> []
      },
      attributes,
    ]),
    [
      glass.view(layer),
      // The label's box is 16px larger than the text on every side and fades
      // out over its outer 8px: a letter's blur has room, and is never cut
      // off at a hard edge. Its width springs to fit the new text.
      html.span(
        [
          attribute.aria_hidden(True),
          attribute("data-glass-action-label", ""),
          attribute("data-glass-fit", ""),
          attribute.class(
            "relative -m-4 box-content inline-flex overflow-hidden p-4 transition-[width] "
            <> ease,
          ),
        ],
        [
          html.span(
            [
              attribute("data-glass-fit-sizer", ""),
              attribute.class("invisible absolute"),
            ],
            [html.text(label)],
          ),
          glass.swap_letters(key, label),
        ],
      ),
      // Apart, the body keeps the droplet and its gap free at its end; merged,
      // just the icon's slot. The difference springs closed.
      html.span(
        [
          attribute.aria_hidden(True),
          attribute.class(
            "shrink-0 transition-[width] "
            <> ease
            <> " "
            <> case state {
              Idle -> s.spacer
              _ -> "w-0"
            },
          ),
        ],
        [],
      ),
      // Divider for the plain CSS look; hidden once the glass draws the
      // droplet itself.
      ..list.append(
        case state {
          Idle -> [
            html.span(
              [
                attribute.aria_hidden(True),
                attribute("data-glass-fallback", ""),
                attribute.class(
                  "pointer-events-none absolute inset-y-2 w-px bg-current opacity-20 "
                  <> s.divider,
                ),
              ],
              [],
            ),
          ]
          _ -> []
        },
        [
          // Merged, the icon sits by the label as an icon in a button does: 3
          // px in from the droplet's centre.
          html.span(
            [
              attribute.aria_hidden(True),
              attribute("data-glass-drop", ""),
              attribute.class(
                "pointer-events-none absolute top-0 right-0 flex items-center justify-center transition-[translate] [&_svg]:shrink-0 "
                <> ease
                <> " "
                <> s.drop
                <> case state {
                  Idle -> ""
                  _ -> " [translate:-3px]"
                },
              ),
            ],
            [
              glass.swap(key, case state {
                Pending -> spinner()
                Success -> check()
                Idle -> option.unwrap(button.icon, arrow())
              }),
            ],
          ),
          html.span([attribute.class("sr-only")], [html.text(button.label)]),
          html.span([attribute.role("status"), attribute.class("sr-only")], [
            html.text(status),
          ]),
        ],
      )
    ],
  )
}

type Sizes {
  Sizes(
    host: String,
    drop: String,
    merged_pad: String,
    spacer: String,
    divider: String,
  )
}

// The droplet is as tall as the button. Apart, the body keeps 1.625 × that
// free at its end (droplet + gap); merged, just the icon's slot.
fn sizes(size: Size) -> Sizes {
  case size {
    Sm ->
      Sizes(
        host: "h-8 pl-4 text-[13px]",
        drop: "size-8 [&_svg]:size-3.5",
        merged_pad: "pr-[30px]",
        spacer: "w-[22px]",
        divider: "right-[32px]",
      )
    Md ->
      Sizes(
        host: "h-10 pl-5 text-sm",
        drop: "size-10 [&_svg]:size-4",
        merged_pad: "pr-[36px]",
        spacer: "w-[29px]",
        divider: "right-[40px]",
      )
    Lg ->
      Sizes(
        host: "h-12 pl-6 text-[15px]",
        drop: "size-12 [&_svg]:size-[18px]",
        merged_pad: "pr-[42px]",
        spacer: "w-[36px]",
        divider: "right-[48px]",
      )
  }
}

// Letter by letter: each letter takes 0.25 s and starts 0.01 s after the one
// before it; the check has drawn itself 0.54 s in. The glass holds its swell
// until both are in, and 0.6 s longer.
fn swollen(label: String) -> Float {
  let letters = int.to_float(int.max(0, string.length(label) - 1))
  let seconds = float.max(0.25 +. 0.01 *. letters, 0.54) +. 0.6
  // In hundredths: what is written stays short (1.14, not 1.1400000000000001).
  int.to_float(float.round(seconds *. 100.0)) /. 100.0
}

// The look before the glass draws (first paint, and the permanent look without
// WebGL2). Text follows the glass's own tone once it draws.
fn fallback(material: glass.Material) -> String {
  case material {
    glass.Clear ->
      "border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900"
    glass.Tinted -> ""
  }
}

const ease =
  "duration-300 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none"

fn stroke(stroke_width: String, children: List(Element(msg))) -> Element(msg) {
  svg.svg(
    [
      attribute("viewBox", "0 0 24 24"),
      attribute("fill", "none"),
      attribute("stroke", "currentColor"),
      attribute("stroke-linecap", "round"),
      attribute("stroke-linejoin", "round"),
      attribute("stroke-width", stroke_width),
      attribute.aria_hidden(True),
    ],
    children,
  )
}

// Optically centred: the head carries the weight, so the arrow sits one unit
// left of the box centre and reads as centred in the droplet.
fn arrow() -> Element(msg) {
  stroke("2", [
    svg.path([attribute("d", "M4 12h14")]),
    svg.path([attribute("d", "m11 5 7 7-7 7")]),
  ])
}

fn spinner() -> Element(msg) {
  svg.svg(
    [
      attribute("viewBox", "0 0 24 24"),
      attribute("fill", "none"),
      attribute("stroke", "currentColor"),
      attribute("stroke-linecap", "round"),
      attribute("stroke-linejoin", "round"),
      attribute("stroke-width", "2.5"),
      attribute("data-glass-spin", ""),
      attribute.aria_hidden(True),
    ],
    [svg.path([attribute("d", "M21 12a9 9 0 1 1-6.22-8.56")])],
  )
}

fn check() -> Element(msg) {
  stroke("2.5", [
    svg.path([
      attribute("data-glass-draw", ""),
      attribute("d", "M4.5 12.75l6 6 9-13.5"),
    ]),
  ])
}
