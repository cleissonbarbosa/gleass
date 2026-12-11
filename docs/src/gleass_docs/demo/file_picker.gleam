import gleam/int
import gleam/list
import gleam/option.{None, Some}
import gleass/field
import gleass/file_picker
import gleass/input
import gleass_docs/app.{
  type Model, type Msg, PickerRejectedAvatar, UserAttached, UserChoseAvatar,
}
import gleass_docs/ui
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

/// A profile image
///
/// Choose an image, remove it and choose another. The picker turns down a
/// file that is not a PNG or a JPEG, or is over 2 MB, and the field says why.
///
/// stage: plain
pub fn avatar(model: Model) -> Element(Msg) {
  html.div([attribute.class("flex w-full max-w-md items-start gap-5")], [
    picture(model),
    field.view(
      [
        attribute.class("flex min-w-0 flex-1 flex-col items-start gap-1.5"),
        ..case model.avatar_error {
          Some(_) -> [field.invalid(True)]
          None -> []
        }
      ],
      [
        field.label([attribute.class("px-1 text-[13px] font-medium")], [
          html.text("Profile image"),
        ]),
        file_picker.new(case model.avatar {
          [] -> "Choose an image"
          _ -> "Choose another"
        })
          |> file_picker.accept(["image/png", "image/jpeg"])
          |> file_picker.max_size(2_000_000)
          |> file_picker.files(model.avatar)
          |> file_picker.on_change(UserChoseAvatar)
          |> file_picker.on_reject(PickerRejectedAvatar)
          |> file_picker.class("w-full")
          |> file_picker.view([]),
        field.description([attribute.class("px-1 text-[13px] opacity-60")], [
          html.text("PNG or JPEG, up to 2 MB."),
        ]),
        ..case model.avatar_error {
          Some(message) -> [input.error(input.Own, message)]
          None -> []
        }
      ],
    ),
  ])
}

fn picture(model: Model) -> Element(Msg) {
  case model.avatar {
    [image, ..] ->
      file_picker.preview(image, [
        attribute.class("size-16 shrink-0 rounded-full object-cover"),
      ])
    [] ->
      html.div(
        [
          attribute.class(
            "grid size-16 shrink-0 place-items-center rounded-full bg-black/[0.06] dark:bg-white/[0.1]",
          ),
        ],
        [ui.person_icon()],
      )
  }
}

/// Attachments with a drop zone
///
/// Drop files on the glass, paste them while it has the focus, or choose them
/// with its button: up to five, each listed with a button that removes it.
///
/// stage: backdrop
pub fn attachments(model: Model) -> Element(Msg) {
  html.div([attribute.class("flex w-full max-w-md flex-col gap-3")], [
    file_picker.new("Choose files")
      |> file_picker.multiple(True)
      |> file_picker.max_files(5)
      |> file_picker.files(model.attachments)
      |> file_picker.on_change(UserAttached)
      |> file_picker.previews(True)
      |> file_picker.drop_zone([
        html.p([attribute.class("text-sm font-semibold")], [
          html.text("Drop files here"),
        ]),
        html.p([attribute.class("-mt-2 text-[13px] opacity-60")], [
          html.text("Or paste them. Up to five."),
        ]),
      ])
      |> file_picker.class("w-full")
      |> file_picker.view([]),
    ui.status(int.to_string(list.length(model.attachments)) <> " of 5 attached"),
  ])
}
