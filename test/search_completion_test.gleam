import gleam/json
import gleass/search
import lustre
import lustre/dev/query
import lustre/dev/simulate
import lustre/element/html

fn press_right(typed: String, value: String, start: Int, end: Int) -> String {
  lustre.simple(
    init: fn(_) { typed },
    update: fn(_, next) { next },
    view: fn(text) {
      search.new("Search", query: text, on_query: fn(q) { q })
      |> search.layers([
        search.layer("results", "Results", html.text(""), [
          search.item("first", typed <> " done"),
        ]),
      ])
      |> search.view
    },
  )
  |> simulate.start(Nil)
  |> simulate.event(
    on: query.element(query.tag("input")),
    name: "keydown",
    data: [
      #("key", json.string("ArrowRight")),
      #("shiftKey", json.bool(False)),
      #(
        "target",
        json.object([
          #("value", json.string(value)),
          #("selectionStart", json.int(start)),
          #("selectionEnd", json.int(end)),
        ]),
      ),
    ],
  )
  |> simulate.model
}

pub fn right_completes_at_the_end_of_the_field_in_utf16_units_test() {
  assert press_right("👍", "👍", 2, 2) == "👍 done"
  assert press_right("🇧🇷", "🇧🇷", 4, 4) == "🇧🇷 done"
  assert press_right("e\u{0301}", "e\u{0301}", 2, 2) == "e\u{0301} done"
}

pub fn right_moves_a_caret_or_collapses_a_selection_before_completing_test() {
  assert press_right("ab", "ab", 1, 2) == "ab"
  // The model may still be one keystroke behind the field.
  assert press_right("ab", "abc", 2, 2) == "ab"
}
