//// What the site shows. `gleass_docs/generated` holds it, as
//// scripts/build-docs.mjs writes it from the package's API, the demos and the
//// guides. Every `String` here but a title or a slug is HTML.

import gleass_docs/app.{type Model, type Msg}
import lustre/element.{type Element}

/// What a demo stands on.
pub type Stage {
  /// The page's own colour, with a fine grid and three coloured stripes for
  /// the glass to bend.
  Backdrop
  /// The page's own colour.
  Plain
  /// Dark, whatever the page's theme: the demo gets the kit's dark looks.
  Dark
  /// Nothing: the demo brings its own.
  Bare
}

/// One live example: the code shown is the source of `view`.
pub type Demo {
  Demo(
    title: String,
    description: String,
    code: String,
    stage: Stage,
    view: fn(Model) -> Element(Msg),
  )
}

/// A type or a function of a module, with a link to it on HexDocs.
pub type Item {
  Item(name: String, signature: String, documentation: String, url: String)
}

/// One module's page.
pub type Page {
  Page(
    slug: String,
    module: String,
    title: String,
    summary: String,
    intro: String,
    url: String,
    demos: List(Demo),
    types: List(Item),
    functions: List(Item),
  )
}

pub type Guide {
  Guide(slug: String, title: String, summary: String, body: String)
}

/// A group of pages in the sidebar: each page's slug and title.
pub type Section {
  Section(title: String, pages: List(#(String, String)))
}
