// What GlassDialogClose's `action` did with a Promise in React: a Close part whose work keeps the
// dialog open until it is done. gleass/dialog renders the part with UI SDK's `action` attribute,
// which makes a press fire a cancelable `action` event with `detail.waitUntil`, and with
// `data-glass-work` from the app's model: `idle`, `running` or `failed`. The press itself reaches
// the app as a message; this module hands UI SDK a promise for the work:
//   - the app sets `running`, then `idle` when it is done: the promise resolves and the dialog
//     closes (reason "action");
//   - the app sets `failed`: it rejects, and the dialog stays open, its part out of the pending
//     state (UI SDK keeps the reason in the part's `error` state);
//   - the app starts no work (it stays `idle` for two frames after the press): it resolves at
//     once, as a part without work closes.
// While the promise is out, UI SDK marks the part `data-pending`, `aria-busy` and
// `aria-disabled`, refuses every dismissal but the app's own `open`, and has screen readers hear
// the dialog's `pendingAnnouncement` after a second.

const PART = ':is(ui-dialog-close, ui-alert-dialog-close)[data-glass-work]'

type ActionDetail = { waitUntil?: (promise: Promise<unknown>) => void }

/** Wait for a Close part or search result to finish the work reflected by its model. */
export function workOf(part: Element, read = () => part.getAttribute('data-glass-work')): Promise<void> {
  return new Promise((resolve, reject) => {
    let started = false
    let frames = 0
    const look = () => {
      if (!part.isConnected) return resolve()
      const work = read()
      if (work === 'running') started = true
      else if (started || ++frames > 2) {
        if (work === 'failed') reject(new Error('The work of this Close part failed.'))
        else resolve()
        return
      }
      requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  })
}

let listening = false

/** Listens once, on the whole page, for the presses of Close parts with work. */
export function listenDialogs() {
  if (listening || typeof document === 'undefined') return
  listening = true
  // `action` does not bubble: it is caught on its way down.
  document.addEventListener(
    'action',
    (event) => {
      const part = event.target instanceof Element ? event.target.closest(PART) : null
      const detail = (event as CustomEvent<ActionDetail>).detail
      if (!part || event.target !== part || typeof detail?.waitUntil !== 'function') return
      const work = workOf(part)
      // (UI SDK reads the rejection: its reason is the part's `error` state until the next press.)
      work.catch(() => {})
      detail.waitUntil(work)
    },
    true,
  )
}
