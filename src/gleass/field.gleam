//// UI SDK's Field, for a control that is not in one of its own: a visible
//// label, a description and errors around an `input.view`. The field names
//// the control, describes it, marks it invalid once a submit finds it so, and
//// gives it its `name`.
////
//// ```gleam
//// field.view([field.name("email")], [
////   field.label([], [html.text("Email")]),
////   input.new() |> input.view([attribute.type_("email"), attribute.required(True)]),
////   input.error(input.ValueMissing, "Enter your email."),
//// ])
//// ```

import lustre/attribute.{type Attribute, attribute}
import lustre/element.{type Element}

/// The field (`ui-field`). Put its label, its control, its description and
/// its errors inside it.
pub fn view(
  attributes: List(Attribute(msg)),
  children: List(Element(msg)),
) -> Element(msg) {
  element.element(ui_tag(), attributes, children)
}

/// The control's visible name. Pressing it focuses the control.
pub fn label(
  attributes: List(Attribute(msg)),
  children: List(Element(msg)),
) -> Element(msg) {
  element.element("ui-field-label", attributes, children)
}

/// A line that describes the control to screen readers as well.
pub fn description(
  attributes: List(Attribute(msg)),
  children: List(Element(msg)),
) -> Element(msg) {
  element.element("ui-field-description", attributes, children)
}

/// The name the control is submitted under, when it has none of its own.
pub fn name(name: String) -> Attribute(msg) {
  attribute("name", name)
}

/// Whether the field shows as invalid, when your code decides (an error from
/// the server, say): `True` shows its errors now, `False` none whatever the
/// browser thinks. Leave it out to show the browser's own validation once a
/// submit finds the control invalid.
pub fn invalid(invalid: Bool) -> Attribute(msg) {
  attribute("invalid", case invalid {
    True -> "true"
    False -> "false"
  })
}

/// Disables the field and its control.
pub fn disabled(disabled: Bool) -> Attribute(msg) {
  attribute.disabled(disabled)
}

@external(javascript, "./ui/field.mjs", "tag")
fn ui_tag() -> String
