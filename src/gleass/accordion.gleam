//// An accordion of glass. Two of them:
////
//// - `Pills` (default): a list of glass pills that each open into a card.
////   Press a pill and it grows, in width and height together, into a card
////   that holds its content, while the other pills make room. Up and down
////   buttons step from card to card without closing one, and a close button,
////   or Escape, hands the card back to its pill.
//// - `Tiles`: a block of glass tiles that lie against each other and part to
////   let one open, for questions and answers. Pressing an open tile closes it.
////
//// ```gleam
//// let faq = accordion.new() |> accordion.on_change(UserOpened)
//// accordion.view(faq, [
////   accordion.previous("Previous", ""),
////   accordion.next("Next", ""),
////   accordion.pills("", [
////     accordion.item(faq, "salah", [html.text("Salah")], [html.text("…")]),
////     accordion.item(faq, "sawm", [html.text("Sawm")], [html.text("…")]),
////   ]),
////   accordion.close("Close", ""),
//// ])
//// ```
////
//// The buttons are yours to place, with classes (they show only while a card
//// is open); leave them out and Escape, or another pill, still closes a card.
//// Tiles take their items as the accordion's own children, with no list and
//// no buttons.
////
//// Both wear the glass of everything that opens over the page (a dialog's
//// pane): they frost and bend the page behind them, so put the accordion over
//// something. UI SDK's `ui-accordion` owns the behaviour (the open items, the
//// keyboard, headings, ARIA, find in page); the kit's engine owns the
//// material. Without WebGL2 the pills and the tiles are plain frosted panels.

import gleam/dynamic/decode
import gleam/float
import gleam/json
import gleam/list
import gleam/option.{type Option, None, Some}
import gleam/string
import gleass/button
import gleass/glass.{type Tempo}
import gleass/internal/control
import gleass/optics.{type Optic}
import lustre/attribute.{type Attribute, attribute}
import lustre/element.{type Element}
import lustre/element/html
import lustre/element/svg

pub type Variant {
  Pills
  Tiles
}

pub opaque type Accordion(msg) {
  Accordion(
    variant: Variant,
    value: Option(List(String)),
    default_value: List(String),
    on_change: Option(fn(List(String)) -> msg),
    multiple: Bool,
    collapsible: Bool,
    disabled: Bool,
    hidden_until_found: Bool,
    keep_mounted: Bool,
    bounce: Bool,
    tempo: Option(Tempo),
    tint: Option(Float),
    blur: Option(Float),
    optics: List(Optic),
    attributes: List(Attribute(msg)),
    class: String,
  )
}

/// A pills accordion, every item closed, one open at a time.
pub fn new() -> Accordion(msg) {
  Accordion(
    variant: Pills,
    value: None,
    default_value: [],
    on_change: None,
    multiple: False,
    collapsible: True,
    disabled: False,
    hidden_until_found: False,
    keep_mounted: False,
    bounce: True,
    tempo: None,
    tint: None,
    blur: None,
    optics: [],
    attributes: [],
    class: "",
  )
}

pub fn variant(accordion: Accordion(msg), variant: Variant) -> Accordion(msg) {
  Accordion(..accordion, variant:)
}

/// The open items' values, kept by your model. Leave it out and the accordion
/// keeps them itself (`default_value`).
pub fn value(accordion: Accordion(msg), value: List(String)) -> Accordion(msg) {
  Accordion(..accordion, value: Some(value))
}

/// The items open at first, when the accordion keeps them itself.
pub fn default_value(
  accordion: Accordion(msg),
  value: List(String),
) -> Accordion(msg) {
  Accordion(..accordion, default_value: value)
}

/// Items want to open or close: the open items' values they ask for.
pub fn on_change(
  accordion: Accordion(msg),
  on_change: fn(List(String)) -> msg,
) -> Accordion(msg) {
  Accordion(..accordion, on_change: Some(on_change))
}

/// Several items can be open at once.
pub fn multiple(accordion: Accordion(msg), multiple: Bool) -> Accordion(msg) {
  Accordion(..accordion, multiple:)
}

/// `False` keeps one item open (default `True`).
pub fn collapsible(
  accordion: Accordion(msg),
  collapsible: Bool,
) -> Accordion(msg) {
  Accordion(..accordion, collapsible:)
}

/// No item opens or closes. The triggers stay focusable.
pub fn disabled(accordion: Accordion(msg), disabled: Bool) -> Accordion(msg) {
  Accordion(..accordion, disabled:)
}

/// Closed contents stay in the page, so the browser's find in page can match
/// their text and open them.
pub fn hidden_until_found(
  accordion: Accordion(msg),
  hidden_until_found: Bool,
) -> Accordion(msg) {
  Accordion(..accordion, hidden_until_found:)
}

/// Tiles: whether the height goes a little past its size before it settles
/// (default `True`). `False`: it settles without a bounce.
/// Closed items keep their content in the page, hidden, so what is in it
/// keeps its state (a draft in a field). By default a closed item's content
/// leaves the page.
pub fn keep_mounted(
  accordion: Accordion(msg),
  keep_mounted: Bool,
) -> Accordion(msg) {
  Accordion(..accordion, keep_mounted:)
}

pub fn bounce(accordion: Accordion(msg), bounce: Bool) -> Accordion(msg) {
  Accordion(..accordion, bounce:)
}

/// `Quick`: a pill grows into its card in 300 ms and shrinks in 250, tiles
/// part and close in 250 with a subtler bounce (Emil Kowalski's timings), not
/// 450 ms and about 650. Default: the page's tempo for the motion (the label's
/// and the content's fades follow the tempo set here).
pub fn tempo(accordion: Accordion(msg), tempo: Tempo) -> Accordion(msg) {
  Accordion(..accordion, tempo: Some(tempo))
}

/// How much tint covers the page (0–1, default 0.6: white on a light page,
/// black on a dark one).
pub fn tint(accordion: Accordion(msg), tint: Float) -> Accordion(msg) {
  Accordion(..accordion, tint: Some(tint))
}

/// How much the page is frosted, in px like CSS `blur()` (default 10.25).
pub fn blur(accordion: Accordion(msg), blur: Float) -> Accordion(msg) {
  Accordion(..accordion, blur: Some(blur))
}

/// Fine-tuning of the glass, added over the accordion's own.
pub fn optics(
  accordion: Accordion(msg),
  optics: List(Optic),
) -> Accordion(msg) {
  Accordion(..accordion, optics: list.append(accordion.optics, optics))
}

/// Each call adds to the classes already given.
pub fn class(accordion: Accordion(msg), class: String) -> Accordion(msg) {
  Accordion(..accordion, class: glass.add_class(accordion.class, class))
}

/// Adds attributes to the `ui-accordion` around the items.
pub fn attributes(
  accordion: Accordion(msg),
  attributes: List(Attribute(msg)),
) -> Accordion(msg) {
  Accordion(
    ..accordion,
    attributes: list.append(accordion.attributes, attributes),
  )
}

// ── The look ──────────────────────────────────────────────────────────────

/// A tile at rest, in CSS, so the first paint is right before any script
/// runs. Alone at an end of the block its outer corners are round; open, all
/// four are, it keeps 10 px to each side, and the tile above and the tile
/// below round the corners that face it. Two closed tiles overlap by 1 px, so
/// their lines do not double. (The spring writes the same values inline while
/// it moves, and lets go once it rests.)
const tile =
  "px-6 rounded-none first:rounded-t-[18px] last:rounded-b-[18px] data-[open]:my-[10px] data-[open]:rounded-[18px] [[data-open]+&]:rounded-t-[18px] has-[+[data-open]]:rounded-b-[18px] [[data-closed]+&]:data-[closed]:-mt-px"

/// The look before the glass draws (first paint, and the permanent look
/// without WebGL2). Text follows the glass's own tone once it draws.
const fallback =
  "border border-black/8 bg-white/(--glass-accordion-tint) text-neutral-900 backdrop-blur-(--glass-accordion-blur) backdrop-saturate-150 dark:border-white/8 dark:bg-black/(--glass-accordion-tint) dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900"

/// The answer clears as it comes: 0.3 s, from a 2 px blur and nothing to
/// sharp, and back as it goes.
const answer =
  "transition-[opacity,filter] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-[closed]/panel:opacity-0 group-data-[closed]/panel:blur-[2px] group-data-[starting-style]/panel:opacity-0 group-data-[starting-style]/panel:blur-[2px] motion-reduce:blur-none! motion-reduce:transition-none"

/// A pill at rest, in CSS: it is as large as what it shows. Closed that is its
/// label, a pill 56 px tall; open it is its content, a card up to 400 px wide.
const pill = "group/item w-fit rounded-[28px]"

const frost =
  "bg-white/(--glass-accordion-tint) text-neutral-900 ring-1 ring-black/8 backdrop-blur-(--glass-accordion-blur) backdrop-saturate-150 dark:bg-black/(--glass-accordion-tint) dark:text-white dark:ring-white/8 data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900"

const heading =
  "flex rounded-[inherit] group-data-[open]/item:absolute group-data-[open]/item:start-0 group-data-[open]/item:top-0"

/// The label gets out of the way at once, and returns only after the card has
/// mostly shrunk back, so it never spills over the card.
const label =
  "flex h-14 w-max origin-left cursor-pointer items-center gap-3 rounded-[inherit] ps-3.5 pe-8 text-left text-base font-medium whitespace-nowrap outline-none transition-[opacity,scale,visibility] delay-[200ms,200ms,0s] duration-[300ms,300ms,0s] ease-out focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#3291FF] group-data-[open]/item:invisible group-data-[open]/item:scale-90 group-data-[open]/item:opacity-0 group-data-[open]/item:delay-[0s,0s,150ms] group-data-[open]/item:duration-[150ms,150ms,0s] data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 motion-reduce:group-data-[open]/item:scale-100 rtl:origin-right"

const label_quick =
  "flex h-14 w-max origin-left cursor-pointer items-center gap-3 rounded-[inherit] ps-3.5 pe-8 text-left text-base font-medium whitespace-nowrap outline-none transition-[opacity,scale,visibility] delay-[150ms,150ms,0s] duration-[150ms,150ms,0s] ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#3291FF] group-data-[open]/item:invisible group-data-[open]/item:scale-90 group-data-[open]/item:opacity-0 group-data-[open]/item:delay-[0s,0s,150ms] group-data-[open]/item:duration-[150ms,150ms,0s] data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 motion-reduce:group-data-[open]/item:scale-100 rtl:origin-right"

/// The card's content is sized by its own text, not by the pill it grows out
/// of. (It stays to be seen until the card has shrunk back.)
const card =
  "group/panel absolute start-0 top-0 w-max max-w-[min(25rem,100cqw-5rem)] rounded-[inherit] outline-none transition-[visibility] duration-[450ms] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#3291FF] data-[open]:relative data-[closed]:not-[[hidden=until-found]]:invisible motion-reduce:transition-none"

const card_quick =
  "group/panel absolute start-0 top-0 w-max max-w-[min(25rem,100cqw-5rem)] rounded-[inherit] outline-none transition-[visibility] duration-[250ms] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#3291FF] data-[open]:relative data-[closed]:not-[[hidden=until-found]]:invisible motion-reduce:transition-none"

/// The content leaves fast, and arrives once the card has room for it.
const content =
  "flex flex-col gap-3 p-7 text-base text-pretty transition-[opacity,translate] delay-150 duration-[400ms] ease-out group-data-[closed]/panel:translate-y-4 group-data-[closed]/panel:opacity-0 group-data-[closed]/panel:delay-0 group-data-[closed]/panel:duration-150 group-data-[starting-style]/panel:translate-y-4 group-data-[starting-style]/panel:opacity-0 motion-reduce:group-data-[closed]/panel:translate-y-0 motion-reduce:group-data-[starting-style]/panel:translate-y-0"

const content_quick =
  "flex flex-col gap-3 p-7 text-base text-pretty transition-[opacity,translate] delay-100 duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-data-[closed]/panel:translate-y-4 group-data-[closed]/panel:opacity-0 group-data-[closed]/panel:delay-0 group-data-[closed]/panel:duration-[120ms] group-data-[starting-style]/panel:translate-y-4 group-data-[starting-style]/panel:opacity-0 motion-reduce:group-data-[closed]/panel:translate-y-0 motion-reduce:group-data-[starting-style]/panel:translate-y-0"

/// The span around an up, down or close button: it shows the button only
/// while a card is open.
const control =
  "inline-flex shrink-0 scale-90 opacity-0 transition-[opacity,scale] duration-150 ease-out data-[shown]:scale-100 data-[shown]:opacity-100 data-[shown]:duration-[250ms,150ms] motion-reduce:scale-100"

/// What a pill's and a tile's glass leaves out of its picture of the page:
/// the other pills and the buttons, the other tiles (they move too).
const pills_except = "[data-glass-accordion-item],[data-glass-accordion-control]"

const tiles_except = "[data-glass-accordion-item]"

const shadow =
  "pointer-events-none absolute inset-0 rounded-[inherit] shadow-[0_1px_2px_rgb(0_0_0/0.05)]"

// ── The parts ─────────────────────────────────────────────────────────────

/// The accordion: `ui-accordion` around whatever you place in it. Pills: the
/// `pills` and the buttons. Tiles: the items themselves.
pub fn view(
  accordion: Accordion(msg),
  children: List(Element(msg)),
) -> Element(msg) {
  let #(variant, classes) = case accordion.variant {
    Pills -> #(
      [
        attribute("data-glass-accordion-root", "pills"),
        attribute("data-glass-accordion", ""),
      ],
      "@container relative isolate w-full",
    )
    Tiles -> #(
      [attribute("data-glass-accordion-root", "tiles")],
      "flex w-full flex-col",
    )
  }
  element.element(
    ui_tag(),
    list.flatten([
      variant,
      [attribute.class(join([classes, accordion.class]))],
      root_state(accordion),
      look(accordion),
      accordion.attributes,
    ]),
    children,
  )
}

fn root_state(accordion: Accordion(msg)) -> List(Attribute(msg)) {
  [
    case accordion.value {
      Some(value) ->
        Some(attribute.property("value", json.array(value, json.string)))
      None -> None
    },
    case accordion.default_value {
      [] -> None
      value -> Some(attribute("default-value", string.join(value, ",")))
    },
    case accordion.on_change {
      Some(on_change) ->
        Some(control.change(
          "valuechange",
          decode.at(["detail", "value"], decode.list(decode.string))
            |> decode.map(on_change),
          controlled: option.is_some(accordion.value),
        ))
      None -> None
    },
    on(accordion.multiple, attribute("multiple", "")),
    on(!accordion.collapsible, attribute("collapsible", "false")),
    on(accordion.disabled, attribute("disabled", "")),
    on(accordion.hidden_until_found, attribute("hidden-until-found", "")),
    on(accordion.keep_mounted, attribute("keep-mounted", "")),
    on(!accordion.bounce, attribute("data-glass-accordion-bounce", "false")),
    option.map(accordion.tempo, fn(tempo) {
      attribute("data-glass-accordion-tempo", glass.tempo_name(tempo))
    }),
  ]
  |> option.values
}

/// The tint and frost the pills and tiles show before their glass draws: the
/// defaults are in the page's stylesheet, so only yours are written here.
fn look(accordion: Accordion(msg)) -> List(Attribute(msg)) {
  [
    option.map(accordion.tint, fn(tint) {
      #(
        "--glass-accordion-tint",
        float.to_string(float.clamp(tint, 0.0, 1.0) *. 100.0) <> "%",
      )
    }),
    option.map(accordion.blur, fn(blur) {
      #("--glass-accordion-blur", float.to_string(float.max(blur, 0.0)) <> "px")
    }),
  ]
  |> option.values
  |> list.map(fn(pair) { attribute.style(pair.0, pair.1) })
}

/// The pills, one under the other, each as wide as its own label. (The tiles
/// need no list.)
pub fn pills(class: String, items: List(Element(msg))) -> Element(msg) {
  html.div(
    [
      attribute.role("list"),
      attribute.class(join(["flex flex-col items-start gap-3", class])),
    ],
    items,
  )
}

/// One item: a trigger, its label, and the content it opens. `value` names it
/// in the accordion's value.
pub fn item(
  accordion: Accordion(msg),
  value: String,
  label: List(Element(msg)),
  content: List(Element(msg)),
) -> Element(msg) {
  item_view(accordion, value, False, "", None, label, content)
}

/// An item that can't open or close. Its trigger stays focusable.
pub fn disabled_item(
  accordion: Accordion(msg),
  value: String,
  label: List(Element(msg)),
  content: List(Element(msg)),
) -> Element(msg) {
  item_view(accordion, value, True, "", None, label, content)
}

/// `item`, with what it can't say: whether it can open and close, classes
/// of its own (on the pill or tile), and an icon in place of its own (the
/// tile's chevron, the pill's plus). The trigger's button says whether the
/// item is open with `aria-expanded`, for an icon that turns.
///
/// ```gleam
/// accordion.item_with(faq, "billing", [html.text("Billing")], answer,
///   disabled: False,
///   class: "border-l-2 border-blue-500",
///   icon: Some(icon.receipt()),
/// )
/// ```
pub fn item_with(
  accordion: Accordion(msg),
  value: String,
  label: List(Element(msg)),
  content: List(Element(msg)),
  disabled disabled: Bool,
  class class: String,
  icon icon: Option(Element(msg)),
) -> Element(msg) {
  item_view(accordion, value, disabled, class, icon, label, content)
}

fn item_view(
  accordion: Accordion(msg),
  value: String,
  disabled: Bool,
  class: String,
  own_icon: Option(Element(msg)),
  label_children: List(Element(msg)),
  content_children: List(Element(msg)),
) -> Element(msg) {
  let quick = accordion.tempo == Some(glass.Quick)
  let disabled = option.values([on(disabled, attribute("disabled", ""))])
  case accordion.variant {
    Tiles ->
      element.element(
        "ui-accordion-item",
        [
          glass.host(),
          attribute("data-glass-accordion-item", ""),
          attribute.value(value),
          attribute.class(join([tile, fallback, class])),
          ..disabled
        ],
        [
          // The glass layer must be the host's first child.
          glass.view(layer(accordion, 0, tiles_except)),
          // A slight shadow, under the glass: an outer box-shadow never
          // paints inside its own box.
          under(),
          element.element("ui-accordion-header", [attribute.class("flex")], [
            element.element("ui-accordion-trigger", [], [
              html.button(
                [
                  attribute.type_("button"),
                  attribute.class(
                    "group/trigger flex flex-1 cursor-pointer items-start justify-between gap-4 rounded-lg py-2.5 text-left text-base font-semibold outline-none hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] data-[disabled]:cursor-not-allowed data-[disabled]:no-underline data-[disabled]:opacity-40",
                  ),
                ],
                list.append(label_children, [
                  case own_icon {
                    Some(own) -> own_icon_view("mt-1", own)
                    None ->
                      icon(
                        "pointer-events-none mt-1 size-4 shrink-0 opacity-60 transition-transform duration-200 group-aria-expanded/trigger:rotate-180 motion-reduce:transition-none",
                        "2",
                        [svg.path([attribute("d", "m6 9 6 6 6-6")])],
                      )
                  },
                ]),
              ),
            ]),
          ]),
          // (It stays to be seen until the spring has closed it: 0.7 s covers
          // the bounce, 0.4 s when quick.)
          element.element(
            "ui-accordion-panel",
            [
              attribute("data-glass-accordion-panel", ""),
              attribute.class(
                "group/panel overflow-hidden transition-[visibility] "
                <> case quick {
                  True -> "duration-400"
                  False -> "duration-700"
                }
                <> " data-[closed]:not-[[hidden=until-found]]:invisible motion-reduce:transition-none",
              ),
            ],
            [
              html.div(
                [
                  attribute.class(
                    "pb-2.5 text-base leading-relaxed text-current/70 "
                    <> answer,
                  ),
                ],
                content_children,
              ),
            ],
          ),
        ],
      )
    Pills ->
      element.element(
        "ui-accordion-item",
        [
          attribute.role("listitem"),
          glass.host(),
          attribute("data-glass-accordion-item", value),
          attribute.value(value),
          attribute.class(join([pill, frost, class])),
          ..disabled
        ],
        [
          // The glass layer must be the host's first child.
          glass.view(layer(accordion, 320, pills_except)),
          under(),
          // What the pill shows is cut to its shape while it grows. (Not the
          // pill itself: its glass reaches past its edge.)
          html.div(
            [
              attribute("data-glass-accordion-clip", ""),
              attribute.class(
                "relative size-full overflow-hidden rounded-[inherit]",
              ),
            ],
            [
              element.element(
                "ui-accordion-header",
                [
                  attribute("data-glass-accordion-heading", ""),
                  attribute.class(heading),
                ],
                [
                  element.element("ui-accordion-trigger", [], [
                    html.button(
                      [
                        attribute.type_("button"),
                        attribute.class(case quick {
                          True -> label_quick
                          False -> label
                        }),
                      ],
                      [
                        case own_icon {
                          Some(own) -> own_icon_view("", own)
                          None ->
                            icon("pointer-events-none size-7 shrink-0", "1.5", [
                              svg.circle([
                                attribute("cx", "12"),
                                attribute("cy", "12"),
                                attribute("r", "10"),
                              ]),
                              svg.path([attribute("d", "M8 12h8M12 8v8")]),
                            ])
                        },
                        ..label_children
                      ],
                    ),
                  ]),
                ],
              ),
              // A card takes focus as it opens.
              element.element(
                "ui-accordion-panel",
                [
                  attribute("data-glass-accordion-panel", ""),
                  attribute("tabindex", "-1"),
                  attribute.class(case quick {
                    True -> card_quick
                    False -> card
                  }),
                ],
                [
                  html.div(
                    [
                      attribute.class(case quick {
                        True -> content_quick
                        False -> content
                      }),
                    ],
                    content_children,
                  ),
                ],
              ),
            ],
          ),
        ],
      )
  }
}

/// Opens the item above the open one, without closing the card. Dimmed when
/// there is none. `label` is its accessible name.
pub fn previous(label: String, class: String) -> Element(msg) {
  step("-1", label, class, step_icon("m18 15-6-6-6 6"))
}

/// Opens the item below the open one, without closing the card. Dimmed when
/// there is none.
pub fn next(label: String, class: String) -> Element(msg) {
  step("1", label, class, step_icon("m6 9 6 6 6-6"))
}

/// Closes the open card, and focus returns to its pill.
pub fn close(label: String, class: String) -> Element(msg) {
  step("close", label, class, step_icon("M18 6 6 18M6 6l12 12"))
}

/// `previous`, showing an icon of yours (about 20 px).
pub fn previous_with(
  label: String,
  class: String,
  icon: Element(msg),
) -> Element(msg) {
  step("-1", label, class, own_icon_view("", icon))
}

/// `next`, showing an icon of yours.
pub fn next_with(
  label: String,
  class: String,
  icon: Element(msg),
) -> Element(msg) {
  step("1", label, class, own_icon_view("", icon))
}

/// `close`, showing an icon of yours.
pub fn close_with(
  label: String,
  class: String,
  icon: Element(msg),
) -> Element(msg) {
  step("close", label, class, own_icon_view("", icon))
}

fn step_icon(path: String) -> Element(msg) {
  icon("pointer-events-none", "2.5", [svg.path([attribute("d", path)])])
}

/// An icon of yours, where one of ours would be: out of the pointer's way.
fn own_icon_view(class: String, own: Element(msg)) -> Element(msg) {
  html.span(
    [
      attribute.aria_hidden(True),
      attribute.class(
        join([
          "pointer-events-none flex shrink-0 items-center",
          class,
        ]),
      ),
    ],
    [own],
  )
}

/// An up, down or close button: the kit's own glass button, as a 36 px disc.
/// It is there only while a card is open: the span around it fades and grows
/// it in, and carries your classes. (JS shows it and dims it: see
/// js/accordion.ts.)
fn step(
  kind: String,
  label: String,
  class: String,
  glyph: Element(msg),
) -> Element(msg) {
  html.span(
    [
      attribute("data-glass-accordion-step", kind),
      attribute.class(join([control, class])),
    ],
    [
      button.new()
      |> button.pull(False)
      |> button.class(
        "size-9! px-0! after:absolute after:-inset-1 [&_svg]:size-5!",
      )
      |> button.view_as(
        fn(attributes, children) {
          // (Not `disabled` alone: a disabled button drops focus to the page
          // when the last step reaches the end.)
          element.element(
            "ui-button",
            [attribute("focusable-when-disabled", "")],
            [
              html.button(attributes, children),
            ],
          )
        },
        [
          attribute.type_("button"),
          attribute("data-glass-accordion-control", ""),
          attribute.aria_label(label),
        ],
        [glyph],
      ),
    ],
  )
}

/// The accordion's own glass: that of every surface that opens over the page
/// (a dialog's pane and a popup's surfaces have the same values). Card's
/// saturation under a 60% tint, a 10.25 px frost that lets 11% of the sharp
/// page through and is a little heavier at the rim, a bend that stays close
/// to the edge, and a 0.3 px line: black at 8% on light glass, white at 79%
/// on dark. No light of its own: a pill, a card and a tile are surfaces.
fn layer(accordion: Accordion(msg), x: Int, except: String) -> glass.Layer {
  let tint = option.unwrap(accordion.tint, 0.6)
  glass.layer()
  |> glass.tint(tint)
  |> glass.blur(option.unwrap(accordion.blur, 10.25))
  |> glass.swell(False)
  |> glass.slack(x:, y: 256)
  |> glass.except(except)
  |> glass.optics([
    optics.BendMode(optics.Radial),
    optics.BorderColor("#000000"),
    optics.BorderAlpha(0.08),
    optics.BorderWidth(0.3),
    optics.FrostMix(0.89),
    optics.FrostEdge(1.15),
    optics.Saturation(1.5),
    optics.Refraction(1.0),
    optics.BendDepth(0.7),
    optics.BendCurve(12.0),
    optics.Dispersion(0.0),
    optics.Magnify(0.0),
    optics.Light(0.0),
    optics.CursorLight(False),
    optics.Shadow(0.0),
    optics.Dark([
      optics.DarkTintColor("#000000"),
      optics.DarkBorderColor("#ffffff"),
      optics.DarkBorderAlpha(0.79),
      optics.DarkTint(tint),
    ]),
    ..accordion.optics
  ])
}

fn under() -> Element(msg) {
  html.span(
    [
      attribute.aria_hidden(True),
      attribute.class(shadow),
      attribute.style("z-index", "-2"),
    ],
    [],
  )
}

fn icon(
  class: String,
  stroke: String,
  children: List(Element(msg)),
) -> Element(msg) {
  svg.svg(
    [
      attribute.aria_hidden(True),
      attribute("viewBox", "0 0 24 24"),
      attribute("fill", "none"),
      attribute("stroke", "currentColor"),
      attribute("stroke-width", stroke),
      attribute("stroke-linecap", "round"),
      attribute("stroke-linejoin", "round"),
      attribute.class(class),
    ],
    children,
  )
}

fn on(when: Bool, attribute: Attribute(msg)) -> Option(Attribute(msg)) {
  case when {
    True -> Some(attribute)
    False -> None
  }
}

fn join(classes: List(String)) -> String {
  classes
  |> list.filter(fn(class) { class != "" })
  |> string.join(" ")
}

@external(javascript, "./ui/accordion.mjs", "tag")
fn ui_tag() -> String
