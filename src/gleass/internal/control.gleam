import gleam/dynamic/decode.{type Decoder}
import lustre/attribute.{type Attribute}
import lustre/event

// UI SDK proposes the change before applying it. When the model supplies
// the value, still send the message but let the next render be the only
// writer. A refused change then needs no DOM patch.
pub fn change(
  name: String,
  decoder: Decoder(msg),
  controlled controlled: Bool,
) -> Attribute(msg) {
  let handler = event.on(name, decoder)
  case controlled {
    True -> event.prevent_default(handler)
    False -> handler
  }
}
