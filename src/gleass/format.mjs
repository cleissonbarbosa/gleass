/** Letters without case or accents (ç = c, İ = i), as GlassSearch compares them. */
export function fold(text) {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ı/g, "i")
    .toLowerCase()
}

// ── numbers (gleass/counter) ────────────────────────────────────────────────

/** One Intl.NumberFormat per locale and options: a slider being dragged writes its value often. */
const numberFormats = new Map()

/**
 * `value` as Intl.NumberFormat writes it, for `locale` ("" for the browser's) and `options` (a
 * JSON object). A locale or options it refuses are left out, one after the other.
 */
export function format_number(value, locale, options) {
  const key = `${locale}\u0000${options}`
  let format = numberFormats.get(key)
  if (!format) {
    const tries = [
      () => new Intl.NumberFormat(locale || undefined, JSON.parse(options)),
      () => new Intl.NumberFormat(locale || undefined),
      () => new Intl.NumberFormat(),
    ]
    for (const make of tries) {
      try {
        format = make()
        break
      } catch {
        // Refused: the next one.
      }
    }
    numberFormats.set(key, format)
  }
  return format.format(value)
}
