// GlassSwap without React state.
//
// In the original, GlassSwap shows what it is first given as it is and, each time that changes,
// builds a new face that comes in out of a blur: letter by letter for text (`data-glass-letter`),
// as one piece for anything else (`data-glass-in`). Both are CSS animations of GLASS_CSS, played
// by a node that is new.
//
// Here the face is a keyed child of a slot (`<span data-glass-swap>`, display: contents): Lustre
// keys it by what it shows, so a change makes a new node and its animation plays. What a slot
// holds when it comes onto the page is marked `data-glass-still` (no animation), which is
// GlassSwap's first turn: nothing plays for what was there from the start.

export const SWAP = '[data-glass-swap]'

/** The CSS this needs, on top of GLASS_CSS. */
export const SWAP_CSS = `${SWAP}{display:contents}
[data-glass-still] [data-glass-letter],[data-glass-still][data-glass-in]{animation:none}`

function slotsIn(node: Node, into: Set<Element>) {
  if (!(node instanceof Element)) return
  if (node.matches(SWAP)) into.add(node)
  for (const slot of node.querySelectorAll(SWAP)) into.add(slot)
}

/** Faces of slots that have just come onto the page stand still. */
function still(slots: Iterable<Element>) {
  for (const slot of slots) {
    if (!slot.isConnected) continue
    for (const face of slot.children) if (!face.hasAttribute('data-glass-still')) face.setAttribute('data-glass-still', '')
  }
}

/** Every slot already on the page (when watching begins). */
export function scanSwaps(root: ParentNode) {
  still(root.querySelectorAll(SWAP))
}

/**
 * Slots added in this batch of mutations. Faces added to a slot that was already there are left
 * alone: they are a change, and come in. (Run it before anything that reads styles, so a still
 * face never starts its animation.)
 */
export function swapMutations(records: MutationRecord[]) {
  const fresh = new Set<Element>()
  for (const r of records) for (const n of r.addedNodes) slotsIn(n, fresh)
  still(fresh)
}
