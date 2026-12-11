// What a controlled file picker needs that Lustre cannot give it. A browser `File` is no value
// Lustre can compare, so gleass/file_picker renders keys instead: `ui-file-input[data-glass-files]`
// has the keys of the files the app's model holds, each remove button (`[data-glass-file-remove]`)
// and each picture (`img[data-glass-file-preview]`) the key of its file. This module:
//
// - gives each file its key, the same for as long as the file lives (`fileKey`, which the Gleam
//   side calls as it renders);
// - sets the picker's files to the model's when the keys change, quietly (no event, nothing for a
//   screen reader to hear: the app made that change);
// - after every change the picker sends, sets them back to the model's once Lustre has rendered,
//   so a change the app did not take goes away;
// - removes a file through UI SDK when its button is pressed, so the change is announced and says
//   why (`remove-press`), and moves the focus on from a button that went: to the next file's, the
//   one before, or the picker's own button;
// - gives each picture its file's object URL, and revokes it when the picture goes.

type Picker = HTMLElement & {
  value: File[]
  announcement?: unknown
  api?: { removeFile(file: File, options?: { reason?: string; event?: Event }): boolean }
}

const PICKER = 'ui-file-input[data-glass-files]'
const REMOVE = '[data-glass-file-remove]'
const PREVIEW = 'img[data-glass-file-preview]'
const TRIGGER = '[data-glass-file-trigger]'

export const FILES_ATTRIBUTES = ['data-glass-files', 'data-glass-file-preview']

// ── keys ───────────────────────────────────────────────────────────────────────────────────────

let count = 0
const keys = new WeakMap<File, string>()
const byKey = new Map<string, WeakRef<File>>()
const forget = typeof FinalizationRegistry === 'undefined' ? null : new FinalizationRegistry<string>((key) => byKey.delete(key))

/** The key the page knows this file by: the same file has the same key for as long as it lives. */
export function fileKey(file: File): string {
  let key = keys.get(file)
  if (key) return key
  key = `file-${++count}`
  keys.set(file, key)
  byKey.set(key, new WeakRef(file))
  forget?.register(file, key)
  return key
}

function fileOf(key: string): File | undefined {
  return byKey.get(key)?.deref()
}

// ── the picker's files ─────────────────────────────────────────────────────────────────────────

function wanted(picker: Picker): File[] {
  const files: File[] = []
  for (const key of (picker.getAttribute('data-glass-files') ?? '').split(' ')) {
    const file = key ? fileOf(key) : undefined
    if (file) files.push(file)
  }
  return files
}

const same = (a: readonly File[], b: readonly File[]) => a.length === b.length && a.every((file, i) => file === b[i])

/** The picker holds the model's files, quietly. */
export function syncFiles(picker: HTMLElement) {
  const p = picker as Picker
  // (Before UI SDK upgrades it, `value` would only be a property of the element's own.)
  if (!p.isConnected || !p.matches(':defined')) return
  const files = wanted(p)
  if (same(p.value ?? [], files)) return
  const announcement = p.announcement
  p.announcement = () => null
  try {
    p.value = files
  } finally {
    p.announcement = announcement
  }
}

// ── pictures ───────────────────────────────────────────────────────────────────────────────────

const urls = new WeakMap<HTMLImageElement, { key: string; url: string }>()

/** A picture shows its file while it is on the page; its URL goes with it. */
export function syncPreview(img: HTMLImageElement) {
  const shown = urls.get(img)
  const key = img.getAttribute('data-glass-file-preview') ?? ''
  if (!img.isConnected || shown?.key !== key) {
    if (shown) URL.revokeObjectURL(shown.url)
    urls.delete(img)
  }
  if (!img.isConnected || urls.has(img)) return
  const file = fileOf(key)
  if (!file) return
  const url = URL.createObjectURL(file)
  urls.set(img, { key, url })
  img.src = url
}

// ── the watcher ────────────────────────────────────────────────────────────────────────────────

/** The pickers and pictures in `node` (which came or went). */
export function filesIn(node: Node, pickers: Set<HTMLElement>, previews: Set<HTMLImageElement>) {
  if (!(node instanceof Element)) return
  if (node.matches(PICKER)) pickers.add(node as HTMLElement)
  if (node.matches(PREVIEW)) previews.add(node as HTMLImageElement)
  for (const p of node.querySelectorAll<HTMLElement>(PICKER)) pickers.add(p)
  for (const i of node.querySelectorAll<HTMLImageElement>(PREVIEW)) previews.add(i)
}

/** A picker's keys or a picture's key changed. */
export function wakeFiles(el: Element, attribute: string | null) {
  if (attribute === 'data-glass-files' && el.matches(PICKER)) syncFiles(el as HTMLElement)
  else if (attribute === 'data-glass-file-preview' && el instanceof HTMLImageElement) syncPreview(el)
}

// ── listeners ──────────────────────────────────────────────────────────────────────────────────

/** After Lustre has rendered what an event's message changed (it renders on the next frame). */
const afterRender = (run: () => void) => requestAnimationFrame(() => requestAnimationFrame(run))

function removeButtons(picker: HTMLElement) {
  return [...picker.querySelectorAll<HTMLElement>(REMOVE)].filter((b) => b.closest(PICKER) === picker)
}

let listening = false

/** The page's own listeners, once: every picker's changes, and its remove buttons. */
export function listenFiles() {
  if (listening || typeof document === 'undefined') return
  listening = true
  // (`valuechange` does not bubble; capturing, the document hears it first.)
  document.addEventListener(
    'valuechange',
    (event) => {
      const picker = event.target instanceof HTMLElement && event.target.matches(PICKER) ? event.target : null
      if (picker) afterRender(() => syncFiles(picker))
    },
    true,
  )
  document.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>(REMOVE) : null
    const picker = button?.closest<Picker>(PICKER)
    if (!button || !picker || button.matches(':disabled')) return
    const file = fileOf(button.getAttribute('data-glass-file-remove') ?? '')
    if (!file) return
    const index = removeButtons(picker).indexOf(button)
    const focused = button.contains(document.activeElement)
    if (!picker.api?.removeFile(file, { reason: 'remove-press', event }) || !focused) return
    afterRender(() => {
      // The button is still there: the app kept the file.
      if (button.isConnected) return
      const left = removeButtons(picker)
      const next = left[index] ?? left[index - 1] ?? picker.querySelector<HTMLElement>(TRIGGER)
      next?.focus()
    })
  })
}
