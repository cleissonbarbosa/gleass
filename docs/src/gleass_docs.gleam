//// gleass's documentation site: guides, and a page for each module with live
//// demos, the code that runs them, and the module's API. A Lustre app like any
//// other that uses gleass; GitHub Pages serves it.

import gleam/float
import gleam/int
import gleam/list
import gleam/result
import gleass
import gleass/button
import gleass/card
import gleass/glass
import gleass_docs/app.{
  type Model, type Msg, UserNavigated, UserToggledMenu, UserToggledTheme,
}
import gleass_docs/content.{type Demo, type Item, type Page}
import gleass_docs/generated
import gleass_docs/route.{type Route}
import gleass_docs/ui
import lustre
import lustre/attribute.{attribute}
import lustre/effect.{type Effect}
import lustre/element.{type Element}
import lustre/element/html
import lustre/element/keyed
import lustre/event

const repository = "https://github.com/cleissonbarbosa/gleass"

const hexdocs = "https://hexdocs.pm/gleass/"

pub fn main() -> Nil {
  gleass.register()
  listen_for_copies()
  let start = route.parse(hash())
  let app = lustre.application(app.init, update, view)
  let assert Ok(_) = lustre.start(app, "#app", #(start, is_dark()))
  set_title(title_of(start))
}

fn update(model: Model, msg: Msg) -> #(Model, Effect(Msg)) {
  let #(model, effect) = app.update(model, msg)
  case msg {
    UserNavigated(to) -> #(
      model,
      effect.batch([effect, effect.from(fn(_) { set_title(title_of(to)) })]),
    )
    _ -> #(model, effect)
  }
}

// ---------------------------------------------------------------------------
// Where the reader can go

fn find_page(slug: String) -> Result(Page, Nil) {
  list.find(generated.pages(), fn(page) { page.slug == slug })
}

fn find_guide(slug: String) -> Result(content.Guide, Nil) {
  list.find(generated.guides(), fn(guide) { guide.slug == slug })
}

/// Every guide, then every page, in the sidebar's order: for previous and next.
fn reading_order() -> List(#(Route, String)) {
  list.append(
    list.map(generated.guides(), fn(guide) {
      #(route.Guide(guide.slug), guide.title)
    }),
    list.flat_map(generated.sections(), fn(section) {
      list.map(section.pages, fn(page) { #(route.Component(page.0), page.1) })
    }),
  )
}

fn title_of(at: Route) -> String {
  let title = case at {
    route.Home -> Ok("Liquid glass for Lustre")
    route.Guide(slug) ->
      find_guide(slug) |> result.map(fn(guide) { guide.title })
    route.Component(slug) ->
      find_page(slug) |> result.map(fn(page) { page.title })
    route.NotFound -> Error(Nil)
  }
  "gleass · " <> result.unwrap(title, "Not found")
}

// ---------------------------------------------------------------------------
// The frame

fn view(model: Model) -> Element(Msg) {
  html.div([attribute.class("min-h-screen")], [
    header(model),
    html.div(
      [attribute.class("mx-auto flex max-w-7xl gap-10 px-4 sm:px-6 lg:px-8")],
      [
        sidebar(model),
        // A page is mounted anew when the reader goes to another one: its
        // glass is attached fresh, and nothing of the last page lingers.
        keyed.div([attribute.class("min-w-0 flex-1")], [
          #(route.href(model.route), page(model)),
        ]),
      ],
    ),
    footer(),
  ])
}

fn header(model: Model) -> Element(Msg) {
  html.header([attribute.class("site-header")], [
    html.div(
      [
        attribute.class(
          "mx-auto flex h-14 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8",
        ),
      ],
      [
        html.button(
          [
            attribute.type_("button"),
            attribute.class("icon-button menu-button"),
            attribute.aria_label("Menu"),
            attribute.aria_expanded(model.menu_open),
            attribute.aria_controls("site-nav"),
            event.on_click(UserToggledMenu),
          ],
          [ui.menu_icon()],
        ),
        html.a(
          [
            attribute.href("#/"),
            attribute.class("flex items-baseline gap-2 font-semibold"),
          ],
          [
            html.span([attribute.class("text-lg tracking-tight")], [
              html.text("gleass"),
            ]),
            html.span(
              [
                attribute.class(
                  "hidden text-sm font-normal opacity-60 sm:inline",
                ),
              ],
              [html.text("liquid glass for Lustre")],
            ),
          ],
        ),
        html.nav(
          [
            attribute.class("ml-auto flex items-center gap-1 text-sm"),
            attribute.aria_label("Site"),
          ],
          [
            header_link("#/guides/getting-started", "Guides"),
            header_link("#/components/button", "Components"),
            // For AI agents: every page as Markdown (see the guide).
            html.a(
              [
                attribute.href("llms.txt"),
                attribute.class("header-link header-link-wide"),
              ],
              [html.text("llms.txt")],
            ),
            html.a(
              [
                attribute.href(hexdocs),
                attribute.target("_blank"),
                attribute.rel("noreferrer"),
                attribute.class("header-link header-link-wide"),
              ],
              [html.text("HexDocs")],
            ),
            html.a(
              [
                attribute.href(repository),
                attribute.target("_blank"),
                attribute.rel("noreferrer"),
                attribute.class("icon-button"),
                attribute.aria_label("gleass on GitHub"),
              ],
              [ui.github_icon()],
            ),
            html.button(
              [
                attribute.type_("button"),
                attribute.class("icon-button"),
                attribute.aria_label(case model.dark {
                  True -> "Use the light theme"
                  False -> "Use the dark theme"
                }),
                event.on_click(UserToggledTheme),
              ],
              [
                case model.dark {
                  True -> ui.sun_icon()
                  False -> ui.moon_icon()
                },
              ],
            ),
          ],
        ),
      ],
    ),
  ])
}

fn header_link(href: String, label: String) -> Element(Msg) {
  html.a([attribute.href(href), attribute.class("header-link")], [
    html.text(label),
  ])
}

fn sidebar(model: Model) -> Element(Msg) {
  let shown = case model.menu_open {
    True -> " site-nav-open"
    False -> ""
  }
  html.nav(
    [
      attribute.id("site-nav"),
      attribute.class("site-nav" <> shown),
      attribute.aria_label("Documentation"),
    ],
    [
      nav_section(
        "Guides",
        list.map(generated.guides(), fn(guide) {
          #(route.Guide(guide.slug), guide.title)
        }),
        model.route,
      ),
      ..list.map(generated.sections(), fn(section) {
        nav_section(
          section.title,
          list.map(section.pages, fn(page) {
            #(route.Component(page.0), page.1)
          }),
          model.route,
        )
      })
    ],
  )
}

fn nav_section(
  title: String,
  links: List(#(Route, String)),
  current: Route,
) -> Element(Msg) {
  html.div([attribute.class("mb-6")], [
    html.p([attribute.class("nav-title")], [html.text(title)]),
    html.ul(
      [],
      list.map(links, fn(link) {
        let here = link.0 == current
        html.li([], [
          html.a(
            [
              attribute.href(route.href(link.0)),
              attribute.class("nav-link"),
              attribute.classes([#("nav-link-current", here)]),
              ..case here {
                True -> [attribute("aria-current", "page")]
                False -> []
              }
            ],
            [html.text(link.1)],
          ),
        ])
      }),
    ),
  ])
}

fn footer() -> Element(msg) {
  html.footer([attribute.class("site-footer")], [
    html.div(
      [
        attribute.class(
          "mx-auto flex max-w-7xl flex-col gap-2 px-4 py-8 text-sm sm:px-6 lg:px-8",
        ),
      ],
      [
        html.p([], [
          html.text(
            "gleass is free software under the GNU GPL v3. Its engine is ",
          ),
          external_link(
            "https://github.com/bilalgursen/liquid-glass",
            "liquid-glass",
          ),
          html.text(
            " by Bilal Abdullah Gürşen (MIT); what its components do comes from ",
          ),
          external_link("https://ui-sdk.dev", "UI SDK"),
          html.text("."),
        ]),
        html.p([], [
          html.text("For AI agents: "),
          footer_link("llms.txt", "llms.txt"),
          html.text(", "),
          footer_link("llms-full.txt", "llms-full.txt"),
          html.text(" and "),
          footer_link(route.href(route.Guide("ai")), "the agent skill"),
          html.text("."),
        ]),
      ],
    ),
  ])
}

fn footer_link(href: String, label: String) -> Element(msg) {
  html.a(
    [attribute.href(href), attribute.class("underline underline-offset-2")],
    [html.text(label)],
  )
}

fn external_link(href: String, label: String) -> Element(msg) {
  html.a(
    [
      attribute.href(href),
      attribute.target("_blank"),
      attribute.rel("noreferrer"),
      attribute.class("underline underline-offset-2"),
    ],
    [html.text(label)],
  )
}

// ---------------------------------------------------------------------------
// Pages

fn page(model: Model) -> Element(Msg) {
  case model.route {
    route.Home -> home(model)
    route.Guide(slug) ->
      case find_guide(slug) {
        Ok(guide) -> guide_page(guide)
        Error(_) -> not_found()
      }
    route.Component(slug) ->
      case find_page(slug) {
        Ok(found) -> component_page(model, found)
        Error(_) -> not_found()
      }
    route.NotFound -> not_found()
  }
}

fn home(_model: Model) -> Element(Msg) {
  html.div([attribute.class("flex flex-col gap-14 py-10")], [
    html.section([attribute.class("hero")], [
      backdrop(),
      html.div(
        [
          attribute.class(
            "relative flex flex-col items-center gap-6 px-6 py-16 text-center",
          ),
        ],
        [
          html.h1(
            [
              attribute.class(
                "text-4xl font-semibold tracking-tight text-balance sm:text-5xl",
              ),
            ],
            [html.text("Liquid glass for Lustre")],
          ),
          // On frosted glass: the stripes would cross the text.
          card.new()
            |> card.class("max-w-xl px-6 py-4")
            |> card.view([], [
              html.p([attribute.class("text-lg text-pretty")], [
                html.text(
                  "Glass that bends and frosts the page behind it, swells under the pointer and stretches like gel when you drag it. Twenty-five components for Gleam, drawn by one WebGL2 engine.",
                ),
              ]),
            ]),
          html.div(
            [
              attribute.class(
                "flex flex-wrap items-center justify-center gap-3",
              ),
            ],
            [
              button.new()
                |> button.size(button.Lg)
                |> button.material(glass.Tinted)
                |> button.class("bg-neutral-900 text-white")
                |> button.view_as(
                  html.a,
                  [attribute.href("#/guides/getting-started")],
                  [html.text("Get started")],
                ),
              button.new()
                |> button.size(button.Lg)
                |> button.view_as(
                  html.a,
                  [attribute.href("#/components/button")],
                  [html.text("See the components")],
                ),
            ],
          ),
        ],
      ),
    ]),
    install(),
    html.section(
      [attribute.class("grid gap-4 sm:grid-cols-2")],
      list.map(features, fn(feature) {
        html.div([attribute.class("feature")], [
          html.h2([attribute.class("font-semibold")], [html.text(feature.0)]),
          html.p([attribute.class("mt-1 text-sm opacity-75")], [
            html.text(feature.1),
          ]),
        ])
      }),
    ),
    html.section([attribute.class("flex flex-col gap-8")], [
      html.h2([attribute.class("text-2xl font-semibold tracking-tight")], [
        html.text("Components"),
      ]),
      ..list.map(generated.sections(), fn(section) {
        html.div([], [
          html.h3([attribute.class("nav-title")], [html.text(section.title)]),
          html.div(
            [attribute.class("grid gap-3 sm:grid-cols-2 lg:grid-cols-3")],
            list.filter_map(section.pages, fn(entry) {
              use found <- result.map(find_page(entry.0))
              html.a(
                [
                  attribute.href(route.href(route.Component(found.slug))),
                  attribute.class("component-card"),
                ],
                [
                  html.span([attribute.class("font-semibold")], [
                    html.text(found.title),
                  ]),
                  html.span([attribute.class("text-sm opacity-70")], [
                    html.text(found.summary),
                  ]),
                ],
              )
            }),
          ),
        ])
      })
    ]),
  ])
}

const features = [
  #(
    "One engine for every component",
    "A single WebGL2 context draws all the glass on the page and copies each surface to its own canvas, so a page full of glass never hits the browser's limit. At rest, it draws nothing.",
  ),
  #(
    "Springs and gel",
    "Glass swells under the pointer, stretches when dragged, and splits into droplets that melt back in, on springs that settle where they're sent.",
  ),
  #(
    "Typed, and Lustre's way",
    "Builders and custom types instead of strings and props; your model holds every component's state, and imperative calls are effects you return from update.",
  ),
  #(
    "Readable without WebGL, calm when asked",
    "Without WebGL2, every surface keeps its CSS look. With prefers-reduced-motion, the springs go straight to where they're going. Focus, keys and ARIA come from UI SDK's web components.",
  ),
]

fn install() -> Element(msg) {
  html.section([attribute.class("flex flex-col gap-3")], [
    html.h2([attribute.class("text-2xl font-semibold tracking-tight")], [
      html.text("Install"),
    ]),
    html.div([attribute.class("code-block"), attribute("data-lang", "sh")], [
      html.button(
        [
          attribute.type_("button"),
          attribute.class("code-copy"),
          attribute("data-copy", ""),
          attribute.aria_label("Copy code"),
        ],
        [html.text("Copy")],
      ),
      html.pre([], [
        html.code([], [
          html.text(
            "gleam add gleass\nnpm install @ui-sdk/web@0.1.0-beta.13 @ui-sdk/core@0.1.0-beta.13",
          ),
        ]),
      ]),
    ]),
    html.p([attribute.class("text-sm opacity-75")], [
      html.text("Then call "),
      html.code([], [html.text("gleass.register()")]),
      html.text(" before starting your app: "),
      html.a(
        [
          attribute.href("#/guides/getting-started"),
          attribute.class("underline underline-offset-2"),
        ],
        [html.text("Getting started")],
      ),
      html.text(" has the rest."),
    ]),
  ])
}

fn guide_page(guide: content.Guide) -> Element(Msg) {
  html.article([attribute.class("py-10")], [
    page_head("Guide", "guides/" <> guide.slug <> ".md"),
    html.h1([attribute.class("page-title")], [html.text(guide.title)]),
    raw("prose", guide.body),
    pager(route.Guide(guide.slug)),
  ])
}

fn component_page(model: Model, page: Page) -> Element(Msg) {
  html.article([attribute.class("py-10")], [
    page_head(page.module, "components/" <> page.slug <> ".md"),
    html.h1([attribute.class("page-title")], [html.text(page.title)]),
    raw("prose", page.intro),
    html.p([attribute.class("mt-4 text-sm")], [
      external_link(page.url, "This module on HexDocs ↗"),
    ]),
    case page.demos {
      [] -> element.none()
      demos ->
        html.section([attribute.class("mt-12 flex flex-col gap-14")], [
          html.h2([attribute.class("section-title")], [html.text("Examples")]),
          ..list.map(demos, demo(model, _))
        ])
    },
    html.section([attribute.class("mt-16 flex flex-col gap-10")], [
      html.h2([attribute.class("section-title")], [html.text("API")]),
      api("Types", page.types),
      api("Functions", page.functions),
    ]),
    pager(route.Component(page.slug)),
  ])
}

/// The line above a page's title: what the page is, and the page as Markdown
/// (scripts/build-docs.mjs writes it beside the site, at `markdown`), to copy
/// for an agent or to open.
fn page_head(eyebrow: String, markdown: String) -> Element(msg) {
  html.div(
    [attribute.class("flex flex-wrap items-center justify-between gap-3")],
    [
      html.p([attribute.class("eyebrow")], [html.text(eyebrow)]),
      // Plain HTML: the site's script changes the button's label as it
      // copies, and Lustre never renders what JavaScript writes.
      raw(
        "page-actions",
        "<button type=\"button\" class=\"page-action\" data-copy-page=\""
          <> markdown
          <> "\">Copy page</button><a class=\"page-action\" href=\""
          <> markdown
          <> "\" target=\"_blank\">Markdown</a>",
      ),
    ],
  )
}

fn demo(model: Model, demo: Demo) -> Element(Msg) {
  html.section([attribute.class("demo")], [
    html.h3([attribute.class("demo-title")], [html.text(demo.title)]),
    raw("prose", demo.description),
    stage(demo.stage, demo.view(model)),
    raw("demo-code", demo.code),
  ])
}

fn api(title: String, items: List(Item)) -> Element(msg) {
  case items {
    [] -> element.none()
    items ->
      html.div([attribute.class("flex flex-col gap-6")], [
        html.h3([attribute.class("nav-title")], [html.text(title)]),
        ..list.map(items, fn(item) {
          html.div([attribute.class("api-item")], [
            html.div(
              [attribute.class("flex items-baseline justify-between gap-4")],
              [
                html.h4([attribute.class("api-name")], [html.text(item.name)]),
                html.a(
                  [
                    attribute.href(item.url),
                    attribute.target("_blank"),
                    attribute.rel("noreferrer"),
                    attribute.class("text-xs opacity-60 hover:opacity-100"),
                    attribute.aria_label(item.name <> " on HexDocs"),
                  ],
                  [html.text("HexDocs ↗")],
                ),
              ],
            ),
            raw("api-signature", item.signature),
            raw("prose", item.documentation),
          ])
        })
      ])
  }
}

fn pager(here: Route) -> Element(Msg) {
  let order = reading_order()
  let index =
    list.index_map(order, fn(entry, i) { #(entry.0, i) })
    |> list.key_find(here)
    |> result.unwrap(-1)
  let at = fn(i) {
    case i < 0 {
      True -> Error(Nil)
      False -> order |> list.drop(i) |> list.first
    }
  }
  let link = fn(entry: Result(#(Route, String), Nil), label, class) {
    case entry {
      Ok(#(to, title)) ->
        html.a([attribute.href(route.href(to)), attribute.class(class)], [
          html.span([attribute.class("text-xs opacity-60")], [html.text(label)]),
          html.span([attribute.class("font-semibold")], [html.text(title)]),
        ])
      Error(_) -> html.span([], [])
    }
  }
  html.nav(
    [attribute.class("pager"), attribute.aria_label("Previous and next pages")],
    [
      link(at(index - 1), "Previous", "pager-link"),
      link(
        case index < 0 {
          True -> Error(Nil)
          False -> at(index + 1)
        },
        "Next",
        "pager-link text-right",
      ),
    ],
  )
}

fn not_found() -> Element(msg) {
  html.div([attribute.class("flex flex-col items-start gap-4 py-24")], [
    html.h1([attribute.class("page-title")], [html.text("Nothing here")]),
    html.p([attribute.class("opacity-75")], [
      html.text("That page doesn't exist. "),
      html.a([attribute.href("#/"), attribute.class("underline")], [
        html.text("Back to the start"),
      ]),
    ]),
  ])
}

// ---------------------------------------------------------------------------
// Stages

fn stage(stage: content.Stage, child: Element(Msg)) -> Element(Msg) {
  case stage {
    content.Backdrop ->
      html.div([attribute.class("stage stage-surface")], [
        backdrop(),
        html.div([attribute.class("stage-body")], [child]),
      ])
    content.Plain ->
      html.div([attribute.class("stage stage-surface")], [
        html.div([attribute.class("stage-body")], [child]),
      ])
    content.Dark ->
      html.div(
        [
          attribute.class("dark stage stage-dark"),
          attribute("data-theme", "dark"),
        ],
        [html.div([attribute.class("stage-body")], [child])],
      )
    content.Bare -> html.div([attribute.class("stage-bare")], [child])
  }
}

const cols = 13

const rows = 7

/// A fine grid, fainter away from the middle, and three coloured stripes: plain
/// DOM, which is what the glass can see (gradients and images it can't).
fn backdrop() -> Element(msg) {
  let stripes = [
    "top-[22%] h-10 bg-amber-400 -rotate-6",
    "top-[44%] h-8 bg-sky-500 rotate-3",
    "top-[64%] h-12 bg-rose-500 -rotate-2",
  ]
  html.div(
    [attribute.aria_hidden(True), attribute.class("absolute inset-0 -z-10")],
    [
      html.div(
        [
          attribute.class(
            "absolute top-1/2 left-1/2 grid -translate-x-1/2 -translate-y-1/2 grid-cols-[repeat(13,40px)]",
          ),
        ],
        int.range(from: cols * rows - 1, to: -1, with: [], run: list.prepend)
          |> list.map(grid_cell),
      ),
      ..list.map(stripes, fn(stripe) {
        html.div([attribute.class("absolute inset-x-[-10%] " <> stripe)], [])
      })
    ],
  )
}

fn grid_cell(i: Int) -> Element(msg) {
  let half_cols = int.to_float(cols) /. 2.0
  let half_rows = int.to_float(rows) /. 2.0
  let dx = { int.to_float(i % cols) -. half_cols +. 0.5 } /. half_cols
  let dy = { int.to_float(i / cols) -. half_rows +. 0.5 } /. half_rows
  let distance = result.unwrap(float.square_root(dx *. dx +. dy *. dy), 0.0)
  let fade = float.min(1.0, float.max(0.0, { 1.0 -. distance } /. 0.45))
  html.span(
    [
      attribute.class("grid-cell"),
      attribute.style("opacity", float.to_string(fade)),
    ],
    [],
  )
}

/// Generated HTML (the guides, the docs, the highlighted code), in a `div`.
fn raw(class: String, html: String) -> Element(msg) {
  element.unsafe_raw_html("", "div", [attribute.class(class)], html)
}

@external(javascript, "./gleass_docs/ffi.mjs", "hash")
fn hash() -> String

@external(javascript, "./gleass_docs/ffi.mjs", "is_dark")
fn is_dark() -> Bool

@external(javascript, "./gleass_docs/ffi.mjs", "set_title")
fn set_title(title: String) -> Nil

@external(javascript, "./gleass_docs/ffi.mjs", "listen_for_copies")
fn listen_for_copies() -> Nil
