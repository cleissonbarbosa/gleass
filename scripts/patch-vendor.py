"""Patches, in place, what gleass changes in the engine it copies from upstream (vendor/liquid-glass).

The vendored files are upstream's as they are, but for these patches, each marked `gleass:` where it
is made. They take away waits the page had for the GPU, measured on the gallery as it loads:

- engine.ts: the glass's program links beside the page (KHR_parallel_shader_compile) and is asked
  whether it has linked only once it has. Asked at once, the page waited for it: its shader takes
  a second and more to build with nothing cached. Nothing is drawn until then.
- engine.ts: whether a new picture of a rim's surroundings shows anything new is asked of the GPU
  (a query, answered a frame or so later) instead of reading the picture back: that waited for
  everything the GPU still had to do, up to 600 ms on the page's first frames.
- dom-snapshot.ts, engine.ts: a picture of the page trusts the glass's own canvases (they only show
  what WebGL drew) instead of reading each one back to see whether it is tainted.
- controls/glass/runtime.ts: the controls' program links as the glass's does. CSS stays
  in use until a view has drawn and comes back on context loss.

Every replacement must match the number of times it expects, so an upstream change that moves
things around fails here instead of patching wrong. A patch already made is found and left as it
is: the script can be run again.

Run from the repository root, after copying upstream in:  python3 -I scripts/patch-vendor.py
"""

import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
VENDOR = ROOT / "vendor/liquid-glass"

ENGINE = "engine.ts"
SNAPSHOT = "dom-snapshot.ts"
RUNTIME = "controls/glass/runtime.ts"

# (file, old, new, count): `old` is replaced by `new`, and must be found `count` times.
PATCHES: list[tuple[str, str, str, int]] = []


def patch(name: str, old: str, new: str, count: int = 1) -> None:
    # A patch is known to be made by its `new` being there: one that only takes text away would
    # be found in what it has yet to patch. (Such a patch takes some of what follows with it.)
    if new in old:
        sys.exit(f"patch-vendor: {name}: a patch must not be found in what it replaces: {new!r}")
    PATCHES.append((name, old, new, count))


# --- dom-snapshot.ts: canvases known to be clean ------------------------------------------------

patch(
    SNAPSHOT,
    "\nconst verdicts = new WeakMap<Drawable, { key: string; ok: boolean }>()\n",
    """
/**
 * gleass: canvases known to be clean without trying them: the glass's own, which only ever show
 * what WebGL drew (WebGL takes nothing that would taint it). Trying one reads it back on the CPU,
 * which waits for everything the GPU still has to do: up to 30 ms each, as a page comes in.
 */
export const KNOWN_CLEAN = new WeakSet<HTMLCanvasElement>()
const verdicts = new WeakMap<Drawable, { key: string; ok: boolean }>()
""",
)
patch(
    SNAPSHOT,
    "function isClean(source: Drawable, key = '') {\n  const known = verdicts.get(source)\n",
    "function isClean(source: Drawable, key = '') {\n"
    "  if (source instanceof HTMLCanvasElement && KNOWN_CLEAN.has(source)) return true\n"
    "  const known = verdicts.get(source)\n",
)

# --- engine.ts: its own canvases are known to be clean ------------------------------------------

patch(
    ENGINE,
    "\nexport type Rgb = [number, number, number]\n",
    "\n// gleass: see KNOWN_CLEAN.\nimport { KNOWN_CLEAN } from './dom-snapshot'\n\nexport type Rgb = [number, number, number]\n",
)
patch(
    ENGINE,
    "    add: (v) => {\n      views.add(v)\n",
    "    add: (v) => {\n"
    "      views.add(v)\n"
    "      // gleass: its canvas only ever shows what WebGL drew (see KNOWN_CLEAN).\n"
    "      KNOWN_CLEAN.add(v.canvas)\n",
)

# --- engine.ts: the program links beside the page -----------------------------------------------

patch(
    ENGINE,
    """  const vs = compile(gl.VERTEX_SHADER, VERTEX)
  const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT)
  const program = gl.createProgram()
  if (!vs || !fs || !program) return null
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)
  // A shader's own status is asked for only when linking fails: every such question waits for
  // the GPU, and a program that linked has answered it.
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    for (const s of [vs, fs]) if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn('[liquid-glass] shader failed to compile', gl.getShaderInfoLog(s))
    return null
  }
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const attr = gl.getAttribLocation(program, 'a')
  gl.enableVertexAttribArray(attr)
""",
    """  // gleass: the program links beside the page (KHR_parallel_shader_compile, asked for before
  // anything compiles), and whether it has linked is asked only once it has: see `ready`. Asked at
  // once, the page waited for it. Its one input is bound before it links, as the mixer's is:
  // asking where it is waits for the link too.
  const parallel = gl.getExtension('KHR_parallel_shader_compile')
  const vs = compile(gl.VERTEX_SHADER, VERTEX)
  const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT)
  const program = gl.createProgram()
  if (!vs || !fs || !program) return null
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  const attr = 0
  gl.bindAttribLocation(program, attr, 'a')
  gl.linkProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(attr)
""",
)
patch(
    ENGINE,
    """  gl.uniform1i(gl.getUniformLocation(program, 'uBack'), 0)
  gl.uniform1i(gl.getUniformLocation(program, 'uFront'), 1)
  gl.uniform1i(gl.getUniformLocation(program, 'uAround'), 2)
""",
    "  // gleass: the samplers' units are set once the program has linked (see `ready`).\n",
)
patch(
    ENGINE,
    """  gl.uniform1i(gl.getUniformLocation(program, 'uFrostPic'), 3)
  const frostPassAt = gl.getUniformLocation(program, 'uFrostPass')
""",
    """  // gleass: (the frost's sampler, and where uFrostPass is: see `ready`.)
  let frostPassAt: WebGLUniformLocation | null = null
  /**
   * gleass: whether the program has linked, asked without waiting for it: with
   * KHR_parallel_shader_compile the GPU says so once it knows, and it is asked nothing else until
   * then. Once it has, it is set up as it was right after linking, and every glass is drawn. One
   * that did not link loses the context: the glass goes back to its CSS look, as when a context
   * is lost (there is no engine to give back by then).
   */
  let linked: boolean | null = false
  const ready = () => {
    if (linked !== false) return linked === true
    if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) return false
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      linked = null
      for (const s of [vs, fs]) if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn('[liquid-glass] shader failed to compile', gl.getShaderInfoLog(s))
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      return false
    }
    linked = true
    gl.useProgram(program)
    gl.uniform1i(gl.getUniformLocation(program, 'uBack'), 0)
    gl.uniform1i(gl.getUniformLocation(program, 'uFront'), 1)
    gl.uniform1i(gl.getUniformLocation(program, 'uAround'), 2)
    gl.uniform1i(gl.getUniformLocation(program, 'uFrostPic'), 3)
    frostPassAt = gl.getUniformLocation(program, 'uFrostPass')
    for (const v of views) v.dirty = true
    return true
  }
""",
)
patch(
    ENGINE,
    """  const frame = (now: number) => {
    raf = 0
    if (dead) return
    const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60
    last = now
""",
    """  const frame = (now: number) => {
    raf = 0
    if (dead) return
    const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60
    last = now
    // gleass: until the program has linked (see `ready`), no glass is measured or drawn: motion
    // from outside goes on, and the next frame asks again.
    if (!ready()) {
      stepDrivers(dt)
      wake()
      return
    }
""",
)

# --- engine.ts: pictures are told apart on the GPU ---------------------------------------------------

patch(
    ENGINE,
    """   * within `GLANCE_APART` levels of 255, show the same on the rim: the new one starts no fade.
   * The canvas only grows, and is read on the CPU (it is never drawn on the GPU).
   */
  const GLANCE = 0.25
  const GLANCE_APART = 2
  const glance = document.createElement('canvas')
  const glanceCtx = glance.getContext('2d', { willReadFrequently: true })
  const glanceOf = (from: HTMLCanvasElement) => {
    if (!glanceCtx) return null
    const w = Math.max(1, Math.round(from.width * GLANCE))
    const h = Math.max(1, Math.round(from.height * GLANCE))
    if (glance.width < w || glance.height < h) {
      glance.width = Math.max(glance.width, w)
      glance.height = Math.max(glance.height, h)
    }
    glanceCtx.globalCompositeOperation = 'copy'
    glanceCtx.imageSmoothingQuality = 'high'
    // ('copy' clears the whole canvas first: what is read is this picture alone.)
    glanceCtx.drawImage(from, 0, 0, from.width, from.height, 0, 0, w, h)
    return glanceCtx.getImageData(0, 0, w, h).data
  }
""",
    """   * within `GLANCE_APART` levels of 255, show the same on the rim: the new one starts no fade.
   * gleass: the two pictures are told apart on the GPU, at their mip level GLANCE_LEVEL (a quarter
   * of them each way): each texel that differs by more than GLANCE_APART is drawn, and a query says
   * a frame or so later whether any was (`glanceBack`). Nothing is read back: reading the new
   * picture on the CPU waited for everything the GPU still had to do (the page's glass canvases
   * are drawn into it), up to 600 ms on the page's first frames and some ms for every picture
   * after, and so did reading a glance taken on the GPU. So a new picture of the same place starts
   * its fade at once, and the query ends that fade if it shows nothing new: for a frame or so, the
   * rim shows two pictures mixed that look the same.
   */
  const GLANCE_LEVEL = 2
  const GLANCE_APART = 2
  /** gleass: what tells two pictures apart (see above). Linked beside the page, with the glass's program; null = it could not be made, and every fade runs its time. */
  const APART = `#version 300 es
precision highp float;
uniform sampler2D uWas, uNext;
uniform int uLevel;
uniform float uApart;
out vec4 o;
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  vec4 d = abs(texelFetch(uWas, at, uLevel) - texelFetch(uNext, at, uLevel));
  if (max(max(d.r, d.g), max(d.b, d.a)) <= uApart) discard;
  o = vec4(1.0);
}
`
  const apartShader = compile(gl.FRAGMENT_SHADER, APART)
  const apartProgram = gl.createProgram()
  if (apartShader && apartProgram) {
    gl.attachShader(apartProgram, vs)
    gl.attachShader(apartProgram, apartShader)
    gl.bindAttribLocation(apartProgram, attr, 'a')
    gl.linkProgram(apartProgram)
  }
  let apart: { program: WebGLProgram; level: WebGLUniformLocation | null; fbo: WebGLFramebuffer; rb: WebGLRenderbuffer; w: number; h: number } | null | undefined
  /** gleass: the program that tells pictures apart, once it has linked (null until then, asked again at the next picture). */
  const apartOf = () => {
    if (apart !== undefined) return apart
    if (!apartShader || !apartProgram) return (apart = null)
    if (parallel && !gl.getProgramParameter(apartProgram, parallel.COMPLETION_STATUS_KHR)) return null
    const fbo = gl.createFramebuffer()
    const rb = gl.createRenderbuffer()
    if (!gl.getProgramParameter(apartProgram, gl.LINK_STATUS) || !fbo || !rb) return (apart = null)
    gl.useProgram(apartProgram)
    gl.uniform1i(gl.getUniformLocation(apartProgram, 'uWas'), 4)
    gl.uniform1i(gl.getUniformLocation(apartProgram, 'uNext'), 5)
    gl.uniform1f(gl.getUniformLocation(apartProgram, 'uApart'), (GLANCE_APART + 0.5) / 255)
    const level = gl.getUniformLocation(apartProgram, 'uLevel')
    gl.useProgram(program)
    return (apart = { program: apartProgram, level, fbo, rb, w: 0, h: 0 })
  }
  /** gleass: the query asked at a picture that began a fade, and that fade's `since`. */
  // (Weak: what a view that goes leaves of one is let go with it.)
  const glancing = new WeakMap<Mirrored, { query: WebGLQuery; since: number }>()
  /** gleass: takes the answer to the query asked at the last picture, if it has come: a fade from a picture alike to it ends at once. */
  const glanceBack = (a: Mirrored) => {
    const g = glancing.get(a)
    if (!g || !gl.getQueryParameter(g.query, gl.QUERY_RESULT_AVAILABLE)) return
    glancing.delete(a)
    const apart = gl.getQueryParameter(g.query, gl.QUERY_RESULT)
    gl.deleteQuery(g.query)
    if (!apart && a.since === g.since) settle(a)
  }
  /**
   * gleass: asks whether the picture a fade has just begun from (`was`) and the one it goes to
   * (`next`) differ at a glance. Draws through its own framebuffer, and leaves the glass's
   * program, the screen and its viewport (devW × devH) as they were.
   */
  const glanceLater = (a: Mirrored, devW: number, devH: number) => {
    const asked = glancing.get(a)
    if (asked) {
      gl.deleteQuery(asked.query)
      glancing.delete(a)
    }
    const m = apartOf()
    if (!m || !a.was.tex || !a.next.tex) return
    const level = Math.min(GLANCE_LEVEL, Math.floor(Math.log2(Math.max(a.w, a.h))))
    const w = Math.max(1, a.w >> level)
    const h = Math.max(1, a.h >> level)
    gl.bindFramebuffer(gl.FRAMEBUFFER, m.fbo)
    if (m.w < w || m.h < h) {
      m.w = Math.max(m.w, w)
      m.h = Math.max(m.h, h)
      gl.bindRenderbuffer(gl.RENDERBUFFER, m.rb)
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, m.w, m.h)
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, m.rb)
    }
    const query = gl.createQuery()
    if (query) {
      gl.activeTexture(gl.TEXTURE4)
      gl.bindTexture(gl.TEXTURE_2D, a.was.tex)
      gl.activeTexture(gl.TEXTURE5)
      gl.bindTexture(gl.TEXTURE_2D, a.next.tex)
      gl.viewport(0, 0, w, h)
      gl.useProgram(m.program)
      gl.uniform1i(m.level, level)
      gl.beginQuery(gl.ANY_SAMPLES_PASSED, query)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.endQuery(gl.ANY_SAMPLES_PASSED)
      gl.useProgram(program)
      gl.viewport(0, 0, devW, devH)
      glancing.set(a, { query, since: a.since })
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }
""",
)
patch(
    ENGINE,
    "      seen = a\n      const taken = a\n",
    "      seen = a\n"
    "      const taken = a\n"
    "      // gleass: whether its last picture showed anything new, if that has come (see GLANCE_LEVEL).\n"
    "      glanceBack(a)\n",
)
patch(
    ENGINE,
    """        const glanced = over > 0 ? glanceOf(around.canvas) : null
        if (same && glanced && a.glance && unlike(glanced, a.glance) && mixerOf()) {
          begun = true
          a.since = now
          a.over = over
          a.even = !!f.live
          a.dx = ((m.left - a.left) * AROUND_SCALE) / aw
          a.dy = (-(m.top - a.top) * AROUND_SCALE) / ah
        } else if (!same) a.since = 0
        a.glance = glanced
""",
    """        // gleass: the fade begins before the glance has come, and ends when it comes if the
        // picture shows nothing new (see GLANCE_LEVEL).
        if (same && over > 0 && mixerOf()) {
          begun = true
          a.since = now
          a.over = over
          a.even = !!f.live
          a.dx = ((m.left - a.left) * AROUND_SCALE) / aw
          a.dy = (-(m.top - a.top) * AROUND_SCALE) / ah
        } else if (!same) a.since = 0
""",
)
patch(
    ENGINE,
    """    } else if (picture) {
      gl.activeTexture(picture.since ? gl.TEXTURE5 : gl.TEXTURE2)
      upload(picture.since ? picture.next : picture.pic, around.canvas, true)
    }
""",
    """    } else if (picture) {
      gl.activeTexture(picture.since ? gl.TEXTURE5 : gl.TEXTURE2)
      upload(picture.since ? picture.next : picture.pic, around.canvas, true)
    }
    // gleass: is the picture a fade has just begun to anything new (see GLANCE_LEVEL)?
    if (picture && begun) glanceLater(picture, devW, devH)
""",
)

# --- controls/glass/runtime.ts: the CSS fallback lasts until the first real frame ----------------

patch(
    RUNTIME,
    "    v.ctx.drawImage(glCanvas, 0, 0, v.devW, v.devH, 0, 0, v.devW, v.devH)\n",
    "    v.ctx.drawImage(glCanvas, 0, 0, v.devW, v.devH, 0, 0, v.devW, v.devH)\n"
    "    // gleass: only the first frame replaces the CSS fallback.\n"
    "    v.canvas.toggleAttribute('data-glass-painted', true)\n",
)
patch(
    RUNTIME,
    "    alive = false\n  })",
    "    alive = false\n"
    "    // gleass: while the context is lost the old frame no longer follows the control.\n"
    "    for (const v of views) v.canvas.removeAttribute('data-glass-painted')\n  })",
)
patch(
    RUNTIME,
    "          views.delete(view)\n",
    "          views.delete(view)\n"
    "          // gleass: the same canvas may be attached elsewhere later.\n"
    "          canvas.removeAttribute('data-glass-painted')\n",
)

# --- controls/glass/runtime.ts: the program links beside the page --------------------------------

patch(
    RUNTIME,
    "  function setUp() {\n    const compile = ",
    "  async function setUp() {\n"
    "    // gleass: asked for before anything compiles (see the link below).\n"
    "    const parallel = gl.getExtension('KHR_parallel_shader_compile')\n"
    "    const compile = ",
)
patch(
    RUNTIME,
    """    gl.linkProgram(program)
    // A shader's own status is asked for only when linking fails (as in engine.ts).
""",
    """    gl.linkProgram(program)
    // gleass: the program links beside the page (KHR_parallel_shader_compile), and whether it has
    // linked is asked only once it has, as in engine.ts. (A lost context says it has.)
    if (parallel) while (!gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) await new Promise((done) => requestAnimationFrame(done))
    // A shader's own status is asked for only when linking fails (as in engine.ts).
""",
)
patch(RUNTIME, "\n  alive = setUp()\n", "\n  alive = await setUp()\n")
patch(
    RUNTIME,
    "    alive = setUp()\n    wake()\n",
    "    // gleass: (setUp waits for the program to link.)\n"
    "    void setUp().then((ok) => {\n"
    "      alive = ok\n"
    "      wake()\n"
    "    })\n",
)


def main() -> None:
    texts: dict[str, str] = {}
    made = kept = 0
    for name, old, new, count in PATCHES:
        text = texts.get(name)
        if text is None:
            text = texts[name] = (VENDOR / name).read_text(encoding="utf8")
        if text.count(new) == count:
            kept += 1
            continue
        found = text.count(old)
        if found != count:
            sys.exit(f"patch-vendor: {name}: expected {count}x {old!r}, found {found}")
        texts[name] = text.replace(old, new)
        made += 1
    for name, text in texts.items():
        (VENDOR / name).write_text(text, encoding="utf8")
    print(f"patch-vendor: {made} patches made, {kept} already there ({len(texts)} files)")


main()
