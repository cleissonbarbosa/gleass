/** The work of the part, as its attribute says it, frame by frame, until it has run its course. */
export function workOf(part: Element): Promise<void> {
  return new Promise((resolve, reject) => {
    let started = false
    let frames = 0
    const look = () => {
      if (!part.isConnected) return resolve()
      const work = part.getAttribute('data-glass-work')
      if (work === 'running') started = true
      else if (started || ++frames > 2) {
        if (work === 'failed') reject(new Error('The work of this action failed.'))
        else resolve()
        return
      }
      requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  })
}
