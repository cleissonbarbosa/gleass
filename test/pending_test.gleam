import gleam/string
import gleass/search
import gleass/toast
import lustre/element
import lustre/element/html

pub fn pending_row_marks_only_the_busy_item_test() {
  let item = search.item("song", "Song") |> search.item_pending(True)
  let idle = search.item("artist", "Artist") |> search.item_pending(False)
  let html =
    search.new("Find", query: "s", on_query: fn(_) { Nil })
    |> search.layers([
      search.layer("music", "Music", html.text(""), [item, idle]),
    ])
    |> search.view
    |> element.to_string
  assert string.contains(html, "data-glass-work=\"running\" disabled")
  assert string.contains(html, "data-glass-work=\"idle\" label=\"Artist\"")
  assert string.contains(html, "status=\"idle\"")
}

pub fn toaster_has_a_pending_announcement_test() {
  let html =
    toast.toaster()
    |> toast.pending_announcement("Syncing")
    |> toast.view
    |> element.to_string
  assert string.contains(html, "pending-announcement=\"Syncing\"")
}
