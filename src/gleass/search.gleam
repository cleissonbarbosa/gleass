//// A search field that looks in several layers at once (apps, files, people:
//// whatever you name) and opens into its results, one body of liquid glass
//// throughout.
////
//// ```text
//// empty, waited on   [ Search          ] (A) (F) (P)   the layers bud off its end as droplets
//// typing             [ no|tes — Apps              ]    they melt back in; the best match completes the text
//// results            [ notes                      ]    the field grows down into the list, and the
////                    | Apps  Files  People        |    layers that answered line up as chips
////                    | Notes                      |
//// ```
////
//// ```gleam
//// search.new("Search", query: model.query, on_query: UserTyped)
//// |> search.layers([
////   search.layer("apps", "Apps", grid_icon(), [search.item("notes", "Notes")]),
////   search.layer("files", "Files", folder_icon(), [])
////     |> search.results(model.files)
////     |> search.pending(model.looking),
//// ])
//// |> search.chosen(model.layer, UserChoseLayer)
//// |> search.on_action(UserOpened)
//// |> search.view
//// ```
////
//// Your model keeps what is typed and the layer the field looks in alone.
//// Typing looks in every layer and ranks what it finds; a layer that searches
//// for itself (a server) takes the query from `on_query`, says it is
//// `pending` meanwhile and hands back its `results`, which are ranked but not
//// filtered again. Press a droplet or a chip and the field looks in that layer
//// alone (Backspace in the empty field lets it go). Tab or → takes the
//// completion, Enter runs the highlighted result, Escape empties the field.
//// Once a chosen result's action is done, empty the query.
////
//// Left empty for `layers_after` ms under focus or the pointer, the field lets
//// its layers out: up to four bud off as droplets, as many as leave the field
//// room to type in (the rest show as chips once there are results). A
//// placeholder that does not fit flows through the field without end.
////
//// UI SDK's `ui-command` owns the behaviour (the listbox, the highlight and
//// arrow keys, Enter, ARIA); the kit's engine owns the material, and
//// js/search.ts its motion. Without WebGL2 it is a plain frosted field with
//// round buttons at its end.

import gleam/bool
import gleam/dynamic/decode
import gleam/int
import gleam/json
import gleam/list
import gleam/option.{type Option, None, Some}
import gleam/set
import gleam/string
import gleass/glass.{type Material, type Tempo}
import gleass/internal/control
import gleass/optics.{type Optic}
import lustre/attribute.{type Attribute, attribute}
import lustre/element.{type Element}
import lustre/element/html
import lustre/element/keyed
import lustre/element/svg
import lustre/event

// ── Results and layers ────────────────────────────────────────────────────

pub opaque type Item(msg) {
  Item(
    value: String,
    label: String,
    description: Option(String),
    icon: Option(Element(msg)),
    keywords: List(String),
    disabled: Bool,
    pending: Option(Bool),
  )
}

/// A result: `value` identifies it inside its layer, `label` is the text shown
/// and what typing is matched against.
pub fn item(value: String, label: String) -> Item(msg) {
  Item(
    value:,
    label:,
    description: None,
    icon: None,
    keywords: [],
    disabled: False,
    pending: None,
  )
}

/// A second, quieter line under the label.
pub fn description(item: Item(msg), description: String) -> Item(msg) {
  Item(..item, description: Some(description))
}

/// Its own icon. Default: its layer's.
pub fn item_icon(item: Item(msg), icon: Element(msg)) -> Item(msg) {
  Item(..item, icon: Some(icon))
}

/// More words typing matches.
pub fn keywords(item: Item(msg), keywords: List(String)) -> Item(msg) {
  Item(..item, keywords:)
}

pub fn item_disabled(item: Item(msg), disabled: Bool) -> Item(msg) {
  Item(..item, disabled:)
}

/// Whether the action for this result is running. Pass the flag from your
/// model on every render, starting with `False`. Set it to `True` in
/// response to `on_action` and back to `False` when the work ends. While
/// pending the result ignores further presses, even if a query filters it
/// out and brings it back. Use `pending` on a layer while fetching its results.
pub fn item_pending(item: Item(msg), pending: Bool) -> Item(msg) {
  Item(..item, pending: Some(pending))
}

pub opaque type Layer(msg) {
  Layer(
    value: String,
    label: String,
    icon: Element(msg),
    items: List(Item(msg)),
    results: List(Item(msg)),
    pending: Bool,
  )
}

/// A layer: `label` names it (its droplet's and chip's accessible name, and
/// the chip's text); `items` are the results known up front, which typing
/// ranks.
pub fn layer(
  value: String,
  label: String,
  icon: Element(msg),
  items: List(Item(msg)),
) -> Layer(msg) {
  Layer(value:, label:, icon:, items:, results: [], pending: False)
}

/// What the layer found for itself for the query (a server's answer): listed
/// as it is, only ranked.
pub fn results(layer: Layer(msg), results: List(Item(msg))) -> Layer(msg) {
  Layer(..layer, results:)
}

/// The layer is still looking: the field waits for it before it says that
/// nothing matches.
pub fn pending(layer: Layer(msg), pending: Bool) -> Layer(msg) {
  Layer(..layer, pending:)
}

// ── The field ─────────────────────────────────────────────────────────────

pub opaque type Search(msg) {
  Search(
    label: String,
    query: String,
    on_query: fn(String) -> msg,
    layers: List(Layer(msg)),
    chosen: Option(String),
    on_choose: Option(fn(Option(String)) -> msg),
    on_action: Option(fn(String, String) -> msg),
    placeholder: String,
    layers_after: Int,
    arrive: Bool,
    empty: List(Element(msg)),
    limit: Int,
    material: Material,
    tint: Float,
    blur: Float,
    optics: List(Optic),
    tempo: Option(Tempo),
    attributes: List(Attribute(msg)),
    class: String,
  )
}

/// A field named `label` (its accessible name), showing `query`, which your
/// model keeps: `on_query` is told what it wants to become.
pub fn new(
  label: String,
  query query: String,
  on_query on_query: fn(String) -> msg,
) -> Search(msg) {
  Search(
    label:,
    query:,
    on_query:,
    layers: [],
    chosen: None,
    on_choose: None,
    on_action: None,
    placeholder: "",
    layers_after: 2000,
    arrive: False,
    empty: [html.text("No results")],
    limit: 50,
    material: glass.Clear,
    tint: 0.74,
    blur: 3.5,
    optics: [],
    tempo: None,
    attributes: [],
    class: "",
  )
}

pub fn layers(search: Search(msg), layers: List(Layer(msg))) -> Search(msg) {
  Search(..search, layers:)
}

/// The layer the field looks in alone (its value), kept by your model, and
/// what to tell it when a droplet, a chip or Backspace changes it.
pub fn chosen(
  search: Search(msg),
  layer: Option(String),
  on_choose: fn(Option(String)) -> msg,
) -> Search(msg) {
  Search(..search, chosen: layer, on_choose: Some(on_choose))
}

/// A result was chosen: Enter on the highlighted one, or a press. Gets the
/// result's value and its layer's.
pub fn on_action(
  search: Search(msg),
  on_action: fn(String, String) -> msg,
) -> Search(msg) {
  Search(..search, on_action: Some(on_action))
}

pub fn placeholder(search: Search(msg), placeholder: String) -> Search(msg) {
  Search(..search, placeholder:)
}

/// How long the empty field waits, under focus or the pointer, before its
/// layers bud off, in ms. Default 2000.
pub fn layers_after(search: Search(msg), ms: Int) -> Search(msg) {
  Search(..search, layers_after: ms)
}

/// Play the field's arrival as it comes into the page: a little large, out of
/// a blur. For a field that is summoned.
pub fn arrive(search: Search(msg), arrive: Bool) -> Search(msg) {
  Search(..search, arrive:)
}

/// Shown when nothing matches. Default "No results".
pub fn empty(search: Search(msg), empty: List(Element(msg))) -> Search(msg) {
  Search(..search, empty:)
}

/// The most results listed at once. Default 50.
pub fn limit(search: Search(msg), limit: Int) -> Search(msg) {
  Search(..search, limit:)
}

/// Default `Clear`: frosts and bends what is behind. `Tinted` takes the
/// field's own `bg-*` class.
pub fn material(search: Search(msg), material: Material) -> Search(msg) {
  Search(..search, material:)
}

/// Clear glass: how much tint covers the backdrop (0–1, default 0.74).
pub fn tint(search: Search(msg), tint: Float) -> Search(msg) {
  Search(..search, tint:)
}

/// Clear glass: how much the backdrop is frosted, in px (default 3.5).
pub fn blur(search: Search(msg), blur: Float) -> Search(msg) {
  Search(..search, blur:)
}

/// Fine-tuning of the glass, added over the field's own.
pub fn optics(search: Search(msg), optics: List(Optic)) -> Search(msg) {
  Search(..search, optics: list.append(search.optics, optics))
}

/// `Quick`: the field grows into its results in 250 ms and shuts in 200, not
/// about 640 ms and 1.6 s. Default: the page's tempo.
pub fn tempo(search: Search(msg), tempo: Tempo) -> Search(msg) {
  Search(..search, tempo: Some(tempo))
}

/// Sizes the field: its width is yours (`w-96`, `w-full max-w-xl`).
/// Each call adds to the classes already given.
pub fn class(search: Search(msg), class: String) -> Search(msg) {
  Search(..search, class: glass.add_class(search.class, class))
}

/// Adds attributes to the native search input.
pub fn attributes(
  search: Search(msg),
  attributes: List(Attribute(msg)),
) -> Search(msg) {
  Search(..search, attributes: list.append(search.attributes, attributes))
}

// ── Ranking ───────────────────────────────────────────────────────────────

type Row(msg) {
  Row(key: String, item: Item(msg), layer: Layer(msg), score: Int)
}

/// Letters compare without case or accents (ç = c, İ = i), so "sik" finds
/// "Şikâyet".
@external(javascript, "../gleass/format.mjs", "fold")
fn fold(text: String) -> String

/// How well a result answers what was typed: 0 = not at all. The start of the
/// label counts most, then the start of a word, then anywhere, then a keyword.
fn rank(item: Item(msg), typed: String) -> Int {
  use <- bool.guard(typed == "", 1)
  let text = fold(item.label)
  let words = fn() {
    text
    |> string.to_graphemes
    |> list.map(fn(c) {
      case c {
        "-" | "_" | "." | "/" | "\t" | "\n" -> " "
        _ -> c
      }
    })
    |> string.concat
    |> string.split(" ")
  }
  case string.starts_with(text, typed) {
    True -> 5
    False ->
      case list.any(words(), string.starts_with(_, typed)) {
        True -> 4
        False ->
          case string.contains(text, typed) {
            True -> 3
            False ->
              case
                list.any(item.keywords, fn(word) {
                  string.contains(fold(word), typed)
                })
              {
                True -> 2
                False -> 0
              }
          }
      }
  }
}

fn item_key(layer: Layer(msg), item: Item(msg)) -> String {
  layer.value <> ":" <> item.value
}

// The command stays mounted while a new query or layer hides a result.
// Tell the bridge which actions are running across all layers.
fn pending_keys(layers: List(Layer(msg))) -> json.Json {
  layers
  |> list.flat_map(fn(layer) {
    list.append(layer.items, layer.results)
    |> list.filter_map(fn(item) {
      case item.pending {
        Some(True) -> Ok(item_key(layer, item))
        _ -> Error(Nil)
      }
    })
  })
  |> json.array(json.string)
}

/// The results for what is typed, best first (equals keep the layers' order),
/// and the layers that answered, also those whose results the limit left out.
fn rows(search: Search(msg)) -> #(List(Row(msg)), List(Layer(msg))) {
  let typed = fold(string.trim(search.query))
  let found =
    search.layers
    |> list.filter(fn(layer) { looked_in(search, layer) })
    |> list.flat_map(fn(layer) {
      let own = list.map(layer.items, fn(item) { #(item, rank(item, typed)) })
      // A layer that searched for itself has matched already: its results
      // are only ranked.
      let sent =
        list.map(layer.results, fn(item) {
          #(item, int.max(1, rank(item, typed)))
        })
      list.map(list.append(own, sent), fn(pair) {
        Row(key: item_key(layer, pair.0), item: pair.0, layer:, score: pair.1)
      })
    })
    |> list.filter(fn(row) { row.score > 0 })
    |> distinct
  let answered =
    list.filter(search.layers, fn(layer) {
      list.any(found, fn(row) { row.layer.value == layer.value })
    })
  let ranked =
    found
    |> list.sort(fn(a, b) { int.compare(b.score, a.score) })
    |> list.take(int.max(1, search.limit))
  #(ranked, answered)
}

/// Each result once, where it first came.
fn distinct(rows: List(Row(msg))) -> List(Row(msg)) {
  let #(kept, _) =
    list.fold(rows, #([], set.new()), fn(acc, row: Row(msg)) {
      let #(kept, seen) = acc
      case set.contains(seen, row.key) {
        True -> acc
        False -> #([row, ..kept], set.insert(seen, row.key))
      }
    })
  list.reverse(kept)
}

fn looked_in(search: Search(msg), layer: Layer(msg)) -> Bool {
  case search.chosen {
    Some(chosen) -> chosen == layer.value
    None -> True
  }
}

fn chosen_layer(search: Search(msg)) -> Option(Layer(msg)) {
  option.then(search.chosen, fn(chosen) {
    list.find(search.layers, fn(layer) { layer.value == chosen })
    |> option.from_result
  })
}

/// The best match completes what is typed, when it begins with it.
fn completion(query: String, top: Option(Row(msg))) -> String {
  case top {
    Some(row) -> {
      let typed = string.length(query)
      let label = row.item.label
      case
        query != ""
        && typed < 32
        && string.length(label) > typed
        && fold(string.slice(label, 0, typed)) == fold(query)
      {
        True -> string.drop_start(label, typed)
        False -> ""
      }
    }
    None -> ""
  }
}

// ── The view ──────────────────────────────────────────────────────────────

/// The look before the glass draws (first paint, and the permanent look
/// without WebGL2). Text follows the glass's own tone once it draws.
const clear_fallback =
  "border border-black/10 bg-white/70 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-neutral-900/70 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900"

const row_class =
  "flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl px-2.5 py-1.5 outline-none select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 data-[highlighted]:bg-current/10 data-[pending]:opacity-60"

const chip_class =
  "inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-current/10 pr-2.5 pl-2 text-[13px] font-medium whitespace-nowrap outline-none select-none hover:bg-current/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] [&_svg]:size-3.5 [&_svg]:shrink-0"

pub fn view(search: Search(msg)) -> Element(msg) {
  let chosen = chosen_layer(search)
  let active = search.query != "" || option.is_some(chosen)
  let #(rows, answered) = case active {
    True -> rows(search)
    False -> #([], [])
  }
  // The layers that answered, as chips: a press narrows the search to one.
  let chips = case chosen {
    Some(_) -> []
    None -> answered
  }
  let top = list.first(rows) |> option.from_result
  let completion = completion(search.query, top)
  let loading =
    list.any(search.layers, fn(layer) {
      layer.pending && looked_in(search, layer)
    })
  let open = active && { rows != [] || !loading }
  element.element(
    ui_tag(),
    list.flatten([
      [
        attribute("data-glass-search", ""),
        attribute("data-glass-search-after", int.to_string(search.layers_after)),
        attribute.property("glassPendingItems", pending_keys(search.layers)),
        attribute("filter", "false"),
        attribute("status", case loading {
          True -> "loading"
          False -> "idle"
        }),
        attribute.property("query", json.string(search.query)),
        control.change(
          "querychange",
          decode.at(["detail", "value"], decode.string)
            |> decode.map(search.on_query),
          controlled: True,
        ),
        attribute.class(
          join([
            "relative h-12 w-80 max-w-full data-[glass-leaving]:z-20",
            case open {
              True -> "z-20"
              False -> ""
            },
            search.class,
          ]),
        ),
      ],
      when(active, attribute("data-glass-search-active", "")),
      when(search.arrive, attribute("data-glass-arrive", "")),
      case search.tempo {
        Some(tempo) -> [
          attribute("data-glass-search-tempo", glass.tempo_name(tempo)),
        ]
        None -> []
      },
      case search.on_action {
        Some(on_action) -> [
          event.on("action", {
            use key <- decode.subfield(["detail", "value"], decode.string)
            case
              list.find(rows, fn(row) {
                row.key == key
                && !row.item.disabled
                && row.item.pending != Some(True)
              })
            {
              Ok(row) ->
                decode.success(on_action(row.item.value, row.layer.value))
              Error(_) -> decode.failure(on_action("", ""), "a result")
            }
          }),
        ]
        None -> []
      },
    ]),
    [
      html.div(
        [
          glass.host(),
          attribute("data-glass-search-host", ""),
          attribute("data-state", case open {
            True -> "open"
            False -> "closed"
          }),
          attribute.class(
            "group/glass absolute inset-x-0 top-0 h-12 cursor-text rounded-[24px] text-[16px] "
            <> case search.material {
              glass.Clear -> clear_fallback
              glass.Tinted -> ""
            },
          ),
        ],
        [
          // The glass layer must be the host's first child. It is shaded for
          // the field's height, however far it has opened. (Its droplet is
          // js/search.ts's to write.)
          glass.view(glass_layer(search)),
          html.div(
            [
              attribute("data-glass-search-clip", ""),
              attribute.class(
                "absolute inset-x-0 top-0 h-12 overflow-hidden rounded-[inherit]",
              ),
            ],
            [
              field(search, chosen, open, top, completion),
              body(search, rows, chips, chosen, open, loading),
            ],
          ),
          ..droplets(search)
        ],
      ),
    ],
  )
}

fn field(
  search: Search(msg),
  chosen: Option(Layer(msg)),
  open: Bool,
  top: Option(Row(msg)),
  completion: String,
) -> Element(msg) {
  // Keyed: a chip that comes or goes before the text must not make the text's
  // input anew (it would drop focus).
  keyed.div(
    [
      attribute("data-glass-search-row", ""),
      attribute.class(
        "flex h-12 items-center gap-2.5 pr-3.5 pl-4 transition-[padding] ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none",
      ),
    ],
    parts([
      #("lens", [lens()]),
      #("chip", case chosen, search.on_choose {
        Some(layer), Some(on_choose) -> [
          html.button(
            [
              attribute.type_("button"),
              attribute.aria_label(layer.label),
              attribute("aria-pressed", "true"),
              event.on_click(on_choose(None)),
              attribute.class(chip_class),
            ],
            [layer.icon, html.text(layer.label)],
          ),
        ]
        _, _ -> []
      }),
      #("room", [
        html.div(
          [
            attribute("data-glass-search-room", ""),
            attribute.class("relative h-full min-w-0 flex-1"),
          ],
          list.flatten([
            [
              element.element("ui-command-input", [], [
                html.input([
                  attribute.aria_label(search.label),
                  attribute.value(search.query),
                  attribute.placeholder(search.placeholder),
                  attribute.autocomplete("off"),
                  attribute("autocorrect", "off"),
                  attribute("spellcheck", "false"),
                  attribute("enterkeyhint", "search"),
                  attribute.class(
                    "relative h-full w-full bg-transparent font-medium outline-none placeholder:text-transparent",
                  ),
                  keys(search, chosen, top, completion),
                  ..search.attributes
                ]),
              ]),
            ],
            placeholder_view(search),
            case completion, top {
              "", _ | _, None -> []
              rest, Some(row) -> [
                html.span(
                  [
                    attribute.aria_hidden(True),
                    attribute.class(
                      "pointer-events-none absolute inset-0 flex items-center overflow-hidden font-medium whitespace-pre",
                    ),
                  ],
                  [
                    html.span([attribute.class("invisible")], [
                      html.text(search.query),
                    ]),
                    html.span([attribute.class("rounded-[5px] bg-current/15")], [
                      html.text(rest),
                    ]),
                    html.span(
                      [attribute.class("truncate font-normal opacity-50")],
                      [
                        html.text(" — " <> row.layer.label),
                      ],
                    ),
                  ],
                ),
              ]
            },
          ]),
        ),
      ]),
      // The best match's icon, at the field's end once the field has it
      // back. (Hidden while the droplets melt in: see js/search.ts.)
      #("top", case open, top {
        True, Some(row) -> [
          html.span(
            [
              attribute.aria_hidden(True),
              attribute("data-glass-search-top", row.key),
              attribute.class(
                "grid size-6 shrink-0 place-items-center [&_svg]:size-5",
              ),
            ],
            [option.unwrap(row.item.icon, row.layer.icon)],
          ),
        ]
        _, _ -> []
      }),
    ]),
  )
}

/// The placeholder, drawn here (not the input's) so one too long for the
/// field can flow through it without end: two copies, sliding by one
/// (js/search.ts measures it and lets it flow).
fn placeholder_view(search: Search(msg)) -> List(Element(msg)) {
  case search.placeholder {
    "" -> []
    text -> [
      html.span(
        [
          attribute.aria_hidden(True),
          attribute("data-glass-search-placeholder", ""),
          attribute.class(
            "pointer-events-none absolute inset-0 flex items-center overflow-hidden whitespace-pre text-current/50",
          ),
        ],
        [
          html.span(
            [
              attribute("data-glass-search-sizer", ""),
              attribute.class("invisible absolute"),
            ],
            [html.text(text)],
          ),
          ..case search.query {
            "" -> [
              html.span(
                [
                  attribute("data-glass-search-flow", ""),
                  attribute.class("flex w-max"),
                ],
                [
                  html.span([], [html.text(text)]),
                  html.span([attribute("data-glass-search-copy", "")], [
                    html.text(text),
                  ]),
                ],
              ),
            ]
            _ -> []
          }
        ],
      ),
    ]
  }
}

/// Tab or → at the end takes the completion; Backspace in the empty field
/// lets the chosen layer go; Escape empties the field, then lets it go.
fn keys(
  search: Search(msg),
  chosen: Option(Layer(msg)),
  top: Option(Row(msg)),
  completion: String,
) -> Attribute(msg) {
  event.advanced("keydown", {
    use key <- decode.field("key", decode.string)
    use shift <- decode.field("shiftKey", decode.bool)
    use start <- decode.subfield(
      ["target", "selectionStart"],
      decode.optional(decode.int),
    )
    use end <- decode.subfield(
      ["target", "selectionEnd"],
      decode.optional(decode.int),
    )
    // DOM caret offsets count UTF-16 units in the current field value.
    use value <- decode.subfield(["target", "value"], decode.string)
    let length = string.code_unit_size(value)
    let at_end = start == Some(length) && end == Some(length)
    let complete = completion != "" && option.is_some(top)
    let take = fn(msg) {
      decode.success(event.handler(
        msg,
        prevent_default: True,
        stop_propagation: False,
      ))
    }
    let skip =
      decode.failure(
        event.handler(search.on_query(search.query), False, False),
        "a key the field takes",
      )
    case key, top, chosen, search.on_choose {
      "Tab", Some(row), _, _ if complete && !shift ->
        take(search.on_query(row.item.label))
      "ArrowRight", Some(row), _, _ if complete && at_end ->
        take(search.on_query(row.item.label))
      "Backspace", _, Some(_), Some(on_choose) if search.query == "" ->
        take(on_choose(None))
      "Escape", _, _, _ if search.query != "" -> take(search.on_query(""))
      "Escape", _, Some(_), Some(on_choose) -> take(on_choose(None))
      _, _, _, _ -> skip
    }
  })
}

fn body(
  search: Search(msg),
  rows: List(Row(msg)),
  chips: List(Layer(msg)),
  chosen: Option(Layer(msg)),
  open: Bool,
  loading: Bool,
) -> Element(msg) {
  let root = option.is_none(chosen)
  // Keyed: the line and the chips that come and go before the list must not
  // make the list anew.
  keyed.div(
    [attribute("data-glass-search-body", "")],
    parts([
      #(
        "line",
        when(
          open,
          html.div(
            [
              attribute.aria_hidden(True),
              attribute.class("mx-4 h-px bg-current/10"),
            ],
            [],
          ),
        ),
      ),
      #("chips", case open, list.length(chips) > 1, search.on_choose {
        True, True, Some(on_choose) -> [
          html.div(
            [
              attribute("data-glass-search-chips", ""),
              attribute.class(
                "flex gap-1.5 overflow-x-auto px-3 pt-2.5 [scrollbar-width:none]",
              ),
            ],
            list.map(chips, fn(layer) {
              html.button(
                [
                  attribute.type_("button"),
                  attribute("data-glass-pick", ""),
                  attribute("aria-pressed", "false"),
                  event.on_click(on_choose(Some(layer.value))),
                  attribute.class(chip_class),
                ],
                [layer.icon, html.text(layer.label)],
              )
            }),
          ),
        ]
        _, _, _ -> []
      }),
      #("list", [
        keyed.element(
          "ui-command-list",
          [
            attribute.class(
              "max-h-[min(20rem,60vh)] overflow-y-auto overscroll-contain outline-none"
              <> case open && rows != [] {
                True -> " p-1.5"
                False -> ""
              },
            ),
          ],
          case open {
            True ->
              list.map(rows, fn(row) {
                #(
                  row.key,
                  element.element(
                    "ui-command-item",
                    [
                      attribute.value(row.key),
                      attribute("label", row.item.label),
                      attribute("data-glass-item", ""),
                      attribute.class(row_class),
                      ..case row.item.pending {
                        Some(True) -> [
                          attribute("data-glass-work", "running"),
                          attribute("disabled", ""),
                        ]
                        Some(False) -> [
                          attribute("data-glass-work", "idle"),
                          ..when(row.item.disabled, attribute("disabled", ""))
                        ]
                        None ->
                          when(row.item.disabled, attribute("disabled", ""))
                      }
                    ],
                    line(row, root),
                  ),
                )
              })
            False -> []
          },
        ),
      ]),
      #("ghost", [
        // Shut over: the rows it showed, as a picture out of the keyboard's
        // and the reader's way, until the glass has shut over them
        // (js/search.ts keeps it).
        html.div(
          [
            attribute("data-glass-search-ghost", ""),
            attribute.aria_hidden(True),
            attribute("inert", ""),
          ],
          [],
        ),
      ]),
      #("empty", case open && !loading && rows == [] {
        True -> [
          element.element(
            "ui-command-empty",
            [attribute.class("block px-4 py-6 text-center text-sm opacity-60")],
            search.empty,
          ),
        ]
        False -> []
      }),
    ]),
  )
}

fn line(row: Row(msg), root: Bool) -> List(Element(msg)) {
  list.flatten([
    [
      html.span(
        [
          attribute.aria_hidden(True),
          attribute.class(
            "grid size-7 shrink-0 place-items-center [&_svg]:size-5",
          ),
        ],
        [option.unwrap(row.item.icon, row.layer.icon)],
      ),
      html.span([attribute.class("min-w-0 flex-1")], [
        html.span(
          [attribute.class("block truncate text-[15px] leading-5 font-medium")],
          [html.text(row.item.label)],
        ),
        ..case row.item.description {
          Some(text) -> [
            html.span(
              [attribute.class("block truncate text-xs leading-4 opacity-60")],
              [html.text(text)],
            ),
          ]
          None -> []
        }
      ]),
    ],
    when(
      root,
      html.span([attribute.class("shrink-0 pr-1 text-xs opacity-50")], [
        html.text(row.layer.label),
      ]),
    ),
  ])
}

/// The layers, as droplets at the field's end: the first four, of which
/// js/search.ts lets out as many as leave the field room to type in. The glass
/// draws them and tells each button where its droplet is: the button rides
/// with it, and its icon fades up, grows from its centre and clears as the
/// droplet lands.
fn droplets(search: Search(msg)) -> List(Element(msg)) {
  case search.layers, search.on_choose {
    [_, _, ..], Some(on_choose) ->
      search.layers
      |> list.take(4)
      |> list.map(fn(layer) {
        html.button(
          [
            attribute.type_("button"),
            attribute("data-glass-search-drop", ""),
            attribute.aria_label(layer.label),
            attribute.title(layer.label),
            attribute("aria-pressed", "false"),
            event.on_click(on_choose(Some(layer.value))),
            attribute.class(
              "absolute top-0 grid size-12 cursor-pointer place-items-center rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] [&_svg]:size-5",
            ),
          ],
          [
            html.span(
              [
                attribute.aria_hidden(True),
                attribute("data-glass-fallback", ""),
                attribute.class(
                  "absolute inset-0 -z-10 rounded-full border border-black/10 bg-white/70 backdrop-blur-md dark:border-white/15 dark:bg-neutral-900/70",
                ),
              ],
              [],
            ),
            html.span(
              [
                attribute.aria_hidden(True),
                attribute("data-glass-search-icon", ""),
                attribute.class("grid place-items-center"),
              ],
              [layer.icon],
            ),
          ],
        )
      })
    _, _ -> []
  }
}

/// The field's own glass: a button's, with a frosted face that takes only a
/// quarter of the kit's light, a hairline of dark on its very edge, vivid
/// colour through it, and Card's shadow, cast by the glass so it follows the
/// droplets too.
fn glass_layer(search: Search(msg)) -> glass.Layer {
  glass.layer()
  |> glass.material(search.material)
  |> glass.tint(search.tint)
  |> glass.blur(search.blur)
  |> glass.swell(False)
  |> glass.rest_height(48.0)
  |> glass.optics([
    optics.OutlineColor("#000000"),
    optics.OutlineAlpha(0.13),
    optics.OutlineWidth(0.85),
    optics.Inner(0.25),
    optics.Reflection(0.25),
    optics.Caustic(0.25),
    optics.Rim(0.75),
    optics.Mirror(0.25),
    optics.Saturation(2.0),
    optics.Shadow(1.74),
    optics.ShadowSoftness(4.17),
    optics.ShadowOffset(1.82),
    optics.ShadowFlush(True),
    ..search.optics
  ])
}

fn lens() -> Element(msg) {
  svg.svg(
    [
      attribute("viewBox", "0 0 24 24"),
      attribute("fill", "none"),
      attribute("stroke", "currentColor"),
      attribute("stroke-width", "2"),
      attribute("stroke-linecap", "round"),
      attribute("stroke-linejoin", "round"),
      attribute.aria_hidden(True),
      attribute.class("size-[18px] shrink-0 opacity-60"),
    ],
    [
      svg.circle([
        attribute("cx", "11"),
        attribute("cy", "11"),
        attribute("r", "7"),
      ]),
      svg.path([attribute("d", "m20 20-3.5-3.5")]),
    ],
  )
}

/// Named parts of a keyed element: each element of a part is keyed by the
/// part's name and its place in it.
fn parts(
  parts: List(#(String, List(Element(msg)))),
) -> List(#(String, Element(msg))) {
  list.flat_map(parts, fn(part) {
    list.index_map(part.1, fn(element, i) {
      #(part.0 <> int.to_string(i), element)
    })
  })
}

fn when(condition: Bool, value: a) -> List(a) {
  case condition {
    True -> [value]
    False -> []
  }
}

fn join(classes: List(String)) -> String {
  classes
  |> list.filter(fn(class) { class != "" })
  |> string.join(" ")
}

@external(javascript, "./ui/command.mjs", "tag")
fn ui_tag() -> String
