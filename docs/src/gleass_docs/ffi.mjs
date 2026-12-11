// The browser, for the docs site: the address's hash, the theme, timers, and the
// buttons that copy a block of code.

const THEME_KEY = "gleass-docs-theme"

export function hash() {
  return globalThis.location?.hash ?? ""
}

export function listen_hash(callback) {
  globalThis.addEventListener?.("hashchange", () => callback(globalThis.location.hash))
}

export function scroll_to_top() {
  globalThis.scrollTo?.({ top: 0 })
}

export function is_dark() {
  return globalThis.document?.documentElement.classList.contains("dark") ?? false
}

/** The kit's dark looks follow a `dark` class on <html>; the choice is kept for the next visit. */
export function set_dark(dark) {
  document.documentElement.classList.toggle("dark", dark)
  try {
    localStorage.setItem(THEME_KEY, dark ? "dark" : "light")
  } catch {
    // Storage can be off (a private window): the theme then lasts for this visit.
  }
}

export function set_title(title) {
  document.title = title
}

export function after(ms, callback) {
  setTimeout(callback, ms)
}

/**
 * Every `[data-copy]` button copies the code of the block it is in (they come in generated HTML),
 * and every `[data-copy-page]` button the page's Markdown, from the address it names.
 */
export function listen_for_copies() {
  document.addEventListener("click", async (event) => {
    const target = event.target instanceof Element ? event.target : null
    const page = target?.closest("[data-copy-page]")
    if (page) return copy_page(page)
    const button = target?.closest("[data-copy]")
    const code = button?.parentElement?.querySelector("pre")
    if (!button || !code) return
    try {
      await navigator.clipboard.writeText(code.innerText)
      button.textContent = "Copied"
    } catch {
      button.textContent = "Press Ctrl+C"
      getSelection()?.selectAllChildren(code)
    }
    setTimeout(() => (button.textContent = "Copy"), 1600)
  })
}

/**
 * The page's Markdown goes to the clipboard as it arrives. The clipboard is handed the promise of
 * it at once, while the press still counts (Safari forgets a press once a fetch is awaited).
 */
async function copy_page(button) {
  // Kept from the first press: a second one, while it says "Copied", must not keep that.
  const label = (button.dataset.label ??= button.textContent)
  const url = button.getAttribute("data-copy-page")
  const text = fetch(url).then((response) => {
    if (!response.ok) throw new Error(`${response.status} ${url}`)
    return response.text()
  })
  try {
    if (globalThis.ClipboardItem) {
      const blob = text.then((markdown) => new Blob([markdown], { type: "text/plain" }))
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })])
    } else {
      await navigator.clipboard.writeText(await text)
    }
    button.textContent = "Copied"
  } catch {
    button.textContent = "Couldn't copy"
  }
  setTimeout(() => (button.textContent = label), 1600)
}
