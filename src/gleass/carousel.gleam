//// **Experimental.** The upstream kit has taken the carousel off its site
//// while it is being revised. Its behaviour may change in a future sync.
////
//// GlassCarousel: a row of slides under glass controls. The slide in the middle
//// is whole; its neighbours shrink and dim as they move away from it, the
//// window's two ends blur and fade, and an optional thick glass on the ends
//// bends the slides that pass under it. A slide the row is sent to (a dot, an
//// arrow, a tapped neighbour, the rotation) is shown gliding in on a soft
//// spring. Under the slides: play (when the carousel turns by itself), a pill
//// of dots and previous / next, which arrive the first time they are seen, the
//// play button budding off the pill as a droplet.
////
//// ```gleam
//// carousel.new()
//// |> carousel.label("Featured")
//// |> carousel.interval(5000)
//// |> carousel.on_page_change(UserTurnedPage)
//// |> carousel.view([photo("a"), photo("b"), photo("c")])
////
//// // Standing up, with the glass on its ends:
//// carousel.new()
//// |> carousel.orientation(carousel.Vertical)
//// |> carousel.height("28rem")
//// |> carousel.bend(carousel.glass_ends())
//// |> carousel.view(slides)
//// ```
////
//// UI SDK's `<ui-carousel>` does the scrolling, the snapping, the dragging,
//// the keys, the loop, the rotation and the ARIA; the slides' motion, the
//// glass and the controls' arrival are gleass's (js/carousel.ts). A slide is
//// any element: the slide element around it (`<ui-carousel-item>`) carries
//// `data-active` and `data-in-view`, so `group-data-[active]:` classes style
//// a slide by its state.

import gleam/dynamic/decode
import gleam/float
import gleam/int
import gleam/json
import gleam/list
import gleam/option.{type Option, None, Some}
import gleam/string
import gleass/button
import gleass/glass.{type Material, Clear}
import gleass/internal/control
import lustre/attribute.{type Attribute, attribute}
import lustre/element.{type Element}
import lustre/element/html
import lustre/element/svg
import lustre/event

// TYPES -----------------------------------------------------------------------

/// Which way the slides go: across the page, or down it (the controls are
/// then columns beside the slides).
pub type Orientation {
  Horizontal
  Vertical
}

/// The thick glass on the window's two ends (`bend`): the kit's numbers, with
/// the ones you change. See `glass_ends`.
pub opaque type Bend {
  Bend(numbers: List(#(String, Float)))
}

pub opaque type Carousel(msg) {
  Carousel(
    label: String,
    orientation: Orientation,
    slide_size: Option(String),
    height: Option(String),
    interval: Option(Int),
    loop: Bool,
    page: Option(Int),
    default_page: Option(Int),
    playing: Option(Bool),
    default_playing: Bool,
    drag: Bool,
    drag_free: Bool,
    skip_snaps: Bool,
    on_page_change: Option(fn(Int) -> msg),
    on_page_settle: Option(fn(Int) -> msg),
    on_playing_change: Option(fn(Bool) -> msg),
    fade: Bool,
    edge: Option(String),
    blur: Option(Float),
    bend: Option(Bend),
    controls: Bool,
    material: Material,
    tint: Option(Float),
    dot_label: fn(Int) -> String,
    play_label: String,
    pause_label: String,
    previous_label: String,
    next_label: String,
    attributes: List(Attribute(msg)),
    class: String,
    window_class: String,
    content_class: String,
    item_class: String,
    control_class: String,
    previous_icon: Option(Element(msg)),
    next_icon: Option(Element(msg)),
    play_icon: Option(Element(msg)),
    pause_icon: Option(Element(msg)),
  )
}

// BUILDERS --------------------------------------------------------------------

/// A horizontal carousel that stands still, with its controls, its ends fading.
pub fn new() -> Carousel(msg) {
  Carousel(
    label: "",
    orientation: Horizontal,
    slide_size: None,
    height: None,
    interval: None,
    loop: False,
    page: None,
    default_page: None,
    playing: None,
    default_playing: False,
    drag: True,
    drag_free: False,
    skip_snaps: False,
    on_page_change: None,
    on_page_settle: None,
    on_playing_change: None,
    fade: True,
    edge: None,
    blur: None,
    bend: None,
    controls: True,
    material: Clear,
    tint: None,
    dot_label: fn(slide) { "Slide " <> int.to_string(slide) },
    play_label: "Start slide rotation",
    pause_label: "Pause slide rotation",
    previous_label: "Previous slide",
    next_label: "Next slide",
    attributes: [],
    class: "",
    window_class: "",
    content_class: "",
    item_class: "",
    previous_icon: None,
    next_icon: None,
    play_icon: None,
    pause_icon: None,
    control_class: "",
  )
}

/// Names the carousel for screen readers, like "Featured products".
pub fn label(carousel: Carousel(msg), label: String) -> Carousel(msg) {
  Carousel(..carousel, label:)
}

pub fn orientation(
  carousel: Carousel(msg),
  orientation: Orientation,
) -> Carousel(msg) {
  Carousel(..carousel, orientation:)
}

/// A slide's width as a CSS length (default `min(72cqw, 308px)`; `cqw` is a
/// share of the carousel's width). In a vertical carousel, its height (default
/// `min(60cqh, 308px)`).
pub fn slide_size(carousel: Carousel(msg), size: String) -> Carousel(msg) {
  Carousel(..carousel, slide_size: Some(size))
}

/// How tall a vertical carousel is, as a CSS length (default `32rem`; `100%`
/// fills what it is in). A horizontal one is as tall as its slides.
pub fn height(carousel: Carousel(msg), height: String) -> Carousel(msg) {
  Carousel(..carousel, height: Some(height))
}

/// How long each slide shows while the carousel turns by itself (ms). It shows
/// the play button; hovering, a hidden tab and scrolling it out of view pause it.
pub fn interval(carousel: Carousel(msg), ms: Int) -> Carousel(msg) {
  Carousel(..carousel, interval: Some(ms))
}

/// The slides go round: next on the last one shows the first.
pub fn loop(carousel: Carousel(msg), loop: Bool) -> Carousel(msg) {
  Carousel(..carousel, loop:)
}

/// The slide it starts on, from 1, when the carousel keeps its own page.
pub fn default_page(carousel: Carousel(msg), page: Int) -> Carousel(msg) {
  Carousel(..carousel, default_page: Some(page))
}

/// The current slide, from 1: the app keeps the page (with `on_page_change`).
pub fn page(carousel: Carousel(msg), page: Int) -> Carousel(msg) {
  Carousel(..carousel, page: Some(page))
}

/// Starts turning by itself (unless the user prefers reduced motion; play
/// still starts it). It shows the play button.
pub fn default_playing(
  carousel: Carousel(msg),
  playing: Bool,
) -> Carousel(msg) {
  Carousel(..carousel, default_playing: playing)
}

/// Whether it turns by itself: the app keeps it (with `on_playing_change`).
pub fn playing(carousel: Carousel(msg), playing: Bool) -> Carousel(msg) {
  Carousel(..carousel, playing: Some(playing))
}

/// `False`: swiping, dragging and scrolling don't move the slides; only the
/// controls and the keys do. Default `True`.
pub fn drag(carousel: Carousel(msg), drag: Bool) -> Carousel(msg) {
  Carousel(..carousel, drag:)
}

/// Swipes coast to wherever they stop instead of a slide.
pub fn drag_free(carousel: Carousel(msg), free: Bool) -> Carousel(msg) {
  Carousel(..carousel, drag_free: free)
}

/// A fast swipe can pass over slides. Without it, one swipe moves one slide.
pub fn skip_snaps(carousel: Carousel(msg), skip: Bool) -> Carousel(msg) {
  Carousel(..carousel, skip_snaps: skip)
}

/// The slide (from 1) the carousel is going to: a control, a key, a swipe or
/// the rotation.
pub fn on_page_change(
  carousel: Carousel(msg),
  handler: fn(Int) -> msg,
) -> Carousel(msg) {
  Carousel(..carousel, on_page_change: Some(handler))
}

/// The slide (from 1) the row has come to rest on: start work there that would
/// stutter the motion, like loading the next slides' pictures.
pub fn on_page_settle(
  carousel: Carousel(msg),
  handler: fn(Int) -> msg,
) -> Carousel(msg) {
  Carousel(..carousel, on_page_settle: Some(handler))
}

/// Rotation wants to start or stop (play, focus moving in, the user paging).
pub fn on_playing_change(
  carousel: Carousel(msg),
  handler: fn(Bool) -> msg,
) -> Carousel(msg) {
  Carousel(..carousel, on_playing_change: Some(handler))
}

/// The slides go out of focus and fade away at the window's two ends (default
/// `True`). `False` cuts them off.
pub fn fade(carousel: Carousel(msg), fade: Bool) -> Carousel(msg) {
  Carousel(..carousel, fade:)
}

/// How wide an end that fades is, as a CSS length (default
/// `min(20cqw, 240px)`; `cqw` is a share of the carousel's own width).
pub fn fade_edge(carousel: Carousel(msg), edge: String) -> Carousel(msg) {
  Carousel(..carousel, edge: Some(edge))
}

/// How blurred a slide is at the very edge, in px (default 16; 0: the ends
/// only fade).
pub fn fade_blur(carousel: Carousel(msg), px: Float) -> Carousel(msg) {
  Carousel(..carousel, blur: Some(px))
}

/// Thick glass on the window's two ends, which bends the slides that pass
/// under it; the blur and the fade lie over it. It needs WebGL2.
pub fn bend(carousel: Carousel(msg), bend: Bend) -> Carousel(msg) {
  Carousel(..carousel, bend: Some(bend))
}

/// `False` leaves the controls out: the slides alone, moved by swipes, keys
/// and taps on a neighbour.
pub fn controls(carousel: Carousel(msg), controls: Bool) -> Carousel(msg) {
  Carousel(..carousel, controls:)
}

/// The controls' glass: `Clear` bends the page behind it, `Tinted` takes its
/// colour from your `bg-*` class (`control_class`).
pub fn material(carousel: Carousel(msg), material: Material) -> Carousel(msg) {
  Carousel(..carousel, material:)
}

/// Clear glass: how much tint covers the page behind the controls (0–1).
pub fn tint(carousel: Carousel(msg), tint: Float) -> Carousel(msg) {
  Carousel(..carousel, tint: Some(tint))
}

/// Names a slide's dot for screen readers (default `Slide 1`, `Slide 2`…).
pub fn dot_label(
  carousel: Carousel(msg),
  label: fn(Int) -> String,
) -> Carousel(msg) {
  Carousel(..carousel, dot_label: label)
}

/// What the play button is called while the carousel stands still and while
/// it turns.
pub fn play_labels(
  carousel: Carousel(msg),
  play play: String,
  pause pause: String,
) -> Carousel(msg) {
  Carousel(..carousel, play_label: play, pause_label: pause)
}

/// Icons of yours on the play button, in place of its own (about 18 px).
pub fn play_icons(
  carousel: Carousel(msg),
  play play: Element(msg),
  pause pause: Element(msg),
) -> Carousel(msg) {
  Carousel(..carousel, play_icon: Some(play), pause_icon: Some(pause))
}

/// Icons of yours on previous and next, in place of their arrows (about
/// 18 px). Beside a horizontal carousel they turn round in a right-to-left
/// page, as the arrows do.
pub fn step_icons(
  carousel: Carousel(msg),
  previous previous: Element(msg),
  next next: Element(msg),
) -> Carousel(msg) {
  Carousel(..carousel, previous_icon: Some(previous), next_icon: Some(next))
}

/// What previous and next are called.
pub fn step_labels(
  carousel: Carousel(msg),
  previous previous: String,
  next next: String,
) -> Carousel(msg) {
  Carousel(..carousel, previous_label: previous, next_label: next)
}

/// Classes of your own on the carousel.
/// Each call adds to the classes already given.
pub fn class(carousel: Carousel(msg), class: String) -> Carousel(msg) {
  Carousel(..carousel, class: glass.add_class(carousel.class, class))
}

/// Adds attributes to the `ui-carousel` around the slides and controls.
pub fn attributes(
  carousel: Carousel(msg),
  attributes: List(Attribute(msg)),
) -> Carousel(msg) {
  Carousel(..carousel, attributes: list.append(carousel.attributes, attributes))
}

/// The window onto the slides (its corners: `rounded-[20px]` by default).
pub fn window_class(carousel: Carousel(msg), class: String) -> Carousel(msg) {
  Carousel(
    ..carousel,
    window_class: glass.add_class(carousel.window_class, class),
  )
}

/// The row of slides inside it (the gap between two: `gap-4` by default).
pub fn content_class(carousel: Carousel(msg), class: String) -> Carousel(msg) {
  Carousel(
    ..carousel,
    content_class: glass.add_class(carousel.content_class, class),
  )
}

/// Every slide element.
pub fn item_class(carousel: Carousel(msg), class: String) -> Carousel(msg) {
  Carousel(..carousel, item_class: glass.add_class(carousel.item_class, class))
}

/// The controls (the discs and the pill of dots): a `bg-*` for tinted glass.
pub fn control_class(carousel: Carousel(msg), class: String) -> Carousel(msg) {
  Carousel(
    ..carousel,
    control_class: glass.add_class(carousel.control_class, class),
  )
}

// THE GLASS ON THE ENDS -------------------------------------------------------

/// The kit's glass on the ends, as it is: a long, soft push towards the middle,
/// a little stronger along the middle line, a lighter swell, and the colours
/// parted. Change a number with the functions below, as shares of a slide's
/// width.
pub fn glass_ends() -> Bend {
  Bend([])
}

/// How far the edge pushes what is under it towards the middle.
pub fn push(bend: Bend, push: Float) -> Bend {
  set(bend, "push", push)
}

/// Over what length the push falls to 1/e.
pub fn reach(bend: Bend, reach: Float) -> Bend {
  set(bend, "reach", reach)
}

/// How much taller a slide is at the very edge.
pub fn swell(bend: Bend, swell: Float) -> Bend {
  set(bend, "swell", swell)
}

/// Over what length the swell falls away.
pub fn swell_reach(bend: Bend, reach: Float) -> Bend {
  set(bend, "swellReach", reach)
}

/// How much stronger the push is along the middle line than at the slides' top
/// and bottom.
pub fn bow(bend: Bend, bow: Float) -> Bend {
  set(bend, "bow", bow)
}

/// How deep the glass is, in reaches: past it the bend is nothing.
pub fn depth(bend: Bend, depth: Float) -> Bend {
  set(bend, "depth", depth)
}

/// How far the glass parts the colours, as a share of the push (0: not at all).
pub fn split(bend: Bend, split: Float) -> Bend {
  set(bend, "split", split)
}

fn set(bend: Bend, key: String, value: Float) -> Bend {
  Bend([#(key, value), ..list.filter(bend.numbers, fn(pair) { pair.0 != key })])
}

// VIEW ------------------------------------------------------------------------

/// The carousel with these slides, and a dot for each.
pub fn view(
  carousel: Carousel(msg),
  slides: List(Element(msg)),
) -> Element(msg) {
  view_with(carousel, list.map(slides, fn(slide) { #("", slide) }))
}

/// `view`, each slide with classes of its own, on its item (after
/// `item_class`'s).
///
/// ```gleam
/// carousel.view_with(gallery, [
///   #("basis-full", cover),
///   #("basis-1/2", detail),
/// ])
/// ```
pub fn view_with(
  carousel: Carousel(msg),
  slides: List(#(String, Element(msg))),
) -> Element(msg) {
  let vertical = carousel.orientation == Vertical
  let rotates =
    option.is_some(carousel.interval)
    || option.is_some(carousel.playing)
    || carousel.default_playing
  let count = list.length(slides)
  let frame = frame(carousel, vertical, slides)
  element.element(
    ui_tag(),
    root(carousel, vertical),
    case carousel.controls, vertical {
      False, _ -> [frame]
      // A vertical one is a row: the column of slides, and the controls beside
      // it, play over the dots at the slides' start and up over down at their end.
      True, True -> [
        frame,
        html.div(
          [
            attribute("data-glass-carousel-controls", ""),
            attribute("data-glass-carousel-arrives", "dots"),
            attribute.class(column <> " -order-1"),
          ],
          dots(carousel, vertical, rotates, count),
        ),
        html.div(
          [
            attribute("data-glass-carousel-controls", ""),
            attribute("data-glass-carousel-arrives", "steps"),
            attribute.class(column),
          ],
          steps(carousel, vertical),
        ),
      ]
      // The row under the slides, as wide as the slide in the middle: play and
      // the dots, and previous and next at its end.
      True, False -> [
        frame,
        html.div(
          [attribute("data-glass-carousel-controls", ""), attribute.class(row)],
          [
            html.div(
              [
                attribute("data-glass-carousel-arrives", "dots"),
                attribute.class(row_dots),
              ],
              dots(carousel, vertical, rotates, count),
            ),
            html.div(
              [
                attribute("data-glass-carousel-arrives", "steps"),
                attribute.class(row_steps),
              ],
              steps(carousel, vertical),
            ),
          ],
        ),
      ]
    },
  )
}

fn root(carousel: Carousel(msg), vertical: Bool) -> List(Attribute(msg)) {
  [
    Some(attribute("data-glass-carousel", "")),
    Some(attribute("align", "center")),
    Some(
      attribute("orientation", case vertical {
        True -> "vertical"
        False -> "horizontal"
      }),
    ),
    Some(attribute.class(
      case vertical {
        True -> root_upright
        False -> root_row
      }
      <> " "
      <> carousel.class,
    )),
    case carousel.label {
      "" -> None
      label -> Some(attribute.aria_label(label))
    },
    option.map(carousel.slide_size, attribute("data-glass-carousel-slide", _)),
    option.map(carousel.height, attribute("data-glass-carousel-height", _)),
    option.map(carousel.interval, fn(ms) {
      attribute("interval", int.to_string(ms))
    }),
    flag("loop", carousel.loop),
    option.map(carousel.default_page, fn(page) {
      attribute("default-page", int.to_string(page))
    }),
    option.map(carousel.page, fn(page) {
      attribute.property("page", json.int(page))
    }),
    flag("default-playing", carousel.default_playing),
    option.map(carousel.playing, fn(playing) {
      attribute.property("playing", json.bool(playing))
    }),
    case carousel.drag {
      True -> None
      False -> Some(attribute("drag", "false"))
    },
    flag("drag-free", carousel.drag_free),
    flag("skip-snaps", carousel.skip_snaps),
    option.map(carousel.on_page_change, fn(handler) {
      control.change(
        "pagechange",
        detail_value(decode.int) |> decode.map(handler),
        controlled: option.is_some(carousel.page),
      )
    }),
    option.map(carousel.on_page_settle, fn(handler) {
      event.on(
        "pagechangecomplete",
        detail_value(decode.int) |> decode.map(handler),
      )
    }),
    option.map(carousel.on_playing_change, fn(handler) {
      control.change(
        "playingchange",
        detail_value(decode.bool) |> decode.map(handler),
        controlled: option.is_some(carousel.playing),
      )
    }),
  ]
  |> option.values
  |> list.append(carousel.attributes)
}

/// What a UI SDK event carries: `event.detail.value`.
fn detail_value(decoder: decode.Decoder(a)) -> decode.Decoder(a) {
  decode.at(["detail", "value"], decoder)
}

/// 1, 2 … `count`.
fn slides_up_to(count: Int, acc: List(Int)) -> List(Int) {
  case count < 1 {
    True -> acc
    False -> slides_up_to(count - 1, [count, ..acc])
  }
}

fn flag(name: String, on: Bool) -> Option(Attribute(msg)) {
  case on {
    True -> Some(attribute(name, ""))
    False -> None
  }
}

/// The window onto the slides, in a frame that reaches out past it for the
/// blur and the glass (the bridge writes that room and the fade).
fn frame(
  carousel: Carousel(msg),
  vertical: Bool,
  slides: List(#(String, Element(msg))),
) -> Element(msg) {
  let bent = option.is_some(carousel.bend)
  let roomy = carousel.fade || bent
  let blurs =
    carousel.fade
    && case carousel.blur {
      Some(px) -> px >. 0.0
      None -> True
    }
  let items =
    list.map(slides, fn(slide) {
      let #(class, slide) = slide
      element.element(
        "ui-carousel-item",
        [
          attribute("data-glass-carousel-item", ""),
          attribute.class(
            join([
              case vertical {
                True -> "min-h-0"
                False -> "min-w-0"
              },
              "shrink-0 grow-0 basis-(--glass-carousel-slide)",
              carousel.item_class,
              class,
            ]),
          ),
        ],
        [
          html.div(
            [
              attribute("data-glass-carousel-face", ""),
              attribute.class("size-full"),
            ],
            [slide],
          ),
        ],
      )
    })
  let window =
    element.element(
      "ui-carousel-viewport",
      [
        // UI SDK makes the scrollable window a keyboard stop of its own.
        attribute.role("group"),
        case carousel.label {
          "" -> attribute.none()
          label -> attribute.aria_label(label)
        },
        case bent {
          True -> attribute("data-glass-carousel-window", "")
          False -> attribute.none()
        },
        attribute.class(
          join([
            window_classes,
            case vertical {
              True -> "h-full"
              False -> ""
            },
            carousel.window_class,
          ]),
        ),
      ],
      [
        element.element(
          "ui-carousel-content",
          [
            attribute.class(
              join([
                "flex gap-4 select-none",
                case vertical {
                  True -> "w-full flex-col " <> room_upright
                  False -> "w-max " <> room
                },
                carousel.content_class,
              ]),
            ),
          ],
          items,
        ),
      ],
    )
  let glass_canvas =
    html.canvas([
      attribute.aria_hidden(True),
      attribute("data-glass-carousel-glass", ""),
      attribute.class("pointer-events-none absolute"),
    ])
  html.div(
    [
      Some(attribute("data-glass-carousel-frame", "")),
      Some(
        attribute.class(
          join([
            "relative min-w-0",
            case vertical {
              True -> "h-full flex-1"
              False -> ""
            },
            case roomy {
              True -> "pointer-events-none"
              False -> ""
            },
          ]),
        ),
      ),
      case carousel.fade {
        True -> None
        False -> Some(attribute("data-glass-carousel-fade", "false"))
      },
      option.map(carousel.edge, attribute("data-glass-carousel-edge", _)),
      option.map(carousel.blur, fn(px) {
        attribute("data-glass-carousel-blur", float.to_string(px))
      }),
      option.map(carousel.bend, fn(bend) {
        attribute(
          "data-glass-carousel-bend",
          bend.numbers
            |> list.map(fn(pair) { #(pair.0, json.float(pair.1)) })
            |> json.object
            |> json.to_string,
        )
      }),
    ]
      |> option.values,
    list.flatten([
      [window],
      case bent {
        True -> [glass_canvas, glass_canvas]
        False -> []
      },
      case blurs {
        True -> [blur_end(vertical, "start"), blur_end(vertical, "end")]
        False -> []
      },
    ]),
  )
}

/// One end's blur: four layers, each in its own band (the bridge writes them).
fn blur_end(vertical: Bool, end: String) -> Element(msg) {
  html.div(
    [
      attribute.aria_hidden(True),
      attribute("data-glass-carousel-blur-end", end),
      attribute.class(
        "pointer-events-none absolute "
        <> case vertical {
          True -> "inset-x-0"
          False -> "inset-y-0"
        }
        <> " hidden select-none sm:block",
      ),
    ],
    list.repeat(html.div([attribute.class("absolute inset-0")], []), 4),
  )
}

// CONTROLS --------------------------------------------------------------------

/// Play (when the carousel turns by itself) and the pill of dots.
fn dots(
  carousel: Carousel(msg),
  vertical: Bool,
  rotates: Bool,
  count: Int,
) -> List(Element(msg)) {
  case rotates {
    True -> [play(carousel, vertical), pill(carousel, vertical, True, count)]
    False -> [pill(carousel, vertical, False, count)]
  }
}

/// Previous and next, and the glass that stands over them while they arrive.
fn steps(carousel: Carousel(msg), vertical: Bool) -> List(Element(msg)) {
  [
    disc(carousel, vertical, vertical)
      |> button.view_as(
        wrap("ui-carousel-previous"),
        [
          attribute("data-glass-carousel-step", ""),
          attribute.aria_label(carousel.previous_label),
        ],
        [chevron(carousel, vertical, False)],
      ),
    disc(carousel, vertical, False)
      |> button.view_as(
        wrap("ui-carousel-next"),
        [
          attribute("data-glass-carousel-step", ""),
          attribute.aria_label(carousel.next_label),
        ],
        [chevron(carousel, vertical, True)],
      ),
    twin(carousel, vertical),
  ]
}

/// Starts and stops the carousel turning by itself. Its label and its icon
/// follow UI SDK's playing state (the bridge).
fn play(carousel: Carousel(msg), vertical: Bool) -> Element(msg) {
  disc(carousel, vertical, vertical)
  |> button.view_as(
    wrap("ui-carousel-play-toggle"),
    [
      attribute("data-glass-carousel-play", ""),
      attribute("data-glass-carousel-play-label", carousel.play_label),
      attribute("data-glass-carousel-pause-label", carousel.pause_label),
    ],
    [
      html.span(
        [
          attribute("data-glass-carousel-icon", "play"),
          attribute.class("inline-flex"),
        ],
        [play_glyph(carousel)],
      ),
      html.span(
        [
          attribute("data-glass-carousel-icon", "pause"),
          attribute.class("inline-flex"),
        ],
        [pause_glyph(carousel)],
      ),
    ],
  )
}

/// A control: the kit's glass button, `Lg`, as a 48 px disc (32 px in a
/// carousel under 420 px wide, or tall beside a vertical one). `over`: in a
/// column, its glass is drawn over the one below it, so its shadow shows.
fn disc(
  carousel: Carousel(msg),
  vertical: Bool,
  over: Bool,
) -> button.Button(msg) {
  let shape = case vertical, over {
    True, True -> disc_upright <> " " <> disc_over
    True, False -> disc_upright
    False, _ -> disc_row
  }
  let made =
    button.new()
    |> button.size(button.Lg)
    |> button.material(carousel.material)
    |> button.class(join([shape, carousel.control_class]))
  case carousel.tint {
    Some(tint) -> button.tint(made, tint)
    None -> made
  }
}

/// UI SDK's part, around the native button that carries the glass.
fn wrap(
  tag: String,
) -> fn(List(Attribute(msg)), List(Element(msg))) -> Element(msg) {
  fn(attributes, children) {
    element.element(tag, [], [html.button(attributes, children)])
  }
}

/// The pill of dots, one for each slide: a tablist with one tab stop, arrows
/// between the dots. It is the glass of the buttons beside it, as a surface:
/// it does not swell, and a dot pressed in it lights the glass around it.
fn pill(
  carousel: Carousel(msg),
  vertical: Bool,
  rotates: Bool,
  count: Int,
) -> Element(msg) {
  let layer =
    glass.layer()
    |> glass.material(carousel.material)
    |> glass.swell(False)
  let layer = case carousel.tint {
    Some(tint) -> glass.tint(layer, tint)
    None -> layer
  }
  element.element(
    "ui-carousel-indicator-group",
    [
      glass.host(),
      case vertical {
        True -> attribute("aria-orientation", "vertical")
        False -> attribute.none()
      },
      attribute.class(
        join([
          "flex shrink-0 items-center rounded-full",
          case vertical {
            True -> pill_upright
            False -> pill_row
          },
          case carousel.material {
            Clear -> pill_fallback
            _ -> ""
          },
          carousel.control_class,
        ]),
      ),
    ],
    list.flatten([
      // The glass layer must be the host's first child.
      [glass.view(layer)],
      list.map(slides_up_to(count, []), fn(slide) {
        dot(carousel, vertical, slide)
      }),
      // The play button's stand-in while the two arrive: the pill's glass draws
      // it as a droplet that buds off the pill's end.
      case rotates {
        True -> [
          html.span(
            [
              attribute.aria_hidden(True),
              attribute("data-glass-skip", ""),
              attribute("data-glass-carousel-drop", drop_side(vertical)),
              attribute.class(
                "pointer-events-none absolute grid place-items-center rounded-full [scale:var(--glass-drop-size,1)] "
                <> small_icons(vertical),
              ),
            ],
            [
              html.span(
                [
                  attribute("data-glass-carousel-rides", ""),
                  attribute.class("grid place-items-center"),
                ],
                [
                  html.span([attribute("data-glass-carousel-bud-play", "")], [
                    play_glyph(carousel),
                  ]),
                  html.span([attribute("data-glass-carousel-bud-pause", "")], [
                    pause_glyph(carousel),
                  ]),
                ],
              ),
            ],
          ),
        ]
        False -> []
      },
    ]),
  )
}

fn dot(carousel: Carousel(msg), vertical: Bool, slide: Int) -> Element(msg) {
  element.element(
    "ui-carousel-indicator",
    [attribute("page", int.to_string(slide))],
    [
      html.button(
        [
          attribute("data-glass-carousel-dot", ""),
          attribute("data-glass-item", ""),
          attribute.aria_label(carousel.dot_label(slide)),
          attribute.class(
            join([
              dot_classes,
              case vertical {
                True -> dot_upright
                False -> dot_row
              },
            ]),
          ),
        ],
        [
          html.span(
            [
              attribute.aria_hidden(True),
              attribute.class(
                join([
                  dot_mark,
                  case vertical {
                    True -> ""
                    False -> "h-2 @max-[420px]:h-1.5"
                  },
                ]),
              ),
            ],
            [
              html.span(
                [
                  attribute("data-glass-carousel-fill", ""),
                  attribute.class(
                    "absolute inset-0 rounded-[inherit] bg-current",
                  ),
                ],
                [],
              ),
            ],
          ),
        ],
      ),
    ],
  )
}

/// The glass of previous and next while the two arrive: their own glass, held
/// still over the second of them, with a stand-in for the first as its
/// droplet. The bridge places it, lights it and takes it away.
fn twin(carousel: Carousel(msg), vertical: Bool) -> Element(msg) {
  html.span(
    [
      attribute.aria_hidden(True),
      attribute("data-glass-host", ""),
      attribute("data-glass-skip", ""),
      attribute("data-glass-carousel-twin", ""),
      attribute.class(twin_classes <> " " <> small_icons(vertical)),
    ],
    [
      // (Its glass: `data-glass-layer` is the bridge's, while the pair arrive.)
      html.canvas([
        attribute.aria_hidden(True),
        attribute("data-layer-swell", "false"),
      ]),
      chevron(carousel, vertical, True),
      html.span(
        [
          attribute("data-glass-carousel-drop", drop_side(vertical)),
          attribute.class(
            "absolute grid place-items-center rounded-full [scale:var(--glass-drop-size,1)]",
          ),
        ],
        [
          html.span(
            [
              attribute("data-glass-carousel-rides", ""),
              attribute.class("grid place-items-center"),
            ],
            [chevron(carousel, vertical, False)],
          ),
        ],
      ),
    ],
  )
}

fn drop_side(vertical: Bool) -> String {
  case vertical {
    True -> "above"
    False -> "beside"
  }
}

fn small_icons(vertical: Bool) -> String {
  case vertical {
    True -> "[@container(max-height:420px)]:[&_svg]:size-3.5"
    False -> "@max-[420px]:[&_svg]:size-3.5"
  }
}

// ICONS -----------------------------------------------------------------------

/// The arrow of a step: to the slide before or the one after, up and down in a
/// vertical carousel.
fn chevron(
  carousel: Carousel(msg),
  vertical: Bool,
  after: Bool,
) -> Element(msg) {
  let own = case after {
    True -> carousel.next_icon
    False -> carousel.previous_icon
  }
  case own, vertical, after {
    Some(own), True, _ -> own_icon(own)
    Some(own), False, _ ->
      html.span([attribute.class("inline-flex rtl:-scale-x-100")], [
        own_icon(own),
      ])
    None, True, True -> icon("m6 9 6 6 6-6")
    None, True, False -> icon("m18 15-6-6-6 6")
    None, False, True ->
      html.span([attribute.class("inline-flex rtl:-scale-x-100")], [
        icon("m9 18 6-6-6-6"),
      ])
    None, False, False ->
      html.span([attribute.class("inline-flex rtl:-scale-x-100")], [
        icon("m15 18-6-6 6-6"),
      ])
  }
}

fn play_glyph(carousel: Carousel(msg)) -> Element(msg) {
  case carousel.play_icon {
    Some(own) -> own_icon(own)
    None -> glyph(play_path)
  }
}

fn pause_glyph(carousel: Carousel(msg)) -> Element(msg) {
  case carousel.pause_icon {
    Some(own) -> own_icon(own)
    None -> glyph(pause_path)
  }
}

/// An icon of yours, where one of ours would be: out of the pointer's way.
fn own_icon(own: Element(msg)) -> Element(msg) {
  html.span(
    [
      attribute.aria_hidden(True),
      attribute.class("pointer-events-none inline-flex"),
    ],
    [own],
  )
}

fn icon(path: String) -> Element(msg) {
  svg.svg(
    [
      attribute.aria_hidden(True),
      attribute("viewBox", "0 0 24 24"),
      attribute("width", "18"),
      attribute("height", "18"),
      attribute("fill", "none"),
      attribute("stroke", "currentColor"),
      attribute("stroke-width", "1.75"),
      attribute("stroke-linecap", "round"),
      attribute("stroke-linejoin", "round"),
      attribute.styles([#("width", "18px"), #("height", "18px")]),
      attribute.class("pointer-events-none"),
    ],
    [svg.path([attribute("d", path)])],
  )
}

/// Play and pause are Hugeicons' PlayIcon and PauseIcon (the free set, MIT),
/// drawn as that set draws them, an outline 1.5 wide on a 24 box.
fn glyph(paths: List(String)) -> Element(msg) {
  svg.svg(
    [
      attribute.aria_hidden(True),
      attribute("viewBox", "0 0 24 24"),
      attribute("width", "18"),
      attribute("height", "18"),
      attribute("fill", "none"),
      attribute("stroke", "currentColor"),
      attribute("stroke-width", "1.5"),
      attribute("stroke-linejoin", "round"),
      attribute.styles([#("width", "18px"), #("height", "18px")]),
      attribute.class("pointer-events-none"),
    ],
    list.map(paths, fn(d) { svg.path([attribute("d", d)]) }),
  )
}

// HELPERS ---------------------------------------------------------------------

fn join(parts: List(String)) -> String {
  parts
  |> list.filter(fn(part) { part != "" })
  |> string.join(" ")
}

// THE LOOK (verbatim from upstream glass-carousel.tsx) -------------------------

const root_row = "@container grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-4"

const root_upright = "flex w-full min-w-0 gap-4 [container-type:size]"

const window_classes =
  "pointer-events-auto relative min-w-0 cursor-grab rounded-[20px] [scrollbar-width:none] data-dragging:cursor-grabbing [&::-webkit-scrollbar]:hidden"

const room = "px-[calc((100cqw-var(--glass-carousel-slide))/2)]"

const room_upright = "py-[calc((100cqh-var(--glass-carousel-slide))/2)]"

const column =
  "relative z-[1] flex shrink-0 flex-col items-center justify-center gap-2 self-center [@container(max-height:340px)]:gap-1"

const row =
  "relative z-[1] mx-auto flex w-fit max-w-full min-w-[var(--glass-carousel-slide)] items-center gap-2 @max-[340px]:min-w-[min(100cqw,calc(var(--glass-carousel-slide)+16px))] @max-[340px]:gap-1"

const row_dots = "flex shrink-0 items-center gap-2 @max-[340px]:gap-1"

const row_steps = "relative ms-auto flex shrink-0 gap-2 @max-[340px]:gap-1"

const twin_classes =
  "pointer-events-none absolute grid place-items-center rounded-full text-neutral-900 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900"

const pill_fallback =
  "border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900"

const pill_row =
  "h-12 px-3 @max-[420px]:h-8 @max-[420px]:px-2 @max-[340px]:px-1.5"

const pill_upright =
  "w-12 flex-col py-3 [@container(max-height:420px)]:w-8 [@container(max-height:420px)]:py-2 [@container(max-height:340px)]:py-1.5"

const dot_classes =
  "group/glass-carousel-dot grid shrink-0 cursor-pointer place-items-center rounded-full outline-none [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-inset"

const dot_row =
  "h-12 px-2 @max-[420px]:h-8 @max-[420px]:px-1.5 @max-[340px]:px-1"

const dot_upright =
  "w-12 py-2 [@container(max-height:420px)]:w-8 [@container(max-height:420px)]:py-1.5 [@container(max-height:340px)]:py-1"

const dot_mark =
  "relative block overflow-hidden rounded-full bg-current/35 group-hover/glass-carousel-dot:bg-current/60"

const disc_row =
  "size-12! px-0! @max-[420px]:size-8! @max-[420px]:[&_svg]:size-3.5 [-webkit-tap-highlight-color:transparent]"

const disc_upright =
  "size-12! px-0! [@container(max-height:420px)]:size-8! [@container(max-height:420px)]:[&_svg]:size-3.5 [-webkit-tap-highlight-color:transparent]"

const disc_over = "z-[1]"

const play_path = [
  "M18.8906 12.846C18.5371 14.189 16.8667 15.138 13.5257 17.0361C10.296 18.8709 8.6812 19.7884 7.37983 19.4196C6.8418 19.2671 6.35159 18.9776 5.95624 18.5787C5 17.6139 5 15.7426 5 12C5 8.2574 5 6.3861 5.95624 5.42132C6.35159 5.02245 6.8418 4.73288 7.37983 4.58042C8.6812 4.21165 10.296 5.12907 13.5257 6.96393C16.8667 8.86197 18.5371 9.811 18.8906 11.154C19.0365 11.7084 19.0365 12.2916 18.8906 12.846Z",
]

const pause_path = [
  "M4 7C4 5.58579 4 4.87868 4.43934 4.43934C4.87868 4 5.58579 4 7 4C8.41421 4 9.12132 4 9.56066 4.43934C10 4.87868 10 5.58579 10 7V17C10 18.4142 10 19.1213 9.56066 19.5607C9.12132 20 8.41421 20 7 20C5.58579 20 4.87868 20 4.43934 19.5607C4 19.1213 4 18.4142 4 17V7Z",
  "M14 7C14 5.58579 14 4.87868 14.4393 4.43934C14.8787 4 15.5858 4 17 4C18.4142 4 19.1213 4 19.5607 4.43934C20 4.87868 20 5.58579 20 7V17C20 18.4142 20 19.1213 19.5607 19.5607C19.1213 20 18.4142 20 17 20C15.5858 20 14.8787 20 14.4393 19.5607C14 19.1213 14 18.4142 14 17V7Z",
]

@external(javascript, "./ui/carousel.mjs", "tag")
fn ui_tag() -> String
