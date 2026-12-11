// The UI SDK elements the kit is built on register themselves when imported (and do nothing
// on the server). The glass itself waits for `register()`.
import "@ui-sdk/web/button"
import "@ui-sdk/web/segmented-control"
import "@ui-sdk/web/dialog"
import "@ui-sdk/web/alert-dialog"
import { followGlass, lightGlass, setGlassTempo, startGlass } from "./glass_core.mjs"

export function register() {
  startGlass()
}

/** The page's tempo: "default" or "quick". */
export function set_tempo(tempo) {
  setGlassTempo(tempo)
}

/** followGlass for every element the selector finds. */
export function follow(selector) {
  if (typeof document === "undefined") return
  for (const el of document.querySelectorAll(selector)) followGlass(el)
}

/** lightGlass for every host the selector finds. */
export function light(selector) {
  if (typeof document === "undefined") return
  for (const el of document.querySelectorAll(selector)) lightGlass(el)
}
