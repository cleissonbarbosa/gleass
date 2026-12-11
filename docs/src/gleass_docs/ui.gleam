//// Small pieces the demos share: icons, a line that reads the model back, a
//// plain control, and the slides of the carousel demos.

import gleam/int
import gleam/list
import lustre/attribute.{attribute}
import lustre/element.{type Element}
import lustre/element/html
import lustre/element/svg
import lustre/event

/// A line under a demo that shows what the model holds now.
pub fn status(text: String) -> Element(msg) {
  html.p([attribute.class("demo-status")], [html.text(text)])
}

/// A plain button that drives a demo from outside it.
pub fn control(label: String, msg: msg) -> Element(msg) {
  html.button(
    [
      attribute.type_("button"),
      attribute.class("demo-control"),
      event.on_click(msg),
    ],
    [html.text(label)],
  )
}

/// Numbered slides, each a gradient.
pub fn slides(count: Int) -> List(Element(msg)) {
  [
    "from-sky-400 to-indigo-600", "from-amber-300 to-rose-500",
    "from-emerald-300 to-teal-700", "from-fuchsia-400 to-purple-700",
    "from-orange-300 to-red-600", "from-cyan-300 to-blue-700",
  ]
  |> list.take(count)
  |> list.index_map(fn(look, i) {
    html.div(
      [
        attribute.class(
          "grid aspect-[4/3] size-full place-items-center rounded-[20px] bg-linear-to-br text-3xl font-semibold text-white "
          <> look,
        ),
      ],
      [html.text(int.to_string(i + 1))],
    )
  })
}

fn icon(children: List(Element(msg))) -> Element(msg) {
  svg.svg(
    [
      attribute("viewBox", "0 0 24 24"),
      attribute("fill", "none"),
      attribute("stroke", "currentColor"),
      attribute("stroke-width", "2"),
      attribute("stroke-linecap", "round"),
      attribute("stroke-linejoin", "round"),
      attribute.aria_hidden(True),
    ],
    children,
  )
}

pub fn play_icon() -> Element(msg) {
  icon([
    svg.path([
      attribute("d", "M8 5.5v13l10.5-6.5z"),
      attribute("fill", "currentColor"),
    ]),
  ])
}

pub fn pause_icon() -> Element(msg) {
  icon([
    svg.rect([
      attribute("x", "6.5"),
      attribute("y", "5"),
      attribute("width", "3.5"),
      attribute("height", "14"),
      attribute("rx", "1"),
      attribute("fill", "currentColor"),
    ]),
    svg.rect([
      attribute("x", "14"),
      attribute("y", "5"),
      attribute("width", "3.5"),
      attribute("height", "14"),
      attribute("rx", "1"),
      attribute("fill", "currentColor"),
    ]),
  ])
}

pub fn share_icon() -> Element(msg) {
  icon([
    svg.path([attribute("d", "M12 15V3")]),
    svg.path([attribute("d", "M7.5 7.5 12 3l4.5 4.5")]),
    svg.path([
      attribute(
        "d",
        "M5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12",
      ),
    ]),
  ])
}

pub fn minus_icon() -> Element(msg) {
  icon([svg.path([attribute("d", "M5 12h14")])])
}

pub fn plus_icon() -> Element(msg) {
  icon([svg.path([attribute("d", "M12 5v14M5 12h14")])])
}

pub fn arrow_icon() -> Element(msg) {
  icon([svg.path([attribute("d", "M5 12h14M13 6l6 6-6 6")])])
}

pub fn back_icon() -> Element(msg) {
  icon([
    svg.path([attribute("d", "M19 12H5")]),
    svg.path([attribute("d", "m12 19-7-7 7-7")]),
  ])
}

pub fn ellipsis_icon() -> Element(msg) {
  icon(
    list.map(["5", "12", "19"], fn(x) {
      svg.circle([
        attribute("cx", x),
        attribute("cy", "12"),
        attribute("r", "1"),
      ])
    }),
  )
}

pub fn speaker_icon(loud: Bool) -> Element(msg) {
  icon([
    svg.path([attribute("d", "M11 5 6 9H2v6h4l5 4V5Z")]),
    ..case loud {
      True -> [
        svg.path([attribute("d", "M15.5 8.5a5 5 0 0 1 0 7")]),
        svg.path([attribute("d", "M19 5a10 10 0 0 1 0 14")]),
      ]
      False -> []
    }
  ])
}

pub fn grid_icon() -> Element(msg) {
  icon(
    list.map([#("3", "3"), #("14", "3"), #("3", "14"), #("14", "14")], fn(at) {
      svg.rect([
        attribute("x", at.0),
        attribute("y", at.1),
        attribute("width", "7"),
        attribute("height", "7"),
        attribute("rx", "1.5"),
      ])
    }),
  )
}

pub fn folder_icon() -> Element(msg) {
  icon([
    svg.path([
      attribute(
        "d",
        "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
      ),
    ]),
  ])
}

pub fn person_icon() -> Element(msg) {
  icon([
    svg.circle([
      attribute("cx", "12"),
      attribute("cy", "8"),
      attribute("r", "4"),
    ]),
    svg.path([attribute("d", "M4 21a8 8 0 0 1 16 0")]),
  ])
}

pub fn sun_icon() -> Element(msg) {
  icon([
    svg.circle([
      attribute("cx", "12"),
      attribute("cy", "12"),
      attribute("r", "4"),
    ]),
    svg.path([
      attribute(
        "d",
        "M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
      ),
    ]),
  ])
}

pub fn moon_icon() -> Element(msg) {
  icon([
    svg.path([attribute("d", "M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z")]),
  ])
}

pub fn menu_icon() -> Element(msg) {
  icon([svg.path([attribute("d", "M4 7h16M4 12h16M4 17h16")])])
}

pub fn github_icon() -> Element(msg) {
  svg.svg(
    [
      attribute("viewBox", "0 0 24 24"),
      attribute("fill", "currentColor"),
      attribute.aria_hidden(True),
    ],
    [
      svg.path([
        attribute(
          "d",
          "M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.4-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5a3.9 3.9 0 0 1 1-2.7c-.1-.3-.5-1.3.1-2.7 0 0 .8-.3 2.8 1a9.6 9.6 0 0 1 5 0c1.9-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.7a3.9 3.9 0 0 1 1 2.7c0 3.9-2.3 4.7-4.6 5 .4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5A10 10 0 0 0 12 2Z",
        ),
      ]),
    ],
  )
}
