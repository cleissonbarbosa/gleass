import gleass/button
import gleass/glass
import gleass_docs/app.{
  type Model, type Msg, UserPressed, UserToggledPlay, UserToggledTempo,
  UserToggledWords,
}
import gleass_docs/ui
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

/// Any element as glass
///
/// Give the element `glass.host()` and put `glass.view` first inside it. Until
/// the glass draws, the host wears its own CSS (here a frosted white), which is
/// also what a browser without WebGL2 keeps showing.
pub fn any_element(_model: Model) -> Element(Msg) {
  html.a(
    [
      glass.host(),
      attribute.href("#/guides/getting-started"),
      attribute.class(
        "inline-flex h-12 items-center rounded-full border border-black/10 bg-white/60 px-6 font-semibold text-neutral-900 backdrop-blur-md",
      ),
    ],
    [
      glass.view(glass.layer() |> glass.material(glass.Clear)),
      html.text("Get started"),
    ],
  )
}

/// Text and icons that swap
///
/// `glass.swap_text` brings a new label in letter by letter, out of a blur;
/// `glass.swap` does the same for anything keyed. The page's tempo makes both
/// quicker.
pub fn swap(model: Model) -> Element(Msg) {
  let #(key, icon, label) = case model.playing {
    True -> #("pause", ui.pause_icon(), "Pause")
    False -> #("play", ui.play_icon(), "Play")
  }
  html.div([attribute.class("flex flex-col items-center gap-4")], [
    button.new()
      |> button.size(button.Lg)
      |> button.icon(glass.swap(key, icon), button.IconStart)
      |> button.on_press(UserToggledPlay)
      |> button.view([], [glass.swap_text(label)]),
    ui.control(
      case model.quick {
        True -> "Tempo: quick"
        False -> "Tempo: default"
      },
      UserToggledTempo,
    ),
  ])
}

/// A word revealed beside an icon
///
/// `glass.reveal` opens an icon into its word. The buttons grow and push the
/// glass beside them, so `update` returns `glass.follow("#reveal-row")` and
/// that glass follows them.
pub fn reveal(model: Model) -> Element(Msg) {
  html.div([attribute.class("flex flex-col items-center gap-4")], [
    html.div(
      [attribute.id("reveal-row"), attribute.class("flex items-center gap-3")],
      [
        button.new()
          |> button.size(button.Lg)
          |> button.on_press(UserPressed)
          |> button.view([attribute.aria_label("Share")], [
            glass.reveal(
              word: html.text("Share"),
              shown: model.words,
              keep: True,
              icon: [ui.share_icon()],
            ),
          ]),
        button.new()
          |> button.size(button.Lg)
          |> button.view([attribute.aria_label("Show less")], [
            glass.reveal(
              word: html.text("Show less"),
              shown: model.words,
              keep: False,
              icon: [ui.minus_icon()],
            ),
          ]),
      ],
    ),
    ui.control(
      case model.words {
        True -> "Hide the words"
        False -> "Show the words"
      },
      UserToggledWords,
    ),
  ])
}
