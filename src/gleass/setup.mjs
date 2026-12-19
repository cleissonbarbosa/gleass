// A render can happen without an import of the application's entry point.
// Check when a bridge marker is rendered, without installing a second observer.
let registered = false
let warned = false

export function check_setup() {
  if (registered || warned || typeof document === "undefined") return
  warned = true
  // Allow an app to construct its initial view before registering in this turn.
  queueMicrotask(() => {
    if (!registered) console.warn("[gleass] Call gleass.register() before lustre.start. Without it, glass, slide confirmation and clear buttons won't work.")
  })
}

const expected = "0.1.0-beta.13"

export function registered_with(web, core) {
  if (registered || typeof document === "undefined") return
  registered = true
  if (web !== expected || core !== expected) {
    console.warn(`[gleass] Expected @ui-sdk/web and @ui-sdk/core at ${expected}, found web ${web} and core ${core}. Element methods and event details may differ.`)
  }
}
