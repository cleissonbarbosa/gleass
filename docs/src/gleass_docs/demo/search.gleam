import gleam/list
import gleass/search
import gleass_docs/app.{
  type Model, type Msg, UserChoseLayer, UserOpenedResult, UserTyped,
}
import gleass_docs/ui
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

/// Search over layers
///
/// The field looks in three layers at once. Apps and files are matched as you
/// type; people come from a server that answers late, so that layer waits
/// with `pending` until `update` has its answer. Choose Music to see one
/// row wait for its own work with `item_pending`.
pub fn everything(model: Model) -> Element(Msg) {
  html.div(
    [attribute.class("flex min-h-[26rem] w-full flex-col items-center gap-4")],
    [
      search.new("Search", query: model.query, on_query: UserTyped)
        |> search.placeholder("Search apps, files and people")
        |> search.layers([
          search.layer("apps", "Apps", ui.grid_icon(), [
            search.item("notes", "Notes"),
            search.item("calendar", "Calendar"),
            search.item("music", "Music")
              |> search.keywords(["sound"])
              |> search.item_pending(model.opening_music),
            search.item("photos", "Photos"),
          ]),
          search.layer("files", "Files", ui.folder_icon(), [
            search.item("minutes", "Meeting minutes.pdf")
              |> search.description("Documents"),
            search.item("budget", "Budget 2026.xlsx")
              |> search.description("Spreadsheets"),
          ]),
          search.layer("people", "People", ui.person_icon(), [])
            |> search.results(
              list.map(model.found, fn(person) {
                search.item(person.0, person.1)
              }),
            )
            |> search.pending(model.looking),
        ])
        |> search.chosen(model.layer, UserChoseLayer)
        |> search.on_action(UserOpenedResult)
        |> search.empty([html.text("Nothing found")])
        |> search.layers_after(800)
        |> search.class("w-full max-w-96")
        |> search.view,
      ui.status("Opened: " <> model.opened_result),
    ],
  )
}
