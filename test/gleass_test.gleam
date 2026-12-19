import gleam/json
import gleam/list
import gleam/option.{None, Some}
import gleam/string
import gleass/accordion
import gleass/action_button
import gleass/badge
import gleass/button
import gleass/button_group
import gleass/card
import gleass/carousel
import gleass/checkbox
import gleass/counter
import gleass/date_reel
import gleass/dialog
import gleass/dropdown_menu
import gleass/field
import gleass/file_picker
import gleass/glass
import gleass/input
import gleass/lens
import gleass/menu
import gleass/optics
import gleass/popover
import gleass/popup
import gleass/range_slider
import gleass/search
import gleass/select
import gleass/slide_to_confirm
import gleass/sweep
import gleass/switch
import gleass/tab_panels
import gleass/tabs
import gleass/textarea
import gleass/toast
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
    " data-glass-host><canvas aria-hidden=\"true\" data-glass-layer></canvas><span data-glass-swap>",
  )
  assert string.contains(
    html,
    "<span data-lustre-key=\"name:Save\" class=\"sr-only\">Save</span></span></button></ui-button>",
  )
  assert string.contains(html, " rounded-full ")
  assert string.contains(html, " backdrop-blur-md ")
}

// GlassSwap on every glass button: text letter by letter, keyed by itself, so
// a new label is a new node; anything else keyed by its markup.
pub fn button_swaps_what_it_shows_test() {
  let html =
    button.new()
    |> button.view([], [html.text("Tom & Jerry's")])
    |> element.to_string

  // The text itself, not its escaped markup.
  assert string.contains(html, "data-lustre-key=\"face:Tom &amp; Jerry&#39;s\"")
  assert string.contains(
    html,
    "class=\"sr-only\">Tom &amp; Jerry&#39;s</span></span></button>",
  )

  let icon =
    button.new()
    |> button.view([], [html.span([attribute.class("dot")], [])])
    |> element.to_string
  assert string.contains(
    icon,
    "<span data-glass-swap><span data-lustre-key=\"&lt;span class=&quot;dot&quot;&gt;&lt;/span&gt;\" data-glass-in style=\"display:inline-flex;\"><span class=\"dot\"></span></span></span>",
  )
}

// A child that is a swap already is left as it is: no swap in a swap.
pub fn button_leaves_your_own_swap_alone_test() {
  let html =
    button.new()
    |> button.view([], [glass.swap_text("Saved")])
    |> element.to_string

  assert string.contains(
    html,
    "</canvas><span data-glass-swap><span data-lustre-key=\"face:Saved\"",
  )
  assert !string.contains(html, "data-glass-in")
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

  // Each in a swap of its own, in the order asked.
  assert string.contains(
    start,
    "</canvas><span data-glass-swap><span data-lustre-key=\"&lt;span class=&quot;icon&quot;&gt;&lt;/span&gt;\"",
  )
  assert string.contains(
    start,
    "<span class=\"icon\"></span></span></span><span data-glass-swap><span data-lustre-key=\"face:Play\"",
  )
  assert string.contains(
    end,
    "</canvas><span data-glass-swap><span data-lustre-key=\"face:Play\"",
  )
  assert string.contains(
    end,
    ">Play</span></span><span data-glass-swap><span data-lustre-key=\"&lt;span class=&quot;icon",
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
    "<canvas aria-hidden=\"true\" data-glass-layer></canvas><span data-glass-swap>",
  )
  assert string.contains(html, "class=\"sr-only\">Docs</span></span></a>")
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

// GlassLens on its own: only what is set is written, so a lens left without
// an orientation follows its container.
pub fn lens_says_only_what_is_set_test() {
  assert lens.new() |> lens.view |> element.to_string
    == "<canvas aria-hidden=\"true\" data-glass-lens></canvas>"

  let html =
    lens.new()
    |> lens.value(Some("top"))
    |> lens.orientation(lens.Vertical)
    |> lens.disabled(True)
    |> lens.view
    |> element.to_string
  assert string.contains(html, " data-lens-disabled")
  assert string.contains(html, " data-lens-orientation=\"vertical\"")
  assert string.contains(html, " data-lens-value=\"top\"")

  assert lens.highlight("rounded-full bg-white") |> element.to_string
    == "<span aria-hidden=\"true\" class=\"absolute inset-0 [[data-glass-moving]_&amp;]:opacity-0 rounded-full bg-white\" data-glass-highlight></span>"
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

// ── Phase 3: controls ─────────────────────────────────────────────────────────

// The controls renderer takes the control to be the canvas's parent.
pub fn switch_draws_inside_its_ui_switch_test() {
  let html =
    switch.new("Notificações")
    |> switch.size(switch.Lg)
    |> switch.color("#34c759")
    |> switch.checked(True)
    |> switch.view([])
    |> element.to_string

  assert string.starts_with(html, "<label ")
  assert string.contains(html, "<ui-switch ")
  assert string.contains(html, "<canvas aria-hidden=\"true\" data-glass-switch")
  assert string.contains(html, " data-switch-size=\"lg\"")
  assert string.contains(html, " data-switch-color=\"#34c759\"")
  assert string.contains(html, "Notificações")
}

pub fn round_checkbox_has_round_corners_test() {
  let html =
    checkbox.new("Lembrar")
    |> checkbox.shape(checkbox.Circle)
    |> checkbox.view([])
    |> element.to_string

  assert string.contains(html, "<ui-checkbox ")
  assert string.contains(html, " data-glass-checkbox")
  assert string.contains(html, " data-checkbox-shape=\"circle\"")
  assert string.contains(html, "rounded-full")
}

// A whole number is written as one: UI SDK parses "50", and "50.0" would be
// written back into the value.
pub fn range_writes_whole_numbers_as_whole_test() {
  let html =
    range_slider.new("Volume")
    |> range_slider.min(0.0)
    |> range_slider.max(10.0)
    |> range_slider.step(0.5)
    |> range_slider.default_value(4.0)
    |> range_slider.size(range_slider.Xl)
    |> range_slider.rest_frost(0.0)
    |> range_slider.view([])
    |> element.to_string

  assert string.contains(html, " min=\"0\"")
  assert string.contains(html, " max=\"10\"")
  assert string.contains(html, " step=\"0.5\"")
  assert string.contains(html, " large-step=\"1\"")
  assert string.contains(html, " default-value=\"4\"")
  assert string.contains(html, "<ui-slider-track ")
  assert string.contains(html, " data-range-size=\"xl\"")
  assert string.contains(html, " data-range-rest-frost=\"0.0\"")
  assert string.contains(html, "<ui-field-label ")
  assert string.contains(html, "<ui-slider-value ")
}

// The slider's value is on drums: they take the text UI SDK writes, which
// stays there for screen readers, and turn the way the value went.
pub fn range_shows_its_value_on_drums_test() {
  let html =
    range_slider.new("Volume")
    |> range_slider.view([])
    |> element.to_string

  assert string.contains(
    html,
    "<span aria-hidden=\"true\" class=\"t-reel\" data-glass-counter data-glass-counter-follow></span>",
  )
  assert string.contains(html, "<ui-slider-value class=\"sr-only\">")
}

pub fn range_without_label_or_value_writes_no_header_test() {
  let html =
    range_slider.new("")
    |> range_slider.show_value(False)
    |> range_slider.aria_label("Volume")
    |> range_slider.view([])
    |> element.to_string

  assert !string.contains(html, "<ui-field-label")
  assert !string.contains(html, "<ui-slider-value")
  assert string.contains(html, "<ui-slider-thumb aria-label=\"Volume\"")
}

pub fn range_with_value_only_names_the_thumb_without_an_empty_label_test() {
  let html =
    range_slider.new("")
    |> range_slider.aria_label("Brightness")
    |> range_slider.view([])
    |> element.to_string

  assert !string.contains(html, "<ui-field-label")
  assert string.contains(html, "<ui-slider-value")
  assert string.contains(html, "<ui-slider-thumb aria-label=\"Brightness\"")
}

// The droplet follows UI SDK's state of the field, in js/input.ts: Lustre
// never writes it, or a render would undo it.
pub fn input_leaves_the_droplet_to_the_page_test() {
  let html =
    input.new()
    |> input.clear_label("Limpar email")
    |> input.view([attribute.type_("email"), attribute.placeholder("Email")])
    |> element.to_string

  assert string.starts_with(html, "<ui-input-group ")
  assert string.contains(html, " data-glass-input")
  assert string.contains(html, " data-glass-clearable")
  assert string.contains(html, " data-glass-shake")
  assert string.contains(html, "><canvas aria-hidden=\"true\" data-glass-layer")
  assert !string.contains(html, "data-layer-droplet")
  assert string.contains(html, " data-layer-swell=\"false\"")
  // Your attributes go on the native input.
  assert string.contains(html, "<input ")
  assert string.contains(html, " type=\"email\"")
  assert string.contains(html, " placeholder=\"Email\"")
  assert string.contains(html, " aria-label=\"Limpar email\"")
  assert string.contains(html, " data-glass-drop")
  assert string.contains(html, " w-72 max-w-full")
}

pub fn input_without_clear_has_no_droplet_test() {
  let html =
    input.new()
    |> input.clearable(False)
    |> input.shake(False)
    |> input.class("w-full")
    |> input.view([])
    |> element.to_string

  assert !string.contains(html, "data-glass-clearable")
  assert !string.contains(html, "data-glass-shake")
  assert !string.contains(html, "data-glass-drop")
  assert !string.contains(html, "w-72")
}

pub fn input_errors_say_when_they_show_test() {
  let missing = input.error(input.ValueMissing, "Digite.") |> element.to_string
  assert string.contains(missing, " data-match=\"valueMissing\"")
  assert string.contains(
    missing,
    "<ui-field-error class=\"sr-only\" match=\"valueMissing\">Digite.</ui-field-error>",
  )
  assert string.contains(missing, " data-hide-after=\"2000\"")
  assert string.contains(missing, " data-glass-pills")

  let any = input.error(input.AnyProblem, "Errado.") |> element.to_string
  assert !string.contains(any, "match=")

  let own =
    input.error_with(input.Own, "Em uso.", hide_after: 0, class: "bg-red-500")
    |> element.to_string
  assert string.contains(own, " data-match=\"true\"")
  assert string.contains(own, " match=\"true\"")
  assert string.contains(own, " data-hide-after=\"0\"")
  assert string.contains(own, " data-pill-class=\"bg-red-500\"")
}

// A message of markup, and attributes of yours on the wrapper (a listener).
pub fn input_error_takes_markup_and_attributes_test() {
  let html =
    input.error_element(
      input.TooShort,
      [html.text("At least "), html.strong([], [html.text("8")])],
      hide_after: 2000,
      class: "",
      attributes: [attribute.id("pw-error")],
    )
    |> element.to_string

  assert string.contains(html, " id=\"pw-error\"")
  assert string.contains(
    html,
    "match=\"tooShort\">At least <strong>8</strong></ui-field-error>",
  )
  assert !string.contains(html, "data-pill-class")
}

pub fn field_parts_are_ui_sdk_s_test() {
  let html =
    field.view([field.name("email"), field.invalid(True)], [
      field.label([], [html.text("Email")]),
      field.description([], [html.text("Nunca compartilhado.")]),
    ])
    |> element.to_string

  assert string.contains(html, "<ui-field invalid=\"true\" name=\"email\">")
  assert string.contains(html, "<ui-field-label>Email</ui-field-label>")
  assert string.contains(html, "<ui-field-description>")
}

// Pressed, the droplet melts in and stays merged; a success swells the glass
// once (the pulse is written only then, so a render never replays it).
pub fn action_button_droplet_follows_the_state_test() {
  let idle =
    action_button.new("Publicar")
    |> action_button.pending_label("Publicando")
    |> action_button.view([])
    |> element.to_string
  assert string.contains(idle, " data-layer-droplet=\"apart\"")
  assert !string.contains(idle, "data-layer-pulse=")
  assert !string.contains(idle, "aria-disabled=")
  assert string.contains(idle, " data-glass-tempo=\"quick\"")
  assert string.contains(idle, " data-glass-fit")
  assert string.contains(idle, " data-glass-fallback")
  assert string.contains(idle, " w-[29px]")

  let pending =
    action_button.new("Publicar")
    |> action_button.state(action_button.Pending)
    |> action_button.pending_label("Publicando")
    |> action_button.view([])
    |> element.to_string
  assert string.contains(pending, " data-layer-droplet=\"merged\"")
  assert !string.contains(pending, "data-layer-pulse=")
  assert string.contains(pending, " aria-busy=\"true\"")
  assert string.contains(pending, " aria-disabled=\"true\"")
  assert string.contains(pending, " data-glass-spin")
  assert !string.contains(pending, "data-glass-fallback")

  let success =
    action_button.new("Publicar")
    |> action_button.state(action_button.Success)
    |> action_button.success_label("Publicado")
    |> action_button.view([])
    |> element.to_string
  assert string.contains(success, " data-layer-pulse=\"1\"")
  assert string.contains(success, " data-glass-draw")
  assert string.contains(success, ">Publicado</span>")
}

pub fn failed_action_says_so_until_the_next_press_test() {
  let html =
    action_button.new("Sincronizar")
    |> action_button.failed(True)
    |> action_button.error_label("Falhou")
    |> action_button.view([])
    |> element.to_string

  assert string.contains(html, " data-layer-droplet=\"apart\"")
  assert string.contains(html, "<span class=\"sr-only\">Sincronizar</span>")
  assert string.contains(html, " role=\"status\">Falhou</span>")
  assert string.contains(html, " data-layer-pulse-hold=\"1.14\"")
}

// The slide's effect finds its parts by name and its canvas as the root's
// child; it writes their style itself.
pub fn slide_renders_the_parts_its_effect_drives_test() {
  let html =
    slide_to_confirm.new("Deslize para enviar")
    |> slide_to_confirm.pending_label("Enviando")
    |> slide_to_confirm.success_label("Enviado")
    |> slide_to_confirm.view([])
    |> element.to_string

  assert string.starts_with(html, "<div ")
  assert string.contains(html, " role=\"slider\"")
  assert string.contains(html, " data-glass-slide-root")
  assert string.contains(html, " data-state=\"idle\"")
  assert string.contains(html, " data-shimmers")
  assert string.contains(html, " data-pending-label=\"Enviando\"")
  assert string.contains(html, " data-success-label=\"Enviado\"")
  assert string.contains(html, "><canvas aria-hidden=\"true\"></canvas>")
  list.each(
    [
      "track", "bed", "done", "status", "label", "band", "fill", "copy", "thumb",
      "disc", "mark", "glyph", "ink", "spinner", "check",
    ],
    fn(part) {
      assert string.contains(html, "data-glass-slide=\"" <> part <> "\"")
    },
  )
  // The effect owns these: a render must never write them.
  assert !string.contains(html, "aria-valuenow")
  assert !string.contains(html, "clip-path")
}

pub fn failed_slide_writes_its_error_plainly_test() {
  let html =
    slide_to_confirm.new("Deslize para apagar")
    |> slide_to_confirm.failed(True)
    |> slide_to_confirm.error_label("Falhou")
    |> slide_to_confirm.fill(False)
    |> slide_to_confirm.hint(False)
    |> slide_to_confirm.view([])
    |> element.to_string

  assert !string.contains(html, "data-shimmers")
  assert !string.contains(html, "data-glass-slide=\"band\"")
  assert string.contains(html, " text-red-600")
  assert string.contains(html, " data-fill=\"false\"")
  assert string.contains(html, " data-hint=\"false\"")
  assert string.contains(
    html,
    "<span class=\"sr-only\" role=\"status\">Falhou</span>",
  )
}

pub fn pending_slide_is_busy_and_says_why_test() {
  let html =
    slide_to_confirm.new("Deslize")
    |> slide_to_confirm.state(slide_to_confirm.Pending)
    |> slide_to_confirm.pending_label("Enviando")
    |> slide_to_confirm.view([])
    |> element.to_string

  assert string.contains(html, " aria-busy=\"true\"")
  assert string.contains(html, " aria-disabled=\"true\"")
  assert string.contains(html, " aria-valuetext=\"Enviando\"")
  assert string.contains(html, " data-state=\"pending\"")
}

// The control's canvas and the surface's are paired through the root around
// them (js/popup.ts): each must be its element's first child, and the root says
// how the popup opens.
pub fn popup_parts_are_first_and_paired_by_their_root_test() {
  let html =
    dropdown_menu.new("Opções")
    |> dropdown_menu.view([menu.item("rename", "Renomear")])
    |> element.to_string

  assert string.starts_with(
    html,
    "<ui-menu data-glass-popup-from=\"top\" data-glass-popup-root=\"stretch\">",
  )
  assert string.contains(
    html,
    " data-glass-host type=\"button\"><canvas aria-hidden=\"true\" data-glass-popup-anchor></canvas>",
  )
  assert string.contains(
    html,
    " data-glass-popup data-glass-skip side-offset=\"12\"><canvas aria-hidden=\"true\" data-glass-popup-surface></canvas><span aria-hidden=\"true\" data-glass-hold></span><span aria-hidden=\"true\" data-glass-card-shadow></span><div class=\"flex flex-col\" data-glass-list>",
  )
  // A neck's label stays whole: it sways with the glass.
  assert !string.contains(html, "data-glass-char")
}

pub fn popup_root_says_its_side_width_and_tempo_test() {
  let html =
    html.div(
      popup.new(popup.Morph)
        |> popup.from(popup.FromBottom)
        |> popup.match_width(True)
        |> popup.tempo(glass.Quick)
        |> popup.root,
      [],
    )
    |> element.to_string

  assert html
    == "<div data-glass-popup-from=\"bottom\" data-glass-popup-match data-glass-popup-root=\"morph\" data-glass-popup-tempo=\"quick\"></div>"
}

// A morphing label comes back letter by letter, read aloud as one string.
pub fn popup_text_spells_its_label_test() {
  let html = popup.text("Oi") |> element.to_string

  assert html
    == "<span><span class=\"sr-only\">Oi</span><span aria-hidden=\"true\" style=\"--glass-at:0.0s;\"><span data-glass-char style=\"--glass-c:0;\">O</span><span data-glass-char style=\"--glass-c:1;\">i</span></span></span>"
}

pub fn dropdown_over_its_control_morphs_and_lies_over_it_test() {
  let html =
    dropdown_menu.new("Mais")
    |> dropdown_menu.over(popup.OverCenter)
    |> dropdown_menu.view([menu.item("a", "A"), menu.separator()])
    |> element.to_string

  assert string.contains(html, " data-glass-popup-root=\"morph\"")
  assert string.contains(html, " side=\"bottom\" side-offset=\"0\"")
  assert string.contains(html, popup.over_center)
  assert string.contains(
    html,
    "<span data-glass-char style=\"--glass-c:0;\">M</span>",
  )
  // Its items arrive one after another; the hairline takes its place too.
  assert string.contains(
    html,
    " style=\"--glass-i:0;\" value=\"a\">A</ui-menu-item>",
  )
  assert string.contains(
    html,
    "<ui-menu-separator class=\"mx-3.5 my-1 h-px shrink-0 bg-current/15\" data-glass-item style=\"--glass-i:1;\">",
  )
}

pub fn select_list_keeps_its_buttons_width_test() {
  let html =
    select.new("Função", [
      select.option("admin", "Administrador"),
      select.disabled_option("owner", "Dono"),
    ])
    |> select.placeholder("Escolha")
    |> select.name("role")
    |> select.view
    |> element.to_string

  assert string.starts_with(
    html,
    "<ui-select data-glass-popup-from=\"top\" data-glass-popup-match data-glass-popup-root=\"stretch\" name=\"role\" placeholder=\"Escolha\">",
  )
  assert string.contains(
    html,
    "<canvas aria-hidden=\"true\" data-glass-popup-anchor></canvas><ui-select-value></ui-select-value>",
  )
  assert string.contains(
    html,
    " style=\"--glass-i:0;\" value=\"admin\">Administrador</ui-select-item>",
  )
  assert string.contains(
    html,
    " disabled style=\"--glass-i:1;\" value=\"owner\">Dono</ui-select-item>",
  )
}

pub fn popover_unfolds_from_its_button_test() {
  let html =
    popover.new("Lembrar")
    |> popover.view([
      popover.title([], [html.text("Lembrar")]),
      popover.close(popover.Solid, [], [html.text("Amanhã")]),
    ])
    |> element.to_string

  assert string.starts_with(
    html,
    "<ui-popover data-glass-popup-from=\"bottom\" data-glass-popup-root=\"morph\">",
  )
  assert string.contains(html, popup.over_center)
  assert string.contains(html, "<ui-popover-close><button class=")
  // A press on Close lights the surface where it lands.
  assert string.contains(
    html,
    " data-glass-pick type=\"button\">Amanhã</button></ui-popover-close>",
  )
  assert string.contains(
    html,
    "<div class=\"flex flex-col gap-3\" data-glass-list><ui-popover-title",
  )
}

pub fn popover_placed_by_hand_drops_its_over_classes_test() {
  let html =
    popover.new("Lembrar")
    |> popover.over(popup.OverEdge)
    |> popover.side(popup.Top)
    |> popover.side_offset(8)
    |> popover.view([])
    |> element.to_string

  assert string.contains(html, " side=\"top\" side-offset=\"8\"")
  assert !string.contains(html, "--anchor-height")
}

pub fn menu_grows_and_its_submenu_is_a_card_beside_it_test() {
  let html =
    menu.new([html.text("Mais")])
    |> menu.aria_label("Mais")
    |> menu.view([
      menu.checkbox("pinned", "Fixado", checked: True, on_change: fn(_) { Nil }),
      menu.radios(value: "a", on_change: fn(_) { Nil }, choices: [#("a", "A")]),
      menu.sub("Mover", [menu.item("archive", "Arquivo")]),
    ])
    |> element.to_string

  assert string.starts_with(
    html,
    "<ui-menu data-glass-popup-from=\"top\" data-glass-popup-root=\"grow\">",
  )
  assert string.contains(html, " side=\"bottom\" side-offset=\"8\"")
  assert string.contains(html, " align=\"start\"")
  assert string.contains(html, " aria-label=\"Mais\"")
  assert string.contains(html, "<ui-menu-checkbox-item checked class=")
  assert string.contains(
    html,
    "<ui-menu-radio-group class=\"flex flex-col\" value=\"a\">",
  )
  // The submenu wears the surface's glass, as a card of its own.
  assert string.contains(
    html,
    " data-glass-card data-glass-host data-glass-skip side-offset=\"14\"",
  )
  assert string.contains(
    html,
    "<canvas aria-hidden=\"true\" data-glass-layer data-layer-blur=\"10.25\"",
  )
  // (Not a surface of this popup: it has no popup canvas of its own.)
  assert list.length(string.split(html, "data-glass-popup-surface")) == 2
}

pub fn destructive_disabled_item_says_so_test() {
  let html =
    menu.new([html.text("Mais")])
    |> menu.view([
      menu.item("delete", "Apagar")
      |> menu.destructive
      |> menu.disabled
      |> menu.shortcut("⌫"),
    ])
    |> element.to_string

  assert string.contains(
    html,
    " destructive disabled value=\"delete\">Apagar<ui-menu-shortcut",
  )
}

// `keys` is UI SDK's `shortcut`: it writes the glyph itself, so none of ours.
pub fn menu_keys_are_ui_sdk_s_shortcut_test() {
  let html =
    menu.new([html.text("Mais")])
    |> menu.view([menu.item("reload", "Recarregar") |> menu.keys("Mod+R")])
    |> element.to_string

  assert string.contains(html, " shortcut=\"Mod+R\" value=\"reload\">")
  assert string.contains(html, "[&amp;&gt;ui-menu-shortcut]:ml-auto")
  assert !string.contains(html, "<ui-menu-shortcut")
}

// Radios of their own: one disabled, one with an icon, one that closes.
pub fn menu_radio_group_takes_radios_of_their_own_test() {
  let html =
    menu.new([html.text("Ordenar")])
    |> menu.view([
      menu.radio_group(value: "date", on_change: fn(_) { Nil }, items: [
        menu.radio("date", "Data") |> menu.icon(html.span([], [])),
        menu.radio("size", "Tamanho") |> menu.disabled,
        menu.radio("name", "Nome") |> menu.closes(True),
      ]),
    ])
    |> element.to_string

  assert string.contains(html, " value=\"date\"><span></span>Data<ui-menu-item")
  assert string.contains(html, " disabled value=\"size\">Tamanho")
  assert string.contains(html, " close-on-select=\"true\"")
  // (The shorthand renders the same radios.)
  let short =
    menu.new([html.text("Ordenar")])
    |> menu.view([
      menu.radios(value: "a", on_change: fn(_) { Nil }, choices: [#("a", "A")]),
    ])
    |> element.to_string
  assert string.contains(short, " value=\"a\">A<ui-menu-item-indicator")
}

// A label of markup, an icon on a checkbox and a submenu placed by hand.
pub fn menu_items_take_markup_icons_and_placement_test() {
  let html =
    menu.new([html.text("Mais")])
    |> menu.view([
      menu.checkbox("pin", "Fixar", checked: False, on_change: fn(_) { Nil })
        |> menu.icon(html.i([], []))
        |> menu.with_label(html.strong([], [html.text("Fixar")])),
      menu.sub("Mover", [menu.item("a", "A")])
        |> menu.icon(html.b([], []))
        |> menu.sub_placement(
          side: popup.Left,
          align: popup.End,
          side_offset: 4,
          align_offset: 0,
        ),
    ])
    |> element.to_string

  assert string.contains(html, "<i></i><strong>Fixar</strong>")
  assert string.contains(html, "<b></b>Mover")
  assert string.contains(
    html,
    "<ui-menu-sub-content align=\"end\" align-offset=\"0\" class=",
  )
  assert string.contains(
    html,
    " data-glass-skip side=\"left\" side-offset=\"4\"",
  )
}

pub fn dropdown_opens_upwards_and_names_an_icon_button_test() {
  let html =
    dropdown_menu.new("")
    |> dropdown_menu.side(popup.Top)
    |> dropdown_menu.aria_label("Mais")
    |> dropdown_menu.view([menu.item("a", "A")])
    |> element.to_string

  assert string.contains(html, " side=\"top\"")
  assert string.contains(html, " aria-label=\"Mais\"")
  // The default side says nothing.
  let below =
    dropdown_menu.new("Mais")
    |> dropdown_menu.view([menu.item("a", "A")])
    |> element.to_string
  assert !string.contains(below, " side=")
}

pub fn popover_can_be_modal_test() {
  let html = fn(modal) {
    popover.new("Info")
    |> popover.modal(modal)
    |> popover.aria_label("Mais informação")
    |> popover.view([])
    |> element.to_string
  }

  assert !string.contains(html(popover.NotModal), " modal=")
  assert string.contains(html(popover.Modal), " modal=\"true\"")
  assert string.contains(html(popover.TrapFocus), " modal=\"trap-focus\"")
  assert string.contains(html(popover.Modal), " aria-label=\"Mais informação\"")
}

// A trigger's keys, a Close part with work, and three answers in a row.
pub fn dialog_shortcut_work_and_footer_test() {
  let d = dialog.new() |> dialog.shortcut("mod+k")
  let trigger =
    dialog.trigger(d, button.new(), [], [
      html.text("Buscar"),
      dialog.keys(d, []),
    ])
    |> element.to_string
  assert string.starts_with(trigger, "<ui-dialog-trigger shortcut=\"mod+k\">")
  assert string.contains(trigger, "<ui-dialog-shortcut class=")

  let close =
    dialog.close_action(d, dialog.Solid, Some("save"), dialog.Running, Nil, [], [
      html.text("Salvar"),
    ])
    |> element.to_string
  assert string.starts_with(
    close,
    "<ui-dialog-close action data-glass-work=\"running\" value=\"save\">",
  )

  let row =
    dialog.footer_with(dialog.StackNever, [], [
      html.span([], []),
      html.span([], []),
      html.span([], []),
    ])
    |> element.to_string
  assert string.contains(row, "flex-wrap-reverse")
  assert !string.contains(row, "flex-col-reverse")
}

pub fn button_group_is_one_glass_toolbar_test() {
  let html =
    button_group.new()
    |> button_group.label("Mensagem")
    |> button_group.view([
      button_group.item([html.text("Arquivar")]),
      button_group.separator(),
      button_group.item([html.text("Denunciar")])
        |> button_group.item_disabled(True),
    ])
    |> element.to_string

  assert string.starts_with(html, "<ui-toolbar aria-label=\"Mensagem\" class=")
  assert string.contains(html, " bg-white text-neutral-900 ")
  assert string.contains(
    html,
    " data-glass-host><canvas aria-hidden=\"true\" data-glass-layer",
  )
  assert string.contains(
    html,
    "<ui-toolbar-separator class=\"shrink-0 bg-current opacity-20 mx-0.5 h-4 w-px\">",
  )
  // A disabled item stays reachable with the arrow keys.
  assert string.contains(html, "<ui-toolbar-button disabled><button ")
}

pub fn group_of_groups_only_spaces_them_test() {
  let html =
    button_group.new()
    |> button_group.view([
      button_group.group(button_group.new(), [
        button_group.item([html.text("A")]),
      ]),
      button_group.group(button_group.new(), [
        button_group.item([html.text("B")]),
      ]),
    ])
    |> element.to_string

  assert string.starts_with(
    html,
    "<ui-toolbar class=\"inline-flex shrink-0 gap-2 items-center \">",
  )
  assert list.length(string.split(html, "<ui-toolbar-group class=")) == 3
  assert list.length(string.split(html, "data-glass-layer")) == 3
}

// The word of an icon item is js/group.ts's to show: Lustre never writes it.
pub fn reveal_item_leaves_its_word_to_the_pointer_test() {
  let html =
    button_group.new()
    |> button_group.view([
      button_group.item([html.text("←")]) |> button_group.reveal("Voltar"),
    ])
    |> element.to_string

  assert string.contains(html, " data-glass-group-reveal ")
  assert string.contains(html, "--glass-pad:14px;")
  assert string.contains(html, " aria-label=\"Voltar\"")
  assert !string.contains(html, "data-glass-shown")
}

pub fn group_as_anchor_carries_the_popup_glass_test() {
  let html =
    button_group.new()
    |> button_group.popup_anchor
    |> button_group.view([
      button_group.item([html.text("…")]) |> button_group.menu_trigger,
    ])
    |> element.to_string

  assert string.contains(
    html,
    " data-glass-fill data-glass-host><canvas aria-hidden=\"true\" data-glass-popup-anchor></canvas>",
  )
  assert !string.contains(html, "data-glass-layer")
  assert string.contains(html, "<ui-toolbar-button><ui-menu-trigger><button ")
}

pub fn told_reveal_still_says_whether_it_is_shown_test() {
  let html =
    glass.reveal(word: html.text("Voltar"), shown: True, keep: True, icon: [])
    |> element.to_string

  assert string.contains(html, " data-glass-shown=\"true\"")
}

// PHASE 5 ---------------------------------------------------------------------

// The accordion's effect finds its items by name and their canvas as their
// first child; a pill's glass reaches past its neighbours, which it skips.
pub fn pills_carry_their_glass_and_their_steps_test() {
  let a = accordion.new()
  let html =
    accordion.view(a, [
      accordion.pills("", [
        accordion.item(a, "x", [html.text("X")], [html.text("x!")]),
      ]),
      accordion.close("Close", ""),
    ])
    |> element.to_string

  assert string.contains(html, " data-glass-accordion-root=\"pills\"")
  assert string.contains(
    html,
    " data-glass-accordion-item=\"x\" data-glass-host role=\"listitem\" value=\"x\"><canvas",
  )
  assert string.contains(
    html,
    " data-layer-except=\"[data-glass-accordion-item],[data-glass-accordion-control]\"",
  )
  assert string.contains(html, " data-glass-accordion-step=\"close\"")
  assert string.contains(html, " aria-label=\"Close\"")
}

pub fn tiles_are_the_accordions_own_children_test() {
  let a = accordion.new() |> accordion.variant(accordion.Tiles)
  let html =
    accordion.view(a, [
      accordion.item(a, "q", [html.text("Q")], [html.text("A")]),
    ])
    |> element.to_string

  assert string.contains(html, " data-glass-accordion-root=\"tiles\"")
  assert !string.contains(html, "role=\"list\"")
  assert string.contains(html, "<ui-accordion-item ")
}

// keep_mounted, and an item with a class and an icon of its own.
pub fn accordion_items_take_classes_and_icons_test() {
  let a =
    accordion.new()
    |> accordion.variant(accordion.Tiles)
    |> accordion.keep_mounted(True)
  let html =
    accordion.view(a, [
      accordion.item_with(
        a,
        "q",
        [html.text("Q")],
        [html.text("A")],
        disabled: True,
        class: "my-tile",
        icon: Some(html.i([], [])),
      ),
    ])
    |> element.to_string

  assert string.contains(html, " keep-mounted")
  assert string.contains(html, " my-tile\" data-glass-accordion-item")
  assert string.contains(html, " disabled")
  assert string.contains(html, "<i></i></span></button>")
  // (Its own icon takes the chevron's place.)
  assert !string.contains(html, "m6 9 6 6 6-6")
  let step =
    accordion.close_with("Fechar", "", html.b([], []))
    |> element.to_string
  assert string.contains(step, "<b></b>")
}

pub fn carousel_takes_icons_and_slide_classes_test() {
  let html =
    carousel.new()
    |> carousel.interval(3000)
    |> carousel.step_icons(previous: html.i([], []), next: html.b([], []))
    |> carousel.play_icons(play: html.u([], []), pause: html.s([], []))
    |> carousel.view_with([#("wide", html.text("a")), #("", html.text("b"))])
    |> element.to_string

  assert string.contains(html, " basis-(--glass-carousel-slide) wide\"")
  assert string.contains(html, "<i></i>")
  assert string.contains(html, "<b></b>")
  assert string.contains(html, "<u></u>")
  assert string.contains(html, "<s></s>")
  assert !string.contains(html, "m9 18 6-6-6-6")
}

pub fn select_choices_take_markup_and_icons_test() {
  let html =
    select.new("Fonte", [
      select.option("sans", "Sans")
        |> select.with_content(html.strong([], [html.text("Sans")]))
        |> select.with_icon(html.i([], [])),
      select.option("serif", "Serif"),
    ])
    |> select.view
    |> element.to_string

  assert string.contains(html, "<ui-select-value-icon ")
  assert string.contains(html, " label=\"Sans\" style=")
  assert string.contains(html, "><i></i></ui-select-item-icon>")
  assert string.contains(html, "><strong>Sans</strong></span>")
  // (A plain choice is as it was.)
  assert string.contains(html, " value=\"serif\">Serif</ui-select-item>")
}

// UI SDK's command filters nothing: the field ranks the items itself.
pub fn search_field_is_a_command_that_filters_nothing_test() {
  let html =
    search.new("Find", query: "", on_query: fn(q) { q })
    |> search.layers([
      search.layer("apps", "Apps", html.text("i"), [search.item("n", "Notes")]),
    ])
    |> search.view
    |> element.to_string

  assert string.contains(html, "<ui-command ")
  assert string.contains(html, " filter=\"false\"")
  assert string.contains(html, " data-glass-search-after=\"2000\"")
  assert string.contains(
    html,
    " data-glass-search-host data-state=\"closed\"><canvas",
  )
  assert string.contains(html, " aria-label=\"Find\"")
}

// UI SDK clones the region's first template for every toast; the header's
// template says what it was made from, so a change makes a new one.
pub fn toaster_hands_ui_sdk_its_templates_test() {
  let html =
    toast.toaster()
    |> toast.title("Notes")
    |> toast.view
    |> element.to_string

  assert string.contains(html, "<ui-toast-region ")
  assert string.contains(html, " data-glass-toaster side=\"top\"")
  assert string.contains(html, " text-start ")
  assert string.contains(html, "<template><ui-toast ")
  assert string.contains(
    html,
    "<template data-glass-toast-head=\"top|Notes|Show less|Clear\">",
  )
  assert string.contains(html, "<ui-toast-title ")
  assert string.contains(html, "<ui-toast-action><button ")
  // A place for a toast's own icon, and the kind's icons it hides.
  assert string.contains(
    html,
    "<span aria-hidden=\"true\" class=\"hidden shrink-0 items-center group-data-[glass-toast-icon=own]/toast:flex\" data-glass-toast-own-icon>",
  )
  assert string.contains(
    html,
    "<span class=\"contents group-data-[glass-toast-icon]/toast:hidden\"><!-- lustre:fragment --><svg",
  )
}

pub fn toaster_below_says_so_test() {
  let html =
    toast.toaster()
    |> toast.side(toast.Bottom)
    |> toast.view
    |> element.to_string

  assert string.contains(html, " side=\"bottom\"")
  assert string.contains(html, "data-glass-toast-head=\"bottom|")
}

// UI SDK copies the segment template; the reel's bridge fills every copy.
pub fn date_reel_segments_are_drums_test() {
  let html =
    date_reel.new()
    |> date_reel.view
    |> element.to_string

  assert string.contains(
    html,
    " data-glass-date-reel data-minute-step=\"1\" data-mode=\"datetime\"",
  )
  assert string.contains(html, " granularity=\"minute\"")
  assert string.contains(html, "<template><ui-date-input-segment ")
  assert list.length(string.split(html, " data-reel-item>")) == 23
  assert string.contains(html, " inputmode=\"none\"")
  assert string.contains(html, " data-reel-band>")
}

pub fn time_reel_is_a_time_input_test() {
  let html =
    date_reel.new()
    |> date_reel.mode(date_reel.Time)
    |> date_reel.minute_step(5)
    |> date_reel.view
    |> element.to_string

  assert string.contains(html, "<ui-time-input ")
  assert string.contains(html, "<ui-time-input-segment ")
  assert !string.contains(html, "granularity=")
  assert string.contains(html, " data-minute-step=\"5\" data-mode=\"time\"")
}

// The bridge writes the root's, the frame's and the faces' style, and the
// blur layers': Lustre writes none of them.
pub fn carousel_leaves_its_motion_to_the_bridge_test() {
  let html =
    carousel.new()
    |> carousel.view([html.text("a"), html.text("b"), html.text("c")])
    |> element.to_string

  assert string.contains(html, "<ui-carousel align=\"center\" ")
  assert string.contains(html, " orientation=\"horizontal\"")
  assert !string.contains(
    html,
    "<ui-carousel align=\"center\" class=\"@container grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-4 \" data-glass-carousel orientation=\"horizontal\" style",
  )
  assert !string.contains(html, " data-glass-carousel-frame style")
  assert string.contains(html, " data-glass-carousel-face>a</div>")
  assert list.length(string.split(html, " data-glass-carousel-blur-end=")) == 3
  assert list.length(string.split(
      html,
      " data-glass-carousel-dot data-glass-item>",
    ))
    == 4
  assert string.contains(html, " aria-label=\"Slide 3\"")
  assert !string.contains(html, "data-glass-carousel-window")
  assert !string.contains(html, "data-glass-carousel-glass")
  // A carousel that stands still has no play button, and nothing buds off the pill.
  assert !string.contains(html, "data-glass-carousel-play")
  assert !string.contains(
    html,
    "data-glass-carousel-drop=\"beside\" data-glass-skip",
  )
  // The pill's glass is its first child; the twin's waits for the bridge.
  assert string.contains(
    html,
    " data-glass-host><canvas aria-hidden=\"true\" data-glass-layer data-layer-swell=\"false\"></canvas><ui-carousel-indicator page=\"1\">",
  )
  assert string.contains(
    html,
    "<canvas aria-hidden=\"true\" data-layer-swell=\"false\"></canvas>",
  )
  assert string.contains(html, " data-glass-carousel-arrives=\"dots\"")
  assert string.contains(html, " data-glass-carousel-arrives=\"steps\"")
  assert !string.contains(html, "data-glass-carousel-arriving")
}

pub fn turning_carousel_has_play_and_its_bud_test() {
  let html =
    carousel.new()
    |> carousel.interval(3000)
    |> carousel.play_labels(play: "Girar", pause: "Pausar")
    |> carousel.bend(carousel.glass_ends() |> carousel.push(1.5))
    |> carousel.view([html.text("a")])
    |> element.to_string

  assert string.contains(html, " interval=\"3000\"")
  assert string.contains(
    html,
    " data-glass-carousel-pause-label=\"Pausar\" data-glass-carousel-play data-glass-carousel-play-label=\"Girar\"",
  )
  assert !string.contains(html, "data-glass-carousel-play aria-label")
  assert string.contains(html, " data-glass-carousel-icon=\"play\"")
  assert string.contains(html, " data-glass-carousel-icon=\"pause\"")
  assert string.contains(
    html,
    " data-glass-carousel-drop=\"beside\" data-glass-skip",
  )
  assert string.contains(
    html,
    " data-glass-carousel-bend=\"{&quot;push&quot;:1.5}\"",
  )
  assert string.contains(html, " data-glass-carousel-window")
  assert list.length(string.split(html, " data-glass-carousel-glass>")) == 3
}

pub fn vertical_carousel_stands_its_controls_up_test() {
  let html =
    carousel.new()
    |> carousel.orientation(carousel.Vertical)
    |> carousel.height("26rem")
    |> carousel.fade(False)
    |> carousel.view([html.text("a")])
    |> element.to_string

  assert string.contains(html, " orientation=\"vertical\"")
  assert string.contains(html, " data-glass-carousel-height=\"26rem\"")
  assert string.contains(html, " aria-orientation=\"vertical\"")
  assert string.contains(html, " -order-1\"")
  assert string.contains(html, " data-glass-carousel-drop=\"above\"")
  assert string.contains(html, " data-glass-carousel-fade=\"false\"")
  assert !string.contains(html, "data-glass-carousel-blur-end")
  assert string.contains(html, "m6 9 6 6 6-6")
  assert string.contains(html, "m18 15-6-6-6 6")
}

pub fn carousel_without_controls_or_blur_test() {
  let html =
    carousel.new()
    |> carousel.controls(False)
    |> carousel.fade_blur(0.0)
    |> carousel.view([html.text("a")])
    |> element.to_string

  assert !string.contains(html, "data-glass-carousel-controls")
  assert !string.contains(html, "data-glass-carousel-blur-end")
  assert string.contains(html, " data-glass-carousel-blur=\"0.0\"")
}

pub fn slide_pulls_the_page_from_its_side_test() {
  let from_left =
    html.div([sweep.new() |> sweep.from(sweep.Left) |> sweep.pull], [])
    |> element.to_string
  let kit =
    html.div([sweep.new() |> sweep.pull], [])
    |> element.to_string

  assert from_left == "<div data-glass-sweep-pull=\"left\"></div>"
  // (Empty: the side is the kit's, SWEEP.from.)
  assert kit == "<div data-glass-sweep-pull></div>"
}

// ── textarea ─────────────────────────────────────────────────────────────────

// The field's glass, around UI SDK's textarea and a native one that keeps the
// text: the input bridge finds it as it finds an input.
pub fn textarea_wears_the_field_glass_test() {
  let html =
    textarea.new()
    |> textarea.value("one\ntwo")
    |> textarea.view([attribute.rows(4), attribute.required(True)])
    |> element.to_string

  assert string.starts_with(html, "<div ")
  assert string.contains(html, " data-glass-input")
  assert string.contains(html, " data-glass-host")
  assert string.contains(html, "><canvas aria-hidden=\"true\" data-glass-layer")
  assert string.contains(html, "<ui-textarea")
  assert string.contains(html, "<textarea ")
  assert string.contains(html, " rows=\"4\"")
  assert string.contains(html, " required")
  assert string.contains(html, ">one\ntwo</textarea>")
  assert string.contains(html, " resize-y")
  assert string.contains(html, " rounded-[20px]")
  assert string.contains(html, " w-72 ")
}

pub fn growing_textarea_asks_ui_sdk_to_resize_test() {
  let html =
    textarea.new()
    |> textarea.resize(textarea.Grow)
    |> textarea.class("w-full rounded-xl")
    |> textarea.view([])
    |> element.to_string

  assert string.contains(html, "<ui-textarea auto-resize")
  assert string.contains(html, " resize-none")
  assert string.contains(html, " max-h-60")
  assert !string.contains(html, "rounded-[20px]")
  assert !string.contains(html, " w-72 ")
}

// ── tab panels ───────────────────────────────────────────────────────────────

fn book(value: option.Option(String)) -> String {
  let panels =
    tab_panels.new("Book", [
      tab_panels.tab("overview", "Overview", [html.text("About it")]),
      tab_panels.tab("notes", "Notes", [html.text("Mine")]),
      tab_panels.tab("loans", "Loans", []) |> tab_panels.disabled,
    ])
  case value {
    Some(value) -> tab_panels.value(panels, value)
    None -> panels
  }
  |> tab_panels.view
  |> element.to_string
}

// The strip is UI SDK's tablist, the lens its first child; every panel stays
// in the page, so what was typed in one is there on the way back.
pub fn tab_panels_link_tabs_and_panels_test() {
  let html = book(Some("notes"))

  assert string.contains(
    html,
    " value=\"notes\"><ui-tabs-list aria-label=\"Book\"",
  )
  assert string.contains(html, "<ui-tabs-list aria-label=\"Book\"")
  assert string.contains(
    html,
    " data-glass-host><canvas data-lustre-key=\"lens\" aria-hidden=\"true\" data-glass-lens data-lens-orientation=\"horizontal\" data-lens-value=\"notes\"",
  )
  assert string.contains(html, " data-glass-host><canvas ")
  assert string.contains(html, "\"tab:overview\" value=\"overview\">")
  assert string.contains(html, "\"tab:loans\" disabled value=\"loans\">")
  assert string.contains(html, " keep-mounted value=\"overview\">About it<")
  assert string.contains(html, " keep-mounted value=\"notes\">Mine<")
  assert !string.contains(html, "dark:bg-white/[0.08] \"")
  assert string.contains(html, "About it")
  assert string.contains(html, "Mine")
  // One highlight, in the chosen tab.
  assert list.length(string.split(html, "data-glass-highlight")) == 2
}

pub fn tab_panels_start_at_the_first_enabled_tab_test() {
  assert string.contains(book(None), " value=\"overview\"><ui-tabs-list ")
}

pub fn stacked_manual_tab_panels_say_so_test() {
  let html =
    tab_panels.new("Settings", [tab_panels.tab("a", "A", [])])
    |> tab_panels.orientation(tab_panels.Vertical)
    |> tab_panels.activation(tab_panels.Manual)
    |> tab_panels.view
    |> element.to_string

  assert string.contains(html, " orientation=\"vertical\"")
  assert string.contains(html, " activation=\"manual\"")
  assert string.contains(html, " data-lens-orientation=\"vertical\"")
}

// ── solid popups ─────────────────────────────────────────────────────────────

pub fn solid_popup_tells_the_bridge_test() {
  let solid =
    html.div(popup.new(popup.Morph) |> popup.solid(True) |> popup.root, [])
    |> element.to_string
  let glass =
    html.div(popup.new(popup.Morph) |> popup.root, []) |> element.to_string

  assert string.contains(solid, " data-glass-popup-solid")
  assert !string.contains(glass, "data-glass-popup-solid")
}

pub fn solid_menus_and_selects_are_marked_test() {
  let menu =
    menu.new([html.text("Settings")])
    |> menu.solid(True)
    |> menu.view([menu.item("a", "A"), menu.sub("More", [menu.item("b", "B")])])
    |> element.to_string
  let select =
    select.new("Role", [select.option("a", "A")])
    |> select.solid(True)
    |> select.view
    |> element.to_string
  let popover =
    popover.new("Info")
    |> popover.solid(True)
    |> popover.view([])
    |> element.to_string
  let dropdown =
    dropdown_menu.new("More")
    |> dropdown_menu.solid(True)
    |> dropdown_menu.view([menu.item("a", "A")])
    |> element.to_string

  assert string.contains(menu, " data-glass-popup-solid")
  // The submenu's card draws no glass either.
  assert string.contains(menu, " data-layer-disabled=\"true\"")
  assert string.contains(select, " data-glass-popup-solid")
  assert string.contains(popover, " data-glass-popup-solid")
  assert string.contains(dropdown, " data-glass-popup-solid")
}

pub fn solid_card_is_opaque_and_draws_no_glass_test() {
  let html =
    card.new()
    |> card.solid(True)
    |> card.view([], [html.text("x")])
    |> element.to_string

  assert string.contains(html, " data-layer-disabled=\"true\"")
  assert string.contains(html, " bg-white ")
  assert string.contains(html, " dark:bg-neutral-800 ")
  assert !string.contains(html, "backdrop-blur")
}

// ── file picker ──────────────────────────────────────────────────────────────

@external(javascript, "./gleass_test_ffi.mjs", "make_file")
fn make_file(name: String, mime_type: String, size: Int) -> file_picker.File

// UI SDK's file input, its own native input first (it keeps it hidden), and a
// glass button as the trigger: what a keyboard and a screen reader reach.
pub fn file_picker_is_a_file_input_with_a_glass_trigger_test() {
  let html =
    file_picker.new("Choose an image")
    |> file_picker.accept(["image/png", ".jpg"])
    |> file_picker.max_size(2_000_000)
    |> file_picker.min_size(1)
    |> file_picker.required(True)
    |> file_picker.name("avatar")
    |> file_picker.view([])
    |> element.to_string

  assert string.starts_with(html, "<ui-file-input ")
  assert string.contains(html, " data-glass-files ")
  assert string.contains(html, " accept=\"image/png,.jpg\"")
  assert string.contains(html, " max-size=\"2000000\"")
  assert string.contains(html, " min-size=\"1\"")
  assert string.contains(html, " required")
  assert string.contains(html, " name=\"avatar\"")
  assert !string.contains(html, " multiple")
  assert string.contains(
    html,
    " required><input data-lustre-key=\"input\" type=\"file\"><ui-file-input-trigger data-lustre-key=\"chooser\"><button ",
  )
  assert string.contains(html, "<button ")
  assert string.contains(html, " data-glass-file-trigger")
  assert string.contains(html, "<canvas aria-hidden=\"true\" data-glass-layer")
  assert string.contains(html, ">Choose an image</span></span></button>")
  // No files, no list.
  assert !string.contains(html, "<ul")
}

pub fn file_picker_lists_the_models_files_test() {
  let report = make_file("report.pdf", "application/pdf", 2000)
  let photo = make_file("photo.png", "image/png", 70)
  let html =
    file_picker.new("Choose files")
    |> file_picker.multiple(True)
    |> file_picker.max_files(3)
    |> file_picker.previews(True)
    |> file_picker.files([report, photo])
    |> file_picker.view([])
    |> element.to_string

  assert string.contains(html, " multiple")
  assert string.contains(html, " max-files=\"3\"")
  assert string.contains(html, ">report.pdf</span>")
  assert string.contains(html, ">2 kB</span>")
  assert string.contains(html, ">70 bytes</span>")
  assert string.contains(html, " aria-label=\"Remove report.pdf\"")
  assert string.contains(html, " aria-label=\"Remove photo.png\"")
  // One picture, for the image.
  assert list.length(string.split(html, "data-glass-file-preview")) == 2
  // The files' keys, in order, on the picker and on their buttons.
  let assert [_, after] = string.split(html, " data-glass-files=\"")
  let assert [keys, ..] = string.split(after, "\"")
  let assert [first, second] = string.split(keys, " ")
  assert string.contains(html, " data-glass-file-remove=\"" <> first <> "\"")
  assert string.contains(html, " data-glass-file-remove=\"" <> second <> "\"")
  assert first != second
}

// The same file has the same key on every render.
pub fn file_keys_last_as_long_as_the_file_test() {
  let photo = make_file("photo.png", "image/png", 70)
  let once =
    file_picker.preview(photo, [attribute.class("size-16")])
    |> element.to_string
  let again = file_picker.preview(photo, []) |> element.to_string
  let key = fn(html) {
    let assert [_, after] = string.split(html, "data-glass-file-preview=\"")
    let assert [key, ..] = string.split(after, "\"")
    key
  }

  assert string.starts_with(once, "<img ")
  assert string.starts_with(once, "<img alt ")
  assert key(once) == key(again)
  assert file_picker.file_name(photo) == "photo.png"
  assert file_picker.file_size(photo) == 70
  assert file_picker.file_type(photo) == "image/png"
}

pub fn file_picker_drop_zone_is_a_glass_card_test() {
  let html =
    file_picker.new("Choose files")
    |> file_picker.disabled(True)
    |> file_picker.remove_label(fn(name) { "Remover " <> name })
    |> file_picker.files([make_file("a.txt", "text/plain", 3)])
    |> file_picker.drop_zone([html.p([], [html.text("Drop files here")])])
    |> file_picker.view([])
    |> element.to_string

  assert string.contains(html, "<ui-file-input-dropzone ")
  assert string.contains(html, " data-glass-card")
  assert string.contains(html, "data-[drag-reject]:ring-red-500")
  assert string.contains(html, "Drop files here</p><ui-file-input-trigger>")
  assert string.contains(html, " disabled")
  assert string.contains(html, " aria-label=\"Remover a.txt\"")
}

// COUNTER ---------------------------------------------------------------------

// The drums are js/counter.ts's to write: Lustre renders their place empty,
// with the number for them, and the same number as text for screen readers.
pub fn counter_writes_its_number_for_the_drums_and_screen_readers_test() {
  let html =
    counter.new(1234.5)
    |> counter.locale("en-US")
    |> counter.view([attribute.class("text-6xl")])
    |> element.to_string

  assert html
    == "<span class=\"text-6xl\"><span aria-hidden=\"true\" class=\"t-reel\" data-glass-counter data-glass-counter-text=\"1,234.5\" data-glass-counter-value=\"1234.5\"></span><span class=\"sr-only\">1,234.5</span></span>"
}

pub fn counter_follows_the_value_only_when_asked_test() {
  let follows =
    counter.new(3.0)
    |> counter.follow(True)
    |> counter.view([])
    |> element.to_string
  let onward =
    counter.new(3.0)
    |> counter.view([])
    |> element.to_string

  assert string.contains(follows, " data-glass-counter-follow")
  assert !string.contains(onward, "data-glass-counter-follow")
}

pub fn counter_is_written_as_intl_number_format_writes_it_test() {
  let text = fn(counter) {
    counter
    |> counter.view([])
    |> element.to_string
  }

  assert string.contains(
    counter.new(1234.5) |> counter.locale("de-DE") |> text,
    ">1.234,5</span>",
  )
  assert string.contains(
    counter.new(8.0)
      |> counter.locale("en-US")
      |> counter.fraction_digits(1, 1)
      |> text,
    ">8.0</span>",
  )
  assert string.contains(
    counter.new(0.25)
      |> counter.locale("en-US")
      |> counter.format("style", json.string("percent"))
      |> text,
    ">25%</span>",
  )
  // The value it shows can change on the same counter.
  assert string.contains(
    counter.new(1.0) |> counter.value(2.0) |> text,
    " data-glass-counter-value=\"2.0\"",
  )
}

// A locale or an option the browser refuses is left out: the number is still
// written, never an error.
pub fn counter_leaves_out_what_intl_refuses_test() {
  let html =
    counter.new(42.0)
    |> counter.locale("en-US")
    |> counter.format("style", json.string("currency"))
    |> counter.format("currency", json.string("not a currency"))
    |> counter.view([])
    |> element.to_string

  assert string.contains(html, ">42</span>")
}
