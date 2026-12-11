// The UI SDK elements the kit is built on register themselves when imported (and do nothing
// on the server). The glass itself waits for `register()`.
import "@ui-sdk/web/button"
import { startGlassLayers } from "./glass_core.mjs"

export function register() {
  startGlassLayers()
}
