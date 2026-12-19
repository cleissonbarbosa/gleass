//// A file picker: a glass button that opens the system's file chooser and,
//// if you give it one, a glass drop zone that takes files dropped or pasted
//// on it. Both ways end in one message, `on_change`, with every file the
//// picker should now hold. Your model keeps them, and the picker shows what
//// the model says: each file in a list, with a button that removes it.
//// Checking the files your own way and uploading them is your app's work.
////
//// ```gleam
//// file_picker.new("Choose an image")
//// |> file_picker.accept(["image/png", "image/jpeg"])
//// |> file_picker.max_size(2_000_000)
//// |> file_picker.files(model.avatar)
//// |> file_picker.on_change(UserChoseAvatar)
//// |> file_picker.on_reject(PickerRejectedFiles)
//// |> file_picker.view([])
//// ```
////
//// The picker is UI SDK's File Input. The native `<input type="file">` is in
//// it but out of sight and out of the Tab order: the button is what a
//// keyboard and a screen reader reach, and it opens the same chooser. Files
//// the picker's own checks turn down (`accept`, `max_size`, `max_files`)
//// never join the list: `on_reject` says which ones and why, and screen
//// readers hear what was added, removed or rejected.
////
//// Put it in a `gleass/field` for a visible label, a description and an
//// error. The button becomes the field's control, so pressing the label
//// opens the chooser:
////
//// ```gleam
//// field.view([field.invalid(model.avatar_error != None)], [
////   field.label([], [html.text("Profile image")]),
////   file_picker.new("Choose an image") |> ... |> file_picker.view([]),
////   field.description([], [html.text("PNG or JPEG, up to 2 MB.")]),
////   input.error(input.Own, "That file is too large."),
//// ])
//// ```

import gleam/dynamic
import gleam/dynamic/decode
import gleam/int
import gleam/list
import gleam/option.{type Option, None, Some}
import gleam/string
import gleass/button.{type Button}
import gleass/card.{type Card}
import gleass/glass
import lustre/attribute.{type Attribute, attribute}
import lustre/element.{type Element}
import lustre/element/html
import lustre/element/keyed
import lustre/element/svg
import lustre/event

/// A file someone chose: the browser's `File`. Its bytes stay in the
/// browser: send it on with a `fetch` of your own (a `FormData`, say).
pub type File

/// The file's name, as the system gives it (`avatar.png`).
@external(javascript, "./ffi.mjs", "file_name")
pub fn file_name(file: File) -> String

/// The file's size, in bytes.
@external(javascript, "./ffi.mjs", "file_size")
pub fn file_size(file: File) -> Int

/// The file's MIME type (`image/png`), or "" when the system does not know
/// it.
@external(javascript, "./ffi.mjs", "file_type")
pub fn file_type(file: File) -> String

/// The file's size for people to read: `70 byte`, `2.4 MB`.
@external(javascript, "./ffi.mjs", "file_size_label")
pub fn file_size_label(file: File) -> String

/// Why the picker turned a file down.
pub type Reason {
  /// Its type is not one `accept` lists.
  NotAccepted
  /// It is larger than `max_size`.
  TooLarge
  /// It is smaller than `min_size`.
  TooSmall
  /// The picker holds `max_files` already.
  TooMany
  /// Another reason, by its name.
  Other(String)
}

/// A file the picker turned down, with every reason it failed.
pub type Rejection {
  Rejection(file: File, reasons: List(Reason))
}

pub opaque type FilePicker(msg) {
  FilePicker(
    label: String,
    files: List(File),
    on_change: Option(fn(List(File)) -> msg),
    on_reject: Option(fn(List(Rejection)) -> msg),
    accept: List(String),
    multiple: Bool,
    max_files: Option(Int),
    max_size: Option(Int),
    min_size: Option(Int),
    disabled: Bool,
    required: Bool,
    name: Option(String),
    button: Button(msg),
    drop_zone: Option(List(Element(msg))),
    drop_zone_card: Card,
    list: Bool,
    previews: Bool,
    remove_label: fn(String) -> String,
    class: String,
  )
}

/// A picker for one file, whose button reads `label` ("Choose an image").
/// It holds no files until you give it the model's with `files`.
pub fn new(label: String) -> FilePicker(msg) {
  FilePicker(
    label:,
    files: [],
    on_change: None,
    on_reject: None,
    accept: [],
    multiple: False,
    max_files: None,
    max_size: None,
    min_size: None,
    disabled: False,
    required: False,
    name: None,
    button: button.new(),
    drop_zone: None,
    drop_zone_card: card.new() |> card.class("w-full p-6"),
    list: True,
    previews: False,
    remove_label: fn(name) { "Remove " <> name },
    class: "",
  )
}

/// The files the picker holds: your model's.
pub fn files(picker: FilePicker(msg), files: List(File)) -> FilePicker(msg) {
  FilePicker(..picker, files:)
}

/// The message for a change, with every file the picker should now hold:
/// chosen in the system's chooser, dropped, pasted, or one removed. Keep the
/// list in your model and give it back with `files`; keep the old one
/// instead and the picker goes back to it.
pub fn on_change(
  picker: FilePicker(msg),
  handler: fn(List(File)) -> msg,
) -> FilePicker(msg) {
  FilePicker(..picker, on_change: Some(handler))
}

/// The message for files the picker's own checks turned down, each with its
/// reasons: say why, with an error in the picker's field. It comes after
/// `on_change`, also when no file was taken.
pub fn on_reject(
  picker: FilePicker(msg),
  handler: fn(List(Rejection)) -> msg,
) -> FilePicker(msg) {
  FilePicker(..picker, on_reject: Some(handler))
}

/// The files to take, as `accept` takes them: MIME types (`image/png`),
/// wildcards (`image/*`) and extensions (`.pdf`). The chooser offers only
/// these, and a file dropped or pasted that is none of them is turned down.
/// Any file, without it.
pub fn accept(picker: FilePicker(msg), types: List(String)) -> FilePicker(msg) {
  FilePicker(..picker, accept: types)
}

/// Whether it holds more than one file. New files join the ones it has;
/// without it, a new file takes the place of the one it has.
pub fn multiple(picker: FilePicker(msg), multiple: Bool) -> FilePicker(msg) {
  FilePicker(..picker, multiple:)
}

/// The most files it holds. Past it, files are turned down as `TooMany`.
pub fn max_files(picker: FilePicker(msg), count: Int) -> FilePicker(msg) {
  FilePicker(..picker, max_files: Some(count))
}

/// The largest file it takes, in bytes.
pub fn max_size(picker: FilePicker(msg), bytes: Int) -> FilePicker(msg) {
  FilePicker(..picker, max_size: Some(bytes))
}

/// The smallest file it takes, in bytes.
pub fn min_size(picker: FilePicker(msg), bytes: Int) -> FilePicker(msg) {
  FilePicker(..picker, min_size: Some(bytes))
}

/// Disables it as a native control is: the button cannot be focused or
/// pressed, drops and pastes are left alone, and a form submits none of its
/// files.
pub fn disabled(picker: FilePicker(msg), disabled: Bool) -> FilePicker(msg) {
  FilePicker(..picker, disabled:)
}

/// A form does not submit while it holds no file, and its field says so
/// (`input.error(input.ValueMissing, …)`).
pub fn required(picker: FilePicker(msg), required: Bool) -> FilePicker(msg) {
  FilePicker(..picker, required:)
}

/// The name a form submits its files under. Without one, a form submits
/// none (unless its field has a `field.name`).
pub fn name(picker: FilePicker(msg), name: String) -> FilePicker(msg) {
  FilePicker(..picker, name: Some(name))
}

/// The button's own look, as `gleass/button` makes it (a tinted one, an
/// icon), in place of a clear medium button. Its label is still the
/// picker's.
pub fn button(picker: FilePicker(msg), button: Button(msg)) -> FilePicker(msg) {
  FilePicker(..picker, button:)
}

/// A drop zone: a glass card around `content` (a line that says what to drop
/// here) and the button, that takes files dropped on it, or pasted while
/// focus is in it. It shows `data-dragging` while files are over it, with
/// `data-drag-accept` or `data-drag-reject` for what a drop would do: a ring
/// of each colour, unless you bring your own. The button stays in it, for a
/// keyboard.
pub fn drop_zone(
  picker: FilePicker(msg),
  content: List(Element(msg)),
) -> FilePicker(msg) {
  FilePicker(..picker, drop_zone: Some(content))
}

/// The drop zone's card, as `gleass/card` makes it (its size, padding and
/// glass), in place of a frosted card with `w-full p-6`.
pub fn drop_zone_card(picker: FilePicker(msg), card: Card) -> FilePicker(msg) {
  FilePicker(..picker, drop_zone_card: card)
}

/// Whether the picker lists its files under the button, each with its size
/// and a button that removes it (on by default). Without it, show them as
/// you like: `preview` shows an image.
pub fn file_list(picker: FilePicker(msg), list: Bool) -> FilePicker(msg) {
  FilePicker(..picker, list:)
}

/// Whether the list shows a small picture of each image.
pub fn previews(picker: FilePicker(msg), previews: Bool) -> FilePicker(msg) {
  FilePicker(..picker, previews:)
}

/// The name of the button that removes a file, from the file's name:
/// "Remove avatar.png" unless you say otherwise (in your app's language).
pub fn remove_label(
  picker: FilePicker(msg),
  label: fn(String) -> String,
) -> FilePicker(msg) {
  FilePicker(..picker, remove_label: label)
}

/// Classes of yours on the picker (`ui-file-input`, a column).
/// Each call adds to the classes already given.
pub fn class(picker: FilePicker(msg), class: String) -> FilePicker(msg) {
  FilePicker(..picker, class: string.trim(picker.class <> " " <> class))
}

/// The picker. `attributes` go on `ui-file-input`.
pub fn view(
  picker: FilePicker(msg),
  attributes: List(Attribute(msg)),
) -> Element(msg) {
  let trigger =
    element.element("ui-file-input-trigger", [], [
      button.view_as(
        picker.button,
        html.button,
        [attribute.type_("button"), attribute("data-glass-file-trigger", "")],
        [html.text(picker.label)],
      ),
    ])
  let chooser = case picker.drop_zone {
    Some(content) -> drop_zone_view(picker, content, trigger)
    None -> trigger
  }
  let shown = case picker.list, picker.files {
    True, [_, ..] -> [#("list", file_list_view(picker))]
    _, _ -> []
  }
  keyed.element(
    ui_tag(),
    list.flatten([root(picker), handlers(picker), attributes]),
    [
      // UI SDK takes this input as the picker's own (it keeps it hidden).
      #("input", html.input([attribute.type_("file")])),
      #("chooser", chooser),
      ..shown
    ],
  )
}

/// An image file, drawn in an `<img>` of yours (an avatar): its picture
/// comes from the file itself, while the element is on the page. Give it an
/// `alt` when the picture says something the text near it does not.
pub fn preview(file: File, attributes: List(Attribute(msg))) -> Element(msg) {
  html.img([
    glass.marker_with("data-glass-file-preview", key(file)),
    attribute.alt(""),
    ..attributes
  ])
}

fn root(picker: FilePicker(msg)) -> List(Attribute(msg)) {
  list.flatten([
    [
      glass.marker_with(
        "data-glass-files",
        picker.files |> list.map(key) |> string.join(" "),
      ),
      attribute.class(
        ["flex flex-col items-start gap-3", picker.class]
        |> list.filter(fn(part) { part != "" })
        |> string.join(" "),
      ),
    ],
    option.values([
      case picker.accept {
        [] -> None
        types -> Some(attribute("accept", string.join(types, ",")))
      },
      flag("multiple", picker.multiple),
      flag("disabled", picker.disabled),
      flag("required", picker.required),
      option.map(picker.max_files, fn(count) {
        attribute("max-files", int.to_string(count))
      }),
      option.map(picker.max_size, fn(bytes) {
        attribute("max-size", int.to_string(bytes))
      }),
      option.map(picker.min_size, fn(bytes) {
        attribute("min-size", int.to_string(bytes))
      }),
      option.map(picker.name, attribute("name", _)),
    ]),
  ])
}

fn flag(name: String, on: Bool) -> Option(Attribute(msg)) {
  case on {
    True -> Some(attribute(name, ""))
    False -> None
  }
}

fn handlers(picker: FilePicker(msg)) -> List(Attribute(msg)) {
  option.values([
    option.map(picker.on_change, fn(handler) {
      event.on("valuechange", {
        use files <- decode.subfield(
          ["detail", "value"],
          decode.list(file_decoder()),
        )
        decode.success(handler(files))
      })
    }),
    option.map(picker.on_reject, fn(handler) {
      event.on("reject", {
        use rejections <- decode.subfield(
          ["detail", "value"],
          decode.list(rejection_decoder()),
        )
        decode.success(handler(rejections))
      })
    }),
  ])
}

fn drop_zone_view(
  picker: FilePicker(msg),
  content: List(Element(msg)),
  trigger: Element(msg),
) -> Element(msg) {
  card.view_as(
    picker.drop_zone_card,
    fn(attributes, children) {
      element.element("ui-file-input-dropzone", attributes, children)
    },
    [
      attribute.class(
        "flex flex-col items-center gap-3 text-center outline-none transition-shadow duration-200 data-[dragging]:ring-2 data-[dragging]:ring-[#3291FF] data-[drag-reject]:ring-red-500 data-[disabled]:opacity-40",
      ),
    ],
    list.append(content, [trigger]),
  )
}

fn file_list_view(picker: FilePicker(msg)) -> Element(msg) {
  keyed.ul(
    [attribute.class("flex w-full flex-col gap-1.5")],
    list.map(picker.files, fn(file) {
      let id = key(file)
      #(id, file_item(picker, file, id))
    }),
  )
}

fn file_item(picker: FilePicker(msg), file: File, id: String) -> Element(msg) {
  let thumbnail = case picker.previews, file_type(file) {
    True, "image/" <> _ -> [
      preview(file, [
        attribute.class("size-9 shrink-0 rounded-lg object-cover"),
      ]),
    ]
    _, _ -> []
  }
  html.li(
    [
      attribute.class(
        "flex min-w-0 items-center gap-3 rounded-xl bg-black/[0.04] py-1.5 ps-2.5 pe-1.5 text-sm dark:bg-white/[0.08]",
      ),
    ],
    list.flatten([
      thumbnail,
      [
        html.span([attribute.class("min-w-0 flex-1 truncate font-medium")], [
          html.text(file_name(file)),
        ]),
        html.span([attribute.class("shrink-0 tabular-nums opacity-60")], [
          html.text(file_size_label(file)),
        ]),
        html.button(
          [
            attribute.type_("button"),
            attribute("data-glass-file-remove", id),
            attribute.aria_label(picker.remove_label(file_name(file))),
            attribute.disabled(picker.disabled),
            attribute.class(
              "grid size-7 shrink-0 cursor-pointer place-items-center rounded-full outline-none hover:bg-black/[0.06] focus-visible:ring-2 focus-visible:ring-[#3291FF] disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-white/[0.1]",
            ),
          ],
          [cross()],
        ),
      ],
    ]),
  )
}

fn cross() -> Element(msg) {
  svg.svg(
    [
      attribute("viewBox", "0 0 16 16"),
      attribute("width", "14"),
      attribute("height", "14"),
      attribute("fill", "none"),
      attribute("stroke", "currentColor"),
      attribute("stroke-width", "1.75"),
      attribute("stroke-linecap", "round"),
      attribute.aria_hidden(True),
    ],
    [svg.path([attribute("d", "M4 4l8 8M12 4l-8 8")])],
  )
}

// ── files ────────────────────────────────────────────────────────────────────

/// The key the page knows a file by: the same file has the same key for as
/// long as it lives.
@external(javascript, "./ffi.mjs", "file_key")
fn key(file: File) -> String

@external(javascript, "./ffi.mjs", "is_file")
fn is_file(value: dynamic.Dynamic) -> Bool

@external(javascript, "./ffi.mjs", "identity")
fn coerce(value: dynamic.Dynamic) -> File

fn file_decoder() -> decode.Decoder(File) {
  use value <- decode.then(decode.dynamic)
  case is_file(value) {
    True -> decode.success(coerce(value))
    False -> decode.failure(coerce(value), "File")
  }
}

fn rejection_decoder() -> decode.Decoder(Rejection) {
  use file <- decode.field("file", file_decoder())
  use reasons <- decode.field("reasons", decode.list(decode.string))
  decode.success(Rejection(file:, reasons: list.map(reasons, reason)))
}

fn reason(name: String) -> Reason {
  case name {
    "file-type" -> NotAccepted
    "file-too-large" -> TooLarge
    "file-too-small" -> TooSmall
    "too-many-files" -> TooMany
    other -> Other(other)
  }
}

@external(javascript, "./ui/file_input.mjs", "tag")
fn ui_tag() -> String
