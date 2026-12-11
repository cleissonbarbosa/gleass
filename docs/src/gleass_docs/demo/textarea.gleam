import gleam/string
import gleass/field
import gleass/input
import gleass/textarea
import gleass_docs/app.{type Model, type Msg, UserSentNote, UserTypedNote}
import gleass_docs/ui
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html
import lustre/event

/// A note in a feedback form
///
/// Enter starts a new line, and the note keeps its lines. Send it empty or
/// too short: the field says why, and what was typed stays where it was.
///
/// stage: plain
pub fn feedback(model: Model) -> Element(Msg) {
  html.form(
    [
      attribute.class("flex w-full max-w-md flex-col items-start gap-4"),
      event.on_submit(fn(_) { UserSentNote }),
    ],
    [
      field.view(
        [field.name("note"), attribute.class("flex w-full flex-col gap-1.5")],
        [
          field.label([attribute.class("px-1 text-[13px] font-medium")], [
            html.text("What could be better?"),
          ]),
          textarea.new()
            |> textarea.value(model.note)
            |> textarea.on_change(UserTypedNote)
            |> textarea.class("w-full")
            |> textarea.view([
              attribute.rows(4),
              attribute.required(True),
              attribute.attribute("minlength", "20"),
              attribute.placeholder("What you tried, and what happened."),
            ]),
          field.description([attribute.class("px-1 text-[13px] opacity-60")], [
            html.text("At least 20 characters."),
          ]),
          input.error(input.ValueMissing, "Write a note."),
          input.error(input.TooShort, "A few more words, please."),
        ],
      ),
      html.button([attribute.type_("submit"), attribute.class("demo-control")], [
        html.text("Send feedback"),
      ]),
      ui.status("Sent: " <> string.replace(model.note_sent, "\n", " ⏎ ")),
    ],
  )
}

/// Growing with its text
///
/// `resize(Grow)` makes the box as tall as its text, up to a limit, in place
/// of a handle to drag.
///
/// stage: backdrop
pub fn grow(model: Model) -> Element(Msg) {
  textarea.new()
  |> textarea.value(model.note)
  |> textarea.on_change(UserTypedNote)
  |> textarea.resize(textarea.Grow)
  |> textarea.view([
    attribute.rows(2),
    attribute.aria_label("Note"),
    attribute.placeholder("Write a few lines…"),
  ])
}
