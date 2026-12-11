import gleam/list
import gleam/option.{None, Some}
import gleam/string
import gleass/badge
import gleass/button
import gleass/card
import gleass/dialog
import gleass/glass
import gleass/optics
import gleass/tabs
import gleeunit
import lustre/attribute
import lustre/element
import lustre/element/html

pub fn main() -> Nil {
  gleeunit.main()
}

// The engine takes the host to be the canvas's parent: the canvas must be the
// host's first child, as GlassLayer was.
pub fn clear_button_puts_its_glass_first_test() {
  let html =
    button.new()
    |> button.view([], [html.text("Save")])
    |> element.to_string

  assert string.starts_with(html, "<ui-button><button ")
  assert string.contains(
    html,
    " data-glass-host><canvas aria-hidden=\"true\" data-glass-layer></canvas>Save</button></ui-button>",
  )
  assert string.contains(html, " rounded-full ")
  assert string.contains(html, " backdrop-blur-md ")
}

// A layer with nothing changed says nothing: it is never patched.
pub fn default_layer_writes_no_options_test() {
  assert glass.layer() |> glass.view |> element.to_string
    == "<canvas aria-hidden=\"true\" data-glass-layer></canvas>"
}

pub fn tinted_button_passes_its_options_to_the_layer_test() {
  let html =
    button.new()
    |> button.material(glass.Tinted)
    |> button.tint(0.2)
    |> button.pull(False)
    |> button.class("bg-sky-500 rounded-lg")
    |> button.view([], [html.text("Go")])
    |> element.to_string

  assert string.contains(html, " data-layer-material=\"tinted\"")
  assert string.contains(html, " data-layer-pull=\"false\"")
  assert string.contains(html, " data-layer-tint=\"0.2\"")
  // Your own corners replace the pill; tinted glass has no fallback look of its own.
  assert !string.contains(html, "rounded-full")
  assert string.contains(html, " bg-sky-500 rounded-lg\"")
  assert !string.contains(html, "backdrop-blur-md")
}

pub fn icon_goes_where_it_is_asked_test() {
  let icon = html.span([attribute.class("icon")], [])
  let start =
    button.new()
    |> button.icon(icon, button.IconStart)
    |> button.view([], [html.text("Play")])
    |> element.to_string
  let end =
    button.new()
    |> button.icon(icon, button.IconEnd)
    |> button.view([], [html.text("Play")])
    |> element.to_string

  assert string.contains(
    start,
    "</canvas><span class=\"icon\"></span>Play</button>",
  )
  assert string.contains(
    end,
    "</canvas>Play<span class=\"icon\"></span></button>",
  )
}

pub fn disabled_goes_on_the_ui_button_test() {
  let html =
    button.new()
    |> button.disabled(True)
    |> button.view([], [html.text("Save")])
    |> element.to_string

  assert string.starts_with(html, "<ui-button disabled><button ")
}

// asChild: the glass on your own element, with no ui-button around it.
pub fn view_as_puts_the_glass_on_your_element_test() {
  let html =
    button.new()
    |> button.view_as(html.a, [attribute.href("/docs")], [html.text("Docs")])
    |> element.to_string

  assert string.starts_with(html, "<a ")
  assert !string.contains(html, "ui-button")
  assert string.contains(html, " href=\"/docs\"")
  assert string.contains(
    html,
    "<canvas aria-hidden=\"true\" data-glass-layer></canvas>Docs</a>",
  )
}

// GlassSwap: the face is keyed by the text, so new text is a new node (whose
// letters come in); screen readers hear the text once.
pub fn swap_text_keys_its_letters_by_the_text_test() {
  let html = glass.swap_text("Oi") |> element.to_string

  assert string.starts_with(html, "<span data-glass-swap>")
  assert string.contains(
    html,
    "<span data-lustre-key=\"face:Oi\" aria-hidden=\"true\"><span data-glass-letter style=\"--glass-c:0;\">O</span><span data-glass-letter style=\"--glass-c:1;\">i</span></span>",
  )
  assert string.contains(
    html,
    "<span data-lustre-key=\"name:Oi\" class=\"sr-only\">Oi</span>",
  )
}

pub fn swap_keys_its_content_by_the_given_key_test() {
  assert glass.swap("play", html.text(">")) |> element.to_string
    == "<span data-glass-swap><span data-lustre-key=\"play\" data-glass-in style=\"display:inline-flex;\">&gt;</span></span>"
}

// GlassReveal `keep`: the icon stays, the word's clip is what JS sizes.
pub fn reveal_keep_puts_the_word_beside_the_icon_test() {
  let html =
    glass.reveal(word: html.text("Share"), shown: False, keep: True, icon: [
      html.text("*"),
    ])
    |> element.to_string

  assert string.contains(
    html,
    " data-glass-reveal=\"keep\" data-glass-shown=\"false\">*<span aria-hidden=\"true\" ",
  )
  assert string.contains(html, " data-glass-reveal-clip><span ")
  assert string.contains(html, " data-glass-reveal-word>Share</span>")
}

// GlassReveal without `keep`: the word and the icon lie one over the other,
// and only the one shown is heard.
pub fn reveal_swap_lays_word_over_icon_test() {
  let html =
    glass.reveal(word: html.text("Less"), shown: True, keep: False, icon: [
      html.text("-"),
    ])
    |> element.to_string

  assert string.contains(
    html,
    " data-glass-reveal=\"swap\" data-glass-shown=\"true\">",
  )
  assert string.contains(html, "<span aria-hidden=\"false\" ")
  assert string.contains(html, " data-glass-reveal-word>Less</span>")
  assert string.contains(html, "<span aria-hidden=\"true\" ")
  assert string.contains(html, " data-glass-reveal-mark>-</span></span>")
}

pub fn tempo_marks_the_glass_test() {
  let html =
    button.new()
    |> button.tempo(glass.Quick)
    |> button.view([], [html.text("Go")])
    |> element.to_string

  assert string.contains(html, " data-glass-tempo=\"quick\"")
}

// Optics: later ones over earlier ones, each key where it first appeared, and
// dark glass's own merged the same way.
pub fn optics_merge_as_spreads_do_test() {
  assert optics.to_json([]) == ""
  assert optics.to_json([
      optics.BorderAlpha(0.5),
      optics.BendMode(optics.Radial),
      optics.Dark([optics.DarkTint(0.6), optics.DarkBorderColor("#fff")]),
      optics.BorderAlpha(1.0),
      optics.Dark([optics.DarkTint(0.7)]),
    ])
    == "{\"borderAlpha\":1,\"bendMode\":\"radial\",\"dark\":{\"tint\":0.7,\"borderColor\":\"#fff\"}}"
}

// A card left as it is writes no style (its defaults are in the page's glass
// styles), keeps the glass still and puts it first.
pub fn plain_card_writes_no_style_test() {
  let html = card.new() |> card.view([], [html.text("Hi")]) |> element.to_string

  assert string.starts_with(html, "<div class=\"rounded-[28px] border ")
  assert string.contains(html, "\" data-glass-card data-glass-host><canvas ")
  assert !string.contains(html, "style=\"--glass-card")
  assert string.contains(
    html,
    " data-layer-swell=\"false\" data-layer-tint=\"0.85\"></canvas>",
  )
  assert string.contains(html, " data-layer-blur=\"3.0\" ")
  assert string.ends_with(html, "</span>Hi</div>")
}

pub fn card_tint_and_corners_are_yours_test() {
  let html =
    card.new()
    |> card.tint(0.3)
    |> card.blur(0.0)
    |> card.class("rounded-xl p-4")
    |> card.optics([optics.BorderColor("red")])
    |> card.view([], [])
    |> element.to_string

  assert !string.contains(html, "rounded-[28px]")
  assert string.contains(html, "--glass-card-tint:30.0%;")
  assert string.contains(html, "--glass-card-tint-dark:30.0%;")
  assert string.contains(html, "--glass-card-blur:0.0px;")
  // Your line colour, on light glass and dark.
  assert string.contains(html, "&quot;borderColor&quot;:&quot;red&quot;")
  assert string.contains(
    html,
    "&quot;dark&quot;:{&quot;tintColor&quot;:&quot;#282828&quot;,&quot;tint&quot;:0.3,&quot;borderColor&quot;:&quot;red&quot;",
  )
}

pub fn badge_tells_its_canvas_what_to_draw_test() {
  let html =
    badge.new("New")
    |> badge.dot_color("red")
    |> badge.speed(1.0)
    |> badge.view
    |> element.to_string

  assert string.contains(
    html,
    "<canvas aria-hidden=\"true\" data-badge-dot=\"red\" data-badge-speed=\"1\" data-badge-text=\"New\" data-glass-badge></canvas><span class=\"sr-only\">New</span>",
  )
  assert !string.contains(html, "data-badge-tint")
}

// The lens comes first and is told the value; the selected option holds the
// flat highlight.
pub fn tabs_put_the_lens_first_and_the_highlight_on_the_selection_test() {
  let html =
    tabs.new("Range", [tabs.tab("day", "Day"), tabs.tab("week", "Week")])
    |> tabs.value(Some("week"))
    |> tabs.view
    |> element.to_string

  assert string.starts_with(
    html,
    "<ui-segmented-control aria-label=\"Range\" class=\"relative isolate inline-flex items-center gap-1 rounded-full ",
  )
  assert string.contains(
    html,
    " data-glass-host orientation=\"horizontal\" value=\"week\"><canvas data-lustre-key=\"lens\" aria-hidden=\"true\" data-glass-lens data-lens-orientation=\"horizontal\" data-lens-value=\"week\"></canvas>",
  )
  assert string.contains(
    html,
    "<span data-lustre-key=\"label\" class=\"relative z-20\">Day</span></ui-segmented-control-item>",
  )
  assert string.contains(
    html,
    " bg-white dark:bg-neutral-700\" data-glass-highlight></span><span data-lustre-key=\"label\" class=\"relative z-20\">Week</span>",
  )
  // One highlight only.
  assert list.length(string.split(html, "data-glass-highlight")) == 2
}

pub fn stacked_tabs_take_concentric_corners_test() {
  let html =
    tabs.new("Align", [tabs.tab("top", "Top")])
    |> tabs.orientation(tabs.Vertical)
    |> tabs.size(tabs.Sm)
    |> tabs.view
    |> element.to_string

  assert string.contains(
    html,
    "inline-flex flex-col items-stretch gap-1 rounded-[18px] ",
  )
  assert string.contains(html, "data-lens-orientation=\"vertical\"")
  assert !string.contains(html, "data-lens-value")
}

// The pane is a card on UI SDK's content: glass first, hidden until it opens,
// skipped by the glass behind it, with the dim before it. Neither writes a
// style of its own: their defaults are in the page's glass styles.
pub fn dialog_content_is_a_card_on_the_content_part_test() {
  let d = dialog.new()
  let html =
    dialog.view(d, [dialog.content(d, [], [html.text("Hi")])])
    |> element.to_string

  assert string.starts_with(
    html,
    "<ui-dialog><!-- lustre:fragment --><ui-dialog-backdrop class=\"fixed inset-0 ",
  )
  assert string.contains(
    html,
    "\" data-glass-dim data-glass-skip hidden></ui-dialog-backdrop><ui-dialog-content class=\"",
  )
  assert string.contains(
    html,
    " group/glass fixed inset-0 m-auto flex h-fit max-h-[calc(100dvh-2rem)] w-[min(28rem,calc(100%-2rem))] ",
  )
  assert string.contains(
    html,
    "\" data-glass-card data-glass-dialog data-glass-host data-glass-skip hidden><canvas ",
  )
  assert string.contains(html, " data-layer-blur=\"10.25\" ")
  assert string.contains(html, " data-layer-tint=\"0.6\"></canvas>")
  assert string.contains(
    html,
    "&quot;dark&quot;:{&quot;tintColor&quot;:&quot;#000000&quot;,&quot;borderColor&quot;:&quot;#ffffff&quot;,&quot;borderAlpha&quot;:0.79,&quot;tint&quot;:0.6,",
  )
  assert !string.contains(html, "style=\"--glass")
  assert string.ends_with(
    html,
    "</span>Hi</ui-dialog-content><!-- /lustre:fragment --></ui-dialog>",
  )
}

pub fn dialog_writes_only_your_tint_and_dim_test() {
  let d = dialog.new() |> dialog.tint(0.4) |> dialog.dim(0.5)
  let html = dialog.view(d, [dialog.content(d, [], [])]) |> element.to_string

  assert string.contains(html, "style=\"--glass-dialog-dim:50.0%;\"")
  assert string.contains(html, "--glass-card-tint:40.0%;")
  assert !string.contains(html, "--glass-card-blur:")
  assert string.contains(html, " data-layer-tint=\"0.4\"")
  assert string.contains(html, " data-layer-blur=\"10.25\" ")
}

pub fn alert_uses_the_alert_parts_test() {
  let d = dialog.new() |> dialog.alert |> dialog.open(True)
  let html =
    dialog.view(d, [
      dialog.content(d, [], [
        dialog.close(d, dialog.Solid, Some("confirm"), [], [
          html.text("Delete"),
        ]),
      ]),
    ])
    |> element.to_string

  assert string.starts_with(
    html,
    "<ui-alert-dialog open=\"true\"><!-- lustre:fragment --><ui-alert-dialog-backdrop ",
  )
  assert string.contains(html, "<ui-alert-dialog-content ")
  assert string.contains(html, " w-[min(20rem,calc(100%-2rem))] ")
  assert string.contains(
    html,
    "<ui-alert-dialog-close value=\"confirm\"><button class=\"inline-flex h-12 ",
  )
  assert string.contains(html, " bg-[#0088ff] text-white ")
  assert string.contains(
    html,
    "\" data-glass-pick type=\"button\">Delete</button></ui-alert-dialog-close>",
  )
}

// Beside the page (modal false), nothing is dimmed.
pub fn dialog_beside_the_page_has_no_dim_test() {
  let d = dialog.new() |> dialog.modal(dialog.Beside)
  let html = dialog.view(d, [dialog.content(d, [], [])]) |> element.to_string

  assert string.starts_with(
    html,
    "<ui-dialog modal=\"false\"><!-- lustre:fragment --><ui-dialog-content ",
  )
  assert !string.contains(html, "<ui-dialog-backdrop")
}

// Two answers share the row; three stack.
pub fn footer_stacks_three_answers_test() {
  let d = dialog.new()
  let answer = fn(text) {
    dialog.close(d, dialog.Quiet, None, [], [html.text(text)])
  }
  let row = dialog.footer(False, [], [answer("A"), answer("B")])
  let column = dialog.footer(False, [], [answer("A"), answer("B"), answer("C")])

  assert string.contains(element.to_string(row), "flex-wrap-reverse")
  assert string.contains(element.to_string(column), "flex-col-reverse")
}
