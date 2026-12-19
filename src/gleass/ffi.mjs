// Registration of UI SDK elements belongs to all.mjs or each view's ui/ entry.
// Use the formatting helper from core so it doesn't define file inputs.
import { formatFileSize } from "@ui-sdk/core/file-input"
import { toast } from "@ui-sdk/web"
import { beginSweep, fileKey, followGlass, landSweep, letGoSweep, lightGlass, setGlassTempo, startGlass, warmSweepAt } from "./glass_core.mjs"

import web from "@ui-sdk/web/package.json" with { type: "json" }
import core from "@ui-sdk/core/package.json" with { type: "json" }
import { registered_with } from "./setup.mjs"

export function register() {
  startGlass()
  registered_with(web.version, core.version)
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

/**
 * Shows a toast on the page's toaster. A null duration leaves the timer to UI SDK.
 * "forever" keeps it until it is dismissed. `on_action` and `on_cancel` run when its
 * buttons are pressed.
 */
export function show_toast(kind, title, description, id, duration, action, on_action, cancel, on_cancel, dismissible, extra) {
  if (typeof document === "undefined") return ""
  const options = { dismissible }
  if (description !== "") options.description = description
  if (id !== "") options.id = id
  if (duration === "forever") options.duration = Infinity
  else if (typeof duration === "number") options.duration = duration
  if (action !== "" && extra.href !== "") options.action = { label: action, href: extra.href }
  else if (action !== "" && extra.wait_for_update && id !== "") {
    options.action = { label: action, dismiss: false, onAction: () => untilToastChanges(id, on_action) }
  } else if (action !== "") options.action = { label: action, onAction: () => void on_action() }
  // A show with the same id also replaces the previous action.
  else if (id) options.action = undefined
  if (cancel !== "") options.cancel = { label: cancel, onCancel: () => void on_cancel() }
  if (extra.priority !== "") options.priority = extra.priority
  // Read by the toaster's renderToast (js/toast.ts): markup, and the icon.
  options.data = { glass: { title: extra.title, description: extra.description, icon: extra.icon } }
  if (extra.update_only) {
    if (!id) return ""
    // UI SDK merges same-kind updates. Restore its defaults when the new
    // toast omits a lifetime or priority, including after a persistent toast.
    const next = {
      title,
      type: kind === "plain" ? "default" : kind,
      duration: kind === "loading" ? Infinity : 5000,
      priority: kind === "error" ? "assertive" : "polite",
      description: undefined,
      cancel: undefined,
      ...options,
    }
    return toast.update(id, next) ? id : ""
  }
  const show = kind === "plain" ? toast : toast[kind]
  return show(title, options)
}

// UI SDK holds the timer and marks the action busy while this promise is
// pending. An update replaces the queue entry, even if its id stays the same.
// Subscribe only while that exact entry is still there. A synchronous update
// in the handler may already have replaced it.
function untilToastChanges(id, dispatch) {
  const entry = toast.toasts().find(item => item.id === id)
  dispatch()
  if (!entry || !toast.toasts().includes(entry)) return
  return new Promise(resolve => {
    const stop = toast.subscribe(() => {
      if (toast.toasts().includes(entry)) return
      stop()
      resolve()
    })
  })
}

/** Dismisses the toast with this id, or every toast for "". */
export function dismiss_toast(id) {
  if (typeof document === "undefined") return
  if (id === "") toast.dismiss()
  else toast.dismiss(id)
}

/**
 * Begins the page sweep named `name` towards the element `selector` finds. `colors` is "" for
 * SWEEP's, "palette" for the kit's palette, or four hex colours joined by commas; `tune` is JSON.
 */
export function begin_sweep(name, selector, from, colors, tune) {
  if (typeof document === "undefined") return
  const own = colors === "" ? undefined : colors === "palette" ? null : colors.split(",")
  beginSweep(name, selector, from, own, tune)
}

/** The sweep's work is done: `turn` runs behind the band (at once, where none plays). */
export function land_sweep(name, turn) {
  if (typeof document === "undefined") return
  landSweep(name, () => void turn())
}

/** The sweep's work failed: the page lets go. */
export function let_go_sweep(name) {
  if (typeof document === "undefined") return
  letGoSweep(name)
}

export function warm_sweep(selector, from) {
  if (typeof document === "undefined") return
  warmSweepAt(selector, from)
}

// ── files (gleass/file_picker) ──────────────────────────────────────────────

export function is_file(value) {
  return typeof File !== "undefined" && value instanceof File
}

export function identity(value) {
  return value
}

export function file_name(file) {
  return file.name
}

export function file_size(file) {
  return file.size
}

export function file_type(file) {
  return file.type
}

export function file_size_label(file) {
  return formatFileSize(file.size)
}

/** The key the page knows this file by, the same for as long as the file lives. */
export function file_key(file) {
  return fileKey(file)
}
