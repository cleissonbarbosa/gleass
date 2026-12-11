// GlassReveal without React: an icon that opens into its word, and back.
//
// Lustre renders the parts and says whether the word is shown (`data-glass-shown`); this module
// does what GlassReveal's layout effect and its `style` props did: it measures the word (and the
// icon), keeps measuring it while it resizes, and writes the widths and opacities that the
// transitions run on. The styles named below belong to it: don't set them from Lustre.
//
//   keep (the icon stays, the word comes in beside it):
//     [data-glass-reveal=keep]            > [data-glass-reveal-clip] (style: width/max-width, opacity)
//                                            > [data-glass-reveal-word]
//   swap (the word takes the icon's place, the two fading through each other):
//     [data-glass-reveal=swap] (style: width) > [data-glass-reveal-face] (style: opacity, width)
//                                                  > [data-glass-reveal-word]
//                                              > [data-glass-reveal-mark] (style: opacity)
//
// `--glass-open: 1` on anything around a `keep` reveal keeps its word shown whatever it is told.

export const REVEAL = '[data-glass-reveal]'
export const REVEAL_ATTRIBUTES = ['data-glass-reveal', 'data-glass-shown']

type Wide = { word: number; icon: number }
type Watched = { keep: boolean; ro: ResizeObserver; wide?: Wide }

const watched = new Map<HTMLElement, Watched>()

const part = (root: Element, name: string) => root.querySelector<HTMLElement>(`:scope > [data-glass-reveal-${name}]`)
const word = (root: Element, keep: boolean) => part(root, keep ? 'clip' : 'face')?.querySelector<HTMLElement>(':scope > [data-glass-reveal-word]') ?? null

/** GlassReveal's `style` props, for what it has measured and whether it is shown. */
function write(root: HTMLElement, w: Watched) {
  const shown = root.getAttribute('data-glass-shown') === 'true'
  const wide = w.wide
  if (w.keep) {
    const clip = part(root, 'clip')
    if (!clip) return
    // How open it is: 1 when shown, or when the page says so (`--glass-open`).
    const open = `max(var(--glass-open, 0), ${shown ? 1 : 0})`
    // (Until the word is measured it is as wide as it is, or not there: right from the first paint.)
    if (wide) {
      clip.style.maxWidth = ''
      clip.style.width = `calc(${wide.word}px * ${open})`
    } else {
      clip.style.width = ''
      clip.style.maxWidth = `calc(999px * ${open})`
    }
    clip.style.opacity = open
    return
  }
  root.style.width = wide ? `${shown ? wide.word : wide.icon}px` : ''
  const face = part(root, 'face')
  const mark = part(root, 'mark')
  if (face) {
    face.style.opacity = shown ? '1' : '0'
    // (Until it is measured, a word that is not shown takes no room: the button is its icon's size from the first paint.)
    face.style.width = wide || shown ? '' : '0px'
  }
  if (mark) mark.style.opacity = shown ? '0' : '1'
}

function measure(root: HTMLElement, w: Watched) {
  const a = word(root, w.keep)
  const b = w.keep ? null : part(root, 'mark')
  if (!a) return
  // (The style's width, not the box on screen: a pressed button is scaled.)
  const wordWidth = parseFloat(getComputedStyle(a).width)
  const icon = b ? parseFloat(getComputedStyle(b).width) : 0
  if (wordWidth > 0 && (icon > 0 || !b) && !(w.wide && w.wide.word === wordWidth && w.wide.icon === icon)) {
    w.wide = { word: wordWidth, icon }
    write(root, w)
  }
}

function attach(root: HTMLElement) {
  const keep = root.getAttribute('data-glass-reveal') === 'keep'
  const w: Watched = { keep, ro: new ResizeObserver(() => measure(root, w)) }
  watched.set(root, w)
  write(root, w)
  measure(root, w)
  const a = word(root, keep)
  const b = keep ? null : part(root, 'mark')
  if (a) w.ro.observe(a)
  if (b) w.ro.observe(b)
}

function detach(root: HTMLElement) {
  const w = watched.get(root)
  if (!w) return
  watched.delete(root)
  w.ro.disconnect()
}

/** Brings one reveal up to date with where it is and what it says. */
export function syncReveal(root: HTMLElement) {
  const w = watched.get(root)
  if (!root.isConnected || !root.matches(REVEAL)) return detach(root)
  if (!w) return attach(root)
  // (GlassReveal measured again when `keep` changed: its parts are others.)
  if (w.keep !== (root.getAttribute('data-glass-reveal') === 'keep')) {
    detach(root)
    return attach(root)
  }
  write(root, w)
}

export function revealsIn(node: Node, into: Set<HTMLElement>) {
  if (!(node instanceof HTMLElement)) return
  if (node.matches(REVEAL)) into.add(node)
  for (const r of node.querySelectorAll<HTMLElement>(REVEAL)) into.add(r)
}
