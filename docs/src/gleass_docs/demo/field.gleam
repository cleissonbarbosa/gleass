import gleass/field
import gleass/input
import gleass_docs/app.{type Model, type Msg}
import lustre/attribute
import lustre/element.{type Element}
import lustre/element/html

/// A labelled field
///
/// A field ties its label and description to the control inside it, for
/// screen readers. `field.disabled` disables the field and its control.
///
/// stage: plain
pub fn labelled(_model: Model) -> Element(Msg) {
  html.div([attribute.class("flex w-full max-w-md flex-col gap-6")], [
    field.view([attribute.class("flex flex-col gap-1.5")], [
      field.label([attribute.class("px-1 text-[13px] font-medium")], [
        html.text("Display name"),
      ]),
      input.new() |> input.default_value("Ana") |> input.view([]),
      field.description([attribute.class("px-1 text-[13px] opacity-60")], [
        html.text("Shown on your profile and in comments."),
      ]),
    ]),
    field.view(
      [field.disabled(True), attribute.class("flex flex-col gap-1.5")],
      [
        field.label([attribute.class("px-1 text-[13px] font-medium")], [
          html.text("Workspace"),
        ]),
        input.new() |> input.default_value("acme") |> input.view([]),
      ],
    ),
  ])
}
