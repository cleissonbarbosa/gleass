"""Ports GlassCarousel's numbers, its CSS, its glass on the ends and its slides' motion to
js/carousel-effect.ts without React.

Copied as they are: the look in numbers (CAROUSEL), the window's fade (fadeOf), the carousel's CSS
(UPRIGHT, UPRIGHT_CSS, CAROUSEL_CSS), the shaders and slide pictures on the ends
(BENT … createBend, adapted here to draw through a shared context) and how an icon rides with its droplet (rides). The
slides' effect (GlassCarouselSlides' useEffect: the glide, where every slide is, the tap on a
neighbour, the observers) is copied line for line into `slides(...)`: only what React did is
replaced (the refs become arguments, `tuned.current` the `tuned` function, the effect's `redraw`
ref what `slides` returns beside its cleanup). The components around them are React, which
gleass/carousel (the markup) and js/carousel.ts (the rest) do instead. Every replacement must
match the expected number of times, so an upstream change that moves things around fails here
instead of porting wrong.

Run from the repository root:  python3 -I scripts/port-glass-carousel.py
"""

import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
NAME = "glass-carousel.tsx"
SRC = ROOT / "vendor/liquid-glass" / NAME
OUT = ROOT / "js/carousel-effect.ts"

lines = SRC.read_text(encoding="utf8").split("\n")


def find(text: str, start: int = 0) -> int:
    """Index (0-based) of the first line from `start` whose stripped text starts with `text`."""
    for i in range(start, len(lines)):
        if lines[i].strip().startswith(text):
            return i
    sys.exit(f"port-glass-carousel: not found in upstream: {text!r}")


def doc(i: int) -> int:
    """Backs up from line `i` over the doc comment (or `//` lines) right above it."""
    while lines[i - 1].strip().startswith("//"):
        i -= 1
    if not lines[i - 1].strip().endswith("*/"):
        return i
    while not lines[i - 1].strip().startswith("/**"):
        i -= 1
    return i - 1


def replace(text: str, old: str, new: str, count: int) -> str:
    found = text.count(old)
    if found != count:
        sys.exit(f"port-glass-carousel: expected {count}x {old!r}, found {found}")
    return text.replace(old, new)


def dedent(block: list[str], by: int) -> str:
    return "\n".join(line[by:] if line.startswith(" " * by) else line for line in block)


# The look in numbers, from its doc comment to the end of the object.
look = "\n".join(lines[doc(find("export const CAROUSEL = {")) : find("export type GlassCarouselProps")]).rstrip()

# The window's fade and the CSS (UPRIGHT … CAROUSEL_CSS).
css = "\n".join(lines[doc(find("const fadeOf = ")) : find("/** The side room that puts a slide")]).rstrip()
css = replace(css, "\nconst fadeOf = ", "\nexport const fadeOf = ", 1) if not css.startswith("const fadeOf") else replace(css, "const fadeOf = ", "export const fadeOf = ", 1)
css = replace(css, "\nconst UPRIGHT = ", "\nexport const UPRIGHT = ", 1)
css = replace(css, "\nconst CAROUSEL_CSS = `", "\nexport const CAROUSEL_CSS = `", 1)

# The glass on the ends: from BENT to the end of createBend.
bend = "\n".join(lines[doc(find("const BENT = ")) : doc(find("export function GlassCarouselSlides("))]).rstrip()
bend = replace(bend, "\ntype Bent = ", "\nexport type Bent = ", 1)
bend = replace(bend, "\nfunction createBend(", "\nexport function createBend(", 1)
# gleass: the shared program links beside the page (KHR_parallel_shader_compile) and is asked whether
# it has linked only once it has, as the engine's is (scripts/patch-vendor.py): asked at once, the
# page waited for it, behind the glass's own shader. Until the program has linked, they show the
# slides themselves, as they do whenever they cannot draw, and the next frame asks again.
bend = replace(
    bend,
    "  gl.bindAttribLocation(program, 0, 'p')\n  gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0)\n",
    "  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)\n",
    1,
)
bend = replace(
    bend,
    "/** One end's program, and the texture the slides' pictures go to, on that end's context. */\nfunction buildBend(gl: WebGL2RenderingContext) {\n  const program = gl.createProgram()\n",
    "/** Starts linking the shared program (see `buildBend`). (gleass) */\n"
    "function linkBend(gl: WebGL2RenderingContext) {\n"
    "  // (Asked for before anything compiles.)\n"
    "  gl.getExtension('KHR_parallel_shader_compile')\n"
    "  const program = gl.createProgram()\n",
    1,
)
bend = replace(
    bend,
    "  gl.linkProgram(program)\n  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {\n",
    "  // (Its one input is bound before it links: asking where it is waits for the link.)\n"
    "  gl.bindAttribLocation(program, 0, 'p')\n"
    "  gl.linkProgram(program)\n"
    "  return program\n"
    "}\n"
    "\n"
    "/** The shared program once it has linked (`linkBend`), and the texture the slides' pictures go to: undefined while it links (asked without waiting for it), null if it did not link. (gleass) */\n"
    "function buildBend(gl: WebGL2RenderingContext, program: WebGLProgram) {\n"
    "  const parallel = gl.getExtension('KHR_parallel_shader_compile')\n"
    "  if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) return undefined\n"
    "  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {\n",
    1,
)
# Share the program and the staging canvas. The two visible canvases on every carousel
# only hold 2D copies, as the glass engine's views do.
bend = replace(
    bend,
    """/** Lets the browser hand back a context it took. (One function: adding it to a canvas again adds nothing.) */
const handBack = (e: Event) => e.preventDefault()
""",
    """// gleass: all carousel ends share one drawing buffer and one copy of the shader.
function makeBendRenderer() {
  const surface = document.createElement('canvas')
  const gl = surface.getContext('webgl2', { premultipliedAlpha: true, antialias: false, depth: false, stencil: false })
  if (!gl) return null
  let program: WebGLProgram | null
  let made: ReturnType<typeof buildBend>
  const link = () => {
    program = linkBend(gl)
    made = program ? undefined : null
  }
  surface.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    program = made = null
  })
  surface.addEventListener('webglcontextrestored', link)
  link()
  return {
    surface, gl,
    sheet: null as HTMLCanvasElement | null, version: -1,
    ready() {
      if (gl.isContextLost()) return null
      if (made === undefined && program) made = buildBend(gl, program)
      return made
    },
  }
}

let bendRenderer: ReturnType<typeof makeBendRenderer> | undefined
""",
    1,
)
start = find("const sides: { canvas: HTMLCanvasElement; gl: WebGL2RenderingContext;")
end = find("let ratio = 1", start)
bend = replace(
    bend,
    "\n".join(lines[start:end]),
    """  if (bendRenderer === undefined) bendRenderer = makeBendRenderer()
  const renderer = bendRenderer
  if (!renderer) return null
  const { surface, gl } = renderer
  const sides = canvases.map((canvas) => ({ canvas, ctx: canvas.getContext('2d') }))
  if (sides.some((side) => !side.ctx)) return null
""",
    1,
)
start = find("const gone = () => {", end)
end = find("if (!items.length || items.length > BENT)", start)
bend = replace(
    bend,
    "\n".join(lines[start:end]),
    """  const gone = () => show(false)
  surface.addEventListener('webglcontextlost', gone)
  surface.addEventListener('webglcontextrestored', late)

  let linking = 0
  const paint = (items: HTMLElement[], slides: Bent[]) => {
    if (dead) return false
    const made = renderer.ready()
    if (made === undefined && !linking) linking = requestAnimationFrame(() => {
      linking = 0
      if (!dead) again()
    })
    if (!made) return false""",
    1,
)
bend = replace(
    bend,
    "      const { canvas, gl, made } = side\n      if (!made) return\n",
    "      const { canvas, ctx } = side\n      if (!ctx) return\n",
    1,
)
bend = replace(
    bend,
    "      gl.viewport(0, 0, w, h)\n",
    "      if (surface.width < w) surface.width = w\n"
    "      if (surface.height < h) surface.height = h\n"
    "      gl.viewport(0, 0, w, h)\n",
    1,
)
bend = replace(
    bend,
    "      if (side.version !== version) {\n        side.version = version\n",
    "      if (renderer.sheet !== sheet || renderer.version !== version) {\n"
    "        renderer.sheet = sheet\n"
    "        renderer.version = version\n",
    1,
)
bend = replace(
    bend,
    "      gl.drawArrays(gl.TRIANGLES, 0, 3)\n",
    "      gl.drawArrays(gl.TRIANGLES, 0, 3)\n"
    "      // The viewport starts at the bottom of the shared canvas, 2D copies start at the top.\n"
    "      ctx.clearRect(0, 0, w, h)\n"
    "      ctx.drawImage(surface, 0, surface.height - h, w, h, 0, 0, w, h)\n",
    1,
)
bend = replace(
    bend,
    """      for (const { canvas } of sides) {
        canvas.removeEventListener('webglcontextlost', gone)
        canvas.removeEventListener('webglcontextrestored', back)
      }
      free()
""",
    """      cancelAnimationFrame(linking)
      surface.removeEventListener('webglcontextlost', gone)
      surface.removeEventListener('webglcontextrestored', late)
      if (renderer.sheet === sheet) renderer.sheet = null
""",
    1,
)

# How an icon rides with its droplet.
ride = "\n".join(lines[doc(find("const rides = ")) : find("// Play and pause are Hugeicons'")]).rstrip()
ride = replace(ride, "const rides = (): CSSProperties => {", "export const rides = (): Record<string, string> => {", 1)

# The slides' effect: after the lines that read the refs, to the end of its cleanup.
start = find("const viewport = viewportRef.current")
end = find("}, [controller, bent, vertical])", start)
body = dedent(lines[start + 2 : end], 2)
body = replace(body, "  if (!viewport || !content || !root) return\n", "  if (!root) return null\n", 1)
body = replace(
    body,
    "const glass = bent && frameRef.current && startRef.current && endRef.current ? createBend(frameRef.current, viewport, [startRef.current, endRef.current], () => tuned.current, () => touch(), vertical) : null",
    "const glass = bent && start && end ? createBend(holder, viewport, [start, end], tuned, () => touch(), vertical) : null",
    1,
)
body = replace(body, "  redraw.current = () => {\n", "  const redraw = () => {\n", 1)
body = replace(body, "    redraw.current = null\n", "", 1)
body = replace(body, "  return () => {\n    live = false\n", "  const stop = () => {\n    live = false\n", 1)
body = body.rstrip() + "\n  return { redraw, stop }"

for leftover in ("useRef", "useState", "useEffect", "useLayoutEffect", "useContext", ".current", "className", "React"):
    for name, part in (("look", look), ("css", css), ("bend", bend), ("rides", ride), ("slides", body)):
        if leftover in part and not (leftover == "React" and name == "look"):
            sys.exit(f"port-glass-carousel: React left in {name}: {leftover!r}")

out = "\n".join(
    [
        f"// GENERATED by scripts/port-glass-carousel.py from vendor/liquid-glass/{NAME}: do not edit.",
        "// GlassCarousel's numbers, CSS, glass on the ends and the slides' motion (GlassCarouselSlides' effect).",
        "// MIT — https://github.com/bilalgursen/liquid-glass",
        "",
        "import { drawDom } from '../vendor/liquid-glass/dom-snapshot'",
        "",
        "/** The carousel's own controller (the `api` of `ui-carousel`): the page it is on, and a page to go to. */",
        "export type CarouselController = { getPage(): number; setPage(page: number): unknown }",
        "",
        look,
        "",
        css,
        "",
        bend,
        "",
        ride,
        "",
        "/**",
        " * The window onto the slides, and the row inside it (GlassCarouselSlides' effect): reads where the",
        " * slides are while they move and writes each one's size and dimness from that, shows a slide the",
        " * row is sent to arriving on CAROUSEL.glide, brings a tapped neighbour to the middle, and draws the",
        " * glass on the ends (`bent`, on the `start` and `end` canvases, placed against `holder`, the window's frame). Returns what draws again and what",
        " * stops it all, or null when the window is in no carousel.",
        " */",
        "export function slides(viewport: HTMLElement, content: HTMLElement, holder: HTMLElement, start: HTMLCanvasElement | null, end: HTMLCanvasElement | null, controller: CarouselController, vertical: boolean, bent: boolean, tuned: () => typeof CAROUSEL.bend): { redraw: () => void; stop: () => void } | null {",
        body,
        "}",
        "",
    ]
)
OUT.write_text(out, encoding="utf8")
print(f"port-glass-carousel: wrote {OUT.relative_to(ROOT)} ({len(out.splitlines())} lines)")
