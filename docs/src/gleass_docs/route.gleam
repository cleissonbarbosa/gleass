//// Where the site is: the part of the address after `#`. GitHub Pages serves one
//// file and knows nothing of the app's paths, so they live in the hash.

import gleam/string

pub type Route {
  Home
  Guide(slug: String)
  Component(slug: String)
  NotFound
}

/// `#/guides/<slug>`, `#/components/<slug>`, or nothing at all for home.
pub fn parse(hash: String) -> Route {
  let path = case string.starts_with(hash, "#") {
    True -> string.drop_start(hash, 1)
    False -> hash
  }
  case string.split(path, "/") {
    [""] | ["", ""] -> Home
    ["", "guides", slug] if slug != "" -> Guide(slug)
    ["", "components", slug] if slug != "" -> Component(slug)
    _ -> NotFound
  }
}

pub fn href(route: Route) -> String {
  case route {
    Home -> "#/"
    Guide(slug) -> "#/guides/" <> slug
    Component(slug) -> "#/components/" <> slug
    NotFound -> "#/not-found"
  }
}
