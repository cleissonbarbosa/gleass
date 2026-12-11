var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// vendor/liquid-glass/engine.ts
function stepSpring2(s, target, { omega, zeta }, dt) {
  const d = s.x - target;
  if (zeta > 0.9995) {
    const b = s.v + omega * d;
    const e = Math.exp(-omega * dt);
    s.x = target + (d + b * dt) * e;
    s.v = (s.v - omega * b * dt) * e;
  } else {
    const wd = omega * Math.sqrt(1 - zeta * zeta);
    const b = (s.v + zeta * omega * d) / wd;
    const e = Math.exp(-zeta * omega * dt);
    const cos = Math.cos(wd * dt);
    const sin = Math.sin(wd * dt);
    const x = (d * cos + b * sin) * e;
    s.x = target + x;
    s.v = e * wd * (b * cos - d * sin) - zeta * omega * x;
  }
  const scale = Math.max(1, Math.abs(target));
  const settled = Math.abs(s.x - target) < 5e-4 * scale && Math.abs(s.v) < 5e-3 * scale;
  if (settled) {
    s.x = target;
    s.v = 0;
  }
  return !settled;
}
function cohesionSoftness(height) {
  if (!COHESION.on) return 0;
  return Math.min(Math.max(COHESION.reach * height, COHESION.reachMin), Math.max(COHESION.reachMin, COHESION.reachMax));
}
function setGlassTempo(tempo) {
  tempoNow = tempo;
  if (typeof document !== "undefined") {
    if (tempo === "quick") document.documentElement.dataset.glassTempo = "quick";
    else delete document.documentElement.dataset.glassTempo;
  }
  tempoListeners.forEach((l) => l());
}
function rubberBand(offset, limit, resistance = 0.55) {
  if (!(limit > 0)) return 0;
  return Math.sign(offset) * limit * (1 - 1 / (Math.abs(offset) * resistance / limit + 1));
}
function surfaceColorOf(el) {
  for (let a = el; a; a = a.parentElement) {
    const c = getComputedStyle(a).backgroundColor;
    if (isVisibleColor(c)) return c;
  }
  return getComputedStyle(document.documentElement).colorScheme.includes("dark") ? "black" : "white";
}
function createEngine() {
  const glCanvas = document.createElement("canvas");
  const gl = glCanvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const compile = (type, src) => {
    const s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const vs = compile(gl.VERTEX_SHADER, VERTEX);
  const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vs || !fs || !program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    for (const s of [vs, fs]) if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn("[liquid-glass] shader failed to compile", gl.getShaderInfoLog(s));
    return null;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const attr = gl.getAttribLocation(program, "a");
  gl.enableVertexAttribArray(attr);
  gl.vertexAttribPointer(attr, 2, gl.FLOAT, false, 0, 0);
  const layer = () => {
    const canvas = document.createElement("canvas");
    return { canvas, ctx: canvas.getContext("2d") };
  };
  const filters = (mipmapped) => {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmapped ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  };
  const texture = (mipmapped) => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    filters(mipmapped);
    if (mipmapped) gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  };
  const strip = layer();
  const room = (to, w, h, mipmapped) => {
    if (to.tex && to.w === w && to.h === h) {
      gl.bindTexture(gl.TEXTURE_2D, to.tex);
      return false;
    }
    if (to.tex) gl.deleteTexture(to.tex);
    to.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, to.tex);
    filters(mipmapped);
    gl.texStorage2D(gl.TEXTURE_2D, mipmapped ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, gl.RGBA8, w, h);
    to.w = w;
    to.h = h;
    return true;
  };
  const upload = (to, from, mipmapped, part2) => {
    const w = from.width;
    const h = from.height;
    if (room(to, w, h, mipmapped)) part2 = null;
    if (part2 && strip.ctx) {
      const sw = Math.min(w, Math.max(strip.canvas.width, part2.w));
      const sh = Math.min(h, Math.max(strip.canvas.height, part2.h));
      if (strip.canvas.width !== sw || strip.canvas.height !== sh) {
        strip.canvas.width = sw;
        strip.canvas.height = sh;
      }
      part2 = { x: Math.min(part2.x, w - sw), y: Math.min(part2.y, h - sh), w: sw, h: sh };
      const c = strip.ctx;
      c.globalCompositeOperation = "copy";
      c.imageSmoothingEnabled = false;
      c.drawImage(from, part2.x, part2.y, part2.w, part2.h, 0, 0, part2.w, part2.h);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, part2.x, h - part2.y - part2.h, gl.RGBA, gl.UNSIGNED_BYTE, strip.canvas);
    } else {
      part2 = null;
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, from);
    }
    if (mipmapped) gl.generateMipmap(gl.TEXTURE_2D);
    return part2 ?? null;
  };
  const back = layer();
  const front = layer();
  if (!back.ctx || !front.ctx) return null;
  const LAYER_SIZES = 12;
  const layersOf = /* @__PURE__ */ new Map();
  let layerUse = 0;
  const sized = (w, h) => {
    const l = layer();
    l.canvas.width = w;
    l.canvas.height = h;
    return l;
  };
  const layersFor = (w, h, fw, fh) => {
    const key2 = `${w}x${h}|${fw}x${fh}`;
    let l = layersOf.get(key2);
    if (!l) {
      if (layersOf.size >= LAYER_SIZES) {
        let oldest = "";
        let least = Infinity;
        for (const [k, o] of layersOf) if (o.used < least) [oldest, least] = [k, o.used];
        const gone = layersOf.get(oldest);
        for (const o of gone ? [gone.back, gone.front] : []) if (o) o.canvas.width = o.canvas.height = 0;
        layersOf.delete(oldest);
      }
      layersOf.set(key2, l = { back: sized(w, h), front: null, used: 0 });
    }
    if (fw && !l.front) l.front = sized(fw, fh);
    l.used = ++layerUse;
    return l;
  };
  const BACK_SKIP = { most: 2 };
  const backSkipOf = (m, dpr) => {
    const r = m.refraction;
    if (!r || m.blob?.material || clamp(r.blurMix ?? 1) < 1) return 0;
    const soft = Math.max(0, r.blur ?? 0) * Math.min(1, Math.max(0.05, m.tune?.frostEdge ?? 1)) * dpr;
    return soft > 0 ? clamp(Math.floor(Math.log2(soft * 0.8) - 0.5), 0, BACK_SKIP.most) : 0;
  };
  const painted = /* @__PURE__ */ new Map();
  const around = layer();
  if (!around.ctx) return null;
  const pictured = [];
  const mirrored = /* @__PURE__ */ new Map();
  const AROUND_SCALE = 0.5;
  const turning = /* @__PURE__ */ new Set();
  const GLANCE = 0.25;
  const GLANCE_APART = 2;
  const glance = document.createElement("canvas");
  const glanceCtx = glance.getContext("2d", { willReadFrequently: true });
  const glanceOf = (from) => {
    if (!glanceCtx) return null;
    const w = Math.max(1, Math.round(from.width * GLANCE));
    const h = Math.max(1, Math.round(from.height * GLANCE));
    if (glance.width < w || glance.height < h) {
      glance.width = Math.max(glance.width, w);
      glance.height = Math.max(glance.height, h);
    }
    glanceCtx.globalCompositeOperation = "copy";
    glanceCtx.imageSmoothingQuality = "high";
    glanceCtx.drawImage(from, 0, 0, from.width, from.height, 0, 0, w, h);
    return glanceCtx.getImageData(0, 0, w, h).data;
  };
  const unlike = (a, b) => {
    if (a.length !== b.length) return true;
    for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > GLANCE_APART) return true;
    return false;
  };
  let mixer;
  const mixerOf = () => {
    if (mixer !== void 0) return mixer;
    mixer = null;
    const shader = compile(gl.FRAGMENT_SHADER, MIX);
    const mixing = gl.createProgram();
    const fbo = gl.createFramebuffer();
    if (!shader || !mixing || !fbo) return null;
    gl.attachShader(mixing, vs);
    gl.attachShader(mixing, shader);
    gl.bindAttribLocation(mixing, attr, "a");
    gl.linkProgram(mixing);
    if (!gl.getProgramParameter(mixing, gl.LINK_STATUS)) return null;
    gl.useProgram(mixing);
    gl.uniform1i(gl.getUniformLocation(mixing, "uWas"), 4);
    gl.uniform1i(gl.getUniformLocation(mixing, "uNext"), 5);
    gl.useProgram(program);
    return mixer = { program: mixing, at: gl.getUniformLocation(mixing, "uMix"), fbo, sure: false };
  };
  const settle = (a) => {
    ;
    [a.pic, a.next] = [a.next, a.pic];
    a.since = 0;
  };
  const mix = (a, share, devW, devH) => {
    const m = mixerOf();
    if (!m) return settle(a);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, a.was.tex);
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, a.next.tex);
    gl.activeTexture(gl.TEXTURE2);
    room(a.pic, a.w, a.h, true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, m.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a.pic.tex, 0);
    if (!m.sure) {
      m.sure = true;
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        mixer = null;
        return settle(a);
      }
    }
    gl.viewport(0, 0, a.w, a.h);
    gl.useProgram(m.program);
    gl.uniform4f(m.at, a.dx, a.dy, share, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(program);
    gl.viewport(0, 0, devW, devH);
    gl.generateMipmap(gl.TEXTURE_2D);
  };
  const AROUND_EVERY = 400;
  const AROUND_WAIT = 2e3;
  let busy = false;
  let ranLast = false;
  const blank = { back: texture(true), front: texture(false) };
  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(gl.TEXTURE_2D, blank.front);
  gl.activeTexture(gl.TEXTURE0);
  const REPAINT_EVERY = 120;
  const POINTER_NEAR = { reach: 48, after: 600 };
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.uniform1i(gl.getUniformLocation(program, "uBack"), 0);
  gl.uniform1i(gl.getUniformLocation(program, "uFront"), 1);
  gl.uniform1i(gl.getUniformLocation(program, "uAround"), 2);
  const FROST_PASS = { area: 15e4, sigma: 5, texel: 2.5, most: 3 };
  gl.uniform1i(gl.getUniformLocation(program, "uFrostPic"), 3);
  const frostPassAt = gl.getUniformLocation(program, "uFrostPass");
  let frostPassHeld = 0;
  const frostPic = { tex: null, fbo: null, w: 0, h: 0, broken: false };
  const frostRoom = (w, h) => {
    if (frostPic.broken) return false;
    if (frostPic.tex && frostPic.w >= w && frostPic.h >= h) return true;
    const tw = Math.max(frostPic.w, w);
    const th = Math.max(frostPic.h, h);
    if (frostPic.tex) gl.deleteTexture(frostPic.tex);
    frostPic.tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, frostPic.tex);
    filters(false);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, tw, th);
    frostPic.fbo ??= gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frostPic.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, frostPic.tex, 0);
    frostPic.broken = gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    frostPic.w = tw;
    frostPic.h = th;
    return !frostPic.broken;
  };
  const locations = /* @__PURE__ */ new Map();
  const u = (name) => {
    if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
    return locations.get(name) ?? null;
  };
  const sent = [];
  const names = [];
  const sizes = [];
  const set = (name, a, b, c, d) => {
    names.push(name);
    sizes.push(b === void 0 ? 1 : c === void 0 ? 2 : d === void 0 ? 3 : 4);
    sent.push(a, b ?? 0, c ?? 0, d ?? 0);
  };
  const held = /* @__PURE__ */ new Map();
  const send = () => {
    for (let i = 0; i < names.length; i++) {
      const at = i * 4;
      const a = sent[at];
      const b = sent[at + 1];
      const c = sent[at + 2];
      const d = sent[at + 3];
      let h = held.get(names[i]);
      if (h && h[0] === a && h[1] === b && h[2] === c && h[3] === d) continue;
      if (!h) held.set(names[i], h = [a, b, c, d]);
      else [h[0], h[1], h[2], h[3]] = [a, b, c, d];
      const to = u(names[i]);
      if (sizes[i] === 1) gl.uniform1f(to, a);
      else if (sizes[i] === 2) gl.uniform2f(to, a, b);
      else if (sizes[i] === 3) gl.uniform3f(to, a, b, c);
      else gl.uniform4f(to, a, b, c, d);
    }
  };
  const shown = /* @__PURE__ */ new WeakMap();
  const views = /* @__PURE__ */ new Set();
  const reduced2 = window.matchMedia("(prefers-reduced-motion: reduce)");
  let dead = false;
  const probeCanvas = document.createElement("canvas");
  probeCanvas.width = probeCanvas.height = 1;
  const probe = probeCanvas.getContext("2d", { willReadFrequently: true });
  const ABSOLUTE = /^(?:#[0-9a-f]{3,8}|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^()]*\)|black|white|transparent)$/i;
  const resolved = /* @__PURE__ */ new Map();
  const resolveColor = (css) => {
    if (!probe) return [1, 1, 1, 1];
    const fixed = ABSOLUTE.test(css) && !/currentcolor/i.test(css);
    const known = fixed ? resolved.get(css) : void 0;
    if (known) return [known[0], known[1], known[2], known[3]];
    const span = document.createElement("span");
    span.style.color = css;
    document.body.appendChild(span);
    const computed = getComputedStyle(span).color;
    span.remove();
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = computed;
    probe.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
    if (fixed) {
      if (resolved.size > 400) resolved.clear();
      resolved.set(css, [r / 255, g / 255, b / 255, a / 255]);
    }
    return [r / 255, g / 255, b / 255, a / 255];
  };
  const pointer2 = { x: 0, y: 0, active: false, moved: false, mix: 0 };
  const beam = { x: 0, y: 0, over: null, id: -1 };
  const lights = /* @__PURE__ */ new Map();
  let relit = false;
  const hostOf = (v) => v.canvas.parentElement;
  const onBlob = (s) => !!s.blob && Math.abs(beam.x - (s.sx - s.bodyX + s.blob.x)) <= s.blob.hx && Math.abs(beam.y - (s.sy + s.blob.y)) <= s.blob.hy;
  const under = (v, s) => {
    if ((Math.abs(beam.x - s.sx) > s.hx || Math.abs(beam.y - s.sy) > s.hy) && !onBlob(s)) return false;
    if (s.free) return true;
    const host = hostOf(v);
    return !!host && beam.over instanceof Node && host.contains(beam.over) && !host.matches(':disabled, [data-disabled], [aria-disabled="true"]');
  };
  const innermost = (v) => {
    const host = hostOf(v);
    for (const [other, s] of lights) {
      const inner = hostOf(other);
      if (other !== v && !s.free && other.visible && host && inner && inner !== host && host.contains(inner) && under(other, s)) return false;
    }
    return true;
  };
  const stepLight = (v, dt, still2) => {
    const s = lights.get(v);
    if (!s) return false;
    const held2 = s.press || s.key;
    const target = LIGHT.on && held2 ? LIGHT.press : 0;
    if (still2) {
      const changed = s.glow.x !== target;
      s.glow.x = target;
      s.glow.v = 0;
      return changed;
    }
    return stepSpring2(s.glow, target, held2 ? { omega: 2 * Math.PI / Math.max(LIGHT.rise, 0.01), zeta: clamp(1 - LIGHT.riseBounce, 0.05, 1) } : { omega: 2 * Math.PI / Math.max(LIGHT.fade, 0.01), zeta: 1 }, dt);
  };
  const CHOICES = ":is([role=option],[role=menuitem],[data-glass-item],[data-glass-pick])";
  const flashes = /* @__PURE__ */ new Map();
  const flashTune = (small, brief = false) => {
    if (brief) return { ...flashTune(small), ...GLOW_BRIEF };
    if (small <= 0) return GLOW;
    if (small >= 1) return GLOW_SMALL;
    const mixed = { ...GLOW };
    for (const name of Object.keys(mixed)) mixed[name] = lerp2(GLOW[name], GLOW_SMALL[name], small);
    return mixed;
  };
  const flash = (v, x, y, choice, on, halo = false, brief = false) => {
    const host = hostOf(v);
    if (!host) return null;
    let f = flashes.get(v);
    if (!f) flashes.set(v, f = { glow: { x: 0, v: 0 }, spread: { x: 0, v: 0 }, x: 0, y: 0, hold: 0, level: 0, small: 0, height: 0, by: -1, key: false, choice: false, halo: false, brief: false });
    const r = host.getBoundingClientRect();
    if (f.glow.x < 0.08) f.spread.x = f.spread.v = 0;
    f.x = x === void 0 ? 0 : clamp(x - (r.left + r.width / 2), -r.width / 2, r.width / 2);
    f.y = y === void 0 ? 0 : clamp(y - (r.top + r.height / 2), -r.height / 2, r.height / 2);
    f.choice = !!choice;
    f.halo = halo;
    f.brief = brief;
    f.height = (choice ?? on ?? host).offsetHeight;
    f.small = choice ? 0 : 1 - smooth(2, 2.4, (on ?? host).offsetWidth / Math.max(f.height, 1));
    const tune = flashTune(f.small, f.brief);
    f.level = Math.min(Math.max(f.glow.x, 0) + (choice ? tune.select : 1), tune.stack);
    f.hold = tune.hold;
    wake();
    return f;
  };
  const stepFlash = (v, dt, still2) => {
    const f = flashes.get(v);
    if (!f) return false;
    if (still2) {
      const changed = f.glow.x !== 0;
      f.glow.x = f.glow.v = f.spread.x = f.spread.v = f.hold = 0;
      return changed;
    }
    const lit = f.by !== -1 || f.key || f.hold > 0;
    const holding = f.hold > 0;
    f.hold = Math.max(0, f.hold - dt);
    const tune = flashTune(f.small, f.brief);
    const a = stepSpring2(f.glow, lit ? f.level : 0, { omega: lit ? tune.riseSpeed : tune.fadeSpeed, zeta: 1 }, dt);
    const b = stepSpring2(f.spread, lit || f.glow.x > 4e-3 ? 1 : 0, { omega: tune.spreadSpeed, zeta: 1 }, dt);
    return holding || a || b && f.glow.x > 4e-3;
  };
  const flashOf = (v) => {
    const f = flashes.get(v);
    if (!f || f.glow.x <= 4e-3) return void 0;
    const tune = flashTune(f.small, f.brief);
    const k = Math.max(0.5, v.grow ?? 1);
    const far = clamp(f.spread.x);
    const reach = f.choice ? tune.selectReach + tune.selectSpread * far : tune.reach + tune.spread * far;
    return { x: f.x / k, y: f.y / k, r: f.height * reach, amount: Math.max(0, f.glow.x) * tune.amount, blob: 1, halo: f.halo ? { around: "body", amount: tune.halo } : void 0 };
  };
  const pulls = /* @__PURE__ */ new Map();
  const pulledOf = (v) => {
    let p = pulls.get(v);
    if (!p) pulls.set(v, p = { x: { x: 0, v: 0 }, y: { x: 0, v: 0 }, by: null, driftX: 0, driftY: 0, own: null, moved: "", scaled: "" });
    return p;
  };
  const restOf = (host, p) => {
    const r = host.getBoundingClientRect();
    return { x: r.left + r.width / 2 - p.x.x, y: r.top + r.height / 2 - p.y.x };
  };
  const letGo = (v, p) => {
    p.by = null;
    v.held = false;
  };
  const stepPull = (v, dt, still2) => {
    const p = pulls.get(v);
    if (!p && v.grow === void 0) return false;
    const host = hostOf(v);
    if (!host) return false;
    const s = p ?? pulledOf(v);
    if (s.by && (v.pull !== true || !PULL.on)) letGo(v, s);
    let sx = 1;
    let sy = 1;
    let moving = false;
    if (still2) {
      s.x.x = s.x.v = s.y.x = s.y.v = s.driftX = s.driftY = 0;
    } else if (s.by || s.x.x !== 0 || s.y.x !== 0 || s.x.v !== 0 || s.y.v !== 0 || s.driftX !== 0 || s.driftY !== 0) {
      const w = Math.max(host.offsetWidth, 1);
      const h = Math.max(host.offsetHeight, 1);
      const size = Math.max(w, h);
      const small = size <= PULL.smallUntil;
      let tx = 0;
      let ty = 0;
      const by = s.by;
      if (by) {
        const at2 = restOf(host, s);
        const dx = small ? by.nowX - by.x - (at2.x - by.cx) : by.nowX - clamp(by.nowX, at2.x - w / 2, at2.x + w / 2);
        const dy = small ? by.nowY - by.y - (at2.y - by.cy) : by.nowY - clamp(by.nowY, at2.y - h / 2, at2.y + h / 2);
        const limit = small ? PULL.smallReach + PULL.smallReachPerPx * size : Math.min(PULL.reachMax, PULL.reach + PULL.reachPerPx * size);
        tx = rubberBand(dx, limit, PULL.resistance);
        ty = rubberBand(dy, limit, PULL.resistance);
        if (dt > 0) {
          s.driftX += ((at2.x - by.lastX) / dt - s.driftX) * Math.min(1, dt * PULL.driftIn);
          s.driftY += ((at2.y - by.lastY) / dt - s.driftY) * Math.min(1, dt * PULL.driftIn);
        }
        by.lastX = at2.x;
        by.lastY = at2.y;
      } else {
        s.driftX = Math.abs(s.driftX) < 1 ? 0 : s.driftX * Math.exp(-dt * PULL.driftOut);
        s.driftY = Math.abs(s.driftY) < 1 ? 0 : s.driftY * Math.exp(-dt * PULL.driftOut);
      }
      const spring = by ? { omega: 2 * Math.PI / (PULL.follow + PULL.followPerPx * by.size), zeta: 1 } : { omega: 2 * Math.PI / PULL.release, zeta: 1 - PULL.releaseBounce };
      const mx = stepSpring2(s.x, tx, spring, dt);
      const my = stepSpring2(s.y, ty, spring, dt);
      const most = small ? PULL.smallStretchMax : PULL.stretchMax;
      const along2 = (pull, length, drift) => Math.min(most, PULL.stretch * Math.abs(pull.x) / length + PULL.stretchPerSpeed * Math.abs(pull.v) + PULL.stretchPerDrift * Math.abs(drift));
      const kx = along2(s.x, w, s.driftX);
      const ky = along2(s.y, h, s.driftY);
      sx = (1 + kx) / Math.sqrt(1 + ky);
      sy = (1 + ky) / Math.sqrt(1 + kx);
      moving = !!by || mx || my || s.driftX !== 0 || s.driftY !== 0;
    }
    const on = Math.abs(s.x.x) > 0.01 || Math.abs(s.y.x) > 0.01;
    const px = `${s.x.x.toFixed(3)}px`;
    const py = `${s.y.x.toFixed(3)}px`;
    const moved = !on ? "" : s.own ? `calc(${s.own[0]} + ${px}) calc(${s.own[1] ?? "0px"} + ${py})` : `${px} ${py}`;
    const grow = v.grow ?? 1;
    const even = Math.abs(sx - 1) < 1e-4 && Math.abs(sy - 1) < 1e-4;
    const scaled = even ? grow === 1 ? "" : grow.toFixed(4) : `${(grow * sx).toFixed(5)} ${(grow * sy).toFixed(5)}`;
    if (moved !== s.moved || scaled !== s.scaled) moving = true;
    if (moved !== s.moved) host.style.translate = s.moved = moved;
    if (scaled !== s.scaled) host.style.scale = s.scaled = scaled;
    const at = v.pulled ?? (v.pulled = { x: 0, y: 0, sx: 1, sy: 1 });
    at.x = on ? s.x.x : 0;
    at.y = on ? s.y.x : 0;
    at.sx = even ? 1 : sx;
    at.sy = even ? 1 : sy;
    return moving;
  };
  const aimOf = (m) => {
    const dx = pointer2.x - m.screenX;
    const dy = pointer2.y - m.screenY;
    const d = Math.hypot(dx, dy);
    const mix2 = m.cursorLight ? pointer2.mix : 0;
    const aim = mix2 > 0 && d > 0.5 ? Math.round(Math.atan2(dy, dx) * (360 / Math.PI)) * Math.PI / 360 : -Math.PI / 2;
    return { aim, mix: mix2 };
  };
  const shineOf = (lit, m) => {
    const shine = LIGHT.on && m.pointerLight !== false ? clamp(lit.glow.x) : 0;
    if (shine <= 0) return null;
    const pageL = 0.2126 * m.surface[0] + 0.7152 * m.surface[1] + 0.0722 * m.surface[2];
    const side = lit.onBlob && lit.blob ? Math.max(lit.blob.hx, lit.blob.hy) : Math.max(m.hx, m.hy);
    const span = clamp(LIGHT.size * 2 * side, LIGHT.sizeMin, Math.max(LIGHT.sizeMin, LIGHT.sizeMax));
    return [lit.x, lit.y, span, shine * clamp(lerp2(LIGHT.strengthDark, LIGHT.strength, smooth(0.25, 0.6, pageL)))];
  };
  const NEAR = 4;
  const NEAR_NAMES = Array.from(
    { length: NEAR },
    (_, i) => ["uNear", "uNearShape", "uNearTint", "uNearLine", "uNearLook", "uNearShade", "uNearMirror", "uNearGlow", "uNearLight"].map((name) => `${name}[${i}]`)
  );
  const NEAR_PAIR = Array.from({ length: NEAR }, (_, i) => `uNearPair[${i}]`);
  const NEAR_VALUES = NEAR_NAMES[0].length * 4 + 2;
  const mirrorOf = (m) => m.refraction ? m.strength * Math.max(0, m.tune?.mirror ?? 1) * clamp((1 - m.refraction.frost) / 0.4) : 0;
  const mirrorShapeOf = (m) => {
    const reached = m.reflection ? clamp(m.reflection.height * MIRROR.reach, MIRROR.reachMin, Math.max(MIRROR.reachMin, MIRROR.reachMax)) : 0;
    const deep = Math.max(0.01, MIRROR.depth) * Math.max(1, Math.min(m.hx, m.hy, reached || Infinity));
    return { deep, reach: mirrorOf(m) > 0 && m.reflection ? reached : 0, soft: Math.max(0, MIRROR.soft) * reached };
  };
  const nears = /* @__PURE__ */ new Map();
  let shownButtons = /* @__PURE__ */ new Set();
  let meltsChanged = false;
  const measure2 = (v, m) => {
    const host = hostOf(v);
    if (!host || !m || m.width < 2 || m.height < 2) return null;
    const g = m.scale && m.scale > 0 ? m.scale : 1;
    const radius = Math.max(0, Math.min(m.radius, m.hx - 0.5, m.hy - 0.5));
    const band = m.refraction ? (m.band ?? 0) * m.unit : 0;
    return {
      v,
      m,
      host,
      g,
      sx: m.screenX,
      sy: m.screenY,
      x: m.screenX + m.bodyX * g,
      y: m.screenY,
      hx: Math.max(m.hx, 0.5 * m.unit) * g,
      hy: Math.max(m.hy, 0.5 * m.unit) * g,
      r: radius * g,
      fr: Math.min(Math.max(radius, band), Math.max(0, Math.min(m.hx, m.hy) - 0.5)) * g,
      rest: DESIGN_HEIGHT * m.unit * g,
      du: m.unit * g
    };
  };
  const stackOf = (host) => Number.parseInt(getComputedStyle(host).zIndex) || 0;
  const nearValues = (a, b, k, join, out) => {
    const to = 1 / a.du;
    const m = b.m;
    const r = m.refraction;
    const width = m.border ? Math.max(0, m.borderWidth ?? 1) : 0;
    const line = m.border ?? m.color;
    out.push((b.x - a.sx) * to, (b.y - a.sy) * to, b.hx * to, b.hy * to);
    out.push(b.r * to, b.fr * to, Math.max(k * to, 1e-3), Math.max(m.bevel, 2) * b.du * to);
    out.push(m.color[0], m.color[1], m.color[2], r ? clamp(r.frost) : 0);
    out.push(line[0], line[1], line[2], width > 0 ? clamp(m.borderAlpha ?? 1) : 0);
    out.push((r?.refract ?? 0) * b.du * to, r ? 1 : 0, width * b.g * to, aimOf(m).aim);
    out.push(m.shadow * m.strength, m.shadowSoftness * b.du * to, m.shadowOffset * b.du * to, b.du * to);
    const shapeB = mirrorShapeOf(m);
    const mine = mirrorOf(a.m);
    out.push(shapeB.deep * b.g * to, shapeB.reach * b.g * to, shapeB.soft * b.g * to, mine > 0 ? mirrorOf(m) / mine : 0);
    const glow = m.glow ?? flashOf(b.v);
    if (glow) out.push((b.sx + glow.x * b.g - a.sx) * to, (b.sy + glow.y * b.g - a.sy) * to, glow.r * b.g * to, Math.max(0, glow.amount));
    else out.push(0, 0, 1, 0);
    const lit = lights.get(b.v);
    const light = lit ? shineOf(lit, m) : null;
    if (light) out.push((b.sx + light[0] * b.g - a.sx) * to, (b.sy + light[1] * b.g - a.sy) * to, light[2] * b.g * to, light[3]);
    else out.push(0, 0, 1, 0);
    const [under2, over] = [stackOf(a.host), stackOf(b.host)];
    out.push((under2 !== over ? over > under2 : a.host.compareDocumentPosition(b.host) & Node.DOCUMENT_POSITION_FOLLOWING) ? 1 : 0, join);
  };
  const cohere = (lensOf) => {
    const pool = [];
    const showing = /* @__PURE__ */ new Set();
    for (const v of views) {
      if (v.button !== true || !v.visible) continue;
      showing.add(v);
      let m = lensOf.get(v);
      if (m === void 0) lensOf.set(v, m = v.lens(false));
      const at = measure2(v, m);
      if (at) pool.push(at);
    }
    shownButtons = showing;
    const changed = /* @__PURE__ */ new Set();
    const regrouped = /* @__PURE__ */ new Set();
    const melted = /* @__PURE__ */ new Set();
    for (const a of pool) {
      const found = [];
      for (const b of pool) {
        if (b === a || a.host.contains(b.host) || b.host.contains(a.host)) continue;
        const soft = cohesionSoftness(Math.min(a.rest, b.rest));
        if (soft <= 0) continue;
        const gap = Math.max(Math.abs(b.x - a.x) - a.hx - b.hx, Math.abs(b.y - a.y) - a.hy - b.hy);
        const k = soft * (1 - smooth(0.5, 1, gap / soft));
        if (k > 0.05) found.push({ b, gap, k, join: (1 - smooth(soft / 4, soft / 2, gap)) * clamp(COHESION.light) });
      }
      found.sort((p, q) => p.gap - q.gap);
      const values = [];
      const hosts = [];
      for (const { b, k, join } of found.slice(0, NEAR)) {
        nearValues(a, b, k, join, values);
        hosts.push(b.host);
      }
      const was = nears.get(a.v);
      if ((was?.length ?? 0) !== values.length || values.some((x, i) => x !== was[i])) changed.add(a.v);
      if (values.length) {
        nears.set(a.v, values);
        melted.add(a.v);
      } else nears.delete(a.v);
      const before = a.v.near ?? [];
      if (before.length !== hosts.length || hosts.some((h) => !before.includes(h))) {
        a.v.near = hosts.length ? hosts : void 0;
        regrouped.add(a.v);
      }
    }
    for (const v of [...nears.keys()]) {
      if (melted.has(v)) continue;
      nears.delete(v);
      changed.add(v);
    }
    return { changed, regrouped };
  };
  const PART = { grain: 32, most: 0.85 };
  const partOf = (v, m, dpr, devW, devH, skip) => {
    const r = m.refraction;
    if (!r?.part || skip || (r.blur ?? 0) > 0 || (r.radial ?? 0) > 0 || r.bezel && r.bezel.depth > 0 || r.magnify <= -1) return null;
    if (m.blob || m.droplet && m.droplet.r > 0 || m.droplets?.length) return null;
    if (v.button === true && COHESION.on && nears.get(v)?.length) return null;
    const unit = m.unit;
    const s = r.magnify >= 0 ? 1 : 1 / (1 + r.magnify);
    const hx = Math.max(m.hx, unit / 2) + 2;
    const hy = Math.max(m.hy, unit / 2) + 2;
    const push = Math.abs(r.refract) * (1 + 0.35 * Math.abs(r.dispersion)) * unit;
    const lod = Math.max(r.blurCenter, r.blurEdge) + Math.log2(Math.max(unit * dpr / 2.27, 1e-3));
    const reach = 2 ** (Math.ceil(Math.max(lod, 0)) + 2) + 4;
    const span = (lo, hi, size) => {
      const from = Math.max(0, Math.floor(clamp(lo * dpr, 0, size) - reach));
      const to = Math.min(size, Math.ceil(clamp(hi * dpr, 0, size) + reach));
      const length = Math.min(size, Math.ceil((to - from) / PART.grain) * PART.grain);
      return [Math.max(0, Math.min(from, size - length)), length];
    };
    const [x, w] = span(m.cx + Math.min(0, s * (m.bodyX - hx)) - push, m.cx + Math.max(0, s * (m.bodyX + hx)) + push, devW);
    const [y, h] = span(m.cy - s * hy - push, m.cy + s * hy + push, devH);
    return w * h < PART.most * devW * devH ? { x, y, w, h } : null;
  };
  const holds = (held2, part2) => !held2 || !!part2 && held2.x <= part2.x && held2.y <= part2.y && held2.x + held2.w >= part2.x + part2.w && held2.y + held2.h >= part2.y + part2.h;
  const SHOWN = { pad: 3, most: 0.85 };
  const shownOf = (m, dpr, devW, devH, melted, halo) => {
    if (melted || halo || m.blob || m.droplet && m.droplet.r > 0 || m.droplets?.length) return null;
    const unit = m.unit;
    const hx = Math.max(m.hx / unit, 0.5);
    const hy = Math.max(m.hy / unit, 0.5);
    let side = hx;
    let up = hy;
    let down = hy;
    if (m.shadow * m.strength > 0) {
      const soft = m.shadowSoftness;
      const off = m.shadowOffset;
      if (!(soft > 0) || !Number.isFinite(off)) return null;
      side = hx + 1.5 * soft;
      up = hy + Math.max(0, soft - off, 1.5 * soft - 1.6 * off);
      down = hy + Math.max(0, soft + off, 1.5 * soft + 1.6 * off);
    }
    const k = unit * dpr;
    const cx = (m.cx + m.bodyX) / unit;
    const cy = m.cy / unit;
    const x0 = Math.max(0, Math.floor((cx - side) * k) - SHOWN.pad);
    const x1 = Math.min(devW, Math.ceil((cx + side) * k) + SHOWN.pad);
    const y0 = Math.max(0, Math.floor((cy - up) * k) - SHOWN.pad);
    const y1 = Math.min(devH, Math.ceil((cy + down) * k) + SHOWN.pad);
    if (!(x1 > x0 && y1 > y0)) return null;
    return (x1 - x0) * (y1 - y0) < SHOWN.most * devW * devH ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
  };
  const draw = (v, refresh, repaint, read2, kept = false, lightOnly = false) => {
    const m = read2 !== void 0 ? read2 : v.lens(refresh);
    let on = shown.get(v);
    if (!on) shown.set(v, on = { sent: [], box: "" });
    if (!m || m.width < 2 || m.height < 2) {
      v.ctx.clearRect(0, 0, v.canvas.width, v.canvas.height);
      on.sent.length = 0;
      return;
    }
    const box = `${m.left}|${m.top}|${m.width}|${m.height}`;
    if (box !== on.box) {
      on.box = box;
      const st = v.canvas.style;
      st.left = `${m.left}px`;
      st.top = `${m.top}px`;
      st.width = `${m.width}px`;
      st.height = `${m.height}px`;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const devW = Math.max(2, Math.round(m.width * dpr));
    const devH = Math.max(2, Math.round(m.height * dpr));
    if (v.canvas.width !== devW || v.canvas.height !== devH) {
      v.canvas.width = devW;
      v.canvas.height = devH;
      on.sent.length = 0;
    }
    const unit = m.unit;
    const r = m.refraction;
    let fresh = true;
    let p;
    let layers;
    const fronted = !!r && r.paint.length > 1;
    const skip = backSkipOf(m, dpr);
    const part2 = r?.part ? partOf(v, m, dpr, devW, devH, skip) : null;
    if (r) {
      p = painted.get(v);
      if (!p) painted.set(v, p = { back: { tex: null, w: 0, h: 0 }, front: { tex: null, w: 0, h: 0 }, w: 0, h: 0, skip: 0, at: 0, held: null, near: -Infinity });
      const now2 = performance.now();
      const sized2 = p.w === devW && p.h === devH && p.skip === skip;
      const held2 = holds(p.held, part2);
      if (pointer2.active && Math.abs(pointer2.x - m.screenX) <= m.width / 2 + POINTER_NEAR.reach && Math.abs(pointer2.y - m.screenY) <= m.height / 2 + POINTER_NEAR.reach) p.near = now2;
      const away = lightOnly && now2 - p.near > POINTER_NEAR.after;
      fresh = !repaint && sized2 && held2 && (kept || away || now2 - p.at < REPAINT_EVERY);
      if (!fresh) {
        const bw = skip ? Math.max(2, Math.ceil(devW / 2 ** skip)) : devW;
        const bh = skip ? Math.max(2, Math.ceil(devH / 2 ** skip)) : devH;
        const l = layersFor(bw, bh, fronted ? devW : 0, fronted ? devH : 0);
        l.back.ctx.setTransform(1, 0, 0, 1, 0, 0);
        l.back.ctx.clearRect(0, 0, bw, bh);
        if (skip) l.back.ctx.setTransform(bw / m.width, 0, 0, bh / m.height, 0, 0);
        else l.back.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (fronted && l.front) {
          l.front.ctx.setTransform(1, 0, 0, 1, 0, 0);
          l.front.ctx.clearRect(0, 0, devW, devH);
          l.front.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
        fresh = r.paint(l.back.ctx, (l.front ?? front).ctx) === false && sized2 && held2;
        if (!fresh) {
          layers = l;
          p.w = devW;
          p.h = devH;
          p.skip = skip;
          p.at = now2;
        }
      }
    }
    sent.length = names.length = sizes.length = 0;
    const clear = r ? clamp((1 - r.frost) / 0.4) : 0;
    const mirror = m.strength * Math.max(0, m.tune?.mirror ?? 1) * clear;
    const f = mirror > 1e-3 ? m.reflection : void 0;
    if (refresh && m.reflection && !f) {
      const idle = mirrored.get(v);
      if (idle) idle.due = true;
    }
    let picture;
    let begun = false;
    let seen;
    let share = -1;
    if (f) {
      let a = mirrored.get(v);
      if (!a) {
        if (MIRROR.fade > 0) mixerOf();
        mirrored.set(
          v,
          a = {
            pic: { tex: null, w: 0, h: 0 },
            was: { tex: null, w: 0, h: 0 },
            next: { tex: null, w: 0, h: 0 },
            since: 0,
            over: 0,
            even: false,
            dx: 0,
            dy: 0,
            glance: null,
            w: 0,
            h: 0,
            at: 0,
            left: 0,
            top: 0,
            reach: 0,
            due: true,
            timer: 0,
            busy: false
          }
        );
      }
      seen = a;
      const taken = a;
      const reach = clamp(f.height * MIRROR.reach, MIRROR.reachMin, Math.max(MIRROR.reachMin, MIRROR.reachMax));
      const aw = Math.max(2, Math.ceil((m.width + 2 * reach) * AROUND_SCALE));
      const ah = Math.max(2, Math.ceil((m.height + 2 * reach) * AROUND_SCALE));
      const now2 = performance.now();
      if (refresh || f.live && repaint || a.w !== aw || a.h !== ah || a.reach !== reach) a.due = true;
      if (a.due && a.w && v.around === "moving" && !f.live) {
      } else if (a.due && a.w && busy && !f.live && now2 - a.at < AROUND_WAIT) {
        a.busy = true;
      } else if (a.due && a.w && now2 - a.at < AROUND_EVERY) {
        if (!a.timer)
          a.timer = window.setTimeout(
            () => {
              taken.timer = 0;
              if (mirrored.get(v) !== taken) return;
              v.repaint = true;
              wake();
            },
            AROUND_EVERY - (now2 - a.at)
          );
      } else if (a.due) {
        a.due = false;
        if (around.canvas.width !== aw || around.canvas.height !== ah) {
          around.canvas.width = aw;
          around.canvas.height = ah;
        }
        const c = around.ctx;
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, aw, ah);
        c.setTransform(AROUND_SCALE, 0, 0, AROUND_SCALE, reach * AROUND_SCALE, reach * AROUND_SCALE);
        f.paint(c, reach);
        picture = a;
        if (a.since && now2 - a.since >= a.over) settle(a);
        const over = Math.max(0, f.live ? Math.min(MIRROR.fade, AROUND_EVERY) : MIRROR.fade);
        const same = a.pic.tex !== null && a.w === aw && a.h === ah && a.reach === reach;
        const glanced = over > 0 ? glanceOf(around.canvas) : null;
        if (same && glanced && a.glance && unlike(glanced, a.glance) && mixerOf()) {
          begun = true;
          a.since = now2;
          a.over = over;
          a.even = !!f.live;
          a.dx = (m.left - a.left) * AROUND_SCALE / aw;
          a.dy = -(m.top - a.top) * AROUND_SCALE / ah;
        } else if (!same) a.since = 0;
        a.glance = glanced;
        a.w = aw;
        a.h = ah;
        a.at = now2;
        a.left = m.left;
        a.top = m.top;
        a.reach = reach;
        pictured.push(a);
        fresh = false;
      }
      if (a.since) {
        fresh = false;
        const t = (now2 - a.since) / a.over;
        share = t >= 1 ? 1 : a.even ? t : 0.5 - 0.5 * Math.cos(Math.PI * t);
        if (t < 1) turning.add(v);
      }
      set("uAroundBox", (a.left - m.left - a.reach) / unit, (a.top - m.top - a.reach) / unit, a.w / AROUND_SCALE / unit, a.h / AROUND_SCALE / unit);
      set("uAroundScale", AROUND_SCALE * unit);
      set("uReach", reach / unit);
    } else {
      set("uAroundBox", 0, 0, 1, 1);
      set("uAroundScale", 1);
      set("uReach", 0);
    }
    set("uTextured", r ? 1 : 0);
    set("uRefract", r?.refract ?? 0);
    set("uMag", r?.magnify ?? 0);
    set("uDisp", r?.dispersion ?? 0);
    set("uBlurCenter", r?.blurCenter ?? 0);
    set("uBlurEdge", r?.blurEdge ?? 0);
    set("uBlurShift", Math.log2(Math.max(unit * dpr / 2.27, 1e-3)));
    set("uFrost", r?.frost ?? 0);
    set("uBackSkip", skip);
    set("uFrostBlur", Math.max(0, r?.blur ?? 0) / unit);
    set("uFrostMix", clamp(r?.blurMix ?? 1));
    const radial = Math.max(0, r?.radial ?? 0);
    set("uRadial", radial * window.innerWidth / unit, radial * window.innerHeight / unit);
    const bezel = r?.bezel && r.bezel.depth > 0 ? r.bezel : void 0;
    set("uBezel", bezel ? bezel.depth / unit : 0, bezel ? bezel.bend / unit : 0, bezel ? clamp(bezel.zoom ?? 1, 0.25, 8) : 1, bezel ? Math.max(0, bezel.split ?? 0) : 0);
    set("uBezelShine", bezel ? clamp(bezel.shine ?? 0) : 0);
    set("uCssPx", 1 / unit);
    set("uSize", devW, devH);
    set("uUnit", unit * dpr);
    set("uDevicePx", 1 / (unit * dpr));
    set("uCenter", m.cx / unit, m.cy / unit);
    set("uHalf", Math.max(m.hx / unit, 0.5), Math.max(m.hy / unit, 0.5));
    const radius = Math.max(0, Math.min(m.radius, m.hx - 0.5, m.hy - 0.5) / unit);
    set("uRadius", radius);
    const band = r ? bezel ? bezel.depth / unit : m.band ?? 0 : 0;
    set("uBand", band);
    const field = (corner) => Math.min(Math.max(corner, band), Math.max(0, (Math.min(m.hx, m.hy) - 0.5) / unit));
    set("uFieldRadius", field(radius));
    const [tl, tr, br, bl] = m.corners ? m.corners.map((corner) => Math.max(0, Math.min(corner, m.hx - 0.5, m.hy - 0.5) / unit)) : [radius, radius, radius, radius];
    set("uCorners", tl, tr, br, bl);
    set("uFieldCorners", field(tl), field(tr), field(br), field(bl));
    set("uBodyX", m.bodyX / unit);
    set("uDrop", (m.droplet?.x ?? 0) / unit, (m.droplet?.r ?? 0) / unit, (m.droplet?.k ?? 0) / unit);
    const drops = m.droplets;
    const dropCount = drops ? Math.min(DROP_NAMES.length, drops.length) : 0;
    set("uDropCount", dropCount);
    for (let i = 0; i < dropCount; i++) set(DROP_NAMES[i], drops[i].x / unit, drops[i].y / unit, drops[i].r / unit, drops[i].k / unit);
    const blob = m.blob;
    set("uBlob", (blob?.x ?? 0) / unit, (blob?.y ?? 0) / unit, (blob?.hx ?? 0) / unit, (blob?.hy ?? 0) / unit);
    set("uBlobShape", (blob?.r ?? 0) / unit, (blob?.k ?? 0) / unit);
    set("uBlobNeck", (blob?.neck?.x ?? 0) / unit, (blob?.neck?.w ?? 0) / unit);
    set("uBlobFade", blob?.fade?.amount ?? 0, blob?.fade?.reach ?? 0.5);
    const mat = blob?.material;
    set("uBlobMat", clamp(mat?.frost ?? 0), Math.max(0, mat?.blur ?? 0) / unit, Math.max(0.05, mat?.bendCurve ?? 1.6), 0.35 * Math.max(0.05, mat?.bendDepth ?? 1));
    set("uBlobLine", Math.max(0, mat?.borderWidth ?? 0) / unit, clamp(mat?.borderAlpha ?? 0), mat ? 1 : 0, clamp(mat?.borderShade ?? 1));
    const look = mat?.color ?? m.color;
    set("uBlobLook", look[0], look[1], look[2], Math.max(0, mat?.saturation ?? m.tune?.saturation ?? 1));
    set("uBevel", Math.max(m.bevel, 2));
    const k = m.tune ?? {};
    set("uRim", 0.55 * m.strength * (k.rim ?? 1));
    set("uCaustic", 0.08 * m.strength * (k.caustic ?? 1));
    set("uInner", 0.1 * m.strength * (k.inner ?? 1));
    set("uTopRefl", 0.3 * m.strength * (k.reflection ?? 1));
    set("uTopBase", 0.02 * m.strength * (k.reflection ?? 1));
    set("uRimWidth", Math.max(0.05, k.rimWidth ?? 1));
    set("uFresnel", 0.02 * (k.fresnel ?? 1));
    const reached = m.reflection ? clamp(m.reflection.height * MIRROR.reach, MIRROR.reachMin, Math.max(MIRROR.reachMin, MIRROR.reachMax)) : 0;
    const deep = Math.max(0.01, MIRROR.depth) * Math.max(1, Math.min(m.hx, m.hy, reached || Infinity)) / unit;
    set("uMirror", clamp(MIRROR.line) * mirror, MIRROR.band * mirror, deep, clamp(MIRROR.dim));
    set("uSoft", Math.max(0, MIRROR.soft) * reached / unit);
    const shares = Math.max(MIRROR.near + MIRROR.mid + MIRROR.far, 1e-3);
    set("uSeen", MIRROR.near / shares, MIRROR.mid / shares, MIRROR.far / shares, Math.max(0, MIRROR.gain));
    set("uBounce", Math.max(0, MIRROR.bounce), clamp(MIRROR.tint) * clear);
    set("uFall", Math.max(0.05, MIRROR.fall));
    set("uUnder", Math.max(0, MIRROR.under), Math.max(MIRROR.under + 1e-3, MIRROR.underFull));
    set("uBendCurve", Math.max(0.05, k.bendCurve ?? 1.6));
    set("uEdgeBand", 0.35 * Math.max(0.05, k.bendDepth ?? 1));
    set("uSaturation", Math.max(0, k.saturation ?? 1));
    set("uFrostEdge", Math.max(0.05, k.frostEdge ?? 1));
    set("uShadow", m.shadow * m.strength);
    set("uShadowSoft", m.shadowSoftness);
    set("uShadowOffset", m.shadowOffset);
    set("uShadowFlush", m.shadowFlush ? 1 : 0);
    set("uSurface", ...m.surface);
    set("uColor", ...m.color);
    set("uEdgeClear", m.edgeClear);
    set("uBorder", ...m.border ?? m.color);
    const outlined = m.outline && m.outline.alpha > 0 ? Math.max(0, m.outline.width) : 0;
    set("uBorderWidth", m.border ? (Math.max(0, m.borderWidth ?? 1) + outlined) / unit : 0);
    set("uOutline", ...m.outline?.color ?? m.color, outlined ? clamp(m.outline.alpha) : 0);
    set("uOutlineWidth", outlined / unit);
    set("uBorderAlpha", clamp(m.borderAlpha ?? 1));
    const { aim, mix: lightMix } = aimOf(m);
    set("uLightDir", Math.cos(aim), Math.sin(aim));
    set("uLightMix", lightMix);
    const glow = m.glow ?? flashOf(v);
    set("uGlow", (glow?.x ?? 0) / unit, (glow?.y ?? 0) / unit, (glow?.r ?? 0) / unit, Math.max(0, glow?.amount ?? 0));
    set("uGlowHalo", glow?.halo ? glow.halo.around === "blob" && blob ? 2 : 1 : 0, clamp(glow?.halo?.amount ?? 0));
    set("uGlowBlob", clamp(glow?.blob ?? 1));
    let lit = lights.get(v);
    const shared = m.lightOf && m.lightOf !== v ? lights.get(m.lightOf) : void 0;
    if (shared) {
      lit = { ...shared, x: shared.x + shared.sx - shared.bodyX - m.screenX, y: shared.y + shared.sy - m.screenY };
    } else if (LIGHT.on && m.pointerLight !== false) {
      if (!lit) {
        const host = hostOf(v);
        lit = { glow: { x: 0, v: 0 }, x: 0, y: 0, press: false, key: false, free: !!host && getComputedStyle(host).pointerEvents === "none", sx: 0, sy: 0, hx: 0, hy: 0, bodyX: 0, blob: null, onBlob: false };
        lights.set(v, lit);
      }
      lit.sx = m.screenX + m.bodyX;
      lit.sy = m.screenY;
      lit.hx = m.hx;
      lit.hy = m.hy;
      lit.bodyX = m.bodyX;
      lit.blob = blob ? { x: blob.x, y: blob.y, hx: blob.hx, hy: blob.hy } : null;
      const press = lit.press || beam.id !== -1 && under(v, lit) && innermost(v);
      if (press !== lit.press) {
        relit = true;
        if (press) {
          lit.x = beam.x - m.screenX;
          lit.y = beam.y - m.screenY;
          lit.onBlob = onBlob(lit) && (Math.abs(beam.x - lit.sx) > lit.hx || Math.abs(beam.y - lit.sy) > lit.hy);
        }
      }
      lit.press = press;
    }
    const light = lit ? shineOf(lit, m) : null;
    if (light) set("uLight", light[0] / unit, light[1] / unit, light[2] / unit, light[3]);
    else set("uLight", 0, 0, 1, 0);
    const near = v.button === true && COHESION.on ? nears.get(v) : void 0;
    const count = near ? Math.min(NEAR, near.length / NEAR_VALUES) : 0;
    set("uNearCount", count);
    if (count) set("uNearFade", Math.max(0.01, COHESION.lightFade));
    for (let i = 0; i < count; i++) {
      const names2 = NEAR_NAMES[i];
      for (let j = 0; j < names2.length; j++) {
        const at = i * NEAR_VALUES + j * 4;
        set(names2[j], near[at], near[at + 1], near[at + 2], near[at + 3]);
      }
      set(NEAR_PAIR[i], near[i * NEAR_VALUES + NEAR_VALUES - 2], near[i * NEAR_VALUES + NEAR_VALUES - 1]);
    }
    if (fresh && on.sent.length === sent.length && sent.every((value, i) => value === on.sent[i])) return;
    on.sent = sent.slice();
    if (glCanvas.width < devW || glCanvas.height < devH) {
      glCanvas.width = Math.max(glCanvas.width, devW);
      glCanvas.height = Math.max(glCanvas.height, devH);
    }
    gl.viewport(0, 0, devW, devH);
    gl.activeTexture(gl.TEXTURE0);
    if (p && layers) p.held = upload(p.back, layers.back.canvas, true, part2);
    else gl.bindTexture(gl.TEXTURE_2D, p?.back.tex ?? blank.back);
    gl.activeTexture(gl.TEXTURE1);
    if (p && layers?.front && fronted) upload(p.front, layers.front.canvas, false);
    else gl.bindTexture(gl.TEXTURE_2D, fronted && p?.front.tex || blank.front);
    if (picture && begun) {
      ;
      [picture.pic, picture.was] = [picture.was, picture.pic];
      gl.activeTexture(gl.TEXTURE5);
      upload(picture.next, around.canvas, true);
    } else if (picture) {
      gl.activeTexture(picture.since ? gl.TEXTURE5 : gl.TEXTURE2);
      upload(picture.since ? picture.next : picture.pic, around.canvas, true);
    }
    if (seen?.since) {
      if (share >= 1) settle(seen);
      else mix(seen, share, devW, devH);
    }
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, seen?.pic.tex || blank.back);
    send();
    const sigma = r && !blob?.material ? Math.max(0, r.blur ?? 0) * Math.min(1, Math.max(0.05, k.frostEdge ?? 1)) * dpr : 0;
    const texel = sigma >= FROST_PASS.sigma && 4 * m.hx * m.hy * dpr * dpr >= FROST_PASS.area ? Math.min(FROST_PASS.most, Math.floor(sigma / FROST_PASS.texel)) : 0;
    const fw = texel >= 2 ? Math.ceil(devW / texel) + 1 : 0;
    const fh = texel >= 2 ? Math.ceil(devH / texel) + 1 : 0;
    if (texel >= 2 && frostRoom(fw, fh)) {
      const sx = 1 / (texel * frostPic.w);
      const sy = 1 / (texel * frostPic.h);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, blank.front);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frostPic.fbo);
      gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]);
      gl.viewport(0, 0, fw, fh);
      gl.uniform4f(frostPassAt, 1, texel, sx, sy);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, devW, devH);
      gl.bindTexture(gl.TEXTURE_2D, frostPic.tex);
      gl.uniform4f(frostPassAt, 2, texel, sx, sy);
      frostPassHeld = 2;
    } else if (frostPassHeld) {
      gl.uniform4f(frostPassAt, 0, 1, 0, 0);
      frostPassHeld = 0;
    }
    const only = shownOf(m, dpr, devW, devH, count, !!glow?.halo);
    if (only) {
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(only.x, devH - only.y - only.h, only.w, only.h);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    v.ctx.clearRect(0, 0, devW, devH);
    if (only) {
      gl.disable(gl.SCISSOR_TEST);
      v.ctx.drawImage(glCanvas, only.x, glCanvas.height - devH + only.y, only.w, only.h, only.x, only.y, only.w, only.h);
    } else v.ctx.drawImage(glCanvas, 0, glCanvas.height - devH, devW, devH, 0, 0, devW, devH);
    v.drawn?.();
  };
  const drivers = /* @__PURE__ */ new Set();
  const stepDrivers = (dt) => {
    let moving = false;
    for (const step of [...drivers]) {
      if (step(dt)) moving = true;
      else drivers.delete(step);
    }
    return moving;
  };
  let coasting = false;
  let coastedAt = 0;
  const coast = (now2) => {
    const dt = coastedAt ? Math.min((now2 - coastedAt) / 1e3, 1 / 30) : 1 / 60;
    coastedAt = now2;
    coasting = stepDrivers(dt);
    if (coasting) requestAnimationFrame(coast);
    else coastedAt = 0;
  };
  const startCoast = () => {
    if (coasting || !drivers.size) return;
    coasting = true;
    requestAnimationFrame(coast);
  };
  let raf = 0;
  let last = 0;
  const frame = (now2) => {
    raf = 0;
    if (dead) return;
    const dt = last ? Math.min((now2 - last) / 1e3, 1 / 30) : 1 / 60;
    last = now2;
    const still2 = reduced2.matches;
    const target = pointer2.active && !still2 ? 1 : 0;
    const before = pointer2.mix;
    pointer2.mix += (target - pointer2.mix) * Math.min(1, dt * 6);
    if (Math.abs(pointer2.mix - target) < 2e-3) pointer2.mix = target;
    const relight = pointer2.moved || pointer2.mix !== before;
    pointer2.moved = false;
    let running = pointer2.mix !== target;
    busy = ranLast || running;
    if (stepDrivers(dt)) running = busy = true;
    const melting = COHESION.on;
    if (!melting && nears.size) {
      for (const v of nears.keys()) {
        v.near = void 0;
        v.dirty = true;
      }
      nears.clear();
    }
    const due = [];
    let walked = false;
    let waiting2 = false;
    let regroup = meltsChanged;
    meltsChanged = false;
    for (const v of views) {
      const stepped = v.step(dt, still2);
      const pulled = stepPull(v, dt, still2);
      const moving = stepped || pulled;
      const lit = stepLight(v, dt, still2);
      const flashing = stepFlash(v, dt, still2);
      const glowing = lit || flashing;
      if (moving || glowing) running = busy = true;
      const melts = melting && v.button === true;
      if (melts && v.visible !== shownButtons.has(v)) regroup = true;
      let fading = turning.delete(v);
      if (!v.visible) continue;
      const again = v.repaint === true;
      if (v.around === "changed") {
        const a = mirrored.get(v);
        if (a && walked) waiting2 = true;
        else {
          v.around = void 0;
          if (a) walked = fading = a.due = true;
        }
      }
      if (moving || glowing || v.dirty || again || relight || fading) {
        const kept = !(moving || glowing || v.dirty || again || relight);
        const refresh = v.dirty;
        v.dirty = false;
        v.repaint = false;
        const lightOnly = !(moving || glowing || refresh || again);
        if (melts) due.push({ v, refresh, repaint: moving || refresh || again, kept, lightOnly });
        else draw(v, refresh, moving || refresh || again, void 0, kept, lightOnly);
      }
    }
    if (melting && (due.length || regroup)) {
      const lensOf = /* @__PURE__ */ new Map();
      for (const d of due) lensOf.set(d.v, d.v.lens(d.refresh));
      const { changed, regrouped } = cohere(lensOf);
      for (const d of due) draw(d.v, d.refresh, d.repaint || regrouped.has(d.v), lensOf.get(d.v), d.kept, d.lightOnly && !changed.has(d.v) && !regrouped.has(d.v));
      for (const v of changed) if (v.visible && !due.some((d) => d.v === v)) draw(v, false, regrouped.has(v), lensOf.get(v));
    }
    if (relit) running = true;
    relit = false;
    if (running) for (const a of pictured) a.busy = true;
    pictured.length = 0;
    ranLast = running;
    if (running) wake();
    else {
      if (!raf) last = 0;
      let again = false;
      for (const [v, a] of mirrored) {
        if (!a.busy) continue;
        a.busy = false;
        a.due = true;
        a.at = 0;
        v.repaint = true;
        again = true;
      }
      if (again) wake();
    }
    if (turning.size || waiting2) wake();
  };
  const wake = () => {
    if (!raf && !dead) raf = requestAnimationFrame(frame);
  };
  const invalidateAll = () => {
    for (const v of views) v.dirty = true;
    wake();
  };
  const AROUND_REST = 120;
  const scrolling = { at: 0, timer: 0, boxes: /* @__PURE__ */ new Set(), beside: /* @__PURE__ */ new Set() };
  const rested = () => {
    const left = AROUND_REST - (performance.now() - scrolling.at);
    if (left > 1) {
      scrolling.timer = window.setTimeout(rested, left);
      return;
    }
    scrolling.timer = 0;
    scrolling.boxes.clear();
    let any = false;
    for (const v of scrolling.beside) {
      if (!views.has(v)) continue;
      v.around = "changed";
      any = true;
    }
    scrolling.beside.clear();
    if (any) wake();
  };
  window.addEventListener(
    "scroll",
    (e) => {
      const box = e.target instanceof Element ? e.target : null;
      if (!box || !mirrored.size) return;
      if (!scrolling.boxes.has(box)) {
        scrolling.boxes.add(box);
        let b;
        for (const [v, a] of mirrored) {
          if (!v.visible || !a.w || scrolling.beside.has(v) || box.contains(v.canvas)) continue;
          b ??= box.getBoundingClientRect();
          const c = v.canvas.getBoundingClientRect();
          if (!(b.right > c.left - a.reach && b.left < c.right + a.reach && b.bottom > c.top - a.reach && b.top < c.bottom + a.reach)) continue;
          scrolling.beside.add(v);
          v.around = "moving";
        }
      }
      scrolling.at = e.timeStamp;
      if (!scrolling.timer) scrolling.timer = window.setTimeout(rested, AROUND_REST);
    },
    { passive: true, capture: true }
  );
  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse") return;
      pointer2.x = e.clientX;
      pointer2.y = e.clientY;
      pointer2.active = true;
      pointer2.moved = true;
      wake();
    },
    { passive: true }
  );
  document.documentElement.addEventListener("pointerleave", () => {
    pointer2.active = false;
    pointer2.moved = true;
    wake();
  });
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (!PULL.on || e.button !== 0 || reduced2.matches || !(e.target instanceof Node) || HANDED_ON.has(e)) return;
      let held2 = null;
      let heldHost = null;
      for (const v of views) {
        const host = hostOf(v);
        if (v.pull !== true || !host || !host.contains(e.target) || host.matches(':disabled, [data-disabled], [aria-disabled="true"]')) continue;
        if (pulls.get(v)?.by) return;
        if (!heldHost || heldHost.contains(host)) {
          held2 = v;
          heldHost = host;
        }
      }
      if (!held2 || !heldHost) return;
      const p = pulledOf(held2);
      if (!p.moved) {
        const own = getComputedStyle(heldHost).translate;
        p.own = !own || own === "none" ? null : own.split(" ");
      }
      const at = restOf(heldHost, p);
      p.by = { id: e.pointerId, x: e.clientX, y: e.clientY, nowX: e.clientX, nowY: e.clientY, cx: at.x, cy: at.y, lastX: at.x, lastY: at.y, size: Math.max(heldHost.offsetWidth, heldHost.offsetHeight) };
      p.driftX = p.driftY = 0;
      held2.held = true;
      wake();
    },
    { passive: true, capture: true }
  );
  window.addEventListener(
    "pointermove",
    (e) => {
      for (const p of pulls.values()) {
        if (p.by?.id !== e.pointerId) continue;
        p.by.nowX = e.clientX;
        p.by.nowY = e.clientY;
        wake();
      }
    },
    { passive: true, capture: true }
  );
  const unhold = (e) => {
    for (const [v, p] of pulls) {
      if (p.by?.id !== e.pointerId) continue;
      letGo(v, p);
      wake();
    }
  };
  window.addEventListener("pointerup", unhold, { passive: true, capture: true });
  window.addEventListener("pointercancel", unhold, { passive: true, capture: true });
  const lightMoved = () => {
    pointer2.moved = true;
    wake();
  };
  window.addEventListener(
    "pointermove",
    (e) => {
      if (!LIGHT.on || e.pointerId !== beam.id) return;
      beam.x = e.clientX;
      beam.y = e.clientY;
      beam.over = e.target;
      lightMoved();
    },
    { passive: true, capture: true }
  );
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (!LIGHT.on || e.button !== 0 || HANDED_ON.has(e)) return;
      beam.x = e.clientX;
      beam.y = e.clientY;
      beam.over = e.target;
      beam.id = e.pointerId;
      lightMoved();
    },
    { passive: true, capture: true }
  );
  const lift = (e) => {
    if (e.pointerId !== beam.id) return;
    beam.id = -1;
    for (const s of lights.values()) s.press = false;
    lightMoved();
  };
  window.addEventListener("pointerup", lift, { passive: true, capture: true });
  window.addEventListener("pointercancel", lift, { passive: true, capture: true });
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button !== 0 || HANDED_ON.has(e) || !(e.target instanceof Node)) return;
      const choice = e.target instanceof Element ? e.target.closest(CHOICES) : null;
      const chosen = choice && !choice.matches('[data-disabled], [aria-disabled="true"]') ? choice : null;
      let hit = null;
      let hitHost = null;
      for (const v of views) {
        const host = hostOf(v);
        if (!host || host.matches(':disabled, [data-disabled], [aria-disabled="true"]')) continue;
        if (v.button === true ? !(v.pressArea ?? host).contains(e.target) : !chosen || v.choices === false || !v.visible || !host.contains(chosen)) continue;
        if (!hitHost || hitHost.contains(host)) {
          hit = v;
          hitHost = host;
        }
      }
      const f = hit && flash(hit, e.clientX, e.clientY, hit.button === true ? void 0 : chosen ?? void 0);
      if (f) f.by = e.pointerId;
    },
    { passive: true, capture: true }
  );
  const unflash = (e) => {
    for (const f of flashes.values()) {
      if (f.by !== e.pointerId) continue;
      f.by = -1;
      wake();
    }
  };
  window.addEventListener("pointerup", unflash, { passive: true, capture: true });
  window.addEventListener("pointercancel", unflash, { passive: true, capture: true });
  const flashKey = (e) => {
    if (e.key !== " " && e.key !== "Enter") return;
    const down = e.type === "keydown";
    if (down && e.repeat) return;
    if (!down) {
      for (const f of flashes.values()) f.key = false;
      return wake();
    }
    const focused = document.activeElement;
    if (!focused) return;
    const choice = focused.closest(CHOICES);
    const chosen = choice && !choice.matches('[data-disabled], [aria-disabled="true"]') ? choice : null;
    let surface = null;
    let surfaceHost = null;
    for (const v of views) {
      const host = hostOf(v);
      if (!host || host.matches(':disabled, [data-disabled], [aria-disabled="true"]')) continue;
      if (v.button === true) {
        if (!focused.contains(v.canvas)) continue;
        const f = flash(v);
        if (f) f.key = true;
      } else if (chosen && v.choices !== false && v.visible && host.contains(chosen) && (!surfaceHost || surfaceHost.contains(host))) {
        surface = v;
        surfaceHost = host;
      }
    }
    if (surface && chosen) {
      const r = chosen.getBoundingClientRect();
      const f = flash(surface, r.left + r.width / 2, r.top + r.height / 2, chosen);
      if (f) f.key = true;
    }
    wake();
  };
  window.addEventListener("keydown", flashKey, true);
  window.addEventListener("keyup", flashKey, true);
  window.addEventListener(
    "focusout",
    () => {
      for (const f of flashes.values()) f.key = false;
      wake();
    },
    true
  );
  const key = (e) => {
    if (e.key !== " " && e.key !== "Enter") return;
    const down = e.type === "keydown";
    if (down && (!LIGHT.on || e.repeat)) return;
    const focused = document.activeElement;
    for (const [v, s] of lights) {
      const held2 = down && !s.free && !!focused && focused.contains(v.canvas);
      if (held2 && !s.key && !s.press) {
        s.x = s.bodyX;
        s.y = 0;
      }
      s.key = held2;
    }
    wake();
  };
  window.addEventListener("keydown", key, true);
  window.addEventListener("keyup", key, true);
  window.addEventListener(
    "focusout",
    () => {
      for (const s of lights.values()) s.key = false;
      wake();
    },
    true
  );
  new MutationObserver(invalidateAll).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "data-theme", "style"]
  });
  new MutationObserver(invalidateAll).observe(document.body, { attributes: true, attributeFilter: ["data-theme"], subtree: true });
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", invalidateAll);
  window.addEventListener("resize", invalidateAll, { passive: true });
  glCanvas.addEventListener("webglcontextlost", () => {
    dead = true;
    for (const v of views) {
      v.lost();
      v.ctx.clearRect(0, 0, v.canvas.width, v.canvas.height);
    }
    for (const [v, p] of pulls) {
      const host = hostOf(v);
      v.held = false;
      if (host && p.moved) host.style.translate = "";
      if (host && p.scaled) host.style.scale = "";
    }
    pulls.clear();
    startCoast();
    engine = void 0;
  });
  return {
    add: (v) => {
      views.add(v);
      meltsChanged = true;
      wake();
    },
    remove: (v) => {
      views.delete(v);
      lights.delete(v);
      flashes.delete(v);
      if (v.button === true) {
        meltsChanged = true;
        wake();
      }
      nears.delete(v);
      shownButtons.delete(v);
      v.near = void 0;
      const pulled = pulls.get(v);
      if (pulled) {
        pulls.delete(v);
        v.held = false;
        const host = hostOf(v);
        if (host && pulled.moved) host.style.translate = "";
        if (host && pulled.scaled) host.style.scale = "";
      }
      const a = mirrored.get(v);
      if (a) {
        mirrored.delete(v);
        turning.delete(v);
        clearTimeout(a.timer);
        gl.deleteTexture(a.pic.tex);
        gl.deleteTexture(a.was.tex);
        gl.deleteTexture(a.next.tex);
      }
      const p = painted.get(v);
      if (!p) return;
      painted.delete(v);
      gl.deleteTexture(p.back.tex);
      gl.deleteTexture(p.front.tex);
    },
    wake,
    light: (v, how) => {
      if (v.button === true || how?.press) flash(v, void 0, void 0, void 0, how?.on, how?.press === true && v.button !== true, how?.brief);
      else flash(v, void 0, void 0, how?.on ?? hostOf(v) ?? void 0, void 0, false, how?.brief);
    },
    lit: (v) => (flashes.get(v)?.glow.x ?? 0) > 4e-3 || (lights.get(v)?.glow.x ?? 0) > 4e-3,
    drive: (step) => {
      drivers.add(step);
      if (dead) startCoast();
      else wake();
      return () => void drivers.delete(step);
    },
    resolveColor
  };
}
function getGlassEngine() {
  if (typeof window === "undefined") return null;
  if (engine === void 0) engine = createEngine();
  return engine;
}
var GLOW, MIRROR, GLOW_SMALL, GLOW_BRIEF, MORPH_GLOW, MORPH_GLOW_SMALL, LIGHT, SPRINGS, PULL, COHESION, BUD, HANDED_ON, QUICK, tempoNow, tempoListeners, glassTempo, tempoOf, TEMPO_CSS, GOOEY, MORPH, MENU, lerp2, clamp, smooth, mixRgb, rgbCss, isVisibleColor, DESIGN_HEIGHT, DROP_NAMES, VERTEX, MIX, FRAGMENT, engine;
var init_engine = __esm({
  "vendor/liquid-glass/engine.ts"() {
    "use strict";
    GLOW = {
      /** One press, at the centre of the light. Presses that land before the last has faded add up, to `stack` presses at most. */
      amount: 3.55,
      stack: 3,
      /**
       * A choice made inside an open surface: this much of a press, and a light of its own size. It
       * is a wide, soft light around the choice (`selectReach` at first, `selectSpread` more as it
       * fades, both × the control's height) and it leaves as the surface starts back in.
       */
      select: 0.45,
      selectReach: 1.6,
      selectSpread: 1.2,
      /** A choice's light is gone once the surface is this far back in (0–1 of the way open; higher = it leaves sooner). */
      selectLeave: 0.5,
      /** The light's reach at first, and how much further it spreads as it fades (both × the control's height). */
      reach: 1.65,
      spread: 3,
      /** It stays for at least this long (seconds), comes up at `riseSpeed`, fades at `fadeSpeed` and spreads at `spreadSpeed` (springs: higher = faster). */
      hold: 0.2,
      riseSpeed: 60,
      fadeSpeed: 5.5,
      spreadSpeed: 5,
      /**
       * The press that opens a surface: its light grows with the surface until it covers it whole
       * (its reach ends at `cover` × the surface's diagonal). It lets go once the surface is this
       * far open (0–1) and fades at `coverFadeSpeed`: a flash, not a wash.
       */
      cover: 0.9,
      coverUntil: 0.1,
      coverFadeSpeed: 10,
      /** How much of the light spills past an open surface's edge (0 = none). */
      halo: 0.35
    };
    MIRROR = {
      /**
       * How much of a neighbour shows on the rim's line (1 at most: the line is the rim light's own,
       * as thin as the one that leans towards the cursor), and in the band that begins inside it.
       */
      line: 1,
      band: 0.7,
      /**
       * How deep that band goes: this × the glass's shorter half (or its reach, on taller glass).
       * The rim's edge looks `reach` far; the look shortens with depth and ends here, so a
       * neighbour's picture fills the band where it is near and thins out where the rim turns
       * away from it: a crescent on a round glass.
       */
      depth: 0.58,
      /** How fast the picture fades from the rim inwards, an exponent (1 = evenly, higher = it keeps closer to the rim). */
      fall: 1,
      /** How soft the picture is: the patch each point gathers, × the reach (0 = a sharp mirror). */
      soft: 1,
      /** How much more than its plain difference from the surface a neighbour counts. */
      gain: 1.8,
      /** How much a darker neighbour dims the rim (× the above; 0 = not at all). */
      dim: 0.65,
      /**
       * Glass that lies on a picture (a photo, a coloured block) mirrors what differs from that
       * picture, not from the page: what is under it shows through and is no neighbour, so the tint
       * covers the glass to its edge. The picture counts from this much difference from the page's
       * surface (0–1; below it, it is a neighbour's colour reaching in), and in full from `underFull`.
       */
      under: 0.08,
      underFull: 0.24,
      /** How far the rim's edge looks: this × the glass's height, between `reachMin` and `reachMax` px. */
      reach: 0.55,
      reachMin: 24,
      reachMax: 96,
      /** What a point gathers along its look: shares from its near part, from further out and from its far end. */
      near: 0.25,
      mid: 0.35,
      far: 0.4,
      /** The rim light's far side: its brightness (× the lit side's), and how much of the surroundings' colour it takes (0 = always white). */
      bounce: 0.6,
      tint: 1,
      /**
       * A new picture of the surroundings does not take the old one's place at once: the rim goes
       * over to it in this long (ms), slowly out of the old colours and slowly into the new ones, as
       * a breath (0 = at once). The two pictures are mixed into the one the glass reads, a few
       * thousand texels: the glass itself reads no more than before. A picture that shows what the
       * last one showed starts nothing.
       */
      fade: 600
    };
    GLOW_SMALL = { ...GLOW, reach: 0.7, spread: 0.7, riseSpeed: 24, coverUntil: 0.5 };
    GLOW_BRIEF = { hold: 0.05, riseSpeed: 90, fadeSpeed: 11, spreadSpeed: 10 };
    MORPH_GLOW = { ...GLOW, stack: 3.5, hold: 0.5 };
    MORPH_GLOW_SMALL = { ...GLOW_SMALL, stack: MORPH_GLOW.stack, hold: MORPH_GLOW.hold };
    LIGHT = {
      on: true,
      /** How white the glass is under the pointer at full light (0–1): on a light page, and on a dark one. */
      strength: 0.3,
      strengthDark: 0.16,
      /** How much of the full light a press brings. */
      press: 1,
      /** The light's radius: `size ×` the glass's longer side, between `sizeMin` and `sizeMax` px. */
      size: 0.9,
      sizeMin: 36,
      sizeMax: 180,
      /** A press comes up in about `rise` seconds, overshooting a little (`riseBounce`: 0 = none), and sinks back in `fade` seconds, without bounce. */
      rise: 0.24,
      riseBounce: 0.2,
      fade: 0.42
    };
    SPRINGS = {
      press: { omega: 16, zeta: 0.6 },
      hoverX: { omega: 17, zeta: 0.42 },
      hoverY: { omega: 12, zeta: 0.34 },
      /** A droplet separating from the body: slow, one small overshoot. */
      dropletOut: { omega: 5, zeta: 0.72 },
      /** The droplet melting back in (pointer leaves or presses). */
      dropletIn: { omega: 13, zeta: 0.7 },
      /** A row of droplets budding off (BUD): the body pulling back, a droplet on its way out, and all of it going back in. */
      budBody: { omega: 9, zeta: 0.6 },
      budOut: { omega: 10.8, zeta: 0.75 },
      budIn: { omega: 31.46, zeta: 1 },
      /** A lens sliding to the newly selected option. */
      slide: { omega: 14, zeta: 0.75 },
      /** A dragged lens following the finger. */
      drag: { omega: 40, zeta: 0.999 }
    };
    PULL = {
      on: true,
      /**
       * Glass whose longer side is at most this (px) is small: it follows the pointer from the point
       * it was pressed at. Larger glass moves only once the pointer is past its edge, by how far past.
       */
      smallUntil: 72,
      /** The furthest the pull moves small glass, px: `smallReach + smallReachPerPx × its longer side`. */
      smallReach: 4,
      smallReachPerPx: 0.15,
      /** The same for larger glass, `reachMax` at most. */
      reach: 3,
      reachPerPx: 0.04,
      reachMax: 10,
      /** How fast the band stiffens: 0.55 is a scroll view's. */
      resistance: 0.55,
      /** Following the pointer takes `follow + followPerPx × the longer side` seconds, without bounce (larger glass is heavier). */
      follow: 0.18,
      followPerPx: 5e-4,
      /** Let go: back to rest in about `release` seconds, overshooting like gel (`releaseBounce`: 0 = none, towards 1 = more). */
      release: 0.5,
      releaseBounce: 0.42,
      /**
       * The stretch along one axis: `stretch × the pull ÷ the glass's size that way`, plus
       * `stretchPerSpeed ×` the pull's own speed and `stretchPerDrift ×` the speed the glass's place
       * on the page moves at (px/s). Small glass stretches by `smallStretchMax` at most, larger by
       * `stretchMax`. Across, the glass thins by the square root of the stretch.
       */
      stretch: 0.5,
      stretchPerSpeed: 7e-5,
      stretchPerDrift: 5e-5,
      smallStretchMax: 0.2,
      stretchMax: 0.12,
      /** The drift speed is smoothed in at this rate while held, and dies out at `driftOut` (per second). */
      driftIn: 12,
      driftOut: 10
    };
    COHESION = {
      on: true,
      /**
       * How soft the bridge is: `reach ×` the shorter glass's height, between `reachMin` and
       * `reachMax` px. Two glasses begin to melt once the gap between them is under this (it eases in
       * until the gap is half of it), and join into one once the gap is under half of it.
       */
      reach: 1.2,
      reachMin: 2,
      reachMax: 6,
      /**
       * How much of the light of a press on one glass runs on into a glass it has melted into, once
       * the bridge between them has some body (0 = none: each keeps its own light; 1 = all of it, as
       * one body). Short of that, the light crosses only where the two meet.
       */
      light: 0.07,
      /** That light fades as it goes into the other glass, as a reflection would: it is down to a third this far from where the two meet (× that glass's half height). */
      lightFade: 1
    };
    BUD = {
      /**
       * The body has pulled back for this long (seconds) before the first droplet shows. The others
       * follow it together, `lead` later, each of them `stagger` after the one before: the first is
       * out and free of the body while the rest are still a small cluster at its end.
       */
      wait: 0.117,
      lead: 0.05,
      stagger: 0.02,
      /** Where the others start from: this share of the way from the first droplet's place to their own (0 = all out of the first, 1 = each in its place). */
      from: 0.5,
      /** A droplet's size as it comes out (× its own). It is full size this far along its way (0–1), each one after the first that much later. */
      seed: 0.35,
      grown: 0.55,
      grownStep: 0.05,
      /** The furthest a droplet swings past its place (× its way there). The canvas keeps room for it. */
      overshoot: 0.06,
      /** The bridge between a droplet and what it buds from: its softness at most, × the glass's height at rest. */
      softness: 0.26
    };
    HANDED_ON = /* @__PURE__ */ new WeakSet();
    QUICK = {
      /** The stretch (Select, Dropdown Menu): 2.12 × as fast opening (in place by 250 ms), 1.12 × closing (gone by 200 ms). */
      stretch: { open: 2.12, close: 1.12 },
      /** The morph (Popover, Dropdown Menu `over`): the way down included, in place by 250 ms; back in by 200 ms. */
      morph: { open: 3.4, close: 2.08 },
      /** The growing menu (Menu): MENU.open and MENU.close in place of Glass HQ's 0.42 and 0.32. */
      menu: { open: 0.4, close: 0.27 }
    };
    tempoNow = "default";
    tempoListeners = /* @__PURE__ */ new Set();
    glassTempo = () => tempoNow;
    tempoOf = (own) => own ?? tempoNow;
    TEMPO_CSS = `[data-glass-tempo=quick]{--glass-swap-time:.25s;--glass-swap-ease:cubic-bezier(0.23,1,0.32,1);--glass-letter-time:.25s;--glass-letter-ease:cubic-bezier(0.23,1,0.32,1)}
[data-glass-tempo=default]{--glass-swap-time:.38s;--glass-swap-ease:cubic-bezier(.2,.8,.2,1);--glass-letter-time:.4s;--glass-letter-ease:ease-out}`;
    GOOEY = {
      /** How heavy the two halves are. Heavier glass is thrown less by a jolt and swings back slower. */
      weight: 6,
      /** The panel opening: speed, and damping (below 1 it overshoots as it lands). */
      openSpeed: 11,
      openDamping: 1,
      /** Closing replays the opening backwards, at closeSpeed / openSpeed × its pace (equal = the same pace). */
      closeSpeed: 26,
      /** The panel lets go of the trigger once it is this far open (0–1). */
      detachAt: 0.1,
      /** How fast the neck thins once it lets go (lower = a slower snap). */
      snapSpeed: 5.6,
      /** Bridge softness in px at full strength, and how far the panel leans back towards the trigger. */
      neckSoftness: 50,
      neckPull: 11,
      /** The jolt when the neck snaps: its strength, how fast it swings, how soon it dies out (higher = sooner). */
      kick: 6,
      recoilSpeed: 4,
      recoilDamping: 1,
      /** How far each half is thrown by a jolt, and how far the trigger sags while attached (px). */
      triggerJolt: 0,
      panelJolt: 0,
      triggerSag: 6,
      /** The list: how far open the panel is when the first option appears (0–1), the delay between options and each one's fade (seconds). */
      itemsAt: 0.85,
      itemsGap: 0.06,
      itemsFade: 0.22,
      /**
       * Small controls only: a single icon, or a label of about five letters (up to roughly twice as
       * wide as they are tall). The bridge is as wide as the whole control there, so it gets its own
       * softness in px (in place of neckSoftness), a fade of that softness towards the control's far
       * edge (0–1, and how far in it recovers, × the height) and a neck no thinner than this × the
       * height, at first and once it has gathered. Wider controls keep the values above.
       */
      smallNeckSoftness: 14,
      smallEdgeFade: 1,
      smallEdgeReach: 0.5,
      smallNeck: 0.6,
      smallNeckWide: 1.2
    };
    MORPH = {
      /** The side that grows the most: its speed, and damping (below 1 it lands past the surface and comes back). */
      openSpeed: 30,
      openDamping: 1,
      /** The other side follows on a slower spring with more bounce. */
      crossSpeed: 16,
      crossDamping: 0.58,
      /**
       * While the first side runs ahead of the other, the glass is this much thinner across (× how
       * far ahead, 0–1); as the other catches up and passes it, as much wider.
       */
      pinch: 0,
      /** Corners, frost and the content's focus follow at this speed, without a bounce. */
      calmSpeed: 12,
      /** Closing replays the opening backwards, at this × its pace. */
      closePace: 1.7,
      /** The control's label is gone once the surface is this far out (0–1). */
      labelOut: 0.02,
      /** The content fades in with the calm follow, and is fully visible once that is this far (0–1). */
      contentFade: 0.75,
      /** How soft the label gets as it goes, and the content as it starts (a blur, CSS px). */
      labelBlur: 0,
      contentBlur: 5.5,
      /** How much of the surface's growth the content takes: 1 = it is as small as the glass is, 0 = full size from the start, only cut to the glass. */
      zoom: 1,
      /**
       * Not gooey: the surface and the control are two shapes laid over each other, with a clean
       * edge where they meet. `gooey: 1` melts them there instead, by `softness` CSS px.
       */
      gooey: 0,
      softness: 40,
      /** How the surface starts, in the control's middle: 0 = a circle as tall as the control, 1 = the control's own box. */
      seed: 1,
      /** It stays round all the way until the calm follow is this far (0–1); its own corners come after. */
      cornersFrom: 0.3,
      /**
       * Its weight. At the press the control is thrown down (`kick`: how hard; `throw`: how far a
       * throw of 1 carries it, CSS px) and swings back at `swingSpeed`, dying out by `swingDamping`
       * (below 1 it swings to and fro). Heavier glass is thrown less and swings slower.
       */
      weight: 8,
      kick: 8,
      swingSpeed: 17.5,
      swingDamping: 0.6,
      throw: 80,
      /** The surface comes out this long after the press (seconds): the control is thrown first. */
      openDelay: 0.1,
      /**
       * The surface's way into place: as it grows it is carried up to `drop` CSS px above its place
       * (negative: below), and comes down `dropDelay` seconds after the press on a soft spring
       * (`dropSpeed`; `dropDamping` 1 = no bounce). 0 px = it grows where it is.
       */
      drop: 60,
      dropDelay: 0.2,
      dropSpeed: 9,
      dropDamping: 1,
      /** Asked to close, the surface stays as it is this long (seconds) before it goes back in. */
      closeDelay: 0,
      /**
       * `closeSoft: 1`: closing is a motion of its own (`0`: the opening played backwards). The
       * surface goes back into the control on one spring with no bounce (`closeSpeed`), slowing as it
       * lands, and the control stays still: it is not thrown, does not swell and does not light up. The content
       * does not wait for the glass: it is gone `closeFade` seconds after the close begins. A choice's
       * light comes into the control with the surface and narrows to `closeGlowReach` (× the control's
       * height) as it does, so it does not flood the control. `closeKick`:
       * with the opening played backwards, how much of the throw the control takes once the surface
       * is back in (× `kick`; 0 = it stays still).
       */
      closeSoft: 1,
      closeSpeed: 14,
      closeFade: 0.12,
      closeGlowReach: 1,
      closeKick: 1,
      /** The control's own glass (clear, lit) gives way to the card's between these two points of the calm follow (0–1). */
      frostFrom: 0,
      frostTo: 0.05
    };
    MENU = {
      /**
       * The opening spring's period in seconds (`open`); it lands a little past the menu (`openBounce`:
       * 0 = not at all, towards 1 = more). 0.94 settles in about 0.59 s, as Popover's shape does.
       */
      open: 0.94,
      openBounce: 0.18,
      /** Closing: the same, on its own spring. 0.56 settles in about 0.42 s, as Popover's closing does. */
      close: 0.56,
      closeBounce: 0.1,
      /**
       * The side the menu lies on leads and the other follows, both as exponents: the leading side
       * goes as 1 − (1 − p)^lead, the other as p^follow (1 and 1: both sides grow evenly).
       */
      lead: 1.6,
      follow: 1.4,
      /**
       * On the way the corners stay round: no tighter than `round` × the shape's shorter side, until
       * the motion is `roundFrom` of the way (0–1), easing to the menu's own corners by `roundUntil`.
       */
      round: 0.34,
      roundFrom: 0.35,
      roundUntil: 0.8,
      /** The control's label goes between these two points of the way (0–1), softening by `labelBlur` CSS px. */
      labelFrom: 0.02,
      labelTo: 0.3,
      labelBlur: 3,
      /** The menu's content shows between these two points, coming out of a blur of `contentBlur` CSS px (0 = none: the cheapest). */
      contentFrom: 0.4,
      contentTo: 0.9,
      /** Closing, the content does not wait for the glass: it is gone this long (seconds) after the close begins. */
      closeFade: 0.12,
      contentBlur: 6,
      /** The control's glass (clear, lit) gives way to the card's between these two points. Done by `labelTo`, so the label is gone before the menu's layer takes the glass over. */
      frostFrom: 0,
      frostTo: 0.3
    };
    lerp2 = (a, b, t) => a + (b - a) * t;
    clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
    smooth = (a, b, v) => {
      const t = clamp((v - a) / (b - a));
      return t * t * (3 - 2 * t);
    };
    mixRgb = (a, b, t) => [lerp2(a[0], b[0], t), lerp2(a[1], b[1], t), lerp2(a[2], b[2], t)];
    rgbCss = (c) => `rgb(${Math.round(c[0] * 255)} ${Math.round(c[1] * 255)} ${Math.round(c[2] * 255)})`;
    isVisibleColor = (c) => !!c && c !== "transparent" && !/rgba\(.*,\s*0\)$/.test(c) && !/\/\s*0\)$/.test(c);
    DESIGN_HEIGHT = 120;
    DROP_NAMES = ["uDrops[0]", "uDrops[1]", "uDrops[2]", "uDrops[3]"];
    VERTEX = `#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }
`;
    MIX = `#version 300 es
precision highp float;
uniform sampler2D uWas, uNext;
uniform vec4 uMix;
out vec4 o;
void main() {
  vec2 st = gl_FragCoord.xy / vec2(textureSize(uNext, 0)) + uMix.xy;
  o = mix(textureLod(uWas, st, 0.0), texelFetch(uNext, ivec2(gl_FragCoord.xy), 0), uMix.z);
}
`;
    FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uSize, uCenter, uHalf, uLightDir;
uniform float uUnit, uDevicePx, uRadius, uBevel, uBodyX, uBand, uFieldRadius;
// The body's four corners, where they differ (GlassLens.corners): top left, top right, bottom
// right, bottom left. uCorners is their radius, uFieldCorners the radius the bend follows at each
// (as uRadius and uFieldRadius, which all four equal on every other glass).
uniform vec4 uCorners, uFieldCorners;
uniform vec3 uDrop;
// More droplets (GlassLens.droplets), four at most: centre, radius, bridge softness.
uniform vec4 uDrops[4];
uniform float uDropCount;
uniform vec4 uBlob;
uniform vec2 uBlobShape, uBlobNeck, uBlobFade;
uniform float uRim, uCaustic, uInner, uTopRefl, uTopBase, uRimWidth, uFresnel;
uniform float uShadow, uShadowSoft, uShadowOffset, uShadowFlush;
uniform float uLightMix, uEdgeClear;
uniform vec3 uSurface, uColor, uBorder;
uniform float uBorderWidth, uBorderAlpha;
// An outline (GlassLens.outline): its colour and opacity, and its width.
uniform vec4 uOutline;
uniform float uOutlineWidth;
uniform sampler2D uBack, uFront;
uniform float uTextured, uRefract, uMag, uDisp, uBlurCenter, uBlurEdge, uBlurShift, uFrost, uFrostBlur, uFrostMix;
uniform float uFrostEdge, uSaturation, uBendCurve, uEdgeBand;
uniform vec2 uRadial;
uniform vec4 uBezel;
uniform float uBezelShine;
uniform vec4 uGlow;
uniform vec2 uGlowHalo;
uniform float uGlowBlob;
uniform vec4 uLight;
uniform vec4 uBlobMat;
uniform vec4 uBlobLine;
uniform vec4 uBlobLook;
// The frost of large glass, worked out beforehand at a fraction of the size (FROST_PASS in the
// engine). uFrostPass.x: 0 = no such picture, the frost is worked out here as ever; 1 = this draw
// is that picture; 2 = this draw reads it. Then how many pixels one of its texels covers each
// way, and 1 / (that x the picture's size), to find a pixel in it.
uniform sampler2D uFrostPic;
uniform vec4 uFrostPass;
// How many halvings smaller the picture of the page was painted (BACK_SKIP in the engine): its
// mip levels are read that many lower.
uniform float uBackSkip;
uniform float uCssPx;
uniform sampler2D uAround;
uniform vec4 uAroundBox;
uniform float uAroundScale, uReach;
uniform vec4 uMirror, uSeen;
uniform vec2 uBounce;
uniform float uFall, uSoft;
uniform vec2 uUnder;
// The glass this one melts into (COHESION), up to four, in this glass's design units. uNear: centre
// (from the lens centre) and half size. uNearShape: corner radius, the radius its bend follows (as
// uFieldRadius), the bridge's softness, bevel. What the two share across the bridge: uNearTint
// (tint colour and how much of it covers clear glass, or the colour of tinted glass), uNearLine
// (rim line colour and opacity), uNearLook (bend, 1 = clear, rim line width, cursor light angle),
// uNearShade (shadow, its softness and offset, its design unit in this glass's), uNearMirror (as
// uMirror.z, uReach and uSoft, and how much it mirrors, \xD7 this glass's) and the light of a press,
// uNearGlow and uNearLight (as uGlow and uLight).
// uNearPair: 1 = that glass's canvas lies over this one's; how joined the two are (0 = apart, 1 =
// the bridge between them has some body: the light of a press on either fills both).
uniform float uNearCount;
uniform vec4 uNear[4], uNearShape[4], uNearTint[4], uNearLine[4], uNearLook[4], uNearShade[4], uNearMirror[4], uNearGlow[4], uNearLight[4];
uniform vec2 uNearPair[4];
// How far the light of a press runs into the glass it reaches before it has faded (\xD7 its half height).
uniform float uNearFade;
out vec4 outColor;

// design units -> texture uv (textures are uploaded flipped: top row at v = 1)
vec2 toUv(vec2 d) {
  vec2 q = d * uUnit;
  return clamp(vec2(q.x / uSize.x, 1.0 - q.y / uSize.y), vec2(0.0005), vec2(0.9995));
}
vec3 backdrop(vec2 st, float lod) {
  vec4 c = textureLod(uBack, st, max(lod - uBackSkip, 0.0));
  return c.rgb + (1.0 - c.a) * uSurface;
}
// What surrounds the glass (GlassLens.reflection), at a point of the canvas in design units and
// blurred over spread. Where the picture is empty, or there is none, it is the surface colour.
vec3 around(vec2 d, float spread) {
  vec2 st = clamp((d - uAroundBox.xy) / uAroundBox.zw, vec2(0.002), vec2(0.998));
  vec4 c = textureLod(uAround, vec2(st.x, 1.0 - st.y), log2(max(spread * uAroundScale, 1.0)));
  return c.rgb + (1.0 - c.a) * uSurface;
}
// Frosted glass: the backdrop under a gaussian blur of deviation sigma (design units),
// gathered from 32 taps on a golden-angle spiral out to 2.5 deviations. Each tap reads a
// mip about as wide as the gap between taps, so the frost stays smooth while the backdrop moves.
vec3 frosted(vec2 p, float sigma) {
  float lod = max(log2(sigma * 0.8 * uUnit) - 0.5, 0.0);
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int i = 0; i < 32; i++) {
    float f = float(i) + 0.5;
    float r = sqrt(f / 32.0) * 2.5 * sigma;
    float a = f * 2.39996323;
    float w = exp(-0.5 * r * r / (sigma * sigma));
    sum += backdrop(toUv(p + r * vec2(cos(a), sin(a))), lod) * w;
    total += w;
  }
  return sum / total;
}
// The sharp bend: the backdrop at p pushed by bend, its colours split slightly.
vec3 bent(vec2 p, vec2 bend, float split, float lod) {
  return vec3(
    backdrop(toUv(p + bend * (1.0 + split)), lod).r,
    backdrop(toUv(p + bend), lod).g,
    backdrop(toUv(p + bend * (1.0 - split)), lod).b);
}
float roundRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
// The body: a rounded box with a radius of its own in each corner. (The four distances agree
// where the quadrants meet: away from a corner, a rounded box does not depend on its radius.)
float bodyRect(vec2 p, vec4 r) {
  return roundRect(p, uHalf, p.x < 0.0 ? (p.y < 0.0 ? r.x : r.w) : (p.y < 0.0 ? r.y : r.z));
}
float melt(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (a - b) / k, 0.0, 1.0);
  return mix(a, b, h) - k * h * (1.0 - h);
}
// The glass shape: a pill body, smoothly unioned with a separating droplet.
float bodyShape(vec2 p) {
  float body = bodyRect(p - vec2(uBodyX, 0.0), uCorners);
  if (uDrop.y > 0.0) {
    float d = length(p - vec2(uDrop.x, 0.0)) - uDrop.y;
    float k = max(uDrop.z, 1e-3);
    float h = clamp(0.5 + 0.5 * (d - body) / k, 0.0, 1.0);
    body = mix(d, body, h) - k * h * (1.0 - h);
  }
  // A row of droplets: each melts into the body and the droplets before it, so they leave as a chain.
  for (int i = 0; i < 4; i++) {
    if (float(i) >= uDropCount) break;
    body = melt(length(p - uDrops[i].xy) - uDrops[i].z, body, max(uDrops[i].w, 1e-3));
  }
  return body;
}
// ...and with the optional second box (uBlobShape.y = its bridge softness, 0 = none).
float blobSoft(vec2 p) {
  float k = uBlobShape.y;
  if (uBlobNeck.y > 0.0) {
    float n = (p.x - uBlobNeck.x) / uBlobNeck.y;
    // A peaked falloff: as the softness drops, the bridge thins into a thread before it breaks.
    k *= exp(0.2 - sqrt(n * n + 0.04));
  }
  // On a small body the bridge belongs to the side that faces the second box: towards the far
  // edge the softness fades out (uBlobFade: how much, and how far in), or it raises a ridge there.
  if (uBlobFade.x > 0.0) {
    float back = smoothstep(-uHalf.y, -uHalf.y + 2.0 * uHalf.y * max(uBlobFade.y, 0.01), p.y * sign(uBlob.y));
    k *= mix(1.0, back, uBlobFade.x);
  }
  return max(k, 1e-3);
}
// The glass's own shape: the body, its droplet and its blob.
float selfShape(vec2 p) {
  float s = bodyShape(p);
  if (uBlobShape.y <= 0.0) return s;
  return melt(roundRect(p - uBlob.xy, uBlob.zw, uBlobShape.x), s, blobSoft(p));
}
// A glass this one melts into (COHESION): a rounded box.
float nearBox(int i, vec2 p) {
  return roundRect(p - uNear[i].xy, uNear[i].zw, uNearShape[i].x);
}
// The shape: its own, melted into every glass within reach.
float shape(vec2 p) {
  float s = selfShape(p);
  for (int i = 0; i < 4; i++) {
    if (float(i) >= uNearCount) break;
    s = melt(nearBox(i, p), s, max(uNearShape[i].z, 1e-3));
  }
  return s;
}
// What casts the drop shadow: the body alone once a blob has a glass of its own.
float caster(vec2 p) {
  return uBlobShape.y > 0.0 && uBlobLine.z > 0.5 ? bodyShape(p) : shape(p);
}
// The body with corners at least as round as the bend is deep (see uBand in main).
float field(vec2 p) {
  float f = bodyRect(p - vec2(uBodyX, 0.0), uFieldCorners);
  if (uBlobShape.y > 0.0) f = melt(roundRect(p - uBlob.xy, uBlob.zw, uBlobShape.x), f, blobSoft(p));
  for (int i = 0; i < 4; i++) {
    if (float(i) >= uNearCount) break;
    f = melt(roundRect(p - uNear[i].xy, uNear[i].zw, uNearShape[i].y), f, max(uNearShape[i].z, 1e-3));
  }
  return f;
}
// The reference darkens linear colour; on sRGB values the same factor is k^(1/2.2).
float dim(float k) { return pow(clamp(k, 0.0, 1.0), 1.0 / 2.2); }
vec3 dim(vec3 k) { return pow(clamp(k, 0.0, 1.0), vec3(1.0 / 2.2)); }
float height(vec2 p, float bevel) {
  float t = pow(clamp(-shape(p) / bevel, 0.0, 1.0), 1.0 / 1.4);
  return sqrt(1.0 - (1.0 - t) * (1.0 - t));
}
// Radial bend (the SVG card's): towards the centre, strongest at the rim, fading over the
// half size. uRadial is the full bend per axis (design units); uEdgeBand / 0.35 = bendDepth.
float radialRatio(float d) {
  return clamp(1.0 - abs(d) / (min(uHalf.x, uHalf.y) * uEdgeBand / 0.35), 0.0, 1.0);
}
// d = shape(q): the caller has it already.
vec2 radialBend(vec2 q, float d) {
  vec2 c = q - vec2(uBodyX, 0.0);
  float k = pow(radialRatio(d), uBendCurve) * smoothstep(1.5 * uCssPx, -0.5 * uCssPx, d);
  return -c / max(length(c), 1e-4) * k * uRadial;
}
// Frost after the bend: every tap is bent on its own, and taps outside the glass are left
// out (the SVG filter saw nothing beyond the card), so the rim keeps its colour.
vec3 frostedRadial(vec2 q, float dq, float sigma) {
  float lod = max(log2(sigma * 0.8 * uUnit) - 0.5, 0.0);
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int i = 0; i < 32; i++) {
    float f = float(i) + 0.5;
    float r = sqrt(f / 32.0) * 2.5 * sigma;
    float a = f * 2.39996323;
    vec2 t = q + r * vec2(cos(a), sin(a));
    // One shape per tap: it masks the tap and bends it.
    float dt = shape(t);
    float w = exp(-0.5 * r * r / (sigma * sigma)) * step(dt, 0.0);
    sum += backdrop(toUv(uCenter + t + radialBend(t, dt)), lod) * w;
    total += w;
  }
  return total > 1e-4 ? sum / total : backdrop(toUv(uCenter + q + radialBend(q, dq)), lod);
}
// How much of the frost this deep in the glass is read from the picture (0 = worked out here).
// Within four of the picture's texels of the rim it is worked out in full: it changes too fast
// there for a smaller picture. The picture fades in over the inner half of that band.
float frostDeep(float d) {
  if (uFrostPass.x < 1.5) return 0.0;
  float band = 4.0 * uFrostPass.y * uDevicePx;
  return 1.0 - smoothstep(-band, -0.5 * band, d);
}
vec3 frostPicture() {
  return texture(uFrostPic, gl_FragCoord.xy * uFrostPass.zw).rgb;
}

void main() {
  // The frost's own pass draws one texel for every uFrostPass.y pixels each way, and a little
  // past the rim, so that a pixel on the rim finds its neighbours in the picture.
  bool pre = uFrostPass.x > 0.5 && uFrostPass.x < 1.5;
  vec2 fc = pre ? gl_FragCoord.xy * uFrostPass.y : gl_FragCoord.xy;
  float frostReach = pre ? 1.0 + 2.0 * uFrostPass.y * uDevicePx : 1.0;
  vec2 px = vec2(fc.x, uSize.y - fc.y);
  vec2 local = px / uUnit - uCenter;
  float dist = shape(local);

  // Melted into other glass (COHESION), both canvases draw one body: each its own side of the line
  // where the two glasses are as near (side: how much nearer the nearest neighbour is here). What
  // the look depends on is shared across the bridge: a neighbour takes r / (1 + \u03A3 r) of it, none
  // deep in this glass, half on that line, all of it deep in its own glass. Both canvases work out
  // the same values on the line, so it does not show. Without neighbours, each is this glass's own.
  float side = -1.0;
  float share = 1.0;
  float mine = dist;
  float nearTotal = 1.0;
  float nearT[4] = float[4](0.0, 0.0, 0.0, 0.0);
  float nearD[4] = float[4](0.0, 0.0, 0.0, 0.0);
  float scale = 1.0;
  float bevel = uBevel;
  float refract = uRefract;
  float blurShift = uBlurShift;
  float shadowAmount = uShadow;
  float shadowSoft = uShadowSoft;
  float shadowOffset = uShadowOffset;
  float ny = local.y / uHalf.y;
  float nx = (local.x - uBodyX) / uHalf.x;
  float ly = local.y;
  vec2 lightDir = uLightDir;
  vec3 lineColor = uBorder;
  float lineAlpha = step(1e-4, uBorderWidth) * uBorderAlpha;
  float lineWidth = uBorderWidth;
  vec3 mirrorShape = vec3(uMirror.z, uReach, uSoft);
  float glowNear = 0.0;
  float lightNear = 0.0;
  float ownLight = 1.0;
  if (uNearCount > 0.0) {
    mine = selfShape(local);
    float nearest = 1e9;
    float sumScale = 1.0;
    float sumBevel = uBevel;
    float sumRefract = uRefract;
    vec3 sumShadow = vec3(uShadow, uShadowSoft, uShadowOffset);
    vec3 sumPlace = vec3(ny, nx, ly);
    vec2 sumDir = uLightDir;
    vec3 sumLine = uBorder * lineAlpha;
    float sumAlpha = lineAlpha;
    float sumWidth = uBorderWidth * lineAlpha;
    vec3 sumMirror = mirrorShape;
    float apartAll = 0.0;
    float glowJoined = 0.0;
    float lightJoined = 0.0;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      float d = nearBox(i, local);
      nearD[i] = d;
      nearest = min(nearest, d);
      // How far this point has gone over to the neighbour: 0 to 1 across the bridge's softness.
      float t = clamp(0.5 + (mine - d) / max(uNearShape[i].z, 1e-3), 0.0, 1.0);
      nearT[i] = t;
      float r = t / max(1.0 - t, 1e-4);
      nearTotal += r;
      vec4 n = uNear[i];
      sumScale += r * uNearShade[i].w;
      sumBevel += r * uNearShape[i].w;
      sumRefract += r * uNearLook[i].x;
      sumShadow += r * uNearShade[i].xyz;
      sumPlace += r * vec3((local.y - n.y) / n.w, (local.x - n.x) / n.z, local.y - n.y);
      sumDir += r * vec2(cos(uNearLook[i].w), sin(uNearLook[i].w));
      float a = uNearLine[i].w;
      sumLine += r * a * uNearLine[i].rgb;
      sumAlpha += r * a;
      sumWidth += r * a * uNearLook[i].z;
      sumMirror += r * uNearMirror[i].xyz;
      // The light of a press on either glass: shared like the rest while they are apart, and all of
      // it everywhere once they are joined, so it runs on through the whole body.
      // ...fading as it goes deeper into this glass from the line between them, as a reflection would.
      float join = uNearPair[i].y * exp(-max(d - mine, 0.0) / max(uHalf.y * uNearFade, 0.5));
      float apart = r * (1.0 - join);
      apartAll += apart;
      vec2 gd = (local - uNearGlow[i].xy) / max(uNearGlow[i].z, 1.0);
      float glow = uNearGlow[i].w * exp(-dot(gd, gd));
      float light = uNearLight[i].w * max(1.0 - length(local - uNearLight[i].xy) / max(uNearLight[i].z, 1e-3), 0.0);
      glowNear += apart * glow;
      lightNear += apart * light;
      glowJoined += join * glow;
      lightJoined += join * light;
    }
    side = mine - nearest;
    share = clamp(0.5 - side / (4.0 * uDevicePx), 0.0, 1.0);
    // Lengths built into the look (in design units) follow the shared design unit.
    scale = sumScale / nearTotal;
    bevel = sumBevel / nearTotal;
    refract = sumRefract / nearTotal;
    blurShift = uBlurShift + log2(max(scale, 1e-3));
    shadowAmount = sumShadow.x / nearTotal;
    shadowSoft = sumShadow.y / nearTotal;
    shadowOffset = sumShadow.z / nearTotal;
    ny = sumPlace.x / nearTotal;
    nx = sumPlace.y / nearTotal;
    ly = sumPlace.z / nearTotal;
    if (dot(sumDir, sumDir) > 1e-6) lightDir = normalize(sumDir);
    lineAlpha = sumAlpha / nearTotal;
    if (sumAlpha > 1e-4) {
      lineColor = sumLine / sumAlpha;
      lineWidth = sumWidth / sumAlpha;
    }
    mirrorShape = sumMirror / nearTotal;
    glowNear = glowNear / nearTotal + glowJoined;
    lightNear = lightNear / nearTotal + lightJoined;
    ownLight = 1.0 - apartAll / nearTotal;
  }

  // Drop shadow: tight + ambient, kept near the glass, faded before the canvas edge.
  float vFade = smoothstep(-0.1, 0.9, ny) * 0.92 + 0.08;
  // (uShadowFlush: the shadow is whole from the edge on, with no lighter band between it and the glass.)
  float outside = mix(smoothstep(-4.0 * scale, 14.0 * scale, dist), 1.0, uShadowFlush);
  float near = 1.0 - smoothstep(-6.0 * scale, shadowSoft, caster(local - vec2(0.0, shadowOffset)));
  float far = 1.0 - smoothstep(-10.0 * scale, shadowSoft * 1.5, caster(local - vec2(0.0, shadowOffset * 1.6)));
  float border = min(min(px.x, px.y), min(uSize.x - px.x, uSize.y - px.y));
  float sh = clamp((near + far) * shadowAmount * vFade * outside, 0.0, 0.85) * smoothstep(0.0, 14.0, border);
  // One glass over the other, the upper one's shadow falls across the line between the two, onto
  // the lower one's side, and the shared place (ny) there says "above my middle: no shadow": the
  // shadow would stop at the line. So stacked glasses each cast their own shadow whole, on both
  // sides of the line, as two that have not melted do (see share below). stacked: 0 for glasses
  // side by side, where nothing of this is done, to 1 for one right over the other.
  float stacked = 0.0;
  if (uNearCount > 0.0) {
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      vec4 n = uNear[i];
      float gapX = abs(n.x - uBodyX) - uHalf.x - n.z;
      float gapY = abs(n.y) - uHalf.y - n.w;
      stacked = max(stacked, smoothstep(0.0, 1.0, (gapY - gapX) / max(min(uHalf.y, n.w), 1e-3)));
    }
    if (stacked > 0.0) {
      bool alone = uBlobShape.y > 0.0 && uBlobLine.z > 0.5;
      vec2 nearAt = local - vec2(0.0, uShadowOffset);
      vec2 farAt = local - vec2(0.0, uShadowOffset * 1.6);
      float ownNear = 1.0 - smoothstep(-6.0, uShadowSoft, alone ? bodyShape(nearAt) : selfShape(nearAt));
      float ownFar = 1.0 - smoothstep(-10.0, uShadowSoft * 1.5, alone ? bodyShape(farAt) : selfShape(farAt));
      float ownFade = smoothstep(-0.1, 0.9, local.y / uHalf.y) * 0.92 + 0.08;
      float ownOutside = mix(smoothstep(-4.0, 14.0, mine), 1.0, uShadowFlush);
      float own = clamp((ownNear + ownFar) * uShadow * ownFade * ownOutside, 0.0, 0.85) * smoothstep(0.0, 14.0, border);
      sh = mix(sh, own, stacked);
    }
  }
  vec4 outsideCol = vec4(0.0, 0.0, 0.0, 1.0 - dim(1.0 - sh));

  // Glow (see below): its strength here. It stays inside the glass unless a halo is asked for
  // (uGlowHalo: 1 = around the body, 2 = around the blob; and how much).
  float glowAt = 0.0;
  if (uGlow.w > 0.0) {
    vec2 gd = (local - uGlow.xy) / max(uGlow.z, 1.0);
    glowAt = uGlow.w * exp(-dot(gd, gd));
    if (uGlowHalo.x > 0.5) {
      // Past that edge it brightens the page the same way: the page's own colour at its
      // brightest, laid over just thick enough to lift the surface colour to L^(1 / (1 + halo)).
      float edgeDist = uGlowHalo.x > 1.5 ? roundRect(local - uBlob.xy, uBlob.zw, uBlobShape.x) : bodyRect(local - vec2(uBodyX, 0.0), uCorners);
      float halo = glowAt * uGlowHalo.y * exp(-max(edgeDist, 0.0) / 28.0) * smoothstep(0.0, 14.0, border);
      float pageL = max(dot(uSurface, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
      float pageMax = max(max(uSurface.r, uSurface.g), uSurface.b);
      float cover = clamp((pow(pageL, 1.0 / (1.0 + halo)) / pageL - 1.0) * pageMax / max(1.0 - pageMax, 1e-3), 0.0, 1.0);
      outsideCol = vec4(uSurface / max(pageMax, 1e-3) * cover, cover + outsideCol.a * (1.0 - cover));
    }
  }

  // Outside the glass the shadow (and the halo) is the whole pixel: about half of every canvas
  // stops here, before the bevel, the bend and the light are worked out.
  float aa = max(fwidth(dist), 1e-4);
  float mask = 1.0 - smoothstep(-aa, aa, dist);
  // Past the line, the neighbour's own canvas draws the body: here only this glass's share of the
  // shadow the two cast together. Along the line the two canvases cross-fade over a few px: the
  // one beneath draws its glass a little past the line, and the one above fades in over it, so
  // what little the two pictures differ by (each blurs its own picture of the page) does not show
  // as a line. cover: how much of the glass this canvas draws here.
  float cover = 1.0;
  if (uNearCount > 0.0) {
    // (Stacked, each casts its own shadow on both sides: see stacked above.)
    outsideCol *= stacked > 0.0 ? mix(share, 1.0, stacked) : share;
    float fade = 4.0 * uCssPx;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      float s = mine - nearD[i];
      if (uNearPair[i].x > 0.5) cover *= step(s, fade + 2.0 * uDevicePx);
      else cover *= smoothstep(fade, -fade, s);
    }
    if (cover <= 0.0 && !pre) {
      outColor = outsideCol * (1.0 - mask);
      return;
    }
  }
  if (mask <= 0.0 && !pre) {
    outColor = outsideCol;
    return;
  }

  // The lighting belongs to the body. A melted blob takes none of it (no reflection, inner
  // shading, rim light or caustic): its face stays flat, and the light fades out where it begins.
  float lit = 1.0;
  if (uBlobShape.y > 0.0) lit = 1.0 - smoothstep(-2.0, 8.0, bodyRect(local - vec2(uBodyX, 0.0), uCorners));
  // A blob with a glass of its own: its tint, frost and bend take over where the light leaves.
  float own = (1.0 - lit) * uBlobLine.z;
  float frostCover = mix(uFrost, uBlobMat.x, own);
  float frostBlur = mix(uFrostBlur, uBlobMat.y, own);
  float bendCurve = mix(uBendCurve, uBlobMat.z, own);
  float edgeBand = mix(uEdgeBand, uBlobMat.w, own);

  // Surface normal from the bevel height field.
  float e = 1.25 * scale;
  float h = height(local, bevel);
  vec2 grad = vec2(height(local + vec2(e, 0.0), bevel) - h, height(local + vec2(0.0, e), bevel) - h) / e;
  vec3 normal = normalize(vec3(-grad * 42.0 * scale, 1.0));
  float depth = clamp(1.0 - h, 0.0, 1.0);
  float edge = 1.0 - smoothstep(0.0, bevel * edgeBand, -dist);
  vec2 dir = normalize(vec2(shape(local + vec2(e, 0.0)) - dist, shape(local + vec2(0.0, e)) - dist) + 1e-6);

  vec3 glass;
  if (uTextured > 0.5 && uBezel.x > 0.0) {
    // Bezel bend (Glisse's optics, MIT). uBezel: the bevel's width, the pull at the very edge
    // (design units), the zoom, and how far apart the colours are read along the pull.
    // The way in from the rim turns smoothly round each corner: that of a shape whose corners
    // are at least as round as the bevel is wide (the field; see uFieldRadius).
    float fd = field(local);
    vec2 way = normalize(vec2(field(local + vec2(e, 0.0)) - fd, field(local + vec2(0.0, e)) - fd) + 1e-6);
    float x = clamp(-dist / uBezel.x, 0.0, 1.0);
    float pull = uBezel.y * (1.0 - sqrt((2.0 - x) * x));
    vec2 middle = uCenter + vec2(uBodyX, 0.0);
    vec2 base = middle + (local - vec2(uBodyX, 0.0)) / uBezel.z - way * pull;
    vec2 spread = way * pull * uBezel.w;
    // (Read apart by under a fifth of a device px, the colours are one reading.)
    bool split = dot(spread, spread) * uUnit * uUnit >= 0.04;
    if (frostBlur > 0.0 && dist < frostReach) {
      // Frosted: each colour gathers its own patch, where the weight of its readings lies.
      // (Deep in large glass it is read from the frost's own picture, as on every other bend.)
      float deep = frostDeep(dist);
      vec3 frost = deep > 0.0 ? frostPicture() : vec3(0.0);
      if (deep < 1.0) {
        vec3 here = split
          ? vec3(frosted(base + spread * 0.7778, frostBlur).r, frosted(base, frostBlur).g, frosted(base - spread * 0.7778, frostBlur).b)
          : frosted(base, frostBlur);
        frost = mix(here, frost, deep);
      }
      if (pre) {
        outColor = vec4(frost, 1.0);
        return;
      }
      glass = frost;
    } else if (split) {
      // Seven readings along the bend: red weighted to the far end, blue to the near, green
      // between, each as soft as the readings are apart, so the colours run into each other.
      float wide = max(log2(max(length(spread) * uUnit / 3.0, 1.0)), 0.0);
      vec3 a = backdrop(toUv(base + spread), wide);
      vec3 b = backdrop(toUv(base + spread * 0.6667), wide);
      vec3 c = backdrop(toUv(base + spread * 0.3333), wide);
      vec3 d = backdrop(toUv(base), wide);
      vec3 f = backdrop(toUv(base - spread * 0.3333), wide);
      vec3 g = backdrop(toUv(base - spread * 0.6667), wide);
      vec3 k = backdrop(toUv(base - spread), wide);
      glass = vec3(
        (a.r + b.r * 0.6667 + c.r * 0.3333) * 0.5,
        (b.g * 0.3333 + c.g * 0.6667 + d.g + f.g * 0.6667 + g.g * 0.3333) / 3.0,
        (f.b * 0.3333 + g.b * 0.6667 + k.b) * 0.5);
    } else {
      glass = backdrop(toUv(base), 0.0);
    }
    if (uSaturation != 1.0) glass = max(mix(vec3(dot(glass, vec3(0.2126, 0.7152, 0.0722))), glass, uSaturation), 0.0);
  } else if (uTextured > 0.5 && (uRadial.x > 0.0 || uRadial.y > 0.0)) {
    // Radial bend, then frost: the old SVG card's rim.
    float ratio = radialRatio(dist);
    float sharpLod = max(uBlurShift, 0.0);
    if (uFrostBlur > 0.0 && dist < frostReach) {
      float deep = frostDeep(dist);
      vec3 frost = deep > 0.0 ? frostPicture() : vec3(0.0);
      if (deep < 1.0) frost = mix(frostedRadial(local, dist, uFrostBlur * mix(1.0, uFrostEdge, pow(ratio, 1.3))), frost, deep);
      if (pre) {
        outColor = vec4(frost, 1.0);
        return;
      }
      glass = uFrostMix < 1.0 ? mix(bent(uCenter + local, radialBend(local, dist), uDisp * 0.35, sharpLod), frost, uFrostMix) : frost;
    } else {
      glass = bent(uCenter + local, radialBend(local, dist), uDisp * 0.35, sharpLod);
    }
    if (uSaturation != 1.0) glass = max(mix(vec3(dot(glass, vec3(0.2126, 0.7152, 0.0722))), glass, uSaturation), 0.0);
  } else if (uTextured > 0.5) {
    // Refraction: magnify the middle, bend inwards at the rim, split colours slightly.
    // A lens with square corners (uBand > 0) bends deeper than its corner radius. The
    // bend then follows a shape whose corners are at least that round: on the real
    // shape its direction would break along the diagonals. Mask and light keep the real shape.
    float bendEdge = edge;
    vec2 bendDir = dir;
    if (uBand > 0.0) {
      float fd = field(local);
      bendDir = normalize(vec2(field(local + vec2(e, 0.0)) - fd, field(local + vec2(0.0, e)) - fd) + 1e-6);
      bendEdge = 1.0 - smoothstep(0.0, uBand, -fd);
    }
    vec2 magnified = local / (uMag * h + 1.0);
    vec2 bend = -bendDir * refract * pow(bendEdge, bendCurve);
    float split = uDisp * 0.35 * (1.0 - own);
    float lod = max(mix(uBlurCenter, uBlurEdge, pow(bendEdge, 1.3)) + blurShift, 0.0);
    vec2 at = uCenter + magnified;
    if (frostBlur > 0.0 && dist < frostReach) {
      // Frosted (inside the glass only: outside, nothing of it shows). The frost hides the
      // colour split, so one bent point is enough; uFrostMix lets the sharp bend show through.
      float deep = frostDeep(dist);
      vec3 frost = deep > 0.0 ? frostPicture() : vec3(0.0);
      if (deep < 1.0) frost = mix(frosted(at + bend, frostBlur * mix(1.0, uFrostEdge, pow(bendEdge, 1.3))), frost, deep);
      if (pre) {
        outColor = vec4(frost, 1.0);
        return;
      }
      glass = uFrostMix < 1.0 ? mix(bent(at, bend, split, lod), frost, uFrostMix) : frost;
    } else {
      glass = bent(at, bend, split, lod);
    }
    // Vibrancy: what shows through, more (or less) saturated; a blob's own glass has its own.
    float vivid = mix(uSaturation, uBlobLook.w, own);
    if (vivid != 1.0) glass = max(mix(vec3(dot(glass, vec3(0.2126, 0.7152, 0.0722))), glass, vivid), 0.0);
  } else {
    // Tinted glass: its own colour in the middle, thinning towards the rim.
    glass = mix(uSurface, uColor, 1.0 - edge * uEdgeClear);
  }

  // (The frost's own pass ends here: where there is no frost, its picture is empty.)
  if (pre) {
    outColor = vec4(0.0);
    return;
  }

  // Top reflection.
  float top = ((1.0 - smoothstep(-0.05, 0.75, ny)) * (1.0 - nx * 0.12) * uTopRefl * 0.6 + uTopBase) * lit;
  vec3 topDim = dim(1.0 - vec3(1.0, 1.0, 0.72) * top);
  glass *= topDim;
  vec3 seenThrough = glass;

  // Frosted resting state: a still lens is the flat highlight colour.
  glass = mix(glass, mix(uColor, uBlobLook.rgb, own), frostCover * step(0.5, uTextured));
  // Melted into a neighbour (COHESION), the glass turns into that one's tint or colour across the
  // bridge. Clear glass beside tinted turns all the way by the line, for the tinted side cannot
  // draw what lies behind: that one keeps its own look, and the clear side meets it there.
  float mirrorShare = 1.0;
  if (uNearCount > 0.0) {
    vec3 sumLook = glass;
    float sumW = 1.0;
    float sumMirrors = 1.0;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      bool clearNear = uNearLook[i].y > 0.5;
      float t = clearNear == (uTextured > 0.5) ? nearT[i] : (clearNear ? 0.0 : min(1.0, 2.0 * nearT[i]));
      float w = t / max(1.0 - t, 1e-4);
      vec3 look = clearNear ? mix(seenThrough, uNearTint[i].rgb, uNearTint[i].a) : mix(uSurface, uNearTint[i].rgb, 1.0 - edge * uEdgeClear) * topDim;
      sumLook += w * look;
      sumW += w;
      sumMirrors += w * uNearMirror[i].w;
    }
    glass = sumLook / sumW;
    // What it mirrors is shared the same way: towards tinted glass, which mirrors nothing, it fades
    // out. Each canvas mirrors its own picture of the surroundings, so the mirror fades out across
    // the bridge too, to nothing on the line: the middle of one body mirrors nothing anyway.
    mirrorShare = sumMirrors / sumW;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      mirrorShare *= 1.0 - 4.0 * nearT[i] * (1.0 - nearT[i]);
    }
  }

  // Inner shading: just inside the rim, a wide band on the left, a deep ring.
  float up = clamp(-dir.y, 0.0, 1.0);
  float right = clamp(dir.x, 0.0, 1.0);
  float left = clamp(-dir.x, 0.0, 1.0);
  float down = clamp(dir.y, 0.0, 1.0);
  float inner = uInner * lit;
  float innerBand = smoothstep(bevel * -0.19, bevel * -0.024, dist);
  glass *= dim(1.0 - innerBand * (up + left * 0.6 + right * 0.3 + down * 0.15) * inner * 2.2);
  float deepBand = smoothstep(bevel * -0.73, bevel * -0.13, dist);
  glass *= dim(1.0 - deepBand * left * inner * 2.0);
  float hx = (dist + bevel * 0.45) / (bevel * 0.26);
  float ring = exp(-hx * hx);
  glass *= dim(1.0 - ring * (right * 0.9 + up * 0.5 + left * 0.4 + down * 0.3) * inner * 1.5);

  // Rim light + fresnel; leans a little towards the cursor when there is one.
  float fresnel = pow(clamp(1.0 - normal.z, 0.0, 1.0), 6.0);
  float rimW = max(uDevicePx * 1.1, scale) * uRimWidth;
  float rimLine = 1.0 - smoothstep(0.0, rimW * 1.6, abs(dist + rimW * 1.8));
  float fall = exp(-(ly / (30.0 * scale)) * (ly / (30.0 * scale)));
  float studio = right * right * fall * 0.9 + down * down * 0.2 + left * left * 0.55;
  float lightCos = dot(dir, lightDir);
  float facing = clamp(lightCos, 0.0, 1.0);
  float away = clamp(-lightCos, 0.0, 1.0);
  float aimed = facing * facing * 0.9 + away * away * 0.55;
  float lean = uLightMix * 0.4;
  float rimDir = mix(studio, aimed, lean);
  float front = mix(right, facing, lean);
  float back = mix(left, away, lean);
  // What this point of the glass mirrors. The bevel is a curved mirror: its very edge looks far
  // out, the way the rim faces there, and the look shortens with depth, down to nothing at the
  // band's inner end (uMirror.z). So a neighbour's picture is squeezed into the rim, deepest
  // where it is nearest and thinner as the rim turns away from it: a crescent on a round glass,
  // on a pill a band that tapers round the ends. Each point gathers a soft patch of the
  // surroundings (uSoft wide) at three places along its look, so the picture has no hard edge.
  // What the glass lies on is gathered the same way on the rim's inner side, as far in as the
  // look goes out (no further than the glass's shorter half): the mirror shows what differs from
  // that, so a picture the glass lies on is not taken for a neighbour. It counts once it differs
  // from the page's surface by more than a neighbour's colour can reach in through those soft
  // patches (uUnder: from where, and where in full): on a plain page it is the surface itself.
  float into = clamp(-dist / mirrorShape.x, 0.0, 1.0);
  float look = mirrorShape.y * (1.0 - into);
  vec2 rimAt = uCenter + local - dir * dist;
  vec2 across = vec2(-dir.y, dir.x) * mirrorShape.z * 0.7;
  bool mirrors = uMirror.x + uMirror.y > 0.0 && into < 1.0;
  float inside = min(uHalf.x, uHalf.y);
  vec3 seen = vec3(0.0);
  vec3 under = mirrors ? vec3(0.0) : uSurface;
  for (int i = 0; i < 3; i++) {
    float ahead = look * (0.4 + 0.3 * float(i));
    vec2 at = rimAt + dir * ahead;
    seen += (around(at, mirrorShape.z) * 0.4 + around(at + across, mirrorShape.z) * 0.3 + around(at - across, mirrorShape.z) * 0.3) * uSeen[i];
    if (mirrors) {
      vec2 below = rimAt - dir * min(ahead, inside);
      under += (around(below, mirrorShape.z) * 0.4 + around(below + across, mirrorShape.z) * 0.3 + around(below - across, mirrorShape.z) * 0.3) * uSeen[i];
    }
  }
  vec3 lies = abs(under - uSurface);
  under = mix(uSurface, under, smoothstep(uUnder.x, uUnder.y, max(max(lies.r, lies.g), lies.b)));
  // The light is white where it lands; the far side and the bottom are lit by what bounces back
  // from the surroundings, and take their colour (white from anything dark or grey).
  float seenMax = max(max(seen.r, seen.g), seen.b);
  vec3 bounce = mix(vec3(1.0), seen / max(seenMax, 1e-3), smoothstep(0.08, 0.5, seenMax) * uBounce.y);
  vec3 rimCol = mix(vec3(1.0), bounce, down * 0.6);
  rimCol = mix(rimCol, bounce * uBounce.x, back * 0.85);
  glass += rimCol * (rimLine * rimDir * uRim + fresnel * front * uFresnel * step(0.001, uRim)) * lit;

  // Reflection: the rim mirrors what differs from what the glass lies on (the page's surface, or
  // the picture under it). A neighbour of another colour shows on the rim that faces it; a darker
  // one dims it a little. What lies under the glass itself shows through it and is mirrored
  // nowhere: the tint covers the glass to its edge.
  // (uMirror: on the line, in the band inside it, that band's depth, the dimming. uSeen.w: the gain.)
  // much: how far what is seen differs from what is under; hue: that difference at full strength.
  vec3 differs = (seen - under) * uSeen.w;
  float much = max(max(abs(differs.r), abs(differs.g)), abs(differs.b));
  vec3 hue = differs / max(much, 1e-4);
  much = min(much, 1.0);
  // On the rim it is the rim light's own line, no thicker; the band begins inside that line.
  float band = pow(1.0 - into, uFall) * uMirror.y * smoothstep(0.0, rimW * 1.8, -dist);
  float mirror = min(lit * max(rimLine * uMirror.x, band), 1.0) * much * mirrorShare;
  // What it lacks of the colour under the glass is taken out of the glass; then the glass is
  // lifted towards the neighbour's colour: dark glass mirrors it on any page.
  glass *= 1.0 - max(-hue, 0.0) * mirror * uMirror.w;
  glass += max(clamp(under + hue, 0.0, 1.0) - glass, 0.0) * mirror;

  // Glow: light let in at one point, fading smoothly with distance. It brightens whatever glass
  // is near, evenly from the middle to the rim, a melted blob included (the halo is above),
  // unless the light is kept to the body (uGlowBlob: how much of it the blob takes).
  // Melted, the light of a press on a neighbour runs on into this side of the bridge.
  float glassL = max(dot(glass, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
  float glowHere = glowAt * mix(uGlowBlob, 1.0, lit);
  if (uNearCount > 0.0) glowHere = glowHere * ownLight + glowNear;
  glass *= pow(glassL, 1.0 / (1.0 + glowHere)) / glassL;

  // Pointer light (LIGHT): white laid over the glass, strongest where the press landed and falling
  // off evenly to nothing at its radius. (uLight: its centre, its radius, how white.)
  float white = uLight.w > 0.0 ? uLight.w * max(1.0 - length(local - uLight.xy) / max(uLight.z, 1e-3), 0.0) : 0.0;
  if (uNearCount > 0.0) white = white * ownLight + lightNear;
  if (white > 0.0) glass = mix(glass, vec3(1.0), min(white, 1.0));

  // Caustic: warm light gathering inside the bottom edge.
  glass += vec3(1.0, 0.92, 0.86) * smoothstep(0.72, 0.98, depth) * down * uCaustic * lit;

  // Bordered body (outline buttons): a flat line just inside the edge.
  glass = mix(glass, lineColor, smoothstep(-lineWidth - aa, -lineWidth + aa, dist) * lineAlpha);
  // An outline on the very edge, over that line: what is left of the line shows just inside it.
  if (uOutlineWidth > 0.0) glass = mix(glass, uOutline.rgb, smoothstep(-uOutlineWidth - aa, -uOutlineWidth + aa, dist) * uOutline.a);
  // The light on a bezel's rim (Glisse's, as iOS draws it): a line brightest at the very edge
  // and gone 1.22px in, slightly bowed. A light from the upper left lights the left side and the
  // top, its echo the right side and the bottom; it fades out over the corners between and is a
  // little wider on the two it faces.
  if (uBezelShine > 0.0) {
    float toLight = abs(dir.x + dir.y);
    float along = max(-dist, 0.0) / (1.22 * uCssPx * sqrt(max(1.0, toLight)));
    if (along < 1.0) glass = mix(glass, vec3(1.0), uBezelShine * pow(min(1.0, toLight), 1.5) * (1.0 - pow(along, 1.5)));
  }
  // ...and the line of a blob with its own glass, in its own shade.
  glass = mix(glass, vec3(uBlobLine.w), smoothstep(-uBlobLine.x - aa, -uBlobLine.x + aa, dist) * uBlobLine.y * own);
  vec4 col = mix(outsideCol, vec4(clamp(glass, 0.0, 1.0), 1.0), mask * cover);
  // Front layer (selected labels) sits on the frosted pill and fades as the lens clears.
  vec4 fg = texture(uFront, gl_FragCoord.xy / uSize) * mask * cover * uFrost * step(0.5, uTextured);
  outColor = fg + col * (1.0 - fg.a);
}
`;
  }
});

// vendor/liquid-glass/controls/glass/tokens.ts
function hexToRgb(hex) {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.replace(/./g, "$&$&") : h.slice(0, 6), 16);
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
}
var glassTokens;
var init_tokens = __esm({
  "vendor/liquid-glass/controls/glass/tokens.ts"() {
    "use strict";
    glassTokens = {
      light: {
        surface: "#dedfe2",
        track: "#c6c5c9",
        accent: "#3291FF",
        accentDeep: "#02458f",
        frostCenter: "#f9fafc",
        frostEdge: "#e2e4e9",
        text: "#1d1d1f",
        textMuted: "#6e6e75",
        well: "rgba(0, 0, 0, 0.055)"
      },
      dark: {
        surface: "#17181c",
        track: "#34353b",
        accent: "#3291FF",
        accentDeep: "#02458f",
        frostCenter: "#2a2c31",
        frostEdge: "#1c1d21",
        text: "#f5f5f7",
        textMuted: "#8d8d95",
        well: "rgba(255, 255, 255, 0.06)"
      }
    };
  }
});

// vendor/liquid-glass/controls/glass/runtime.ts
var runtime_exports = {};
__export(runtime_exports, {
  getGlassRuntime: () => getGlassRuntime
});
function createUniforms() {
  return {
    size: [1, 1],
    unit: 1,
    devicePx: 1,
    blurShift: 0,
    center: [0, 0],
    half: [1, 1],
    radius: 1,
    bevel: 1,
    refract: 0,
    mag: 0,
    disp: 0,
    blurC: 0.35,
    blurE: 2.2,
    frost: 0,
    rim: 0.55,
    caustic: 0.08,
    inner: 0.1,
    topRefl: 0.3,
    shOp: 0.12,
    shSoft: 34,
    shOff: 22,
    stretch: [1, 1],
    shift: [0, 0],
    frostCenter: [0.98, 0.98, 0.99],
    frostEdge: [0.89, 0.89, 0.91],
    surface: [0.87, 0.87, 0.89],
    lensOn: 1,
    // Cursor light: direction from the lens to the pointer and its fade-in amount.
    lightDir: [0, -1],
    lightMix: 0,
    // Pointer light: its centre from the lens centre and its radius (design units), and how white.
    light: [0, 0, 1, 0],
    fgHide: 0
  };
}
function makeLayer() {
  const canvas = document.createElement("canvas");
  canvas.width = 2;
  canvas.height = 2;
  return canvas;
}
function themeOf(el) {
  const scoped = el.closest("[data-theme]")?.getAttribute("data-theme");
  if (scoped) return scoped === "dark" ? "dark" : "light";
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}
function setVec3(u, hex) {
  const [r, g, b] = hexToRgb(hex);
  u[0] = r;
  u[1] = g;
  u[2] = b;
}
async function createRuntime() {
  const glCanvas = document.createElement("canvas");
  const context = glCanvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!context) throw new Error("WebGL2 is not available");
  const gl = context;
  let glW = 0;
  let glH = 0;
  let at;
  let block = new Float32Array(0);
  let alive = false;
  function setUp() {
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };
    const vs = compile(gl.VERTEX_SHADER, VERTEX2);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT2);
    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.bindAttribLocation(program, 0, "aPos");
    gl.bindAttribLocation(program, 1, "aUv");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      if (gl.isContextLost()) return false;
      for (const sh of [vs, fs]) if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.warn("[liquid-glass] control shader failed to compile", gl.getShaderInfoLog(sh));
      throw new Error("The glass shader did not link");
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, QUAD, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
    const lens = gl.getUniformBlockIndex(program, "Lens");
    gl.uniformBlockBinding(program, lens, 0);
    const offsets = gl.getActiveUniforms(program, gl.getUniformIndices(program, [...UNIFORMS]), gl.UNIFORM_OFFSET);
    at = Object.fromEntries(UNIFORMS.map((name, i) => [name, offsets[i] / 4]));
    block = new Float32Array(gl.getActiveUniformBlockParameter(program, lens, gl.UNIFORM_BLOCK_DATA_SIZE) / 4);
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, gl.createBuffer());
    gl.bufferData(gl.UNIFORM_BUFFER, block.byteLength, gl.DYNAMIC_DRAW);
    gl.uniform1i(gl.getUniformLocation(program, "uBack"), 0);
    gl.uniform1i(gl.getUniformLocation(program, "uFront"), 1);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    return true;
  }
  alive = setUp();
  function upload(tex, unit, layer, mipmapped) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    if (!tex) {
      tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmapped ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    } else gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, layer);
    if (mipmapped) gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  }
  const views = /* @__PURE__ */ new Set();
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let raf = 0;
  const wake = () => {
    if (!raf) raf = requestAnimationFrame(tick);
  };
  glCanvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    alive = false;
  });
  glCanvas.addEventListener("webglcontextrestored", () => {
    for (const v of views) {
      v.bgTex = v.fgTex = null;
      v.dirty = true;
    }
    glW = glCanvas.width;
    glH = glCanvas.height;
    alive = setUp();
    wake();
  });
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      for (const v of views) {
        if (v.canvas === entry.target) {
          v.visible = entry.isIntersecting;
          if (v.visible) v.dirty = true;
        }
      }
    }
    wake();
  });
  const themeChanged = () => {
    views.forEach((v) => v.dirty = true);
    wake();
  };
  new MutationObserver(themeChanged).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
    subtree: true
  });
  new MutationObserver(themeChanged).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  function resizeLayers(v, spec) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const devW = Math.max(2, Math.round(spec.width * dpr));
    const devH = Math.max(2, Math.round(spec.height * dpr));
    if (devW === v.devW && devH === v.devH && dpr === v.dpr) return;
    v.devW = devW;
    v.devH = devH;
    v.dpr = dpr;
    v.canvas.width = devW;
    v.canvas.height = devH;
    for (const c of [v.bgCanvas, v.fgCanvas]) {
      c.width = devW;
      c.height = devH;
    }
  }
  const pointer2 = { x: 0, y: 0, active: false, moved: false, mix: 0 };
  window.addEventListener(
    "pointermove",
    (e) => {
      pointer2.x = e.clientX;
      pointer2.y = e.clientY;
      pointer2.active = true;
      pointer2.moved = true;
      wake();
    },
    { passive: true }
  );
  window.addEventListener(
    "scroll",
    () => {
      pointer2.moved = true;
      wake();
    },
    { passive: true, capture: true }
  );
  document.documentElement.addEventListener("pointerleave", () => {
    pointer2.active = false;
    pointer2.moved = true;
    wake();
  });
  for (const type of ["pointerdown", "pointerup", "pointercancel", "pointerout"]) {
    window.addEventListener(type, wake, { passive: true, capture: true });
  }
  const beam = { x: 0, y: 0, over: null, id: -1 };
  window.addEventListener(
    "pointermove",
    (e) => {
      if (!LIGHT.on || e.pointerId !== beam.id) return;
      beam.x = e.clientX;
      beam.y = e.clientY;
      beam.over = e.target;
    },
    { passive: true, capture: true }
  );
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (!LIGHT.on || e.button !== 0 || HANDED_ON.has(e)) return;
      beam.x = e.clientX;
      beam.y = e.clientY;
      beam.over = e.target;
      beam.id = e.pointerId;
    },
    { passive: true, capture: true }
  );
  const lift = (e) => {
    if (e.pointerId !== beam.id) return;
    beam.id = -1;
    for (const v of views) v.light.press = false;
  };
  window.addEventListener("pointerup", lift, { passive: true, capture: true });
  window.addEventListener("pointercancel", lift, { passive: true, capture: true });
  const key = (e) => {
    if (e.key !== " " && e.key !== "Enter") return;
    const down = e.type === "keydown";
    if (down && (!LIGHT.on || e.repeat)) return;
    const focused = document.activeElement;
    for (const v of views) {
      const host = v.canvas.parentElement;
      const held = down && !!focused && !!host && (host.contains(focused) || focused.contains(host));
      if (held && !v.light.key && !v.light.press) v.light.x = v.light.y = 0;
      v.light.key = held;
    }
    wake();
  };
  window.addEventListener("keydown", key, true);
  window.addEventListener("keyup", key, true);
  window.addEventListener(
    "focusout",
    () => {
      for (const v of views) v.light.key = false;
      wake();
    },
    true
  );
  function pointerLight(v, spec, dt, still2) {
    const l = v.light;
    const u = v.u.light;
    if (!LIGHT.on && l.glow.x === 0 && u[3] === 0) return { changed: false, moving: false };
    if (LIGHT.on && v.lensHx > 0 && beam.id !== -1 && !l.press) {
      const rect = v.canvas.getBoundingClientRect();
      const cx = rect.left + v.lensX * spec.unit;
      const cy = rect.top + v.lensY * spec.unit;
      const host = v.canvas.parentElement;
      const over = Math.abs(beam.x - cx) <= v.lensHx * spec.unit && Math.abs(beam.y - cy) <= v.lensHy * spec.unit && !!host && beam.over instanceof Node && host.contains(beam.over) && !host.matches(':disabled, [data-disabled], [aria-disabled="true"]');
      if (over) {
        l.press = true;
        l.x = beam.x - cx;
        l.y = beam.y - cy;
      }
    }
    const held = l.press || l.key;
    const target = LIGHT.on && held ? LIGHT.press : 0;
    let moving = false;
    if (still2) {
      l.glow.x = target;
      l.glow.v = 0;
    } else {
      moving = stepSpring2(l.glow, target, held ? { omega: 2 * Math.PI / Math.max(LIGHT.rise, 0.01), zeta: Math.min(1, Math.max(0.05, 1 - LIGHT.riseBounce)) } : { omega: 2 * Math.PI / Math.max(LIGHT.fade, 0.01), zeta: 1 }, dt);
    }
    const shine = Math.min(1, Math.max(0, l.glow.x));
    const strength = themeOf(v.canvas) === "dark" ? LIGHT.strengthDark : LIGHT.strength;
    const span = Math.min(Math.max(LIGHT.sizeMin, LIGHT.sizeMax), Math.max(LIGHT.sizeMin, LIGHT.size * 2 * Math.max(v.lensHx, v.lensHy) * spec.unit));
    const next = shine > 0 ? [l.x / spec.unit, l.y / spec.unit, span / spec.unit, shine * Math.min(1, Math.max(0, strength))] : [0, 0, 1, 0];
    const changed = next[0] !== u[0] || next[1] !== u[1] || next[2] !== u[2] || next[3] !== u[3];
    if (changed) for (let i = 0; i < 4; i++) u[i] = next[i];
    return { changed, moving };
  }
  function aimLight(v, spec) {
    const rect = v.canvas.getBoundingClientRect();
    const dx = pointer2.x - (rect.left + v.lensX * spec.unit);
    const dy = pointer2.y - (rect.top + v.lensY * spec.unit);
    const d = Math.hypot(dx, dy);
    const aim = d > 0.5 ? Math.round(Math.atan2(dy, dx) * (360 / Math.PI)) : v.aim;
    const mix = spec.cursorLight ? pointer2.mix : 0;
    const same = mix === v.u.lightMix && (mix === 0 || aim === v.aim);
    if (aim !== v.aim) {
      v.aim = aim;
      v.u.lightDir[0] = Math.cos(aim * Math.PI / 360);
      v.u.lightDir[1] = Math.sin(aim * Math.PI / 360);
    }
    v.u.lightMix = mix;
    return !same;
  }
  function present(v) {
    if (!alive || !v.bgTex || !v.fgTex) return;
    if (glW < v.devW || glH < v.devH) {
      glW = glCanvas.width = Math.max(glW, v.devW);
      glH = glCanvas.height = Math.max(glH, v.devH);
    }
    gl.viewport(0, glH - v.devH, v.devW, v.devH);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, v.bgTex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, v.fgTex);
    const u = v.u;
    block.set(u.size, at.uSize);
    block[at.uUnit] = u.unit;
    block[at.uDevicePx] = u.devicePx;
    block[at.uBlurShift] = u.blurShift;
    block.set(u.center, at.uCenter);
    block.set(u.half, at.uHalf);
    block[at.uRadius] = u.radius;
    block[at.uBevel] = u.bevel;
    block[at.uRefract] = u.refract;
    block[at.uMag] = u.mag;
    block[at.uDisp] = u.disp;
    block[at.uBlurC] = u.blurC;
    block[at.uBlurE] = u.blurE;
    block[at.uFrost] = u.frost;
    block[at.uRim] = u.rim;
    block[at.uCaustic] = u.caustic;
    block[at.uInner] = u.inner;
    block[at.uTopRefl] = u.topRefl;
    block[at.uShOp] = u.shOp;
    block[at.uShSoft] = u.shSoft;
    block[at.uShOff] = u.shOff;
    block.set(u.stretch, at.uStretch);
    block.set(u.shift, at.uShift);
    block.set(u.frostCenter, at.uFrostCenter);
    block.set(u.frostEdge, at.uFrostEdge);
    block.set(u.surface, at.uSurface);
    block[at.uLensOn] = u.lensOn;
    block.set(u.lightDir, at.uLightDir);
    block[at.uLightMix] = u.lightMix;
    block.set(u.light, at.uLight);
    block[at.uFgHide] = u.fgHide;
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, block);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    v.ctx.clearRect(0, 0, v.devW, v.devH);
    v.ctx.drawImage(glCanvas, 0, 0, v.devW, v.devH, 0, 0, v.devW, v.devH);
  }
  function render(v, refresh) {
    const t0 = performance.now();
    const spec = v.spec();
    resizeLayers(v, spec);
    const theme = themeOf(v.canvas);
    const tokens = glassTokens[theme];
    const bg = v.bgCanvas.getContext("2d");
    const fg = v.fgCanvas.getContext("2d");
    for (const ctx of [bg, fg]) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, v.devW, v.devH);
      ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    }
    const lens = spec.draw(bg, fg, tokens, theme);
    if (alive) {
      v.bgTex = upload(v.bgTex, 0, v.bgCanvas, true);
      v.fgTex = upload(v.fgTex, 1, v.fgCanvas, false);
    }
    const u = v.u;
    u.size[0] = v.devW;
    u.size[1] = v.devH;
    u.unit = spec.unit * v.dpr;
    u.devicePx = 1 / (spec.unit * v.dpr);
    u.blurShift = Math.log2(Math.max(spec.unit * v.dpr / SHADER_DPR_REF, 1e-3));
    u.center[0] = lens.x;
    u.center[1] = lens.y;
    u.half[0] = Math.max(lens.hx, 0.5);
    u.half[1] = Math.max(lens.hy, 0.5);
    u.radius = Math.max(0, Math.min(lens.radius, Math.min(lens.hx, lens.hy) - 0.5));
    u.bevel = Math.max(lens.bevel, 1);
    u.refract = lens.refract;
    u.mag = lens.mag;
    u.disp = lens.disp;
    u.blurC = lens.blurCenter;
    u.blurE = lens.blurEdge;
    u.frost = lens.frost;
    u.rim = lens.rim;
    u.caustic = lens.caustic;
    u.inner = lens.inner;
    u.topRefl = lens.topRefl;
    u.shOp = lens.shadowOpacity;
    u.shSoft = lens.shadowSoftness;
    u.shOff = lens.shadowOffset;
    u.stretch[0] = lens.stretchX;
    u.stretch[1] = lens.stretchY;
    u.shift[0] = lens.shiftX;
    u.shift[1] = 0;
    setVec3(u.frostCenter, lens.frostCenter ?? tokens.frostCenter);
    setVec3(u.frostEdge, lens.frostEdge ?? tokens.frostEdge);
    if (refresh || !v.surface) v.surface = getComputedStyle(v.canvas).getPropertyValue("--glass-surface").trim() || tokens.surface;
    setVec3(u.surface, v.surface.startsWith("#") ? v.surface : tokens.surface);
    u.lensOn = lens.visible === false ? 0 : 1;
    u.fgHide = spec.fgUnderLens ?? 0;
    v.lensX = lens.x;
    v.lensY = lens.y;
    v.lensHx = lens.visible === false ? 0 : lens.hx * lens.stretchX;
    v.lensHy = lens.visible === false ? 0 : lens.hy * lens.stretchY;
    aimLight(v, spec);
    present(v);
    v.renders++;
    v.renderMs += performance.now() - t0;
  }
  let last = 0;
  function tick(now2) {
    raf = 0;
    const dt = last ? Math.min((now2 - last) / 1e3, 1 / 30) : 1 / 60;
    last = now2;
    const mixTarget = pointer2.active ? 1 : 0;
    const mixBefore = pointer2.mix;
    pointer2.mix = reducedMotion.matches ? mixTarget : pointer2.mix + (mixTarget - pointer2.mix) * Math.min(1, dt * 6);
    if (Math.abs(pointer2.mix - mixTarget) < 2e-3) pointer2.mix = mixTarget;
    const relight = pointer2.moved || pointer2.mix !== mixBefore;
    pointer2.moved = false;
    let running = pointer2.mix !== mixTarget;
    for (const v of views) {
      const spec = v.spec();
      const moving = spec.step?.(dt, reducedMotion.matches) ?? false;
      if (moving) running = true;
      if (!v.visible) continue;
      const lit = pointerLight(v, spec, dt, reducedMotion.matches);
      if (lit.moving) running = true;
      if (moving || v.dirty || spec.alwaysRender) {
        const refresh = v.dirty;
        v.dirty = false;
        render(v, refresh);
        if (spec.alwaysRender) running = true;
      } else if (relight && v.devW > 0) {
        const spec2 = v.spec();
        if (spec2.cursorLight && aimLight(v, spec2) || lit.changed) present(v);
      } else if (lit.changed && v.devW > 0) {
        present(v);
      }
    }
    if (running) raf = requestAnimationFrame(tick);
    else last = 0;
  }
  wake();
  return {
    async createView(canvas, spec) {
      const view = {
        canvas,
        ctx: canvas.getContext("2d", { willReadFrequently: false }),
        spec,
        bgCanvas: makeLayer(),
        fgCanvas: makeLayer(),
        bgTex: null,
        fgTex: null,
        u: createUniforms(),
        devW: 0,
        devH: 0,
        dpr: 0,
        dirty: true,
        visible: true,
        surface: "",
        lensX: 0,
        lensY: 0,
        aim: 9999,
        lensHx: 0,
        lensHy: 0,
        light: { glow: { x: 0, v: 0 }, x: 0, y: 0, press: false, key: false },
        renders: 0,
        renderMs: 0
      };
      views.add(view);
      io.observe(canvas);
      resizeLayers(view, spec());
      wake();
      return {
        invalidate: () => {
          view.dirty = true;
          wake();
        },
        stats: () => ({ renders: view.renders, ms: view.renderMs }),
        dispose: () => {
          views.delete(view);
          io.unobserve(canvas);
          gl.deleteTexture(view.bgTex);
          gl.deleteTexture(view.fgTex);
        }
      };
    }
  };
}
function getGlassRuntime() {
  runtime ??= createRuntime();
  return runtime;
}
var SHADER_DPR_REF, QUAD, VERTEX2, FRAGMENT2, UNIFORMS, runtime;
var init_runtime = __esm({
  "vendor/liquid-glass/controls/glass/runtime.ts"() {
    "use strict";
    init_engine();
    init_tokens();
    SHADER_DPR_REF = 2.27;
    QUAD = new Float32Array([-1, 1, 0, 1, -1, -1, 0, 0, 1, 1, 1, 1, -1, -1, 0, 0, 1, -1, 1, 0, 1, 1, 1, 1]);
    VERTEX2 = `#version 300 es
in vec2 aPos;
in vec2 aUv;
out vec2 vUv;
void main() {
  vUv = aUv;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;
    FRAGMENT2 = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

layout( std140 ) uniform Lens {
  vec2 uSize;
  float uUnit;
  vec2 uCenter;
  vec2 uStretch;
  vec2 uHalf;
  float uRadius;
  float uBevel;
  float uRefract;
  vec2 uShift;
  float uMag;
  float uDisp;
  float uBlurC;
  float uBlurE;
  float uBlurShift;
  vec3 uSurface;
  float uTopRefl;
  vec3 uFrostCenter;
  vec3 uFrostEdge;
  float uFrost;
  float uInner;
  vec2 uLightDir;
  float uLightMix;
  float uDevicePx;
  float uRim;
  float uCaustic;
  vec4 uLight;
  float uLensOn;
  float uFgHide;
  float uShSoft;
  float uShOff;
  float uShOp;
};
uniform sampler2D uBack;
uniform sampler2D uFront;

in vec2 vUv;
out vec4 outColor;

vec2 px;
vec2 p;
vec2 st;
vec2 stBack;
vec4 baseTexel;
vec4 base;
vec2 local;
vec2 q;
float dist;
vec2 qH;
float h;
vec2 qHx;
vec2 qHy;
vec3 normal;
float depth;
float edge;
vec2 qDx;
vec2 qDy;
vec2 sdfSlope;
vec2 sdfDir;
vec2 refr;
vec2 origin;
vec2 magnified;
vec2 atG;
vec2 uvG;
float disp;
vec2 atR;
vec2 uvR;
vec2 stR;
float lod;
vec4 texelR;
vec2 uvGreen;
vec2 stG;
vec4 texelG;
vec2 atB;
vec2 uvB;
vec2 stB;
vec4 texelB;
vec3 glass;
float nx;
float up;
float left;
float right;
float down;
float lightCos;
float facing;
vec3 rimCol;
float away;
float lean;
float rimW;
float aa;
float mask;
vec2 stFg;
vec2 stFront;
vec4 fgTexel;
vec4 fg;
vec2 qNear;
vec2 qFar;
float keep;
vec4 col;

void main() {
  px = ( vec2( vUv.x, ( 1.0 - vUv.y ) ) * uSize );
  p = ( px / vec2( uUnit ) );
  st = vec2( vUv.x, vUv.y );
  stBack = st;
  baseTexel = texture( uBack, stBack );
  base = baseTexel;

  // The lens: this pixel from its centre, and how far outside its edge (negative inside)
  local = ( ( p - uCenter ) / uStretch );
  q = ( ( abs( local ) - uHalf ) + vec2( uRadius ) );
  dist = ( ( length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) ) - uRadius );

  // Surface normal from the bevel height field (0 at the rim, 1 across the flat middle)
  qH = ( ( abs( local ) - uHalf ) + vec2( uRadius ) );
  h = sqrt( ( 1.0 - pow( ( 1.0 - pow( clamp( ( ( - ( ( length( max( qH, 0.0 ) ) + min( max( qH.x, qH.y ), 0.0 ) ) - uRadius ) ) / uBevel ), 0.0, 1.0 ), 0.7142857142857143 ) ), 2.0 ) ) );
  qHx = ( ( abs( ( local + vec2( 1.25, 0.0 ) ) ) - uHalf ) + vec2( uRadius ) );
  qHy = ( ( abs( ( local + vec2( 0.0, 1.25 ) ) ) - uHalf ) + vec2( uRadius ) );
  normal = normalize( vec3( ( - ( ( vec2( ( sqrt( ( 1.0 - pow( ( 1.0 - pow( clamp( ( ( - ( ( length( max( qHx, 0.0 ) ) + min( max( qHx.x, qHx.y ), 0.0 ) ) - uRadius ) ) / uBevel ), 0.0, 1.0 ), 0.7142857142857143 ) ), 2.0 ) ) ) - h ), ( sqrt( ( 1.0 - pow( ( 1.0 - pow( clamp( ( ( - ( ( length( max( qHy, 0.0 ) ) + min( max( qHy.x, qHy.y ), 0.0 ) ) - uRadius ) ) / uBevel ), 0.0, 1.0 ), 0.7142857142857143 ) ), 2.0 ) ) ) - h ) ) / vec2( 1.25 ) ) * vec2( 42.0 ) ) ), 1.0 ) );
  depth = clamp( ( 1.0 - h ), 0.0, 1.0 );
  edge = smoothstep( ( uBevel * 0.35 ), 0.0, ( - dist ) );
  qDx = ( ( abs( ( local + vec2( 1.25, 0.0 ) ) ) - uHalf ) + vec2( uRadius ) );
  qDy = ( ( abs( ( local + vec2( 0.0, 1.25 ) ) ) - uHalf ) + vec2( uRadius ) );
  // On the diagonal of a box's flat middle a step to either side leaves the distance as it was:
  // the slope is ( 0, 0 ), and normalize() of that is not a number, which some GPUs draw as a
  // stray pixel. There the glass is flat, so it faces nowhere. Every other pixel is as it was.
  sdfSlope = vec2( ( ( ( length( max( qDx, 0.0 ) ) + min( max( qDx.x, qDx.y ), 0.0 ) ) - uRadius ) - dist ), ( ( ( length( max( qDy, 0.0 ) ) + min( max( qDy.x, qDy.y ), 0.0 ) ) - uRadius ) - dist ) );
  sdfDir = ( dot( sdfSlope, sdfSlope ) > 0.0 ) ? normalize( sdfSlope ) : vec2( 0.0 );

  // Refraction with chromatic dispersion; the layers are read where nothing was drawn as the
  // surface the control sits on
  refr = ( - ( ( sdfDir * vec2( uRefract ) ) * vec2( pow( edge, 1.6 ) ) ) );
  origin = ( uCenter + uShift );
  magnified = ( local * vec2( ( 1.0 / ( ( uMag * h ) + 1.0 ) ) ) );
  atG = ( ( ( origin + magnified ) + refr ) * vec2( uUnit ) );
  uvG = clamp( vec2( ( atG.x / uSize.x ), ( 1.0 - ( atG.y / uSize.y ) ) ), vec2( 0.0005, 0.0005 ), vec2( 0.9995, 0.9995 ) );
  disp = ( uDisp * 0.35 );
  atR = ( ( ( origin + magnified ) + ( refr * vec2( ( disp + 1.0 ) ) ) ) * vec2( uUnit ) );
  uvR = clamp( vec2( ( atR.x / uSize.x ), ( 1.0 - ( atR.y / uSize.y ) ) ), vec2( 0.0005, 0.0005 ), vec2( 0.9995, 0.9995 ) );
  stR = uvR;
  lod = max( ( mix( uBlurC, uBlurE, pow( edge, 1.3 ) ) + uBlurShift ), 0.0 );
  texelR = textureLod( uBack, stR, lod );
  uvGreen = uvG;
  stG = uvGreen;
  texelG = textureLod( uBack, stG, lod );
  atB = ( ( ( origin + magnified ) + ( refr * vec2( ( 1.0 - disp ) ) ) ) * vec2( uUnit ) );
  uvB = clamp( vec2( ( atB.x / uSize.x ), ( 1.0 - ( atB.y / uSize.y ) ) ), vec2( 0.0005, 0.0005 ), vec2( 0.9995, 0.9995 ) );
  stB = uvB;
  texelB = textureLod( uBack, stB, lod );
  glass = vec3( ( texelR.xyz + ( vec3( ( 1.0 - texelR.w ) ) * uSurface ) ).x, ( texelG.xyz + ( vec3( ( 1.0 - texelG.w ) ) * uSurface ) ).y, ( texelB.xyz + ( vec3( ( 1.0 - texelB.w ) ) * uSurface ) ).z );

  // Top reflection
  nx = ( local.x / uHalf.x );
  glass = ( glass * pow( clamp( ( vec3( 1.0 ) - ( vec3( 1.0, 1.0, 0.72 ) * vec3( ( ( ( ( smoothstep( 0.75, -0.05, ( local.y / uHalf.y ) ) * ( ( nx * -0.12 ) + 1.0 ) ) * uTopRefl ) * 0.6 ) + 0.02 ) ) ) ), vec3( 0.0 ), vec3( 1.0 ) ), vec3( 0.45454545454545453 ) ) );

  // Frosted resting state
  glass = mix( glass, mix( uFrostCenter, uFrostEdge, pow( depth, 1.6 ) ), uFrost );

  // Inner shading
  up = clamp( ( - sdfDir.y ), 0.0, 1.0 );
  left = clamp( ( - sdfDir.x ), 0.0, 1.0 );
  right = clamp( sdfDir.x, 0.0, 1.0 );
  down = clamp( sdfDir.y, 0.0, 1.0 );
  glass = ( glass * vec3( pow( clamp( ( 1.0 - ( ( ( smoothstep( ( uBevel * -0.19 ), ( uBevel * -0.024 ), dist ) * ( ( ( up + ( left * 0.6 ) ) + ( right * 0.3 ) ) + ( down * 0.15 ) ) ) * uInner ) * 2.2 ) ), 0.0, 1.0 ), 0.45454545454545453 ) ) );
  glass = ( glass * vec3( pow( clamp( ( 1.0 - ( ( ( smoothstep( ( uBevel * -0.73 ), ( uBevel * -0.13 ), dist ) * left ) * uInner ) * 2.0 ) ), 0.0, 1.0 ), 0.45454545454545453 ) ) );
  glass = ( glass * vec3( pow( clamp( ( 1.0 - ( ( ( exp( ( - pow( abs( ( ( dist + ( uBevel * 0.45 ) ) / ( uBevel * 0.26 ) ) ), 2.0 ) ) ) * ( ( ( ( right * 0.9 ) + ( up * 0.5 ) ) + ( left * 0.4 ) ) + ( down * 0.3 ) ) ) * uInner ) * 1.5 ) ), 0.0, 1.0 ), 0.45454545454545453 ) ) );

  // Rim light + fresnel. With a pointer on the page the rim faces the cursor instead: a bright
  // lit side and a faint cool bounce on the far side, so the highlight drifts a little as the
  // cursor moves. Only lean the fixed studio lighting toward the cursor (0.4): a full swing
  // reads as fake.
  lightCos = dot( sdfDir, uLightDir );
  facing = clamp( lightCos, 0.0, 1.0 );
  rimCol = mix( vec3( 1.0, 1.0, 1.0 ), mix( vec3( 0.82, 0.9, 1.08 ), vec3( 1.2, 0.95, 0.78 ), smoothstep( 0.1, -0.5, nx ) ), ( down * 0.6 ) );
  away = clamp( ( - lightCos ), 0.0, 1.0 );
  lean = ( uLightMix * 0.4 );
  rimCol = mix( rimCol, vec3( 0.12, 0.6, 1.2 ), ( mix( left, away, lean ) * 0.85 ) );
  rimW = max( ( uDevicePx * 1.1 ), 1.0 );
  glass = ( glass + ( rimCol * vec3( ( ( ( smoothstep( ( rimW * 1.6 ), 0.0, abs( ( dist + ( rimW * 1.8 ) ) ) ) * mix( ( ( ( ( pow( right, 2.0 ) * exp( ( - pow( abs( ( local.y / 30.0 ) ), 2.0 ) ) ) ) * 0.9 ) + ( pow( down, 2.0 ) * 0.2 ) ) + ( pow( left, 2.0 ) * 0.55 ) ), ( ( pow( facing, 2.0 ) * 0.9 ) + ( pow( away, 2.0 ) * 0.55 ) ), lean ) ) * uRim ) + ( ( pow( clamp( ( 1.0 - normal.z ), 0.0, 1.0 ), 6.0 ) * mix( right, facing, lean ) ) * 0.02 ) ) ) ) );

  // Caustic
  glass = ( glass + ( vec3( 1.0, 0.92, 0.86 ) * vec3( ( ( smoothstep( 0.72, 0.98, depth ) * down ) * uCaustic ) ) ) );

  // Pointer light (LIGHT in engine.ts): white laid over the glass, strongest under the
  // pointer and falling off evenly to nothing at its radius.
  glass = mix( glass, vec3( 1.0, 1.0, 1.0 ), ( uLight.w * max( ( 1.0 - ( length( ( ( p - uCenter ) - uLight.xy ) ) / max( uLight.z, 0.001 ) ) ), 0.0 ) ) );

  // The edge of the lens, one pixel soft
  aa = max( fwidth( dist ), 0.0001 );
  mask = ( smoothstep( aa, ( - aa ), dist ) * uLensOn );

  // Foreground layer on top (optionally hidden inside the clear lens)
  stFg = vec2( vUv.x, vUv.y );
  stFront = stFg;
  fgTexel = texture( uFront, stFront );
  fg = ( fgTexel * vec4( ( 1.0 - ( ( mask * ( 1.0 - uFrost ) ) * uFgHide ) ) ) );

  // Glass drop shadow (tight + ambient), kept close to the glass and faded at the canvas border
  qNear = ( ( abs( ( local - vec2( 0.0, uShOff ) ) ) - uHalf ) + vec2( uRadius ) );
  qFar = ( ( abs( ( local - vec2( 0.0, ( uShOff * 1.6 ) ) ) ) - uHalf ) + vec2( uRadius ) );
  keep = pow( clamp( ( 1.0 - ( ( clamp( ( ( ( ( ( 1.0 - smoothstep( -6.0, uShSoft, ( ( length( max( qNear, 0.0 ) ) + min( max( qNear.x, qNear.y ), 0.0 ) ) - uRadius ) ) ) * uShOp ) + ( ( 1.0 - smoothstep( -10.0, ( uShSoft * 1.5 ), ( ( length( max( qFar, 0.0 ) ) + min( max( qFar.x, qFar.y ), 0.0 ) ) - uRadius ) ) ) * uShOp ) ) * ( ( smoothstep( -0.1, 0.9, ( local.y / uHalf.y ) ) * 0.92 ) + 0.08 ) ) * smoothstep( -4.0, 14.0, dist ) ), 0.0, 0.85 ) * smoothstep( 0.0, 14.0, min( min( px.x, px.y ), min( ( uSize.x - px.x ), ( uSize.y - px.y ) ) ) ) ) * uLensOn ) ), 0.0, 1.0 ), 0.45454545454545453 );

  // Outside the lens the backdrop under its shadow, inside it the glass, and the foreground over both
  col = ( fg + ( mix( vec4( ( base.xyz * vec3( keep ) ), ( base.w + ( ( 1.0 - base.w ) * ( 1.0 - keep ) ) ) ), vec4( clamp( glass, vec3( 0.0 ), vec3( 1.0 ) ), 1.0 ), mask ) * vec4( ( 1.0 - fg.w ) ) ) );
  outColor = max( vec4( col.xyz, col.w ), 0.0 );
}
`;
    UNIFORMS = ["uSize", "uUnit", "uCenter", "uStretch", "uHalf", "uRadius", "uBevel", "uRefract", "uShift", "uMag", "uDisp", "uBlurC", "uBlurE", "uBlurShift", "uSurface", "uTopRefl", "uFrostCenter", "uFrostEdge", "uFrost", "uInner", "uLightDir", "uLightMix", "uDevicePx", "uRim", "uCaustic", "uLight", "uLensOn", "uFgHide", "uShSoft", "uShOff", "uShOp"];
    runtime = null;
  }
});

// vendor/liquid-glass/controls/glass/draw.ts
function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(w, 0), Math.max(h, 0), rr);
}
function drawTrack(ctx, o) {
  const { x, y, length, height, fillEnd } = o;
  roundRect(ctx, x, y - height / 2, length, height, height / 2);
  ctx.fillStyle = o.track;
  ctx.fill();
  const end = Math.max(x + height, fillEnd);
  if (fillEnd <= x || (o.fillOpacity ?? 1) <= 0) return;
  ctx.save();
  ctx.globalAlpha = o.fillOpacity ?? 1;
  roundRect(ctx, x, y - height / 2, end - x, height, height / 2);
  ctx.fillStyle = o.accent;
  ctx.fill();
  ctx.restore();
}
function scaleOptics(o, k) {
  return {
    ...o,
    refraction: o.refraction * k,
    restRefraction: o.restRefraction * k,
    bevelWidth: o.bevelWidth * k,
    shadowSoftness: o.shadowSoftness * k,
    shadowOffset: o.shadowOffset * k
  };
}

// vendor/liquid-glass/controls/glass/physics.ts
function stepSpring(s, target, omega, zeta, dt) {
  const d = s.x - target;
  if (zeta > 0.9995) {
    const b = s.v + omega * d;
    const e = Math.exp(-omega * dt);
    s.x = target + (d + b * dt) * e;
    s.v = (s.v - omega * b * dt) * e;
  } else {
    const wd = omega * Math.sqrt(1 - zeta * zeta);
    const b = (s.v + zeta * omega * d) / wd;
    const e = Math.exp(-zeta * omega * dt);
    const cos = Math.cos(wd * dt);
    const sin = Math.sin(wd * dt);
    const x = (d * cos + b * sin) * e;
    s.x = target + x;
    s.v = e * wd * (b * cos - d * sin) - zeta * omega * x;
  }
  const settled = Math.abs(s.x - target) < 5e-4 * Math.max(1, Math.abs(target)) && Math.abs(s.v) < 5e-3;
  if (settled) {
    s.x = target;
    s.v = 0;
  }
  return !settled;
}
var PRESS = { omega: 16, zeta: 0.6 };
var lerp = (a, b, t) => a + (b - a) * t;
var saturate = (v) => Math.max(0, Math.min(1, v));
var sliderOptics = {
  refraction: 37,
  restRefraction: 6,
  bevelWidth: 62,
  cornerRadius: 126,
  magnification: 0,
  dispersion: 0.12,
  blurCenter: 0.35,
  blurEdge: 2.2,
  frostBlur: 4,
  rimIntensity: 0.55,
  topReflection: 0.3,
  innerShading: 0.1,
  causticStrength: 0.08,
  shadowOpacity: 0.12,
  shadowSoftness: 34,
  shadowOffset: 22
};
function pressedLens(press, rest, lens, frostAtRest, o = sliderOptics) {
  const p = Math.max(-0.12, Math.min(1.15, press));
  const pc = saturate(press);
  const hx = lerp(rest.w / 2, lens.w / 2, p);
  const hy = lerp(rest.h / 2, lens.h / 2, p);
  const frost = frostAtRest * (1 - pc);
  const clear = 1 - frost;
  return {
    hx,
    hy,
    radius: Math.min(lerp(rest.h / 2, o.cornerRadius, pc), Math.min(hx, hy) - 1),
    bevel: Math.max(lerp(rest.h * 0.42, o.bevelWidth, pc), 2),
    refract: lerp(o.restRefraction, o.refraction, pc) * lerp(0.06, 1, clear),
    mag: o.magnification * pc,
    disp: o.dispersion * clear,
    blurCenter: lerp(o.blurCenter, o.frostBlur, frost),
    blurEdge: lerp(o.blurEdge, o.frostBlur, frost),
    frost,
    rim: o.rimIntensity * lerp(0.04, 1, clear),
    caustic: o.causticStrength * clear,
    // A fully frosted (white) pill is flat: no inner shading bands or top dimming.
    inner: o.innerShading * clear,
    topRefl: o.topReflection * clear,
    // Only clear glass casts a shadow; a frosted pill sits flat.
    shadowOpacity: o.shadowOpacity * lerp(0.55, 1, pc) * clear,
    shadowSoftness: o.shadowSoftness * lerp(0.6, 1, pc),
    shadowOffset: o.shadowOffset * lerp(0.5, 1, pc)
  };
}

// js/controls.ts
var SWITCH = "canvas[data-glass-switch]";
var CHECKBOX = "canvas[data-glass-checkbox]";
var RANGE = "canvas[data-glass-range]";
var ALL = `${SWITCH}, ${CHECKBOX}, ${RANGE}`;
var SWITCH_PROPS = ["data-switch-size", "data-switch-color", "data-switch-lens-scale", "data-switch-refraction", "data-switch-knob-bounce"];
var CHECKBOX_PROPS = ["data-checkbox-size", "data-checkbox-shape", "data-checkbox-color", "data-checkbox-swell"];
var RANGE_PROPS = [
  "data-range-size",
  "data-range-color",
  "data-range-rest-frost",
  "data-range-lens-scale",
  "data-range-refraction",
  "data-range-dispersion",
  "data-range-rim-intensity",
  "data-range-magnification",
  "data-range-motion-stretch",
  "data-range-motion-smoothing",
  "data-range-press-speed",
  "data-range-press-bounce"
];
var CONTROL_ATTRIBUTES = ["data-glass-switch", "data-glass-checkbox", "data-glass-range", ...SWITCH_PROPS, ...CHECKBOX_PROPS, ...RANGE_PROPS, "data-checked", "value", "min", "max"];
var CONTROL_CSS = `${ALL}{position:absolute;pointer-events:none;max-width:none}`;
var attached = /* @__PURE__ */ new Map();
var number = (c, name, fallback) => {
  const v = c.getAttribute(name);
  const n = v === null || v.trim() === "" ? NaN : Number(v);
  return Number.isFinite(n) ? n : fallback;
};
var text = (c, name) => {
  const v = c.getAttribute(name);
  return v === null || v === "" ? void 0 : v;
};
var oneOf = (v, of, fallback) => of.includes(v) ? v : fallback;
var disabledOf = (el) => el.hasAttribute("data-disabled");
function glassCanvas(canvas, spec) {
  let disposed = false;
  let handle = null;
  Promise.resolve().then(() => (init_runtime(), runtime_exports)).then(({ getGlassRuntime: getGlassRuntime2 }) => getGlassRuntime2()).then((runtime2) => runtime2.createView(canvas, spec)).then((view) => {
    if (disposed) view.dispose();
    else handle = view;
  }).catch((error) => console.warn("Liquid glass renderer unavailable", error));
  return {
    invalidate: () => handle?.invalidate(),
    dispose: () => {
      disposed = true;
      handle?.dispose();
      handle = null;
    }
  };
}
function place(canvas, left, top, width, height) {
  const st = canvas.style;
  st.left = `${left}px`;
  st.top = `${top}px`;
  st.width = `${width}px`;
  st.height = `${height}px`;
}
function listen(el, on, options) {
  for (const [type, fn] of Object.entries(on)) el.addEventListener(type, fn, options);
  return () => {
    for (const [type, fn] of Object.entries(on)) el.removeEventListener(type, fn, options);
  };
}
var pointer = (fn) => fn;
var S_TRACK = { w: 137, h: 60 };
var S_KNOB = { w: 81, h: 51 };
var S_PAD = (S_TRACK.h - S_KNOB.h) / 2;
var S_MARGIN = { x: 60, top: 50, bottom: 130 };
var switchHeights = { sm: 22, md: 28, lg: 36 };
var FLICK = { speed: 0.11, window: 80 };
function attachSwitch(canvas, control) {
  const read2 = () => ({
    size: oneOf(canvas.getAttribute("data-switch-size"), ["sm", "md", "lg"], "md"),
    color: text(canvas, "data-switch-color"),
    lensScale: number(canvas, "data-switch-lens-scale", 1.55),
    refraction: number(canvas, "data-switch-refraction", 26),
    knobBounce: number(canvas, "data-switch-knob-bounce", 0.3)
  });
  let p = read2();
  const on = () => control.checked === true;
  const travel = S_TRACK.w - S_KNOB.w - S_PAD * 2;
  const unitOf = () => switchHeights[p.size] / S_TRACK.h;
  const sim = {
    pos: { x: on() ? 1 : 0, v: 0 },
    press: { x: 0, v: 0 },
    pressed: false,
    dragPos: null
  };
  let drag = null;
  let pointerToggled = false;
  const view = glassCanvas(canvas, () => {
    const unit = unitOf();
    const w = S_TRACK.w * unit;
    const h = S_TRACK.h * unit;
    return {
      width: (S_TRACK.w + S_MARGIN.x * 2) * unit,
      height: (S_TRACK.h + S_MARGIN.top + S_MARGIN.bottom) * unit,
      unit,
      cursorLight: true,
      step(dt, reduced2) {
        const s = sim;
        const target = s.dragPos ?? (on() ? 1 : 0);
        if (reduced2) {
          s.pos = { x: target, v: 0 };
          s.press = { x: s.pressed ? 1 : 0, v: 0 };
          return false;
        }
        const travelling = s.dragPos === null && Math.abs(s.pos.x - target) > 0.08;
        const a = s.dragPos !== null ? stepSpring(s.pos, target, 40, 1, dt) : stepSpring(s.pos, target, 15, 1 - p.knobBounce, dt);
        const b = stepSpring(s.press, s.pressed || travelling ? 1 : 0, PRESS.omega, PRESS.zeta, dt);
        return a || b;
      },
      draw(bg, _fg, tokens) {
        const s = sim;
        drawTrack(bg, {
          x: S_MARGIN.x * unit,
          y: (S_MARGIN.top + S_TRACK.h / 2) * unit,
          length: w,
          height: h,
          fillEnd: (S_MARGIN.x + S_TRACK.w) * unit,
          track: tokens.track,
          accent: p.color ?? tokens.accent,
          fillOpacity: saturate(s.pos.x)
        });
        const k = S_KNOB.h * p.lensScale / 120;
        const o = { ...scaleOptics(sliderOptics, k), refraction: p.refraction, cornerRadius: 999 };
        const lens = pressedLens(s.press.x, S_KNOB, { w: S_KNOB.w * p.lensScale, h: S_KNOB.h * p.lensScale }, 1, o);
        return {
          ...lens,
          x: S_MARGIN.x + S_PAD + S_KNOB.w / 2 + s.pos.x * travel,
          y: S_MARGIN.top + S_TRACK.h / 2,
          stretchX: 1,
          stretchY: 1,
          shiftX: 0,
          // The resting knob stays a white pill in both themes.
          frostCenter: "#ffffff",
          frostEdge: "#e9ebef"
        };
      }
    };
  });
  const layout = () => {
    const unit = unitOf();
    place(canvas, -S_MARGIN.x * unit, -S_MARGIN.top * unit, (S_TRACK.w + S_MARGIN.x * 2) * unit, (S_TRACK.h + S_MARGIN.top + S_MARGIN.bottom) * unit);
  };
  layout();
  const localX = (e) => e.clientX - control.getBoundingClientRect().left;
  const onPointerDown = (e) => {
    if (disabledOf(control) || e.button !== 0 || drag) return;
    control.setPointerCapture(e.pointerId);
    pointerToggled = false;
    sim.pressed = true;
    drag = { id: e.pointerId, startX: localX(e), startPos: on() ? 1 : 0, moved: false, trail: [{ x: localX(e), t: e.timeStamp }] };
    view.invalidate();
  };
  const onPointerMove = (e) => {
    const d = drag;
    if (!d || e.pointerId !== d.id) return;
    d.trail.push({ x: localX(e), t: e.timeStamp });
    while (d.trail.length > 2 && e.timeStamp - d.trail[0].t > FLICK.window) d.trail.shift();
    const dx = localX(e) - d.startX;
    if (!d.moved && Math.abs(dx) < 3) return;
    d.moved = true;
    sim.dragPos = saturate(d.startPos + dx / (travel * unitOf()));
    view.invalidate();
  };
  const onPointerUp = (e) => {
    const d = drag;
    if (d && e.pointerId !== d.id) return;
    drag = null;
    const s = sim;
    s.pressed = false;
    view.invalidate();
    if (!d) return;
    if (e.type === "pointercancel") {
      s.dragPos = null;
      return;
    }
    const first = d.trail[0];
    const span = e.timeStamp - first.t;
    const speed = span > 0 && span <= FLICK.window * 2 ? (localX(e) - first.x) / span : 0;
    const next = !d.moved ? !on() : Math.abs(speed) >= FLICK.speed ? speed > 0 : (s.dragPos ?? 0) > 0.5;
    s.dragPos = null;
    pointerToggled = true;
    if (next !== on()) control.api?.setChecked(next, { reason: "press", event: e });
  };
  const onCheckedChange = (e) => {
    const cause = e.detail?.event;
    if (!pointerToggled || cause?.type !== "click") return;
    pointerToggled = false;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  const stop = [
    listen(control, { pointerdown: pointer(onPointerDown), pointermove: pointer(onPointerMove), pointerup: pointer(onPointerUp), pointercancel: pointer(onPointerUp) }),
    listen(control, { checkedchange: onCheckedChange }, { capture: true }),
    listen(control, { keydown: () => pointerToggled = false })
  ];
  return {
    kind: "switch",
    control,
    update: () => {
      p = read2();
      layout();
      view.invalidate();
    },
    wake: view.invalidate,
    dispose: () => {
      stop.forEach((s) => s());
      view.dispose();
    }
  };
}
var boxSizes = { sm: 18, md: 22, lg: 28 };
var BOX = 100;
var C_MARGIN = { x: 40, top: 40, bottom: 120 };
var CAP = 1.2;
var REST_BEND = 0.55;
function attachCheckbox(canvas, control) {
  const read2 = () => {
    const shape = oneOf(canvas.getAttribute("data-checkbox-shape"), ["rounded", "circle"], "rounded");
    return {
      box: boxSizes[oneOf(canvas.getAttribute("data-checkbox-size"), ["sm", "md", "lg"], "md")],
      radius: shape === "circle" ? BOX / 2 : 30,
      color: text(canvas, "data-checkbox-color"),
      swell: number(canvas, "data-checkbox-swell", 1.18)
    };
  };
  let p = read2();
  const on = () => control.checked === true;
  let pressed = false;
  const sim = { fill: { x: on() ? 1 : 0, v: 0 }, press: { x: 0, v: 0 } };
  const sizeOf = () => {
    const unit = p.box / BOX;
    return { unit, width: (BOX + C_MARGIN.x * 2) * unit, height: (BOX + C_MARGIN.top + C_MARGIN.bottom) * unit };
  };
  const view = glassCanvas(canvas, () => {
    const { box, radius, swell, color } = p;
    const { unit, width, height } = sizeOf();
    return {
      width,
      height,
      unit,
      cursorLight: true,
      step(dt, reduced2) {
        const s = sim;
        if (reduced2) {
          s.fill = { x: on() ? 1 : 0, v: 0 };
          s.press = { x: pressed ? 1 : 0, v: 0 };
          return false;
        }
        const a = stepSpring(s.fill, on() ? 1 : 0, 18, 1, dt);
        const b = stepSpring(s.press, pressed ? 1 : 0, PRESS.omega, PRESS.zeta, dt);
        return a || b;
      },
      draw(bg, _fg, tokens) {
        const s = sim;
        const x = C_MARGIN.x * unit;
        const y = C_MARGIN.top * unit;
        const r = radius / BOX * box;
        roundRect(bg, x, y, box, box, r);
        bg.fillStyle = tokens.well;
        bg.fill();
        const progress = saturate(s.fill.x);
        if (progress > 0) {
          bg.save();
          bg.globalAlpha = progress;
          roundRect(bg, x, y, box, box, r);
          bg.fillStyle = color ?? tokens.accent;
          bg.fill();
          drawCheck(bg, progress, x + box / 2, y + box / 2, box);
          bg.restore();
        }
        const scaled = scaleOptics(sliderOptics, BOX * CAP * swell / 120);
        const o = { ...scaled, restRefraction: scaled.refraction * REST_BEND, cornerRadius: radius * CAP * swell };
        const lens = pressedLens(s.press.x, { w: BOX * CAP, h: BOX * CAP }, { w: BOX * CAP * swell, h: BOX * CAP * swell }, 0, o);
        lens.radius = radius * (lens.hy / (BOX / 2));
        return { ...lens, x: C_MARGIN.x + BOX / 2, y: C_MARGIN.top + BOX / 2, stretchX: 1, stretchY: 1, shiftX: 0 };
      }
    };
  });
  const layout = () => {
    const { unit, width, height } = sizeOf();
    place(canvas, -C_MARGIN.x * unit, -C_MARGIN.top * unit, width, height);
  };
  layout();
  const press = (to) => () => {
    if (pressed === to) return;
    pressed = to;
    view.invalidate();
  };
  const stop = listen(control, { pointerdown: press(true), pointerup: press(false), pointerleave: press(false), pointercancel: press(false) });
  return {
    kind: "checkbox",
    control,
    update: () => {
      p = read2();
      layout();
      view.invalidate();
    },
    wake: view.invalidate,
    dispose: () => {
      stop();
      view.dispose();
    }
  };
}
function drawCheck(ctx, progress, cx, cy, b) {
  if (progress <= 0.02) return;
  const pts = [
    [-0.27, 0.02],
    [-0.08, 0.2],
    [0.29, -0.2]
  ].map(([px, py]) => [cx + px * b, cy + py * b]);
  const l1 = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
  const l2 = Math.hypot(pts[2][0] - pts[1][0], pts[2][1] - pts[1][1]);
  ctx.save();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = b * 0.13;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.setLineDash([l1 + l2, l1 + l2]);
  ctx.lineDashOffset = (l1 + l2) * (1 - progress);
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  ctx.lineTo(pts[1][0], pts[1][1]);
  ctx.lineTo(pts[2][0], pts[2][1]);
  ctx.stroke();
  ctx.restore();
}
var R_TRACK = 32;
var LENS = { w: 245, h: 120 };
var REST = { w: 132, h: 68 };
var PRESS_LEAD = 22;
var MIN_LENS = REST.h / LENS.h;
var R_MARGIN = { x: 80, top: 80, bottom: 220 };
var trackHeights = { sm: 8, md: 12, lg: 18, xl: 26 };
var rangeAreaHeight = (size) => REST.h * (trackHeights[size] / R_TRACK) + 8;
function attachRange(canvas, area, slider) {
  const read2 = () => ({
    size: oneOf(canvas.getAttribute("data-range-size"), ["sm", "md", "lg", "xl"], "md"),
    color: text(canvas, "data-range-color"),
    restFrost: number(canvas, "data-range-rest-frost", 1),
    lensScale: number(canvas, "data-range-lens-scale", 1),
    refraction: number(canvas, "data-range-refraction", 37),
    dispersion: number(canvas, "data-range-dispersion", 0.12),
    rimIntensity: number(canvas, "data-range-rim-intensity", 0.55),
    magnification: number(canvas, "data-range-magnification", 0),
    motionStretch: number(canvas, "data-range-motion-stretch", 3),
    motionSmoothing: number(canvas, "data-range-motion-smoothing", 30),
    pressSpeed: number(canvas, "data-range-press-speed", PRESS.omega),
    pressBounce: number(canvas, "data-range-press-bounce", 1 - PRESS.zeta)
  });
  let p = read2();
  let areaW = area.offsetWidth;
  const bounds = () => ({ min: number(slider, "min", 0), max: number(slider, "max", 100), step: number(slider, "step", 1) });
  const current = () => {
    const v = slider.value;
    return Number(Array.isArray(v) ? v[0] : v);
  };
  const fractionOf = () => {
    const { min, max } = bounds();
    return max > min ? saturate((current() - min) / (max - min)) : 0;
  };
  const unitOf = () => trackHeights[p.size] / R_TRACK;
  const lengthOf2 = () => Math.max(areaW / unitOf(), 1);
  const look = () => {
    const scale = Math.min(1, Math.max(MIN_LENS, p.lensScale)) || 1;
    const full = { ...sliderOptics, refraction: p.refraction, dispersion: p.dispersion, rimIntensity: p.rimIntensity, magnification: p.magnification };
    const optics = scale === 1 ? full : scaleOptics(full, scale);
    const held = scale === 1 ? LENS : { w: LENS.w * scale, h: LENS.h * scale };
    return { scale, optics, held };
  };
  const sim = { value: { x: fractionOf(), v: 0 }, press: { x: 0, v: 0 }, stretch: 0, pressed: false };
  let drag = null;
  const glassCenter = () => {
    const s = sim;
    const { scale, optics, held } = look();
    const length = lengthOf2();
    const lens = pressedLens(s.press.x, REST, held, p.restFrost, optics);
    const pc = saturate(s.press.x);
    const inset = lens.hx * (1 - 0.44 * pc);
    return { lens, x: Math.min(length - inset, Math.max(inset, s.value.x * length - PRESS_LEAD * scale * pc)) };
  };
  const view = glassCanvas(canvas, () => {
    const unit = unitOf();
    const length = lengthOf2();
    const fraction = fractionOf();
    return {
      width: areaW + R_MARGIN.x * 2 * unit,
      height: (R_MARGIN.top + R_MARGIN.bottom) * unit,
      unit,
      cursorLight: true,
      step(dt, reduced2) {
        const s = sim;
        const pressTarget = s.pressed ? 1 : 0;
        if (reduced2) {
          s.value = { x: fraction, v: 0 };
          s.press = { x: pressTarget, v: 0 };
          s.stretch = 0;
          return false;
        }
        const moving = stepSpring(s.value, fraction, Math.max(p.motionSmoothing, 0.01), 1, dt);
        const speed = s.value.v * length;
        const stretch = Math.max(-0.04, Math.min(0.04, speed * 3e-5 * p.motionStretch));
        s.stretch += (stretch - s.stretch) * Math.min(1, dt * 18);
        const zeta = Math.min(1, Math.max(0.05, 1 - p.pressBounce));
        const pressing = stepSpring(s.press, pressTarget, Math.max(p.pressSpeed, 0.01), zeta, dt);
        return moving || pressing || Math.abs(s.stretch) > 1e-4;
      },
      draw(bg, _fg, tokens) {
        const s = sim;
        drawTrack(bg, {
          x: R_MARGIN.x * unit,
          y: R_MARGIN.top * unit,
          length: areaW,
          height: R_TRACK * unit,
          fillEnd: (R_MARGIN.x + s.value.x * length) * unit,
          track: tokens.track,
          accent: p.color ?? tokens.accent
        });
        const { lens, x } = glassCenter();
        return {
          ...lens,
          x: R_MARGIN.x + x,
          y: R_MARGIN.top,
          stretchX: 1 + Math.abs(s.stretch),
          stretchY: 1 - Math.abs(s.stretch) * 0.45,
          shiftX: s.stretch * -60,
          // The resting thumb is a white pill in both themes; it turns to glass only while held.
          frostCenter: "#ffffff",
          frostEdge: "#e9ebef"
        };
      }
    };
  });
  const layout = () => {
    const unit = unitOf();
    const areaH = rangeAreaHeight(p.size);
    place(canvas, -R_MARGIN.x * unit, areaH / 2 - R_MARGIN.top * unit, areaW + R_MARGIN.x * 2 * unit, (R_MARGIN.top + R_MARGIN.bottom) * unit);
  };
  layout();
  const ro2 = new ResizeObserver(() => {
    if (area.offsetWidth === areaW) return;
    areaW = area.offsetWidth;
    layout();
    view.invalidate();
  });
  ro2.observe(area);
  const setValue = (v, e) => {
    const { min, max, step } = bounds();
    slider.api?.setValue(Math.min(max, Math.max(min, Math.round(v / step) * step)), { reason: "drag", event: e });
  };
  const setFraction = (f, e) => {
    const { min, max } = bounds();
    setValue(min + saturate(f) * (max - min), e);
  };
  const localX = (e) => e.clientX - area.getBoundingClientRect().left;
  const onPointerDown = (e) => {
    if (e.button !== 0 || drag || disabledOf(slider)) return;
    area.setPointerCapture(e.pointerId);
    sim.pressed = true;
    const x = localX(e);
    const { lens, x: gx } = glassCenter();
    let start = fractionOf();
    if (Math.abs(x / unitOf() - gx) > lens.hx + 8) {
      start = x / areaW;
      setFraction(start, e);
    }
    drag = { id: e.pointerId, startX: x, startFraction: start, before: current(), moved: false };
    e.preventDefault();
    view.invalidate();
  };
  const onPointerMove = (e) => {
    const d = drag;
    if (!d || e.pointerId !== d.id) return;
    const dx = localX(e) - d.startX;
    if (Math.abs(dx) > 3) d.moved = true;
    setFraction(d.startFraction + dx / areaW, e);
  };
  const onPointerUp = (e) => {
    const d = drag;
    if (d && e.pointerId !== d.id) return;
    if (d && e.type === "pointercancel" && !d.moved) setValue(d.before, e);
    drag = null;
    sim.pressed = false;
    view.invalidate();
  };
  const onValueChange = () => queueMicrotask(view.invalidate);
  const stop = [
    listen(area, { pointerdown: pointer(onPointerDown), pointermove: pointer(onPointerMove), pointerup: pointer(onPointerUp), pointercancel: pointer(onPointerUp) }),
    listen(slider, { valuechange: onValueChange })
  ];
  return {
    kind: "range",
    control: slider,
    update: () => {
      p = read2();
      layout();
      view.invalidate();
    },
    wake: view.invalidate,
    dispose: () => {
      stop.forEach((s) => s());
      ro2.disconnect();
      view.dispose();
    }
  };
}
var kindOf = (c) => c.matches(SWITCH) ? "switch" : c.matches(CHECKBOX) ? "checkbox" : c.matches(RANGE) ? "range" : null;
function controlOf(c, kind) {
  const parent = c.parentElement;
  if (!parent) return null;
  if (kind === "switch") return parent.localName === "ui-switch" ? parent : null;
  if (kind === "checkbox") return parent.localName === "ui-checkbox" ? parent : null;
  return parent.closest("ui-slider");
}
function attach(c, kind, control) {
  const a = kind === "switch" ? attachSwitch(c, control) : kind === "checkbox" ? attachCheckbox(c, control) : attachRange(c, c.parentElement, control);
  attached.set(c, a);
}
function detach(c) {
  const a = attached.get(c);
  if (!a) return;
  attached.delete(c);
  a.dispose();
}
function syncControl(c) {
  const a = attached.get(c);
  const kind = c.isConnected ? kindOf(c) : null;
  const control = kind ? controlOf(c, kind) : null;
  if (!kind || !control) return detach(c);
  if (!a) return attach(c, kind, control);
  if (a.kind !== kind || a.control !== control) {
    detach(c);
    return attach(c, kind, control);
  }
  a.update();
}
function wakeControl(el) {
  if (!(el.localName === "ui-switch" || el.localName === "ui-checkbox" || el.localName === "ui-slider")) return;
  for (const a of attached.values()) if (a.control === el) a.wake();
}
function controlsIn(node, into) {
  if (!(node instanceof Element)) return;
  if (node instanceof HTMLCanvasElement && kindOf(node)) into.add(node);
  for (const c of node.querySelectorAll(ALL)) into.add(c);
}

// js/fit.ts
var FIT = "[data-glass-fit]";
var SIZER = ":scope > [data-glass-fit-sizer]";
var fade = (to) => `linear-gradient(${to},transparent,#000 8px,#000 calc(100% - 8px),transparent)`;
var FIT_CSS = `[data-glass-action-label]{mask-image:${fade("to right")},${fade("to bottom")};mask-composite:intersect;-webkit-mask-image:${fade("to right")},${fade("to bottom")};-webkit-mask-composite:source-in;scale:var(--glass-bend,1)}
[data-glass-action] [data-glass-drop]{scale:var(--glass-bend,1)}`;
var fitted = /* @__PURE__ */ new Map();
var ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver((entries) => {
  for (const entry of entries) {
    const box = fitted.get(entry.target);
    if (box && entry.target instanceof HTMLElement) box.style.width = `${entry.target.offsetWidth}px`;
  }
});
function syncFit(box) {
  const sizer = box.isConnected && box.matches(FIT) ? box.querySelector(SIZER) : null;
  for (const [s, b] of fitted) {
    if (b === box && s !== sizer) {
      fitted.delete(s);
      ro?.unobserve(s);
    }
  }
  if (!sizer || fitted.has(sizer)) return;
  fitted.set(sizer, box);
  ro?.observe(sizer);
}
function fitsIn(node, into) {
  const el = node instanceof Element ? node : node.parentElement;
  if (!el) return;
  const around = el.closest(FIT);
  if (around) into.add(around);
  for (const box of el.querySelectorAll(FIT)) into.add(box);
  for (const [s, b] of fitted) if (!b.isConnected) {
    fitted.delete(s);
    ro?.unobserve(s);
  }
}

// vendor/liquid-glass/dom-snapshot.ts
var CORNERS = ["TopLeft", "TopRight", "BottomRight", "BottomLeft"];
function radiusOf(style, w, h) {
  const first = style.borderTopLeftRadius;
  if (!first.includes("%") && !first.includes(" ") && first === style.borderTopRightRadius && first === style.borderBottomRightRadius && first === style.borderBottomLeftRadius)
    return Math.min(parseFloat(first) || 0, w / 2, h / 2);
  return CORNERS.map((corner) => {
    const [rx = "0", ry = rx] = style[`border${corner}Radius`].split(" ");
    return { x: Math.max(0, lengthOf(rx, w)), y: Math.max(0, lengthOf(ry, h)) };
  });
}
var isRounded = (radius) => typeof radius === "number" ? radius > 0 : radius.some((corner) => corner.x > 0 && corner.y > 0);
var insetRadius = (radius, by) => typeof radius === "number" ? Math.max(0, radius - by) : radius.map((corner) => ({ x: Math.max(0, corner.x - by), y: Math.max(0, corner.y - by) }));
var isVisibleColor2 = (color) => !!color && color !== "transparent" && !/rgba\(.*,\s*0\)$/.test(color) && !/\/\s*0\)$/.test(color);
function splitTop(text3, separator) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text3.length; i++) {
    const ch = text3[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if (ch === separator && depth === 0) {
      parts.push(text3.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text3.slice(start));
  return parts.map((part2) => part2.trim()).filter(Boolean);
}
var lengthOf = (token, span) => token.endsWith("%") ? span * parseFloat(token) / 100 : parseFloat(token) || 0;
function along(token, free) {
  if (!token) return free / 2;
  const calc = /^calc\(([-\d.]+)% ([+-]) ([\d.]+)px\)$/.exec(token);
  if (calc) return free * Number(calc[1]) / 100 + (calc[2] === "-" ? -1 : 1) * Number(calc[3]);
  if (/^-?[\d.]/.test(token)) return lengthOf(token, free);
  return token === "left" || token === "top" ? 0 : token === "right" || token === "bottom" ? free : free / 2;
}
function placeOf(position, freeX, freeY) {
  let [a, b, c, d] = splitTop(position, " ");
  if (d) return [a === "right" ? freeX - along(b, freeX) : along(b, freeX), c === "bottom" ? freeY - along(d, freeY) : along(d, freeY)];
  if (a === "top" || a === "bottom" || b === "left" || b === "right") [a, b] = [b, a];
  return [along(a, freeX), along(b, freeY)];
}
var verdicts = /* @__PURE__ */ new WeakMap();
function isClean(source, key = "") {
  const known = verdicts.get(source);
  if (known && known.key === key) return known.ok;
  let ok = false;
  try {
    const probe = document.createElement("canvas");
    probe.width = probe.height = 1;
    const ctx = probe.getContext("2d", { willReadFrequently: true });
    if (ctx) {
      ctx.drawImage(source, 0, 0, 1, 1);
      ctx.getImageData(0, 0, 1, 1);
      ok = true;
    }
  } catch {
  }
  verdicts.set(source, { key, ok });
  return ok;
}
var waiting = /* @__PURE__ */ new WeakMap();
function isLoaded(image, onStale) {
  if (image.complete) return image.naturalWidth > 0;
  if (!onStale) return false;
  let callbacks = waiting.get(image);
  if (!callbacks) {
    const pending = callbacks = /* @__PURE__ */ new Set();
    waiting.set(image, pending);
    image.addEventListener(
      "load",
      () => {
        waiting.delete(image);
        pending.forEach((notify) => notify());
      },
      { once: true }
    );
  }
  callbacks.add(onStale);
  return false;
}
var isSameOrigin = (src) => {
  try {
    const url = new URL(src, location.href);
    return url.protocol === "data:" || url.protocol === "blob:" || url.origin === location.origin;
  } catch {
    return false;
  }
};
var copies = /* @__PURE__ */ new Map();
function imageCopy(src) {
  let image = copies.get(src);
  if (!image) {
    if (copies.size > 200) copies.clear();
    image = new Image();
    if (!isSameOrigin(src)) image.crossOrigin = "anonymous";
    image.decoding = "async";
    image.src = src;
    copies.set(src, image);
  }
  return image;
}
function drawFitted(ctx, source, sw, sh, box, radius, style) {
  const fit = style.objectFit;
  let w = box.w;
  let h = box.h;
  if (fit !== "fill") {
    const contain = Math.min(box.w / sw, box.h / sh);
    const k = fit === "cover" ? Math.max(box.w / sw, box.h / sh) : fit === "none" ? 1 : fit === "scale-down" ? Math.min(1, contain) : contain;
    w = sw * k;
    h = sh * k;
  }
  const [ox, oy] = placeOf(style.objectPosition, box.w - w, box.h - h);
  const clips = isRounded(radius) || w > box.w + 0.5 || h > box.h + 0.5;
  if (clips) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(box.x, box.y, box.w, box.h, radius);
    ctx.clip();
  }
  ctx.drawImage(source, box.x + ox, box.y + oy, w, h);
  if (clips) ctx.restore();
}
var svgCache = /* @__PURE__ */ new WeakMap();
var svgTaints = false;
function drawSvg(ctx, svg, color, box, onStale, cacheKey) {
  if (svgTaints) return;
  const key = `${color}|${cacheKey}|${Math.round(box.w)}x${Math.round(box.h)}`;
  let entry = svgCache.get(svg);
  if (!entry || entry.key !== key) {
    const clone = svg.cloneNode(true);
    const originals = [svg, ...svg.querySelectorAll("*")];
    const clones = [clone, ...clone.querySelectorAll("*")];
    originals.forEach((original, i) => {
      const style = getComputedStyle(original);
      const target = clones[i];
      target.removeAttribute("class");
      target.style.fill = style.fill;
      target.style.stroke = style.stroke;
      target.style.animation = "none";
    });
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("width", String(box.w));
    clone.setAttribute("height", String(box.h));
    clone.style.color = color;
    const image = new Image();
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(clone))}`;
    entry = { key, image };
    svgCache.set(svg, entry);
  }
  if (!isLoaded(entry.image, onStale)) return;
  if (isClean(entry.image)) ctx.drawImage(entry.image, box.x, box.y, box.w, box.h);
  else svgTaints = true;
}
function parseStops(args, currentColor) {
  const stops = [];
  for (const arg of args) {
    const tokens = splitTop(arg, " ");
    const positions = [];
    while (tokens.length && /^-?[\d.]+(%|px)$/.test(tokens[tokens.length - 1])) positions.unshift(tokens.pop());
    if (!tokens.length) continue;
    const color = tokens.join(" ").replace(/currentcolor/gi, currentColor);
    if (!positions.length) stops.push({ color, at: null, px: false });
    for (const position of positions) stops.push({ color, at: parseFloat(position), px: position.endsWith("px") });
  }
  return stops.length > 1 ? stops : null;
}
function parseImage(text3, currentColor) {
  const url = /^url\((['"]?)(.*)\1\)$/.exec(text3);
  if (url) return { kind: "url", src: url[2] };
  const gradient = /^(repeating-)?(linear|radial)-gradient\(([\s\S]*)\)$/.exec(text3);
  if (!gradient) return null;
  const repeating = !!gradient[1];
  const args = splitTop(gradient[3], ",");
  const first = args[0] ?? "";
  const head = first.replace(/\bin\s+[\w-]+(\s+\w+\s+hue)?/i, "").trim();
  const spaceOnly = head === "" && first !== "";
  if (gradient[2] === "linear") {
    let angle = Math.PI;
    let corner = "";
    let isDirection = spaceOnly;
    if (/^to\s/.test(head)) {
      const v = /top/.test(head) ? "t" : /bottom/.test(head) ? "b" : "";
      const hz = /left/.test(head) ? "l" : /right/.test(head) ? "r" : "";
      if (v && hz) corner = v + hz;
      else angle = { t: 0, r: Math.PI / 2, b: Math.PI, l: Math.PI * 1.5 }[v || hz] ?? Math.PI;
      isDirection = true;
    } else if (/^-?[\d.]+(deg|grad|rad|turn)$/.test(head)) {
      const n = parseFloat(head);
      angle = head.endsWith("turn") ? n * Math.PI * 2 : head.endsWith("grad") ? n * Math.PI / 200 : head.endsWith("rad") ? n : n * Math.PI / 180;
      isDirection = true;
    }
    const stops2 = parseStops(isDirection ? args.slice(1) : args, currentColor);
    return stops2 && { kind: "linear", repeating, stops: stops2, angle, corner };
  }
  const isShape = spaceOnly || /^(circle|ellipse|closest-|farthest-|at\s|-?[\d.]+(px|%))/.test(head);
  const [shape = "", at = "center"] = isShape ? head.split(/\s*\bat\s+/) : [];
  const size = shape.match(/-?[\d.]+(px|%)/g) ?? [];
  const stops = parseStops(isShape ? args.slice(1) : args, currentColor);
  return stops && {
    kind: "radial",
    repeating,
    stops,
    circle: /circle/.test(shape) || size.length === 1,
    extent: /(closest|farthest)-(side|corner)/.exec(shape)?.[0] ?? "farthest-corner",
    size,
    at
  };
}
var parsed = /* @__PURE__ */ new Map();
function imagesOf(style) {
  const value = style.backgroundImage;
  const key = /currentcolor/i.test(value) ? `${value}|${style.color}` : value;
  let images = parsed.get(key);
  if (!images) {
    if (parsed.size > 300) parsed.clear();
    images = splitTop(value, ",").map((image) => parseImage(image, style.color));
    parsed.set(key, images);
  }
  return images;
}
function clearOf(color) {
  const legacy = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/.exec(color);
  if (legacy) return `rgba(${legacy[1]}, ${legacy[2]}, ${legacy[3]}, 0)`;
  const modern = /^([a-z-]+\([^/)]+?)\s*(\/[^)]*)?\)$/.exec(color);
  return modern ? `${modern[1]} / 0)` : color;
}
function rampOf(stops, length, repeating, reach = 1) {
  const at = stops.map((stop) => stop.at === null ? null : stop.px ? stop.at / Math.max(length, 1e-6) : stop.at / 100);
  if (at[0] === null) at[0] = 0;
  if (at[at.length - 1] === null) at[at.length - 1] = 1;
  for (let i = 1; i < at.length; i++) {
    if (at[i] === null) {
      let j = i;
      while (at[j] === null) j++;
      const a = at[i - 1];
      const b = Math.max(at[j], a);
      for (let k = i; k < j; k++) at[k] = a + (b - a) * (k - i + 1) / (j - i + 1);
    }
    at[i] = Math.max(at[i], at[i - 1]);
  }
  let list = [];
  stops.forEach((stop, i) => {
    const p = at[i];
    const before = stops[i - 1];
    const after = stops[i + 1];
    const fades = !isVisibleColor2(stop.color);
    const fromBefore = fades && !!before && isVisibleColor2(before.color);
    const toAfter = fades && !!after && isVisibleColor2(after.color);
    if (fromBefore) list.push([p, clearOf(before.color)]);
    if (toAfter) list.push([p, clearOf(after.color)]);
    if (!fromBefore && !toAfter) list.push([p, stop.color]);
  });
  let from = list[0][0];
  let to = list[list.length - 1][0];
  const period = to - from;
  if (repeating && period > 1e-4) {
    const first = Math.floor(-from / period);
    const count = Math.ceil((reach - from) / period) - first;
    if (count > 200) return null;
    const one = list;
    list = [];
    for (let k = first; k < first + count; k++) for (const [p, color] of one) list.push([p + k * period, color]);
    from += first * period;
    to = from + count * period;
  }
  const span = Math.max(to - from, 0.02 / Math.max(length, 1e-6));
  return { from, to: from + span, stops: list.map(([p, color]) => [Math.min(1, Math.max(0, (p - from) / span)), color]) };
}
function fillGradient(ctx, gradient, w, h) {
  if (gradient.kind === "linear") {
    let angle = gradient.angle;
    if (gradient.corner) {
      const base = Math.atan2(h, w);
      angle = { tr: base, br: Math.PI - base, bl: Math.PI + base, tl: -base }[gradient.corner] ?? base;
    }
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    const length = Math.abs(w * sin) + Math.abs(h * cos);
    const ramp2 = rampOf(gradient.stops, length, gradient.repeating);
    if (!ramp2) return;
    const x = (t) => w / 2 + sin * length * (t - 0.5);
    const y = (t) => h / 2 - cos * length * (t - 0.5);
    const fill2 = ctx.createLinearGradient(x(ramp2.from), y(ramp2.from), x(ramp2.to), y(ramp2.to));
    for (const [p, color] of ramp2.stops) fill2.addColorStop(p, color);
    ctx.fillStyle = fill2;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  const [cx, cy] = placeOf(gradient.at, w, h);
  const dx = [Math.abs(cx), Math.abs(w - cx)];
  const dy = [Math.abs(cy), Math.abs(h - cy)];
  const pick = gradient.extent.startsWith("closest") ? Math.min : Math.max;
  let rx = pick(...dx);
  let ry = pick(...dy);
  if (gradient.size.length) {
    rx = lengthOf(gradient.size[0], w);
    ry = gradient.size[1] ? lengthOf(gradient.size[1], h) : rx;
  } else if (gradient.circle) rx = ry = gradient.extent.endsWith("corner") ? Math.hypot(rx, ry) : pick(rx, ry);
  else if (gradient.extent.endsWith("corner")) {
    rx *= Math.SQRT2;
    ry *= Math.SQRT2;
  }
  if (rx < 0.01 || ry < 0.01) return;
  const ramp = rampOf(gradient.stops, rx, gradient.repeating, Math.hypot(Math.max(...dx) / rx, Math.max(...dy) / ry));
  if (!ramp) return;
  const inner = Math.max(0, rx * ramp.from);
  const fill = ctx.createRadialGradient(0, 0, inner, 0, 0, Math.max(rx * ramp.to, inner + 1e-3));
  for (const [p, color] of ramp.stops) fill.addColorStop(p, color);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / rx);
  ctx.fillStyle = fill;
  ctx.fillRect(-cx, -cy * rx / ry, w, h * rx / ry);
  ctx.restore();
}
function paintBackgrounds(ctx, style, area, bounds, onStale) {
  const images = imagesOf(style);
  const sizes = splitTop(style.backgroundSize, ",");
  const positions = splitTop(style.backgroundPosition, ",");
  const repeats = splitTop(style.backgroundRepeat, ",");
  for (let n = images.length - 1; n >= 0; n--) {
    const image = images[n];
    if (!image) continue;
    let source = null;
    let tw = area.w;
    let th = area.h;
    if (image.kind === "url") {
      source = imageCopy(image.src);
      if (!isLoaded(source, onStale) || !isClean(source)) continue;
      tw = source.naturalWidth;
      th = source.naturalHeight;
    }
    const size = sizes[n % sizes.length] ?? "auto";
    if (size === "cover" || size === "contain") {
      const k = (size === "cover" ? Math.max : Math.min)(area.w / tw, area.h / th);
      tw *= k;
      th *= k;
    } else {
      const [sw = "auto", sh = "auto"] = splitTop(size, " ");
      const ratio = tw / th;
      if (sw !== "auto") tw = lengthOf(sw, area.w);
      if (sh !== "auto") th = lengthOf(sh, area.h);
      if (source && sw !== "auto" && sh === "auto") th = tw / ratio;
      if (source && sw === "auto" && sh !== "auto") tw = th * ratio;
    }
    if (!(tw >= 0.5 && th >= 0.5)) continue;
    const [ox, oy] = placeOf(positions[n % positions.length] ?? "0% 0%", area.w - tw, area.h - th);
    const repeat = repeats[n % repeats.length] ?? "repeat";
    const [repeatX, repeatY = repeatX] = repeat.split(" ");
    const tilesX = repeat !== "repeat-y" && repeatX !== "no-repeat";
    const tilesY = repeat !== "repeat-x" && repeatY !== "no-repeat";
    const x0 = area.x + ox;
    const y0 = area.y + oy;
    const i0 = tilesX ? Math.floor((bounds.x - x0) / tw) : 0;
    const i1 = tilesX ? Math.floor((bounds.x + bounds.w - x0 - 0.01) / tw) : 0;
    const j0 = tilesY ? Math.floor((bounds.y - y0) / th) : 0;
    const j1 = tilesY ? Math.floor((bounds.y + bounds.h - y0 - 0.01) / th) : 0;
    if ((i1 - i0 + 1) * (j1 - j0 + 1) > 400) continue;
    try {
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          ctx.save();
          ctx.translate(x0 + i * tw, y0 + j * th);
          if (source) ctx.drawImage(source, 0, 0, tw, th);
          else fillGradient(ctx, image, tw, th);
          ctx.restore();
        }
      }
    } catch {
      ctx.restore();
    }
  }
}
function drawText(ctx, node, style, originX, originY, lang, isVisible, range) {
  const raw = node.textContent ?? "";
  let text3 = raw.replace(/\s+/g, " ").trim();
  if (!text3) return;
  range.selectNodeContents(node);
  const lines = [...range.getClientRects()].filter((rect) => rect.width > 0.5);
  if (!lines.some(isVisible)) return;
  const transform = style.textTransform;
  if (transform === "uppercase") text3 = text3.toLocaleUpperCase(lang);
  else if (transform === "lowercase") text3 = text3.toLocaleLowerCase(lang);
  else if (transform === "capitalize") text3 = text3.replace(/(^|\s)(\S)/g, (_, gap, letter) => gap + letter.toUpperCase());
  const rtl = style.direction === "rtl";
  ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  if ("letterSpacing" in ctx) ctx.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
  ctx.direction = rtl ? "rtl" : "ltr";
  ctx.textAlign = "left";
  ctx.fillStyle = style.color;
  ctx.textBaseline = "alphabetic";
  const metrics = ctx.measureText("Hg\u0130\u015F");
  const ascent = metrics.fontBoundingBoxAscent;
  const descent = metrics.fontBoundingBoxDescent;
  const space = ctx.measureText(" ").width;
  const words = text3.split(" ");
  let next = 0;
  lines.forEach((rect, i) => {
    let line = "";
    if (i === lines.length - 1) line = words.slice(next).join(" ");
    else {
      while (next < words.length) {
        const candidate = line ? `${line} ${words[next]}` : words[next];
        if (line && ctx.measureText(candidate).width > rect.width + 1) break;
        line = candidate;
        next++;
      }
    }
    if (!line || !isVisible(rect)) return;
    const lead = i === 0 && !rtl && /^\s/.test(raw) && rect.width - ctx.measureText(line).width > space * 0.5 ? space : 0;
    const baseline = rect.top - originY + (rect.height - (ascent + descent)) / 2 + ascent;
    ctx.fillText(line, rect.left - originX + lead, baseline);
  });
}
var scratch;
function blurBackdrop(ctx, box, radius, blurPx) {
  const matrix = ctx.getTransform();
  const scale = matrix.a;
  const scaleY = matrix.d;
  const left = Math.max(0, Math.floor(box.x * scale + matrix.e));
  const top = Math.max(0, Math.floor(box.y * scaleY + matrix.f));
  const w = Math.min(ctx.canvas.width, Math.ceil((box.x + box.w) * scale + matrix.e)) - left;
  const h = Math.min(ctx.canvas.height, Math.ceil((box.y + box.h) * scaleY + matrix.f)) - top;
  if (w < 1 || h < 1) return;
  const pad = Math.ceil(blurPx * scale * 3);
  scratch ??= document.createElement("canvas");
  scratch.width = w + 2 * pad;
  scratch.height = h + 2 * pad;
  const copy = scratch.getContext("2d");
  if (!copy) return;
  copy.imageSmoothingEnabled = false;
  copy.drawImage(ctx.canvas, left, top, w, h, pad, pad, w, h);
  copy.drawImage(scratch, pad, pad, 1, h, 0, pad, pad, h);
  copy.drawImage(scratch, pad + w - 1, pad, 1, h, pad + w, pad, pad, h);
  copy.drawImage(scratch, 0, pad, w + 2 * pad, 1, 0, 0, w + 2 * pad, pad);
  copy.drawImage(scratch, 0, pad + h - 1, w + 2 * pad, 1, 0, pad + h, w + 2 * pad, pad);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, radius);
  ctx.clip();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.clearRect(left, top, w, h);
  ctx.filter = `blur(${blurPx * scale}px)`;
  ctx.drawImage(scratch, left - pad, top - pad);
  ctx.restore();
}
function maskOf(style, box) {
  const value = style.maskImage || style.webkitMaskImage;
  if (!value || value === "none" || !value.includes("gradient(")) return null;
  if (splitTop(value, ",").length !== 1) return null;
  const size = style.maskSize || "auto";
  const place2 = style.maskPosition || "0% 0%";
  if (size !== "auto" && size !== "auto auto" || !/^(0%|0px) (0%|0px)$/.test(place2)) return null;
  const sideways = /gradient\(\s*(to\s+(left|right)\s*,|(90|270|-90)deg)/.test(value);
  const span = sideways ? box.w : box.h;
  const text3 = value.replace(/calc\(\s*(-?[\d.]+)%\s*([+-])\s*([\d.]+)px\s*\)/g, (_, share, sign, px) => `${span * Number(share) / 100 + (sign === "-" ? -1 : 1) * Number(px)}px`);
  if (text3.includes("calc(")) return null;
  const image = parseImage(text3, style.color);
  return image && image.kind !== "url" ? image : null;
}
var maskScratch = [];
var maskDepth = 0;
function paintMasked(ctx, box, mask, paint) {
  const matrix = ctx.getTransform();
  const left = Math.max(0, Math.floor(box.x * matrix.a + matrix.e));
  const top = Math.max(0, Math.floor(box.y * matrix.d + matrix.f));
  const w = Math.min(ctx.canvas.width, Math.ceil((box.x + box.w) * matrix.a + matrix.e)) - left;
  const h = Math.min(ctx.canvas.height, Math.ceil((box.y + box.h) * matrix.d + matrix.f)) - top;
  if (w < 1 || h < 1) return;
  const pair = maskScratch[maskDepth] ??= [document.createElement("canvas"), document.createElement("canvas")];
  const contexts = pair.map((canvas) => {
    canvas.width = w;
    canvas.height = h;
    return canvas.getContext("2d");
  });
  const [before, after] = contexts;
  if (!before || !after) return void paint();
  before.drawImage(ctx.canvas, left, top, w, h, 0, 0, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();
  maskDepth++;
  try {
    paint();
  } finally {
    maskDepth--;
    ctx.restore();
  }
  after.drawImage(ctx.canvas, left, top, w, h, 0, 0, w, h);
  try {
    for (const [side, mode] of [
      [before, "destination-out"],
      [after, "destination-in"]
    ]) {
      side.globalCompositeOperation = mode;
      side.setTransform(matrix.a, 0, 0, matrix.d, matrix.e - left + box.x * matrix.a, matrix.f - top + box.y * matrix.d);
      fillGradient(side, mask, box.w, box.h);
      side.setTransform(1, 0, 0, 1, 0, 0);
      side.globalCompositeOperation = "source-over";
    }
  } catch {
    return;
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.filter = "none";
  ctx.clearRect(left, top, w, h);
  ctx.drawImage(pair[0], left, top);
  ctx.globalCompositeOperation = "lighter";
  ctx.drawImage(pair[1], left, top);
  ctx.restore();
}
function layerOf(style, inFlexOrGrid) {
  const positioned = style.position !== "static";
  const z = (positioned || inFlexOrGrid) && style.zIndex !== "auto" ? parseInt(style.zIndex, 10) || 0 : 0;
  if (z) return [z < 0 ? 0 : 3, z];
  const stacks = positioned || style.opacity !== "1" || style.transform !== "none" || style.filter !== "none" || style.isolation === "isolate" || (style.backdropFilter || "none") !== "none";
  return [stacks ? 2 : 1, 0];
}
function clipShape(value, box) {
  if (!value || value === "none") return null;
  const path = /^path\((?:[a-z-]+\s*,\s*)?["'](.*)["']\)$/s.exec(value);
  if (path) {
    const shape2 = new Path2D();
    shape2.addPath(new Path2D(path[1]), new DOMMatrix().translate(box.x, box.y));
    return shape2;
  }
  const inset = /^inset\((.*)\)$/s.exec(value);
  if (!inset) return null;
  const [sides, round = ""] = inset[1].split(/\s+round\s+/);
  const length = (token, of) => token.endsWith("%") ? parseFloat(token) / 100 * of : parseFloat(token) || 0;
  const t = sides.trim().split(/\s+/);
  const top = length(t[0], box.h);
  const right = length(t[1] ?? t[0], box.w);
  const bottom = length(t[2] ?? t[0], box.h);
  const left = length(t[3] ?? t[1] ?? t[0], box.w);
  const w = Math.max(0, box.w - left - right);
  const h = Math.max(0, box.h - top - bottom);
  const shape = new Path2D();
  shape.roundRect(box.x + left, box.y + top, w, h, Math.min(round ? length(round.trim().split(/\s+/)[0], Math.min(w, h)) : 0, w / 2, h / 2));
  return shape;
}
var SIDES = ["Top", "Right", "Bottom", "Left"];
var past = (p, q) => [2 * p[0] - q[0], 2 * p[1] - q[1]];
var isEmpty = (rect) => rect.width <= 0 || rect.height <= 0 || rect.width <= 1 && rect.height <= 1;
var locale;
function localeOf(lang) {
  if (locale?.of === lang) return locale.is;
  let is;
  try {
    is = Intl.getCanonicalLocales(lang)[0];
  } catch {
  }
  locale = { of: lang, is };
  return is;
}
function drawDom(ctx, root, options) {
  const { origin, region, pinnedIn, skip, onStale, cacheKey = document.documentElement.className, found } = options;
  const originX = origin.left;
  const originY = origin.top;
  const deferred = [];
  const intersects = (rect) => !region || rect.right > region.left && rect.left < region.right && rect.bottom > region.top && rect.top < region.bottom;
  const lang = localeOf(document.documentElement.lang);
  const range = document.createRange();
  const walk = (element, parentOpacity, isDeferred = false, style = getComputedStyle(element), measured) => {
    if (skip?.(element)) return;
    if (style.display === "none" || style.visibility === "hidden") return;
    const opacity = parentOpacity * Number(style.opacity);
    if (opacity < 0.01) return;
    if (!isDeferred && element !== root && (style.position === "fixed" || style.position === "sticky")) {
      deferred.push({ element, opacity: parentOpacity });
      found?.pinned.push(element);
      return;
    }
    const drawChildren = () => {
      const inFlexOrGrid = /flex|grid/.test(style.display);
      const children = [];
      if (style.contentVisibility === "hidden") return;
      const summary = element instanceof HTMLDetailsElement && !element.open ? element.querySelector(":scope > summary") : void 0;
      for (const node of element.childNodes) {
        if (summary !== void 0 && node !== summary) continue;
        if (!(node instanceof Element)) {
          children.push({ node, childStyle: null, layer: 1, z: 0 });
          continue;
        }
        const childStyle = getComputedStyle(node);
        let rect2;
        if (childStyle.position !== "fixed" && childStyle.position !== "sticky" && childStyle.display !== "contents") {
          rect2 = node.getBoundingClientRect();
          if (isEmpty(rect2) || !intersects(rect2)) continue;
        }
        const [layer, z] = layerOf(childStyle, inFlexOrGrid);
        children.push({ node, childStyle, layer, z, rect: rect2 });
      }
      children.sort((a, b) => a.layer - b.layer || a.z - b.z);
      for (const { node, childStyle, rect: rect2 } of children) {
        if (childStyle) walk(node, opacity, false, childStyle, rect2);
        else if (node.nodeType === Node.TEXT_NODE) {
          ctx.globalAlpha = opacity;
          drawText(ctx, node, style, originX, originY, lang, intersects, range);
        }
      }
    };
    if (style.display === "contents") {
      drawChildren();
      return;
    }
    const rect = measured ?? element.getBoundingClientRect();
    if (isEmpty(rect) || !intersects(rect)) return;
    if (found) {
      if (isDeferred) found.touched = true;
      else if (!found.loose) {
        const inline = element.style;
        found.loose = style.animationName !== "none" || style.backgroundImage !== "none" && style.backgroundAttachment.includes("fixed") || !!inline && !!(inline.transform || inline.translate || inline.rotate || inline.scale);
      }
    }
    const box = { x: rect.left - originX, y: rect.top - originY, w: rect.width, h: rect.height };
    const shape = clipShape(style.clipPath, box);
    if (shape) {
      ctx.save();
      ctx.clip(shape);
    }
    try {
      const mask = maskOf(style, box);
      if (mask) paintMasked(ctx, box, mask, () => paintBox(element, style, rect, box, opacity, drawChildren));
      else paintBox(element, style, rect, box, opacity, drawChildren);
    } finally {
      if (shape) ctx.restore();
    }
  };
  const paintBox = (element, style, rect, box, opacity, drawChildren) => {
    const radius = radiusOf(style, rect.width, rect.height);
    const backdropBlur = /blur\(([\d.]+)px\)/.exec(style.backdropFilter);
    if (backdropBlur) blurBackdrop(ctx, box, radius, Number(backdropBlur[1]));
    ctx.globalAlpha = opacity;
    const hasBox = style.backgroundClip !== "text";
    if (hasBox && isVisibleColor2(style.backgroundColor)) {
      ctx.beginPath();
      ctx.roundRect(box.x, box.y, box.w, box.h, radius);
      ctx.fillStyle = style.backgroundColor;
      ctx.fill();
    }
    if (hasBox && style.backgroundImage !== "none") {
      const bounds = { ...box };
      if (region) {
        bounds.x = Math.max(box.x, region.left - originX);
        bounds.y = Math.max(box.y, region.top - originY);
        bounds.w = Math.min(box.x + box.w, region.right - originX) - bounds.x;
        bounds.h = Math.min(box.y + box.h, region.bottom - originY) - bounds.y;
      }
      const area = style.backgroundAttachment.includes("fixed") ? { x: -originX, y: -originY, w: innerWidth, h: innerHeight } : box;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(box.x, box.y, box.w, box.h, radius);
      ctx.clip();
      paintBackgrounds(ctx, style, area, bounds, onStale);
      ctx.restore();
    }
    if (style.borderWidth !== "0px") {
      const sides = SIDES.map((side) => ({ width: parseFloat(style[`border${side}Width`]) || 0, line: style[`border${side}Style`], color: style[`border${side}Color`] }));
      const [top, right, bottom, left] = sides.map((side) => side.width);
      const even = sides.every((side) => side.width === top && side.line === sides[0].line && side.color === sides[0].color);
      const outer = [[box.x, box.y], [box.x + box.w, box.y], [box.x + box.w, box.y + box.h], [box.x, box.y + box.h]];
      const inner = [[box.x + left, box.y + top], [box.x + box.w - right, box.y + top], [box.x + box.w - right, box.y + box.h - bottom], [box.x + left, box.y + box.h - bottom]];
      sides.forEach(({ width, line, color }, i) => {
        if (!(width > 0) || line === "none" || !isVisibleColor2(color) || even && i > 0) return;
        ctx.save();
        ctx.beginPath();
        if (even) ctx.roundRect(box.x + width / 2, box.y + width / 2, box.w - width, box.h - width, insetRadius(radius, width / 2));
        else {
          const [a, b, c, d] = [outer[i], outer[(i + 1) % 4], inner[(i + 1) % 4], inner[i]];
          if (isRounded(radius)) {
            ctx.roundRect(box.x, box.y, box.w, box.h, radius);
            ctx.clip();
            ctx.beginPath();
          }
          for (const [x, y] of [past(a, d), past(b, c), past(c, b), past(d, a)]) ctx.lineTo(x, y);
          ctx.clip();
          ctx.beginPath();
          const from = [(a[0] + d[0]) / 2, (a[1] + d[1]) / 2];
          const to = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2];
          ctx.moveTo(...past(from, to));
          ctx.lineTo(...past(to, from));
        }
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.setLineDash(line === "dashed" ? [4, 3] : []);
        ctx.stroke();
        ctx.restore();
      });
    }
    if (element instanceof SVGSVGElement) {
      drawSvg(ctx, element, style.color, box, onStale, cacheKey);
      return;
    }
    if (element instanceof HTMLCanvasElement) {
      if (element.width && element.height && isClean(element)) ctx.drawImage(element, box.x, box.y, box.w, box.h);
      return;
    }
    if (element instanceof HTMLImageElement) {
      const src = element.currentSrc || element.src;
      if (!src) return;
      const image = element.complete && element.naturalWidth && isClean(element, src) ? element : imageCopy(src);
      if (isLoaded(image, onStale) && isClean(image, src)) drawFitted(ctx, image, image.naturalWidth, image.naturalHeight, box, radius, style);
      return;
    }
    if (element instanceof HTMLVideoElement) {
      if (element.readyState >= 2 && element.videoWidth && isClean(element, element.currentSrc)) drawFitted(ctx, element, element.videoWidth, element.videoHeight, box, radius, style);
      return;
    }
    const clips = element !== root && style.overflow !== "visible" && element !== document.body && element !== document.documentElement;
    if (clips) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(box.x, box.y, box.w, box.h, radius);
      ctx.clip();
    }
    drawChildren();
    if (clips) ctx.restore();
  };
  walk(root, 1);
  for (let i = 0; i < deferred.length; i++) {
    if (pinnedIn) {
      const rect = deferred[i].element.getBoundingClientRect();
      if (!(rect.right > pinnedIn.left && rect.left < pinnedIn.right && rect.bottom > pinnedIn.top && rect.top < pinnedIn.bottom)) continue;
    }
    walk(deferred[i].element, deferred[i].opacity, true);
  }
  ctx.globalAlpha = 1;
}
function drawAround(ctx, root, box, reach, options) {
  drawDom(ctx, root, {
    ...options,
    origin: box,
    region: { left: box.left - reach, top: box.top - reach, right: box.left + box.width + reach, bottom: box.top + box.height + reach }
  });
}

// js/glass-layer.ts
init_engine();
var PRESS_SCALE = 1.08;
var HOVER_SCALE = 1.04;
var HOVER_GROW = 0.08;
var MAX_GROW_PX = 6;
var DROPLET_GAP = 0.25;
var lightOf = /* @__PURE__ */ new WeakMap();
var lightGlass = (host) => lightOf.get(host)?.();
var PULSE = 0.16;
var NOD_AT = 0.15;
var PULSE_KICK = { x: 24, y: 20 };
var PULSE_BEND = { amount: 0.5, in: 30, out: 5, even: 4, back: 12 };
var SETTLE = { after: 120, apart: 50 };
var settleFrom = 0;
var movedAt = 0;
function whenSettled(hold, take) {
  const settle = () => {
    const wait = Math.max(settleFrom, movedAt + SETTLE.after) - performance.now();
    if (wait > 0) return hold(window.setTimeout(settle, wait));
    settleFrom = performance.now() + SETTLE.apart;
    hold(0);
    take();
  };
  hold(window.setTimeout(settle, SETTLE.after));
}
var GROW = 24;
var GROW_WIDE = 128;
var GLASS_CSS = `
${TEMPO_CSS}
/* Layered, so a utility class on the host (absolute, fixed) still wins over relative. */
@layer components{:where([data-glass-host]){position:relative;isolation:isolate}}
/* Unlayered on purpose: once the glass draws, it must beat the host's own fill utilities. */
/* No grey flash on a tap: the glass answers the press itself. */
[data-glass-host],[data-glass-anchor]{-webkit-tap-highlight-color:transparent}
[data-glass-host][data-glass-ready]{background:transparent!important;border-color:transparent!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
@keyframes glass-marquee{to{transform:translateX(-50%)}}
[data-glass-marquee]{animation:glass-marquee var(--glass-marquee-duration,5s) linear infinite}
/* Swapped labels and icons rise from a soft blur; a check draws itself in. */
@keyframes glass-in{from{opacity:0;filter:blur(3px);transform:translateY(4px)}}
[data-glass-in]{animation:glass-in var(--glass-swap-time,.38s) var(--glass-swap-ease,cubic-bezier(.2,.8,.2,1)) both}
/* What a button says changes letter by letter, each letter out of a blur and the dark (GlassSwap). */
@keyframes glass-letter{from{opacity:0;filter:blur(10px) brightness(0)}}
[data-glass-letter]{animation:glass-letter var(--glass-letter-time,.4s) var(--glass-letter-ease,ease-out) both;animation-delay:calc(var(--glass-c,0) * .01s)}
@keyframes glass-draw{from{stroke-dashoffset:25}}
[data-glass-draw]{stroke-dasharray:25;animation:glass-draw .42s cubic-bezier(.65,0,.35,1) .12s both}
@keyframes glass-spin{to{transform:rotate(1turn)}}
[data-glass-spin]{animation:glass-spin .8s linear infinite}
[data-glass-ready] [data-glass-fallback]{visibility:hidden}
/* A hidden fallback stops moving too. Its marquee ran on unseen, on the main thread, and made the browser work out the page's layers again on every frame of anything else on the page. */
[data-glass-ready] [data-glass-fallback] [data-glass-marquee]{animation:none}
/* Reduced motion keeps what is not movement: a swap fades, a spinner breathes instead of turning. */
@keyframes glass-fade{from{opacity:0}}
@keyframes glass-breathe{50%{opacity:.35}}
@media (prefers-reduced-motion:reduce){[data-glass-marquee],[data-glass-draw]{animation:none}[data-glass-in],[data-glass-letter]{animation:glass-fade .15s ease-out both}[data-glass-spin]{animation:glass-breathe 1.6s ease-in-out infinite}}
`;
var followed = /* @__PURE__ */ new WeakSet();
function followGlass(root) {
  const engine2 = getGlassEngine();
  if (!engine2 || followed.has(root)) return;
  followed.add(root);
  const placed = /* @__PURE__ */ new Map();
  let still2 = 0;
  engine2.drive((dt) => {
    let moved = false;
    const hosts = root.querySelectorAll("[data-glass-host]");
    for (const el of root.matches("[data-glass-host]") ? [root, ...hosts] : hosts) {
      const box = el.getBoundingClientRect();
      const at = `${box.left.toFixed(2)}|${box.top.toFixed(2)}|${box.width.toFixed(2)}|${box.height.toFixed(2)}`;
      if (at === placed.get(el)) continue;
      placed.set(el, at);
      el.dispatchEvent(new Event("glass-measure"));
      moved = true;
    }
    still2 = moved ? 0 : still2 + dt;
    if (still2 < 0.25 && root.isConnected) return true;
    followed.delete(root);
    return false;
  });
}
function attachLayer(canvas, shape, opts) {
  const { material, backdrop, live, slack, except, trigger, disabled, swell, pull } = shape;
  const roomX = Math.max(0, typeof slack === "number" ? slack : slack.x ?? 0);
  const roomY = Math.max(0, typeof slack === "number" ? slack : slack.y ?? 0);
  const fixedWidth = typeof slack === "object" && !!slack.fixedWidth;
  const host = canvas.parentElement;
  const ctx = canvas.getContext("2d");
  const engine2 = disabled ? null : getGlassEngine();
  if (!host || !ctx || !engine2) return null;
  const handle = { poke: () => {
  }, nod: () => {
  }, pulse: () => {
  }, detach: () => {
  } };
  const clear = material === "clear";
  let w = 0;
  let h = 0;
  let hasDroplet = false;
  let corner = null;
  let corners = null;
  let surface = [1, 1, 1];
  let color = [
    [1, 1, 1],
    [1, 1, 1]
  ];
  let border = null;
  let borderAlpha = 1;
  let outline = null;
  let darkGlass = false;
  let colorT = 1;
  let unpaintable = false;
  let sampled = false;
  let pressed = false;
  let hovered = false;
  let ready = false;
  const page = {
    canvas: document.createElement("canvas"),
    ctx: null,
    key: "",
    at: 0,
    stale: true,
    /** The surface colour the picture was last filled with. */
    fill: "",
    // Where the glass and the page were when the picture was taken, and what the walk found:
    // elements pinned to the viewport, and whether everything else scrolls as one piece.
    size: "",
    lx: 0,
    ly: 0,
    sx: 0,
    sy: 0,
    pinned: [],
    /** Those of them the glass touched when the picture was taken, the only ones painted into it, and where, measured from the glass's place then. */
    painted: [],
    pins: [],
    rigid: false,
    // A picture with room to spare (`slack`): how much each way (device px), the scale and offset
    // it was drawn at, and the part of the page it holds, measured from where the glass was.
    ex: 0,
    ey: 0,
    a: 1,
    d: 1,
    e: 0,
    f: 0,
    box: { left: 0, top: 0, right: 0, bottom: 0 },
    /** The size of the glass's canvas and the place the picture was read from, the last time it was. */
    read: "",
    /** A scroll asked for the frame being drawn: the page went by as one piece, nothing behind the glass changed. */
    scrolled: false,
    timer: 0,
    /** The glass this one melted into when the picture was taken (COHESION): left out of it. */
    near: void 0
  };
  const press = { x: 0, v: 0 };
  const growX = { x: 0, v: 0 };
  const growY = { x: 0, v: 0 };
  const scale = { x: 1, v: 0 };
  const drop = { x: 0, v: 0 };
  let buds = [];
  const rode = [];
  const ride = (i, dx, size, out) => {
    const key = `${dx.toFixed(1)}|${size.toFixed(3)}|${out.toFixed(3)}`;
    if (rode[i] === key) return;
    rode[i] = key;
    const style = buds[i].el.style;
    style.setProperty("--glass-drop-x", `${dx.toFixed(1)}px`);
    style.setProperty("--glass-drop-size", size.toFixed(3));
    style.setProperty("--glass-drop-out", out.toFixed(3));
  };
  let budPull = 0;
  let budRise = 0;
  let budSide = 0;
  let budClock = 0;
  const budSprings = [];
  let closing2 = 0;
  let settle = 0;
  let nod = 0;
  let nodDue = false;
  const playNod = () => {
    nodDue = false;
    if (hovered) {
      growX.v += PULSE_KICK.x;
      growY.v += PULSE_KICK.y;
    } else nod = PULSE;
  };
  let bend = 0;
  let bendFrom = 0;
  let bent = "";
  let unstretched = "";
  let unstretchedAt = "";
  const setBend = (next) => {
    if (bent === next) return;
    bent = next;
    if (next) host.style.setProperty("--glass-bend", next);
    else host.style.removeProperty("--glass-bend");
  };
  const maxScale = () => 1 + 2 * MAX_GROW_PX / Math.max(w, 1);
  const view = {
    canvas,
    ctx,
    dirty: true,
    visible: false,
    // What this glass is, for the light of a press (see GLOW in engine.ts): one that swells is a
    // button and takes the flash of a press; one that holds still (a card) is a surface.
    button: swell,
    // A button is pulled after the pointer that holds it (PULL); glass that holds still (a card) is not.
    pull: pull && swell,
    grow: 1,
    step: (dt, still2) => {
      if (still2) {
        press.x = growX.x = growY.x = press.v = growX.v = growY.v = 0;
        drop.x = hasDroplet && opts.droplet === "apart" ? 1 : 0;
        drop.v = 0;
        for (const b2 of budSprings) {
          b2.x = drop.x;
          b2.v = 0;
        }
        closing2 = drop.x ? 0 : 1;
        bendFrom = hovered ? 1 : 0;
        settle = nod = bend = 0;
        nodDue = false;
        setBend("");
        scale.x = 1;
        view.grow = 1;
        if (colorT !== 1) view.dirty = true;
        colorT = 1;
        return false;
      }
      const greeting = settle > 0;
      settle = Math.max(0, settle - dt);
      const nodding = nod > 0;
      nod = Math.max(0, nod - dt);
      const hov = hovered || greeting || nodding ? 1 : 0;
      const down = pressed || swell && view.held === true || greeting;
      const target2 = down ? Math.min(PRESS_SCALE, maxScale()) : hov ? Math.min(HOVER_SCALE, maxScale()) : 1;
      const a = stepSpring2(press, down ? 1 : 0, SPRINGS.press, dt);
      const b = stepSpring2(growX, hov, SPRINGS.hoverX, dt);
      const c = stepSpring2(growY, hov, SPRINGS.hoverY, dt);
      const d = stepSpring2(scale, target2, SPRINGS.press, dt);
      const apart = opts.droplet === "apart" && view.visible && !pressed;
      const row = buds.length > 0;
      let e = hasDroplet ? stepSpring2(drop, apart ? 1 : 0, row ? apart ? SPRINGS.budBody : SPRINGS.budIn : apart ? SPRINGS.dropletOut : SPRINGS.dropletIn, dt) : false;
      budClock = row && apart ? budClock + dt : 0;
      for (let i = 0; i < buds.length; i++) {
        const out = apart && budClock >= BUD.wait + (i ? BUD.lead + (i - 1) * BUD.stagger : 0);
        if (stepSpring2(budSprings[i] ??= { x: 0, v: 0 }, out ? 1 : 0, out ? SPRINGS.budOut : SPRINGS.budIn, dt) || apart && !out) e = true;
      }
      closing2 = clamp(closing2 + (apart ? -1 : 1) * dt * 12);
      if (nodDue && (apart || drop.x < NOD_AT)) playNod();
      bend = clamp(bend + ((greeting ? 1 : 0) - bend) * Math.min(1, dt * (greeting ? PULSE_BEND.in : PULSE_BEND.out)));
      if (!greeting && bend < 4e-3) bend = 0;
      bendFrom = clamp(bendFrom + (hov - bendFrom) * Math.min(1, dt * (hov > bendFrom ? PULSE_BEND.even : PULSE_BEND.back)));
      const by = bend * PULSE_BEND.amount * 2 * HOVER_GROW;
      setBend(bend ? `${(1 + by * (growX.x - bendFrom) * h / Math.max(w, 1)).toFixed(4)} ${(1 + by * (growY.x - bendFrom)).toFixed(4)}` : "");
      view.grow = scale.x;
      const fading = 1 - colorT > 4e-3;
      colorT = fading ? colorT + (1 - colorT) * Math.min(1, dt * 14) : 1;
      return a || b || c || d || e || greeting || nodding || nodDue || bend > 0 || fading || clear && live && view.visible;
    },
    lens: (refresh) => {
      if (refresh) {
        w = host.offsetWidth;
        h = host.offsetHeight;
        const style = getComputedStyle(host);
        const pxOf = (rounding) => rounding.endsWith("%") ? Math.min(w, h) * parseFloat(rounding) / 100 : parseFloat(rounding) || 0;
        const px2 = pxOf(style.borderTopLeftRadius);
        corner = px2 >= Math.min(w, h) / 2 - 0.5 ? null : px2;
        const four = [px2, pxOf(style.borderTopRightRadius), pxOf(style.borderBottomRightRadius), pxOf(style.borderBottomLeftRadius)];
        corners = corner !== null && four.some((r) => Math.abs(r - px2) > 0.01) ? four : null;
        const had = hasDroplet;
        const marked = opts.droplet === "none" ? [] : [...host.children].filter((c) => c.hasAttribute("data-glass-drop"));
        hasDroplet = marked.length > 0;
        const lone = marked.length === 1 ? marked[0].dataset.glassDrop : "";
        const over = lone === "above" || lone === "beside";
        buds = marked.length > 1 || over ? marked.map((el) => ({ x: el.offsetLeft + host.clientLeft + el.offsetWidth / 2 - w / 2, y: el.offsetTop + host.clientTop + el.offsetHeight / 2 - h / 2, r: el.offsetWidth / 2, el })).sort((a, b) => a.x - b.x).slice(0, 4) : [];
        rode.length = 0;
        budPull = buds.length > 1 ? Math.max(0, w / 2 - (buds[0].x - buds[0].r - Math.max(0, buds[1].x - buds[1].r - buds[0].x - buds[0].r))) : 0;
        budRise = lone === "above" ? Math.max(0, -h / 2 - (buds[0].y - buds[0].r)) : 0;
        budSide = lone !== "beside" ? 0 : buds[0].x < 0 ? -Math.max(0, -w / 2 - (buds[0].x - buds[0].r)) : Math.max(0, buds[0].x + buds[0].r - w / 2);
        if (hasDroplet !== had) engine2.wake();
        const s2 = engine2.resolveColor(surfaceColorOf(host.parentElement));
        surface = [s2[0], s2[1], s2[2]];
        if (clear) {
          const o2 = opts.optics;
          const luminance = 0.2126 * surface[0] + 0.7152 * surface[1] + 0.0722 * surface[2];
          const custom = o2?.tintColor || getComputedStyle(host).getPropertyValue("--glass-tint").trim() || (luminance > 0.5 ? "" : o2?.dark?.tintColor ?? "");
          const t2 = custom ? engine2.resolveColor(custom) : null;
          const tc = t2 ? [t2[0], t2[1], t2[2]] : luminance > 0.5 ? [1, 1, 1] : [0, 0, 0];
          const tone = 0.2126 * tc[0] + 0.7152 * tc[1] + 0.0722 * tc[2] > 0.5 ? "light" : "dark";
          if (host.dataset.glassTone !== tone) host.dataset.glassTone = tone;
          darkGlass = tone === "dark";
          color = [tc, tc];
          const line = darkGlass ? { ...o2, ...o2?.dark } : o2;
          const bc = line?.borderColor && (line.borderAlpha ?? 0) > 0 ? engine2.resolveColor(line.borderColor) : null;
          border = bc ? [[bc[0], bc[1], bc[2]], [bc[0], bc[1], bc[2]]] : null;
          borderAlpha = bc ? clamp((line?.borderAlpha ?? 0) * bc[3]) : 1;
          const oc = (line?.outlineAlpha ?? 0) > 0 ? engine2.resolveColor(line?.outlineColor || "#000000") : null;
          outline = oc ? { color: [oc[0], oc[1], oc[2]], alpha: clamp((line?.outlineAlpha ?? 0) * oc[3]) } : null;
          colorT = 1;
          sampled = true;
        } else {
          const had2 = "glassReady" in host.dataset;
          const transition = host.style.transition;
          host.style.transition = "none";
          if (had2) delete host.dataset.glassReady;
          const st = getComputedStyle(host);
          const fill = engine2.resolveColor(st.backgroundColor);
          const bw = st.borderTopStyle === "solid" ? parseFloat(st.borderTopWidth) || 0 : 0;
          const bc = engine2.resolveColor(st.borderTopColor);
          const cannot = st.backgroundImage !== "none" || st.borderTopStyle !== "solid" && st.borderTopStyle !== "none";
          if (had2) {
            host.dataset.glassReady = "";
            void getComputedStyle(host).backgroundColor;
          }
          host.style.transition = transition;
          const next = mixRgb(surface, [fill[0], fill[1], fill[2]], fill[3]);
          const nextBorder = bw > 0 && bc[3] > 0.02 ? mixRgb(next, [bc[0], bc[1], bc[2]], bc[3]) : null;
          unpaintable = cannot || fill[3] < 0.02 && !nextBorder;
          const now2 = sampled ? mixRgb(color[0], color[1], colorT) : next;
          const nowBorder = sampled && border ? mixRgb(border[0], border[1], colorT) : nextBorder ?? next;
          const changed = sampled && (now2.some((v, i) => Math.abs(v - next[i]) > 4e-3) || !!border !== !!nextBorder);
          color = [now2, next];
          border = nextBorder ? [nowBorder, nextBorder] : null;
          colorT = changed ? 0 : 1;
          sampled = true;
          if (changed) engine2.wake();
        }
      }
      if (w < 2 || h < 2) return null;
      if (unpaintable) {
        if (ready) {
          ready = false;
          delete host.dataset.glassReady;
        }
        return null;
      }
      const p = clamp(press.x, -0.12, 1.15);
      const s = Math.max(0.5, scale.x);
      const k = lerp2(1, Math.min(PRESS_SCALE, maxScale()), p) / s;
      const grow = h * HOVER_GROW / s;
      const row = buds.length > 0;
      const t = hasDroplet ? clamp(drop.x, 0, row ? 1.2 : 1.06) : 0;
      const pull2 = row ? budPull * t : h * (1 + DROPLET_GAP) * t;
      const rise = budRise * (1 - t);
      const aside = Math.abs(budSide) * (1 - t);
      const sideways = Math.sign(budSide);
      const sh = Math.max(1, opts.restHeight ?? h);
      const hy = h / 2 * k + grow * growY.x;
      const dropX = (w / 2 - h / 2) * k + grow * lerp2(growX.x - growY.x, growX.x * 0.5, smooth(0, 0.15, t));
      const swing = row ? Math.ceil((buds[buds.length - 1].x - (w / 2 - budPull)) * BUD.overshoot) + 2 : 0;
      const reach = Math.max(w / 2 * k + grow * growX.x, !row && t > 1e-3 ? dropX + hy : 0);
      const px = view.pulled?.sx ?? 1;
      const py = view.pulled?.sy ?? 1;
      const most = px === 1 && py === 1 ? 0 : Math.max(w, h) <= PULL.smallUntil ? PULL.smallStretchMax : PULL.stretchMax;
      const melt = swell ? Math.ceil(cohesionSoftness(h) / 4) + 3 : 0;
      const tuned = opts.optics;
      const cast = (tuned?.shadow ?? 1) > 0;
      const softly = (swell ? 34 : 34 * 0.6) * Math.max(0.05, tuned?.shadowSoftness ?? 1) * 1.5;
      const below = ((swell ? 22 : 22 * 0.5) * Math.max(0, tuned?.shadowOffset ?? 1) * 1.6 + softly) / DESIGN_HEIGHT;
      const beside = cast && (tuned?.shadowSoftness ?? 1) > 1 ? Math.ceil(sh * softly / DESIGN_HEIGHT) + 8 : 0;
      const bevelWidth = tuned?.bendMode !== "bezel" ? 0 : tuned.bendDepth === void 0 ? Math.min(0.3 * Math.min(w, h), 36) : clamp(tuned.bendDepth) * Math.min(w, h) / 2;
      const bezel = bevelWidth > 0 ? { depth: bevelWidth, bend: (tuned?.refraction ?? 2) * 0.5 * bevelWidth, zoom: tuned?.zoom, split: 0.2 * Math.max(0, tuned?.dispersion ?? 0.6), shine: tuned?.rimShine } : void 0;
      const outward = bezel && bezel.bend < 0 ? Math.ceil(-bezel.bend) + 2 : 0;
      const padX = Math.max(8, Math.ceil(reach * (1 + most) - w / 2 + 2), melt, swing, beside, outward, budSide ? Math.ceil(Math.abs(budSide)) + 10 : 0);
      const above = Math.max(10, Math.ceil(hy * (1 + most) - h / 2 + 2), melt, Math.ceil(beside / 3), outward, budRise ? Math.ceil(budRise) + 10 : 0);
      const padBottom = Math.max(!cast ? above : Math.round(sh * Math.max(0.8, below + 0.08) + 4) + (beside ? 8 : 0), outward);
      const padTop = above + (roomX > 0 || roomY > 0 ? (GROW - (Math.ceil(h) + above + padBottom) % GROW) % GROW : 0);
      const spare = roomX > 0 && !fixedWidth ? (GROW_WIDE - (Math.ceil(w) + 2 * padX) % GROW_WIDE) % GROW_WIDE : 0;
      const origin = `${padX + w / 2}px ${padTop + h / 2}px`;
      const undo = px === 1 && py === 1 ? "" : `${(1 / px).toFixed(6)} ${(1 / py).toFixed(6)}`;
      if (undo !== unstretched || undo && origin !== unstretchedAt) {
        canvas.style.transformOrigin = unstretchedAt = origin;
        canvas.style.scale = unstretched = undo;
      }
      const rect = host.getBoundingClientRect();
      const pc = clamp(press.x);
      const unit = sh / DESIGN_HEIGHT;
      const bevel = lerp2(DESIGN_HEIGHT * 0.42, 62, pc);
      const radius = corner === null ? 999 : corner * (hy / (h / 2));
      const each = corners ? corners.map((r) => r * (hy / (h / 2))) : void 0;
      const { tint, blur, optics: o } = opts;
      const strength = Math.max(clamp(o?.light ?? 1, 0, 3), 1e-4);
      const bridge = h * 0.34 * py * smooth(0, 0.15, t) * (1 - smooth(0.8, 1, t));
      const dip = Math.hypot(hy * py, pull2 * k * px / 2) - hy * py;
      const droplets = !row ? void 0 : buds.flatMap((b, i) => {
        const d = Math.min(budSprings[i]?.x ?? 0, 1 + BUD.overshoot);
        const size = lerp2(BUD.seed, 1, smooth(0, Math.min(1, BUD.grown + i * BUD.grownStep), d));
        const x = lerp2(lerp2(buds[0].x, b.x, clamp(BUD.from)), b.x, d);
        ride(i, x - b.x, size, clamp(d));
        if (d <= 1e-3) return [];
        const soft = sh * BUD.softness * smooth(0, 0.15, d) * (1 - smooth(0.8, 1, d));
        return [{ x, y: b.y + rise / 2, r: b.r * size, k: soft * (1 - 0.6 * closing2) }];
      });
      return {
        // The canvas is placed against the padding box; the glass is measured on the border box.
        left: -padX - host.clientLeft,
        top: -padTop - host.clientTop,
        width: w + 2 * padX + spare,
        height: h + padTop + padBottom,
        unit,
        cx: padX + w / 2,
        cy: padTop + h / 2 - rise / 2,
        hx: ((w / 2 - pull2 / 2) * k + grow * growX.x) * px + aside / 2,
        hy: hy * py + rise / 2,
        radius,
        corners: each,
        bodyX: -pull2 / 2 * k * px + sideways * aside / 2,
        droplets,
        droplet: !row && t > 1e-3 ? {
          x: dropX * px,
          r: hy * py,
          k: lerp2(bridge, Math.min(bridge, 4 * dip), closing2)
        } : void 0,
        // Shading bands deeper than a square corner would meet in diagonal seams: the bevel
        // stays within the corner, and the bend keeps the depth it has on a pill.
        bevel: (corner === null ? bevel : Math.min(bevel, radius / unit * 1.2)) * Math.max(0.05, o?.bevel ?? 1),
        band: corner === null || hasDroplet ? void 0 : bevel * 0.35 * Math.max(0.05, o?.bendDepth ?? 1),
        shadow: 0.12 * lerp2(0.55, 1, pc) * Math.max(0, o?.shadow ?? 1) / strength,
        shadowSoftness: 34 * lerp2(0.6, 1, pc) * Math.max(0.05, o?.shadowSoftness ?? 1),
        shadowOffset: 22 * lerp2(0.5, 1, pc) * Math.max(0, o?.shadowOffset ?? 1),
        shadowFlush: o?.shadowFlush,
        strength,
        tune: o && {
          rim: o.rim,
          rimWidth: o.rimWidth,
          fresnel: o.fresnel,
          inner: o.inner,
          reflection: o.reflection,
          caustic: o.caustic,
          mirror: o.mirror,
          bendCurve: o.bendCurve,
          bendDepth: o.bendDepth,
          saturation: o.saturation,
          frostEdge: o.frostEdge
        },
        color: mixRgb(color[0], color[1], colorT),
        border: border ? mixRgb(border[0], border[1], colorT) : void 0,
        borderAlpha: clear ? borderAlpha : void 0,
        borderWidth: clear ? o?.borderWidth : void 0,
        outline: clear && outline ? { ...outline, width: Math.max(0, o?.outlineWidth ?? 1) } : void 0,
        surface,
        edgeClear: 0.2,
        cursorLight: o?.cursorLight ?? true,
        pointerLight: true,
        // What the rim of clear glass mirrors: the page around it. Tinted glass mirrors nothing.
        reflection: !clear ? void 0 : {
          height: sh,
          live,
          paint: (around, reach2) => {
            const r = host.getBoundingClientRect();
            const box = { left: r.left + (r.width - w) / 2 - padX, top: r.top + (r.height - h) / 2 - padTop, width: w + 2 * padX + spare, height: h + padTop + padBottom };
            drawAround(around, (backdrop ? host.closest(backdrop) : null) ?? document.body, box, reach2, {
              skip: (el) => el === host || el.hasAttribute("data-glass-skip") || !!except && el.matches(except),
              onStale: dirty
            });
          }
        },
        refraction: clear ? {
          paint: (back) => {
            back.translate(padX, padTop);
            const fill = rgbCss(surface);
            const recoloured = fill !== page.fill;
            page.fill = fill;
            back.fillStyle = fill;
            back.fillRect(-padX, -padTop, w + 2 * padX + spare, h + padTop + padBottom);
            const root = (backdrop ? host.closest(backdrop) : null) ?? document.body;
            const r = host.getBoundingClientRect();
            const lx = r.left + (r.width - w) / 2;
            const ly = r.top + (r.height - h) / 2;
            const target2 = back.canvas;
            const key = `${target2.width}:${target2.height}:${Math.round(lx * 2)}:${Math.round(ly * 2)}:${Math.round(scrollX)}:${Math.round(scrollY)}`;
            const now2 = performance.now();
            if (!page.ctx) page.ctx = page.canvas.getContext("2d");
            const region = { left: lx - padX, top: ly - padTop, right: lx + w + padX, bottom: ly + h + padBottom };
            const dx = lx - page.lx + scrollX - page.sx;
            const dy = ly - page.ly + scrollY - page.sy;
            const touching = page.pinned.filter((el) => {
              const b = el.getBoundingClientRect();
              return b.width > 0 && b.height > 0 && b.right > region.left && b.left < region.right && b.bottom > region.top && b.top < region.bottom;
            });
            const still2 = scrollX === page.sx && scrollY === page.sy ? touching.every((el) => page.painted.includes(el)) : page.rigid && !touching.length && !page.pins.some((b) => b.right > dx - padX && b.left < dx + w + padX && b.bottom > dy - padTop && b.top < dy + h + padBottom);
            const rides = !live && still2 && page.size === `${target2.width}:${target2.height}` && Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05;
            const at = back.getTransform();
            const moved = key !== page.key;
            const holds = !live && page.ex + page.ey > 0 && still2 && at.a === page.a && at.d === page.d && dx - padX > page.box.left - 0.05 && dy - padTop > page.box.top - 0.05 && dx + w + padX < page.box.right + 0.05 && dy + h + padBottom < page.box.bottom + 0.05;
            const byScroll = page.scrolled;
            page.scrolled = false;
            if (page.near !== view.near) {
              page.near = view.near;
              page.stale = true;
            }
            const aged = now2 - page.at > (live ? 12 : 120);
            const carried = rides && byScroll;
            const again = !!page.ctx && (page.stale || (holds ? recoloured : moved && !rides || aged && !carried));
            clearTimeout(page.timer);
            page.timer = 0;
            if (page.ctx && again) {
              page.stale = false;
              page.key = key;
              page.at = now2;
              page.size = `${target2.width}:${target2.height}`;
              page.lx = lx;
              page.ly = ly;
              page.sx = scrollX;
              page.sy = scrollY;
              const rx = live ? 0 : roomX;
              const ry = live ? 0 : roomY;
              const ex = Math.round(rx * at.a);
              const ey = Math.round(ry * at.d);
              page.ex = ex;
              page.ey = ey;
              page.a = at.a;
              page.d = at.d;
              page.e = at.e;
              page.f = at.f;
              page.box = { left: -padX - rx, top: -padTop - ry, right: w + padX + rx, bottom: h + padBottom + ry };
              const reach2 = { left: region.left - rx, top: region.top - ry, right: region.right + rx, bottom: region.bottom + ry };
              if (page.canvas.width !== target2.width + 2 * ex || page.canvas.height !== target2.height + 2 * ey) {
                page.canvas.width = target2.width + 2 * ex;
                page.canvas.height = target2.height + 2 * ey;
              }
              const pc2 = page.ctx;
              pc2.setTransform(1, 0, 0, 1, 0, 0);
              pc2.clearRect(0, 0, page.canvas.width, page.canvas.height);
              pc2.setTransform(at.a, at.b, at.c, at.d, at.e + ex, at.f + ey);
              const found = { pinned: [], touched: false, loose: false };
              drawDom(pc2, root, {
                origin: { left: lx, top: ly },
                region: reach2,
                // (What is pinned to the viewport is pictured where the glass itself is, not in the room around it.)
                pinnedIn: region,
                skip: (el) => el === host || el.hasAttribute("data-glass-skip") || !!view.near?.includes(el) || !!except && el.matches(except),
                onStale: () => {
                  page.stale = true;
                  view.dirty = true;
                  engine2.wake();
                },
                found
              });
              page.pinned = found.pinned;
              page.rigid = !found.loose;
              page.painted = [];
              page.pins = [];
              for (const el of found.touched ? found.pinned : []) {
                const b = el.getBoundingClientRect();
                if (!(b.width > 0 && b.height > 0 && b.right > region.left && b.left < region.right && b.bottom > region.top && b.top < region.bottom)) continue;
                page.painted.push(el);
                page.pins.push({ left: b.left - lx, top: b.top - ly, right: b.right - lx, bottom: b.bottom - ly });
              }
            }
            back.save();
            back.setTransform(1, 0, 0, 1, 0, 0);
            const kept = holds && !again;
            const ox = kept ? -Math.round(page.ex + page.a * dx + page.e - at.e) : -page.ex;
            const oy = kept ? -Math.round(page.ey + page.d * dy + page.f - at.f) : -page.ey;
            back.drawImage(page.canvas, ox, oy);
            back.restore();
            if (kept ? !rides || !byScroll && now2 - page.at > SETTLE.after : carried && aged && !again) {
              whenSettled(
                (timer) => page.timer = timer,
                () => {
                  page.stale = true;
                  view.repaint = true;
                  engine2.wake();
                }
              );
            }
            const read2 = `${target2.width}:${target2.height}:${ox}:${oy}`;
            const shifted = read2 !== page.read;
            page.read = read2;
            if (kept && shifted) movedAt = now2;
            return again || recoloured || shifted;
          },
          refract: lerp2(44, 37, pc) * Math.max(0, o?.refraction ?? 1),
          magnify: Math.max(0, o?.magnify ?? 0),
          dispersion: Math.max(0, o?.dispersion ?? 0.12),
          blurCenter: Math.max(0, o?.clearBlur ?? 0.35),
          blurEdge: Math.max(0, o?.clearBlurEdge ?? 2.2),
          frost: clamp(darkGlass ? o?.dark?.tint ?? tint : tint),
          blur,
          blurMix: o?.frostMix,
          radial: o?.bendMode === "radial" ? 0.065 * Math.max(0, o?.refraction ?? 1) : void 0,
          bezel
        } : void 0,
        screenX: rect.left + rect.width / 2,
        screenY: rect.top + rect.height / 2,
        // The host's scale on screen (its own and its ancestors'), without a pull's stretch, which the canvas undoes.
        scale: rect.width / Math.max(w * px, 1e-3)
      };
    },
    drawn: () => {
      if (ready) return;
      ready = true;
      host.dataset.glassReady = "";
    },
    lost: () => {
      delete host.dataset.glassReady;
      view.grow = 1;
    }
  };
  const isDisabled = () => host.matches(":disabled, [aria-disabled='true']");
  const dirty = () => {
    view.dirty = true;
    engine2.wake();
  };
  handle.poke = dirty;
  handle.nod = () => {
    if (!swell || host.matches(":disabled")) return;
    if (hasDroplet && opts.droplet === "merged" && drop.x >= NOD_AT) nodDue = true;
    else playNod();
    dirty();
  };
  handle.pulse = () => {
    if (!swell || host.matches(":disabled")) return;
    if (hovered) {
      growX.v += PULSE_KICK.x;
      growY.v += PULSE_KICK.y;
    }
    settle = Math.max(0, opts.pulseHold ?? PULSE);
    engine2.light(view);
    dirty();
  };
  lightOf.set(host, () => {
    engine2.light(view);
    dirty();
  });
  const unlit = () => lightOf.delete(host);
  const onDown = () => {
    if (!swell || isDisabled()) return;
    pressed = true;
    engine2.wake();
  };
  const onUp = () => {
    pressed = false;
    engine2.wake();
  };
  const onEnter = (e) => {
    if (!swell || e.pointerType !== "mouse" || isDisabled()) return;
    hovered = true;
    dirty();
  };
  const onLeave = () => {
    pressed = false;
    hovered = false;
    dirty();
  };
  const target = (trigger ? host.closest(trigger) : null) ?? host;
  if (target !== host) view.pressArea = target;
  target.addEventListener("pointerdown", onDown);
  target.addEventListener("pointerup", onUp);
  target.addEventListener("pointercancel", onUp);
  target.addEventListener("pointerenter", onEnter);
  target.addEventListener("pointerleave", onLeave);
  const io = new IntersectionObserver(([entry]) => {
    view.visible = entry.isIntersecting;
    dirty();
  });
  io.observe(host);
  const ro2 = new ResizeObserver(dirty);
  ro2.observe(host);
  host.addEventListener("glass-measure", dirty);
  const mo = new MutationObserver(dirty);
  mo.observe(host, {
    childList: true,
    attributes: true,
    attributeFilter: ["class", "disabled", "aria-pressed", "aria-checked", "aria-selected", "aria-expanded", "data-state"]
  });
  const onScroll = (e) => {
    const box = e.target instanceof Element ? e.target : null;
    if (!box) page.scrolled = true;
    else if (box.contains(host)) page.stale = true;
    else {
      const a = box.getBoundingClientRect();
      const b = canvas.getBoundingClientRect();
      if (!(a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom)) return;
    }
    view.repaint = true;
    engine2.wake();
  };
  if (clear) addEventListener("scroll", onScroll, { passive: true, capture: true });
  engine2.add(view);
  handle.detach = () => {
    engine2.remove(view);
    clearTimeout(page.timer);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    io.disconnect();
    ro2.disconnect();
    host.removeEventListener("glass-measure", dirty);
    mo.disconnect();
    removeEventListener("scroll", onScroll, { capture: true });
    target.removeEventListener("pointerdown", onDown);
    target.removeEventListener("pointerup", onUp);
    target.removeEventListener("pointercancel", onUp);
    target.removeEventListener("pointerenter", onEnter);
    target.removeEventListener("pointerleave", onLeave);
    delete host.dataset.glassReady;
    delete host.dataset.glassTone;
    host.style.removeProperty("--glass-bend");
    for (const b of buds) for (const name of ["--glass-drop-x", "--glass-drop-size", "--glass-drop-out"]) b.el.style.removeProperty(name);
    canvas.style.scale = "";
    unlit();
  };
  return handle;
}

// js/group.ts
var ITEM = "[data-glass-group-reveal]";
var TOUCH_HOLD = 1200;
var GROUP_CSS = `${ITEM}{padding-inline:calc(var(--glass-pad,0px) * max(var(--glass-open,0), var(--glass-item-open,0)))}${ITEM}[data-glass-open]{--glass-item-open:1}`;
var closing = /* @__PURE__ */ new WeakMap();
function turn(item, open, after = 0) {
  clearTimeout(closing.get(item));
  const go = () => {
    item.toggleAttribute("data-glass-open", open);
    item.querySelector(":scope [data-glass-reveal]")?.setAttribute("data-glass-shown", String(open));
    followGlass(item.closest('[role="toolbar"]') ?? item.closest("[data-glass-host]") ?? item);
  };
  if (after) closing.set(item, window.setTimeout(go, after));
  else go();
}
function crossed(event) {
  const item = event.target instanceof Element ? event.target.closest(ITEM) : null;
  if (!item || event.relatedTarget instanceof Node && item.contains(event.relatedTarget)) return null;
  return item;
}
var listening = false;
function listenGroups() {
  if (listening || typeof document === "undefined") return;
  listening = true;
  document.addEventListener("pointerover", (event) => {
    const item = crossed(event);
    if (item) turn(item, true);
  });
  document.addEventListener("pointerout", (event) => {
    const item = crossed(event);
    if (item) turn(item, false, event.pointerType === "touch" ? TOUCH_HOLD : 0);
  });
  document.addEventListener("focusin", (event) => {
    const item = event.target instanceof HTMLElement && event.target.matches(ITEM) ? event.target : null;
    if (item?.matches(":focus-visible")) turn(item, true);
  });
  document.addEventListener("focusout", (event) => {
    const item = event.target instanceof HTMLElement && event.target.matches(ITEM) ? event.target : null;
    if (item) turn(item, false);
  });
}

// js/input.ts
var HOST = "[data-glass-input]";
var ERROR = "[data-glass-error]";
var INPUT_ATTRIBUTES = ["data-filled", "data-disabled", "data-readonly", "aria-invalid", "hidden"];
var INPUT_SHAKE = { x: [0, -2, 2, -2, 2, 0], ms: 200, ease: "cubic-bezier(.42,0,1,1)" };
var INPUT_ERROR = {
  from: { y: 20, scale: 0.9, blur: 4 },
  spring: { bounce: 0.2, visualDuration: 0.2 },
  hideAfter: 2e3,
  leave: { y: -20, scale: 1.4, blur: 12, ms: 300, ease: "cubic-bezier(0,0,.58,1)" }
};
var INPUT_CSS = `[data-glass-pill]{grid-area:1/1;border-radius:9999px;background:#CE2C3C1F;padding:6px 14px;font-size:14px;line-height:20px;letter-spacing:.02em;white-space:nowrap;color:#A12D39;-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}
:where(.dark,[data-theme=dark]) [data-glass-pill]:where(:not([data-theme=light] *)){background:#FF5C6C29;color:#FFA3AC}`;
function springCurve({ bounce, visualDuration }) {
  const omega = 2 * Math.PI / (visualDuration * 1.2);
  const zeta = Math.min(1, Math.max(0.05, 1 - bounce));
  const damped = omega * Math.sqrt(Math.max(1e-6, 1 - zeta * zeta));
  const left = (t) => Math.exp(-zeta * omega * t) * (Math.cos(damped * t) + zeta * omega / damped * Math.sin(damped * t));
  const seconds = Math.log(1e3 * Math.hypot(1, zeta * omega / damped)) / (zeta * omega);
  const steps = 48;
  const points = Array.from({ length: steps + 1 }, (_, i) => (i === steps ? 1 : 1 - left(seconds * i / steps)).toFixed(4));
  return { ms: Math.round(seconds * 1e3), easing: `linear(${points.join(", ")})` };
}
var reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
function now(animation) {
  const time = document.timeline.currentTime;
  if (time !== null) animation.startTime = time;
  return animation;
}
var inputOf = (host) => host.querySelector("input");
var uiInputOf = (host) => host.querySelector("ui-input");
function syncInput(host) {
  const input = inputOf(host);
  if (input && !invalidWas.has(input)) invalidWas.set(input, input.getAttribute("aria-invalid") === "true");
  if (!host.hasAttribute("data-glass-clearable")) return;
  const out = host.hasAttribute("data-filled") && !host.hasAttribute("data-disabled") && !host.hasAttribute("data-readonly");
  toggle(host, "data-glass-out", out ? "" : null);
  const canvas = host.querySelector(":scope > canvas");
  if (canvas) toggle(canvas, "data-layer-droplet", out ? "apart" : "merged");
  const button = host.querySelector(":scope > button[data-glass-drop]");
  if (button) {
    toggle(button, "tabindex", out ? "0" : "-1");
    toggle(button, "aria-hidden", out ? null : "true");
  }
}
function toggle(el, name, value) {
  if (value === null) el.removeAttribute(name);
  else if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}
function inputsIn(node, hosts, errors) {
  if (!(node instanceof Element)) return;
  const host = node.closest(HOST);
  if (host) hosts.add(host);
  for (const h of node.querySelectorAll(HOST)) hosts.add(h);
  if (node.matches(ERROR)) errors.add(node);
  for (const e of node.querySelectorAll(ERROR)) errors.add(e);
}
function wakeInput(el, attribute) {
  if (el.matches(HOST)) syncInput(el);
  else if (attribute === "aria-invalid" && el instanceof HTMLInputElement) {
    const host = el.closest(HOST);
    const is = el.getAttribute("aria-invalid") === "true";
    if (host && is && !invalidWas.get(el)) shake(host);
    invalidWas.set(el, is);
  } else if (attribute === "hidden" && el.localName === "ui-field-error") {
    const error = el.parentElement?.closest(ERROR);
    if (error) carrierChanged(error);
  }
}
var invalidWas = /* @__PURE__ */ new WeakMap();
var shaking = /* @__PURE__ */ new WeakMap();
function shake(host) {
  if (!host.hasAttribute("data-glass-shake") || reduced()) return;
  const el = host.closest('[data-slot="field"]') ?? host;
  const running = shaking.get(el);
  if (running?.playState === "running" && Number(running.currentTime ?? 0) < 60) return;
  running?.cancel();
  shaking.set(
    el,
    now(
      el.animate(
        INPUT_SHAKE.x.map((x) => ({ transform: `translateX(${x}px)`, easing: INPUT_SHAKE.ease })),
        { duration: INPUT_SHAKE.ms }
      )
    )
  );
}
var pillsOf = /* @__PURE__ */ new WeakMap();
function state(error) {
  let s = pillsOf.get(error);
  if (!s) {
    const carrier = error.querySelector(":scope > ui-field-error");
    s = { born: -Infinity, pills: [], shown: !!carrier && !carrier.hasAttribute("hidden") };
    pillsOf.set(error, s);
  }
  return s;
}
function syncError(error) {
  const fresh = !pillsOf.has(error);
  const s = state(error);
  if (fresh && s.shown && error.getAttribute("data-match") === "true" && performance.now() - s.born > 150) replace(error, true);
}
function carrierChanged(error) {
  const s = state(error);
  const carrier = error.querySelector(":scope > ui-field-error");
  const shown = !!carrier && !carrier.hasAttribute("hidden");
  if (shown === s.shown) return;
  s.shown = shown;
  if (!shown) replace(error);
  else if (performance.now() - s.born > 150) replace(error, true);
}
function failed(control) {
  const field = control.closest('[data-slot="field"]');
  if (!field) return;
  for (const error of field.querySelectorAll(ERROR)) {
    if (error.closest('[data-slot="field"]') !== field) continue;
    const match = error.getAttribute("data-match");
    const mine = match === null ? !control.validity.valid : match === "true" || match === "false" ? false : !!control.validity[match];
    if (mine && performance.now() - state(error).born > 100) replace(error, true);
  }
}
function replace(error, fresh = false) {
  const s = state(error);
  for (const p of s.pills) if (!p.leaving) leave(error, p);
  if (!fresh) return;
  const holder = error.querySelector(":scope > [data-glass-pills]");
  const carrier = error.querySelector(":scope > ui-field-error");
  if (!holder || !carrier) return;
  s.born = performance.now();
  const el = document.createElement("span");
  el.setAttribute("data-glass-pill", "");
  const own = error.getAttribute("data-pill-class");
  if (own) el.className = own;
  el.textContent = carrier.textContent;
  holder.append(el);
  const pill = { el, leaving: false, arrival: null, timer: 0 };
  s.pills.push(pill);
  const { from, spring } = INPUT_ERROR;
  const curve = springCurve(spring);
  pill.arrival = reduced() ? el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: "ease-out" }) : now(
    el.animate(
      [
        { opacity: 0, transform: `translateY(${from.y}px) scale(${from.scale})`, filter: `blur(${from.blur}px)` },
        { opacity: 1, transform: "translateY(0px) scale(1)", filter: "blur(0px)" }
      ],
      { duration: curve.ms, easing: curve.easing }
    )
  );
  const after = Number(error.getAttribute("data-hide-after") ?? INPUT_ERROR.hideAfter);
  if (after > 0) pill.timer = setTimeout(() => leave(error, pill), after);
  told(error, s);
}
function leave(error, pill) {
  if (pill.leaving) return;
  pill.leaving = true;
  clearTimeout(pill.timer);
  const { leave: to } = INPUT_ERROR;
  const coming = pill.arrival;
  if (coming && coming.playState !== "finished") coming.commitStyles();
  coming?.cancel();
  const out = reduced() ? pill.el.animate([{ opacity: 0 }], { duration: 150, easing: "ease-out", fill: "forwards" }) : now(
    pill.el.animate(
      [{ opacity: 0, transform: `translateY(${to.y}px) scale(${to.scale})`, filter: `blur(${to.blur}px)` }],
      { duration: to.ms, easing: to.ease, fill: "forwards" }
    )
  );
  out.onfinish = () => {
    pill.el.remove();
    const s = state(error);
    s.pills = s.pills.filter((p) => p !== pill);
  };
  told(error, state(error));
}
function told(error, s) {
  const shown = s.pills.some((p) => !p.leaving);
  if (shown === error.hasAttribute("data-glass-shown")) return;
  toggle(error, "data-glass-shown", shown ? "" : null);
  error.dispatchEvent(new CustomEvent("pillchange", { detail: { shown } }));
}
var listening2 = false;
function listenInputs() {
  if (listening2 || typeof document === "undefined") return;
  listening2 = true;
  document.addEventListener("click", (event) => {
    const button = event.target?.closest?.(`${HOST} > button[data-glass-drop]`);
    const host = button?.parentElement;
    if (!host || !host.hasAttribute("data-glass-out")) return;
    const field = uiInputOf(host);
    field?.api?.clear({ reason: "clear-press", event });
    field?.api?.focus();
  });
  document.addEventListener(
    "invalid",
    (event) => {
      const control = event.target;
      if (!(control instanceof HTMLInputElement)) return;
      const host = control.closest(HOST);
      if (host) shake(host);
      failed(control);
    },
    true
  );
}

// js/layers.ts
var SELECTOR = "canvas[data-glass-layer]";
var SHAPE = ["material", "backdrop", "live", "slack", "except", "trigger", "disabled", "swell", "pull"].map((n) => `data-layer-${n}`);
var TUNE = ["droplet", "tint", "blur", "optics", "rest-height", "pulse-hold"].map((n) => `data-layer-${n}`);
var PULSE2 = "data-layer-pulse";
var attached2 = /* @__PURE__ */ new Map();
function flag(el, name, fallback) {
  const v = el.getAttribute(name);
  return v === null ? fallback : v !== "false";
}
function number2(el, name) {
  const v = el.getAttribute(name);
  if (v === null || v.trim() === "") return void 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : void 0;
}
function text2(el, name) {
  const v = el.getAttribute(name);
  return v === null || v === "" ? void 0 : v;
}
function json(el, name) {
  const v = text2(el, name);
  if (v === void 0) return void 0;
  try {
    return JSON.parse(v);
  } catch {
    console.warn(`gleass: ${name} is not JSON:`, v);
    return void 0;
  }
}
function readShape(c) {
  const slack = text2(c, "data-layer-slack");
  return {
    material: c.getAttribute("data-layer-material") === "tinted" ? "tinted" : "clear",
    backdrop: text2(c, "data-layer-backdrop"),
    live: flag(c, "data-layer-live", false),
    slack: slack === void 0 ? 0 : slack.trim().startsWith("{") ? json(c, "data-layer-slack") ?? 0 : Number(slack) || 0,
    except: text2(c, "data-layer-except"),
    trigger: text2(c, "data-layer-trigger"),
    disabled: flag(c, "data-layer-disabled", false),
    swell: flag(c, "data-layer-swell", true),
    pull: flag(c, "data-layer-pull", true)
  };
}
function shapeKey(c) {
  return SHAPE.map((n) => c.getAttribute(n) ?? "").join("\0");
}
function readTune(c, into) {
  const droplet = c.getAttribute("data-layer-droplet");
  const tune = into ?? {};
  tune.droplet = droplet === "apart" || droplet === "merged" ? droplet : "none";
  tune.tint = number2(c, "data-layer-tint") ?? 0.6;
  tune.blur = number2(c, "data-layer-blur") ?? 0;
  tune.optics = json(c, "data-layer-optics");
  tune.restHeight = number2(c, "data-layer-rest-height");
  tune.pulseHold = number2(c, "data-layer-pulse-hold");
  return tune;
}
function attach2(c) {
  const host = c.parentElement;
  if (!host) return;
  const st = c.style;
  st.position = "absolute";
  st.zIndex = "-1";
  st.maxWidth = "none";
  st.pointerEvents = "none";
  if (!st.width) st.width = "0";
  if (!st.height) st.height = "0";
  if (!c.hasAttribute("aria-hidden")) c.setAttribute("aria-hidden", "true");
  const tune = readTune(c);
  const handle = attachLayer(c, readShape(c), tune);
  if (!handle) return;
  attached2.set(c, { host, shape: shapeKey(c), tune, pulse: c.getAttribute(PULSE2), handle });
}
function detach2(c) {
  const a = attached2.get(c);
  if (!a) return;
  attached2.delete(c);
  a.handle.detach();
}
function sync(c) {
  const a = attached2.get(c);
  if (!c.isConnected || !c.matches(SELECTOR)) return detach2(c);
  if (!a) return attach2(c);
  if (a.host !== c.parentElement || a.shape !== shapeKey(c)) {
    detach2(c);
    return attach2(c);
  }
  const droplet = a.tune.droplet;
  readTune(c, a.tune);
  if (droplet !== a.tune.droplet && droplet !== "none" && a.tune.droplet !== "none") a.handle.nod();
  a.handle.poke();
  const pulse = c.getAttribute(PULSE2);
  if (pulse !== a.pulse) {
    a.pulse = pulse;
    if (pulse !== null) a.handle.pulse();
  }
}
function layersIn(node, into) {
  if (!(node instanceof Element)) return;
  if (node instanceof HTMLCanvasElement && node.hasAttribute("data-glass-layer")) into.add(node);
  for (const c of node.querySelectorAll(SELECTOR)) into.add(c);
}
var LAYER_ATTRIBUTES = ["data-glass-layer", ...SHAPE, ...TUNE, PULSE2];
var LAYER_CSS = `${SELECTOR}{position:absolute;z-index:-1;max-width:none;pointer-events:none;width:0;height:0}`;
function attachedLayers() {
  return attached2.size;
}

// js/popup-morph.ts
init_engine();
var DESIGN_HEIGHT2 = 120;
var TINT = 0.6;
var CARD = { tint: 0.6, darkTint: 0.6, dark: [0, 0, 0], blur: 10.25, frostMix: 0.89, frostEdge: 1.15, saturation: 1.5, bendCurve: 12, bendDepth: 0.7 };
var FILLED = 0.92;
var LINE = { alpha: 0.08, darkAlpha: 0.79, width: 0.3 };
var SURFACE_CARD = {
  tint: CARD.tint,
  blur: CARD.blur,
  optics: {
    borderColor: "#000000",
    borderAlpha: LINE.alpha,
    borderWidth: LINE.width,
    frostMix: CARD.frostMix,
    frostEdge: CARD.frostEdge,
    saturation: CARD.saturation,
    bendDepth: CARD.bendDepth,
    bendCurve: CARD.bendCurve,
    dark: { tintColor: "#000000", borderColor: "#ffffff", borderAlpha: LINE.darkAlpha }
  }
};
var TRIGGER_PAD = 16;
var SEAM_OVERLAP = 1;
var PAD = 28;
var PAD_BOTTOM = 56;
var TUNE2 = GOOEY;
var ITEMS = ":is([role=option],[role=menuitem],[data-glass-item])";
var PICKS = ":is([role=option],[role=menuitem],[data-glass-item],[data-glass-pick])";
var LIST = ":is([role=listbox],[role=menu],[data-glass-list])";
var LIST_OUT = 0.07;
var RIDE = ["--glass-ride-x", "--glass-ride-y", "--glass-zoom", "--glass-clip", "--glass-soft"];
var ATTACH = { omega: 28, zeta: 1 };
var LET_GO = { omega: 16, zeta: 1 };
var NEAR_EDGE = 0.3;
var PRESS_SCALE2 = 1.08;
var HOVER_SCALE2 = 1.04;
var HOVER_GROW2 = 0.08;
var MAX_GROW_PX2 = 6;
var SETTLE2 = 0.16;
var SETTLE_GLOW = 0.7;
var CONTENT_GLOW = { lift: 0.55, bloom: 7, alpha: 0.65 };
var LETTER = { duration: 0.4, gap: 0.01, blur: 10 };
var MAX_STRETCH = 1.06;
var SOFT_MIN = 2;
var softBlur = (soft, digits) => soft * (window.devicePixelRatio || 1) >= SOFT_MIN ? `blur(${soft.toFixed(digits)}px)` : "";
function fitIn(g, ox, oy, w, h) {
  const r = Math.min(g.r, g.hx, g.hy);
  const inside = (k) => {
    const dx = Math.abs(ox * k) + w * k;
    const dy = Math.abs(oy * k) + h * k;
    if (dx > g.hx + 0.5 || dy > g.hy + 0.5) return false;
    const qx = dx - (g.hx - r);
    const qy = dy - (g.hy - r);
    return qx <= 0 || qy <= 0 || qx * qx + qy * qy <= (r + 0.5) * (r + 0.5);
  };
  if (inside(1)) return 1;
  let lo = 0.2;
  let hi = 1;
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2;
    if (inside(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}
var POPUP_CSS = `
${TEMPO_CSS}
${[...RIDE, "--glass-list-lit"].map((name) => `@property ${name}{syntax:'*';inherits:false}`).join("\n")}
[data-glass-popup]{isolation:isolate;overflow:visible!important;background:transparent}
[data-glass-popup][data-glass-off]{background:rgb(255 255 255 / .86);border:1px solid rgb(0 0 0 / .1);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px)}
:is(.dark,[data-theme=dark]) [data-glass-popup][data-glass-off]{background:rgb(23 23 23 / .86);border-color:rgb(255 255 255 / .14)}
[data-glass-popup]:not([data-glass-off]) :is([role=listbox],[role=menu],[data-glass-list]){opacity:var(--glass-out,0)}
[data-glass-popup]:not([data-glass-off]) :is([role=option],[role=menuitem],[data-glass-item]){--glass-in:clamp(0,calc((var(--glass-items,0) - var(--glass-i,0) * var(--glass-gap)) / var(--glass-fade)),1);opacity:calc(var(--glass-base,1) * var(--glass-in));translate:0 calc((1 - var(--glass-in)) * 6px)}
[data-glass-popup] :is([role=option],[role=menuitem],[data-glass-item])[data-disabled]{--glass-base:.4}
[data-glass-popup][data-glass-arriving] :is([role=listbox],[role=menu],[data-glass-list]){overflow:hidden}
[data-glass-popup][data-glass-off] :is([role=listbox],[role=menu],[data-glass-list]){transition:opacity .16s ease}
[data-glass-popup][data-glass-off]:is([data-starting-style],[data-ending-style]) :is([role=listbox],[role=menu],[data-glass-list]){opacity:0}
[data-glass-anchor]>:not(canvas){translate:0 var(--glass-sway-y,0px);scale:var(--glass-sway-sx,1) var(--glass-sway-sy,1);filter:var(--glass-lit,none)}
[data-glass-popup]:not([data-glass-off]) :is([role=listbox],[role=menu],[data-glass-list]){translate:var(--glass-ride-x,0px) var(--glass-ride-y,0px);scale:var(--glass-zoom,1);clip-path:var(--glass-clip,none);filter:var(--glass-list-lit,) var(--glass-soft,)}
[data-glass-anchor][data-glass-morphing]>:not(canvas){filter:var(--glass-lit,) blur(var(--glass-label-blur,0px)) opacity(var(--glass-label,1))}
[data-glass-hold]{position:absolute;width:0;height:0;opacity:1;pointer-events:none}
[data-glass-card-shadow]{position:absolute;inset:0;z-index:-2;border-radius:inherit;pointer-events:none;opacity:0;box-shadow:0 20px 48px oklch(0 0 0 / .105),0 3px 10px oklch(0 0 0 / .045)}
[data-glass-popup][data-glass-tone=dark]>[data-glass-card-shadow]{box-shadow:0 22px 55px oklch(0 0 0 / .34)}
[data-glass-popup][data-glass-off]>[data-glass-card-shadow]{opacity:1!important}
[data-glass-anchor][data-glass-label=in] :is([data-glass-char],svg){animation:glass-char var(--glass-letter-time,${LETTER.duration}s) var(--glass-letter-ease,ease-out) both;animation-delay:calc(var(--glass-at,0s) + var(--glass-c,0) * ${LETTER.gap}s)}
[data-glass-anchor][data-glass-morphing] :is([data-glass-char],svg){opacity:0}
@keyframes glass-char{from{opacity:0;filter:blur(${LETTER.blur}px) brightness(0)}to{opacity:1;filter:blur(0) brightness(1)}}
@keyframes glass-char-fade{from{opacity:0}}
@keyframes glass-hold{to{opacity:0}}
[data-glass-popup]:not([data-glass-off])[data-ending-style]>[data-glass-hold]{animation:glass-hold 60s linear forwards}
@media (prefers-reduced-motion:reduce){
[data-glass-anchor]:not([data-glass-label=in]) :is([data-glass-char],svg){opacity:1!important;animation:none!important}
[data-glass-anchor][data-glass-label=in] :is([data-glass-char],svg){animation:glass-char-fade .15s ease-out both!important}
[data-glass-popup]:not([data-glass-off])[data-ending-style]>[data-glass-hold]{animation:none}
}
`;
var newPage = () => ({ canvas: document.createElement("canvas"), ctx: null, key: "", at: 0, stale: true, fill: "", size: "", left: 0, top: 0, sx: 0, sy: 0, pinned: [], rigid: false, scrolled: false, timer: 0 });
function createMorph(matchWidth, opening, from) {
  let tempo;
  const quick = () => tempoOf(tempo) === "quick";
  const morphs = opening === "morph";
  const grows = opening === "grow";
  const way = from === "bottom" ? -1 : 1;
  let engine2 = null;
  let host = null;
  let content = null;
  let holdEl = null;
  let triggerView = null;
  let panelView = null;
  const open = { x: 0, v: 0 };
  const bridge = { x: 0, v: 0 };
  const recoil = { x: 0, v: 0 };
  const cross = { x: 0, v: 0 };
  const calm = { x: 0, v: 0 };
  let waited = 0;
  const drop = { x: 0, v: 0 };
  let lingered = 0;
  let landed = false;
  const swPress = { x: 0, v: 0 };
  const swX = { x: 0, v: 0 };
  const swY = { x: 0, v: 0 };
  const swScale = { x: 1, v: 0 };
  const glow = { x: 0, v: 0 };
  const glowSpread = { x: 0, v: 0 };
  const glowAt = { x: 0, y: 0 };
  let glowHold = 0;
  let glowWide = false;
  let glowList = false;
  let label = "";
  const setLabel = (next) => {
    if (label === next) return;
    label = next;
    if (!host) return;
    if (next) host.dataset.glassLabel = next;
    else delete host.dataset.glassLabel;
  };
  let glowSmall = 0;
  const smallness = (width, height) => 1 - smooth(2, 2.4, width / Math.max(height, 1));
  const glowTune = () => {
    const wideSet = morphs ? MORPH_GLOW : GLOW;
    const smallSet = morphs ? MORPH_GLOW_SMALL : GLOW_SMALL;
    if (glowSmall <= 0) return wideSet;
    if (glowSmall >= 1) return smallSet;
    const mixed = { ...wideSet };
    for (const key of Object.keys(mixed)) mixed[key] = lerp2(wideSet[key], smallSet[key], glowSmall);
    return mixed;
  };
  let glowLevel = 0;
  let hovered = false;
  let pressed = false;
  let byKey = false;
  let wasOpen = false;
  let settle = 0;
  let wasShut = true;
  let moving = false;
  let joined = false;
  let wasJoined = false;
  let pushed = false;
  let snapped = false;
  let rec = [];
  let recT = 0;
  let rewind = null;
  let panelDrawn = false;
  let ready = false;
  let dir = 1;
  let surface = [1, 1, 1];
  let tint = [1, 1, 1];
  let cover = TINT;
  let cardCover = CARD.tint;
  let cardTint = [1, 1, 1];
  let lightTone = true;
  let panelRadius = 24;
  const isOpen = () => !!content && content.hasAttribute("data-open") && !content.hasAttribute("data-ending-style");
  const release = () => holdEl?.getAnimations().forEach((a) => a.finish());
  let reveal = 0;
  let out = 0;
  let lastPlace = -1;
  let placed = -1;
  const stepItems = (goal, dt, still2, fixed) => {
    if (!content) return false;
    if (grows) {
      const follows = still2 ? goal : smooth(MENU.contentFrom, Math.max(MENU.contentTo, MENU.contentFrom + 0.01), clamp(open.x));
      out = !still2 && !goal ? Math.min(follows, Math.max(0, out - dt / Math.max(MENU.closeFade, 0.01))) : follows;
      reveal = out > 0 ? 99 : 0;
    } else if (morphs) {
      const follows = still2 ? goal : smooth(0, Math.max(MORPH.contentFade, 0.01), clamp(calm.x));
      out = !still2 && !goal && MORPH.closeSoft > 0.5 ? Math.min(follows, Math.max(0, out - dt / Math.max(MORPH.closeFade, 0.01))) : follows;
      reveal = out > 0 ? 99 : 0;
    } else if (fixed !== void 0) {
      reveal = fixed;
      out = Math.max(0, out - dt / LIST_OUT);
    } else if (still2) {
      reveal = goal ? 99 : 0;
      out = goal;
    } else if (goal) {
      out = 1;
      if (open.x > TUNE2.itemsAt) reveal = Math.min(reveal + dt, 99);
    } else {
      out = Math.max(0, out - dt / LIST_OUT);
      if (!out) reveal = 0;
    }
    const st = content.style;
    const put = (name, value) => {
      if (st.getPropertyValue(name) !== value) st.setProperty(name, value);
    };
    const items = content.querySelectorAll(ITEMS);
    const count = items.length;
    if (reveal === 0) lastPlace = -1;
    else if (lastPlace < 0 || count !== placed) {
      lastPlace = 0;
      placed = count;
      for (const el of items) lastPlace = Math.max(lastPlace, parseFloat(el.style.getPropertyValue("--glass-i") || getComputedStyle(el).getPropertyValue("--glass-i")) || 0);
    }
    const fade2 = Math.max(TUNE2.itemsFade, 0.01);
    put("--glass-items", (lastPlace < 0 ? reveal : Math.min(reveal, Math.max(lastPlace, count) * TUNE2.itemsGap + fade2)).toFixed(3));
    put("--glass-out", out.toFixed(3));
    put("--glass-gap", String(TUNE2.itemsGap));
    put("--glass-fade", String(fade2));
    const arriving = !morphs && !grows && (!!goal || fixed !== void 0) && reveal < count * TUNE2.itemsGap + TUNE2.itemsFade;
    if (arriving !== "glassArriving" in content.dataset) {
      if (arriving) content.dataset.glassArriving = "";
      else delete content.dataset.glassArriving;
    }
    return morphs || grows ? false : goal ? arriving : out > 0;
  };
  const written = /* @__PURE__ */ new WeakMap();
  const write2 = (el, name, value) => {
    let last = written.get(el);
    if (!last) written.set(el, last = {});
    if (last[name] === value) return;
    last[name] = value;
    el.style.setProperty(name, value);
  };
  let listEl = null;
  const listOf = () => listEl?.isConnected && content?.contains(listEl) ? listEl : listEl = content?.querySelector(LIST) ?? null;
  const panelRect = () => {
    const c = content?.getBoundingClientRect();
    return c && c.width > 2 && c.height > 2 ? c : null;
  };
  let rebounding = false;
  const rebound = () => {
    if (!morphs || !host || MORPH.closeSoft > 0.5) return;
    const c = panelRect();
    const a = host.getBoundingClientRect();
    const from2 = c ? c.top + c.height / 2 - (a.top + a.height / 2) : 0;
    recoil.x = 0;
    recoil.v = (from2 < -4 ? 1 : -1) * MORPH.kick * MORPH.closeKick / Math.max(MORPH.weight, 0.1);
    rebounding = recoil.v !== 0;
  };
  const dirty = () => {
    if (triggerView) triggerView.dirty = true;
    if (panelView) panelView.dirty = true;
    engine2?.wake();
  };
  const light = (x, y, gain = 1, inList = false, wide = !inList && !isOpen()) => {
    if (!host || grows && inList) return;
    if (grows) wide = false;
    const r = host.getBoundingClientRect();
    if (glow.x < 0.08) glowSpread.x = glowSpread.v = 0;
    const reach = inList ? Infinity : 0.5;
    glowAt.x = x === void 0 ? 0 : clamp(x - (r.left + r.width / 2), -r.width * reach, r.width * reach);
    glowAt.y = y === void 0 ? 0 : clamp(y - (r.top + r.height / 2), -r.height * reach, r.height * reach);
    glowSmall = smallness(host.offsetWidth, host.offsetHeight);
    const tune = glowTune();
    glowLevel = Math.min(Math.max(glow.x, 0) + gain * (inList ? tune.select : 1), tune.stack);
    glowWide = wide;
    glowList = inList;
    glowHold = tune.hold;
  };
  const stepGlow = (dt) => {
    const opening2 = glowWide && isOpen();
    const tune = glowTune();
    const on = opening2 ? open.x < tune.coverUntil : pressed || triggerView?.held === true || glowHold > 0;
    glowHold = Math.max(0, glowHold - dt);
    const a = stepSpring2(glow, on ? glowLevel : 0, { omega: on ? tune.riseSpeed : opening2 ? tune.coverFadeSpeed : tune.fadeSpeed, zeta: 1 }, dt);
    const b = stepSpring2(glowSpread, on || glow.x > 4e-3 ? 1 : 0, { omega: tune.spreadSpeed, zeta: 1 }, dt);
    return glowHold > 0 || a || b && glow.x > 4e-3;
  };
  const maxScale = () => 1 + 2 * MAX_GROW_PX2 / Math.max(host?.offsetWidth ?? 1, 1);
  const stepSwell = (dt, still2) => {
    if (!host) return false;
    const shut = !isOpen() && open.x < 4e-3;
    if (still2) {
      swPress.x = swX.x = swY.x = swPress.v = swX.v = swY.v = swScale.v = 0;
      swScale.x = 1;
      glow.x = glow.v = glowSpread.x = glowSpread.v = glowHold = 0;
      if (triggerView) triggerView.grow = 1;
      settle = 0;
      wasShut = shut;
      setLabel("");
      return false;
    }
    if (shut && !wasShut) {
      if (!(morphs && MORPH.closeSoft > 0.5)) settle = SETTLE2;
      if (morphs && MORPH.closeSoft <= 0.5 && glow.x < SETTLE_GLOW) light(void 0, void 0, SETTLE_GLOW - Math.max(glow.x, 0), false, false);
      if (morphs) setLabel("in");
    }
    if (!shut) setLabel("");
    wasShut = shut;
    const greeting = settle > 0;
    settle = Math.max(0, settle - dt);
    const hov = (hovered || greeting) && shut ? 1 : 0;
    if (triggerView) triggerView.pull = shut;
    const down = (pressed || triggerView?.held === true) && shut;
    const target = down ? Math.min(PRESS_SCALE2, maxScale()) : hov ? Math.min(HOVER_SCALE2, maxScale()) : 1;
    const a = stepSpring2(swPress, down ? 1 : 0, SPRINGS.press, dt);
    const b = stepSpring2(swX, hov, SPRINGS.hoverX, dt);
    const c = stepSpring2(swY, hov, SPRINGS.hoverY, dt);
    const d = stepSpring2(swScale, target, SPRINGS.press, dt);
    if (triggerView) triggerView.grow = swScale.x;
    const e = stepGlow(dt);
    return a || b || c || d || e || greeting;
  };
  const surfaceGlass = () => ({
    frost: cardCover,
    blur: CARD.blur,
    bendCurve: CARD.bendCurve,
    bendDepth: CARD.bendDepth,
    borderAlpha: lightTone ? LINE.alpha : LINE.darkAlpha,
    borderWidth: LINE.width,
    color: cardTint,
    saturation: CARD.saturation,
    borderShade: lightTone ? 0 : 1
  });
  const measure2 = () => {
    if (!host) return null;
    const r = host.getBoundingClientRect();
    const sc = Math.max(0.5, Number(swScale.x.toFixed(4)));
    const stretch = { x: triggerView?.pulled?.sx ?? 1, y: triggerView?.pulled?.sy ?? 1 };
    const a = sc === 1 && stretch.x === 1 && stretch.y === 1 ? r : new DOMRect(r.left + (r.width - host.offsetWidth) / 2, r.top + (r.height - host.offsetHeight) / 2, host.offsetWidth, host.offsetHeight);
    if (a.width < 2 || a.height < 2) return null;
    glowSmall = smallness(a.width, a.height);
    const sk = lerp2(1, Math.min(PRESS_SCALE2, maxScale()), clamp(swPress.x, -0.12, 1.15));
    const grow = a.height * HOVER_GROW2;
    const c = panelRect();
    const b = clamp(bridge.x, 0, 1.1);
    const thrown = Math.round(recoil.x * 128) / 128;
    const rc = morphs ? 0 : thrown;
    if (c) dir = c.top < a.top ? -1 : 1;
    const hold = c ? b * smooth(0, 0.6, clamp(open.x)) : 0;
    const body = {
      cx: a.left + a.width / 2,
      // (A morphing control is thrown down by its own weight at the press, before its surface comes out.)
      cy: a.top + a.height / 2 + dir * (TUNE2.triggerSag * hold - TUNE2.triggerJolt * rc) + (morphs ? way * MORPH.throw * thrown : 0),
      hx: (a.width / 2 * sk + grow * swX.x) * stretch.x - 1.5 * hold + 3.2 * rc,
      hy: (a.height / 2 * sk + grow * swY.x) * stretch.y + hold - 2 * rc
    };
    let blob;
    let out2 = 0;
    joined = false;
    if (c && !morphs && !grows) {
      const y = clamp(open.x, -0.04, 1.08);
      const t2 = clamp(y);
      const edge2 = dir < 0 ? a.top : a.bottom;
      const panelNear = dir < 0 ? c.bottom : c.top;
      const panelFar = dir < 0 ? c.top : c.bottom;
      const jolt = dir * TUNE2.panelJolt * rc * smooth(0, 0.35, t2);
      const near = lerp2(edge2 - dir * 6, panelNear - dir * TUNE2.neckPull * b, smooth(0, NEAR_EDGE, t2)) + jolt;
      const far = lerp2(edge2 - dir, panelFar, y) + jolt * 0.5;
      const hx = lerp2(a.width * 0.3, c.width / 2, y) * (1 - 0.012 * rc);
      const hy = Math.max(Math.abs(far - near) / 2, 0.5);
      out2 = smooth(0, 48, dir * (far - edge2));
      const small = 1 - smooth(2, 2.4, a.width / a.height);
      const k = Math.max(lerp2(TUNE2.neckSoftness, TUNE2.smallNeckSoftness, small) * b * smooth(0, 90, dir * (far - edge2)), 0.05);
      joined = k > 2 * Math.max(dir * (near - (body.cy + dir * body.hy)), 0);
      blob = {
        x: lerp2(body.cx, c.left + c.width / 2, t2) - body.cx,
        y: (near + far) / 2 - body.cy,
        hx,
        hy,
        // Still attached, the panel is rounder: surface tension lets go as the neck does.
        r: Math.min(lerp2(panelRadius, panelRadius * 1.8, b), hx, hy),
        k,
        // The bridge spans the whole trigger at first and gathers into a neck at its middle. On a
        // small control a neck that narrow would stand out as a ridge: there it is no thinner
        // than the control's height allows, and the softness fades towards its far edge.
        neck: { x: 0, w: Math.max(a.width * lerp2(0.2, 0.6, clamp(b)), small * a.height * lerp2(TUNE2.smallNeck, TUNE2.smallNeckWide, clamp(b))) },
        fade: { amount: clamp(TUNE2.smallEdgeFade) * small, reach: TUNE2.smallEdgeReach },
        // One surface from start to finish: the card's glass, melted into the control's at the neck.
        material: surfaceGlass()
      };
    }
    let morph;
    if (c && morphs && content) {
      const tall = Math.abs(c.height - a.height) >= Math.abs(c.width - a.width);
      const lead = open.x;
      const follow = cross.x;
      const lean = clamp(1 - MORPH.pinch * (lead - follow), 0.5, 1.3);
      const hx = Math.max(lerp2(lerp2(Math.min(body.hx, body.hy), body.hx, clamp(MORPH.seed)), c.width / 2, tall ? follow : lead) * (tall ? lean : 1), 1);
      const hy = Math.max(lerp2(body.hy, c.height / 2, tall ? lead : follow) * (tall ? 1 : lean), 1);
      const cx = lerp2(body.cx, c.left + c.width / 2, tall ? follow : lead);
      const cy = lerp2(body.cy, c.top + c.height / 2, tall ? lead : follow) - way * MORPH.drop * (clamp(lead) - Math.min(drop.x, clamp(lead)));
      const r2 = Math.min(lerp2(Math.min(hx, hy), panelRadius, smooth(Math.min(MORPH.cornersFrom, 0.99), 1, clamp(calm.x))), hx, hy);
      const list = listOf();
      out2 = smooth(0, 48, 2 * Math.max(hx - body.hx, hy - body.hy));
      blob = { x: cx - body.cx, y: cy - body.cy, hx, hy, r: r2, k: MORPH.gooey > 0.5 ? Math.max(MORPH.softness, 0.05) : 0.05, material: surfaceGlass() };
      const fx = hx / (c.width / 2);
      const fy = hy / (c.height / 2);
      const even = Math.sqrt(fx * fy);
      morph = {
        cx,
        cy,
        hx,
        hy,
        r: r2,
        // The content is as large as the glass is far along (MORPH.zoom of that: 0 keeps it full size),
        // side by side: it takes the swing of each, as far as its text can stretch without showing it.
        zoomX: lerp2(1, clamp(even * clamp(fx / even, 1 / MAX_STRETCH, MAX_STRETCH), 0.1, 1.5), clamp(MORPH.zoom)),
        zoomY: lerp2(1, clamp(even * clamp(fy / even, 1 / MAX_STRETCH, MAX_STRETCH), 0.1, 1.5), clamp(MORPH.zoom)),
        list: list && { L: c.left + content.clientLeft + list.offsetLeft, T: c.top + content.clientTop + list.offsetTop, W: list.offsetWidth, H: list.offsetHeight }
      };
    }
    let grown;
    if (c && grows && content) {
      const p = open.x;
      const apartY = c.top >= a.bottom - 0.5 || c.bottom <= a.top + 0.5;
      const apartX = c.left >= a.right - 0.5 || c.right <= a.left + 0.5;
      const offX = Math.abs(c.left + c.width / 2 - body.cx) / Math.max(c.width, 1);
      const offY = Math.abs(c.top + c.height / 2 - body.cy) / Math.max(c.height, 1);
      const alongY = apartY === apartX ? offY >= offX : apartY;
      const ease = (leads) => p >= 1 ? p : leads ? 1 - (1 - Math.max(p, 0)) ** MENU.lead : Math.max(p, 0) ** MENU.follow;
      const px = ease(!alongY);
      const py = ease(alongY);
      const hx = Math.max(lerp2(body.hx, c.width / 2, px), 0.5);
      const hy = Math.max(lerp2(body.hy, c.height / 2, py), 0.5);
      const cx = lerp2(body.cx, c.left + c.width / 2, px);
      const cy = lerp2(body.cy, c.top + c.height / 2, py);
      const half = Math.min(hx, hy);
      const far = clamp(p);
      const own = lerp2(Math.min(body.hx, body.hy), Math.min(panelRadius, half), far);
      const round = Math.min(half, Math.max(own, 2 * MENU.round * half));
      const r2 = Math.min(half, lerp2(own, round, 1 - smooth(MENU.roundFrom, Math.max(MENU.roundUntil, MENU.roundFrom + 0.01), far)));
      const list = listOf();
      out2 = smooth(0, 48, 2 * Math.max(hx - body.hx, hy - body.hy));
      blob = { x: cx - body.cx, y: cy - body.cy, hx, hy, r: r2, k: 0.05, material: surfaceGlass() };
      grown = { cx, cy, hx, hy, r: r2, list: list && { L: c.left + content.clientLeft + list.offsetLeft, T: c.top + content.clientTop + list.offsetTop, W: list.offsetWidth, H: list.offsetHeight } };
    }
    const t = clamp(open.x);
    const card = !c ? 0 : grows ? smooth(MENU.frostFrom, Math.max(MENU.frostTo, MENU.frostFrom + 0.01), t) : morphs ? smooth(MORPH.frostFrom, Math.max(MORPH.frostTo, MORPH.frostFrom + 0.01), clamp(calm.x)) : (1 - smooth(0, 0.35, clamp(b))) * smooth(0.35, 0.8, t);
    const sway = { y: body.cy - (a.top + a.height / 2), sx: 1 + (3.2 * rc - 1.5 * hold) / (a.width / 2), sy: 1 + (hold - 2 * rc) / (a.height / 2) };
    const ride = c ? 0.75 * dir * TUNE2.panelJolt * rc * smooth(0, 0.35, clamp(open.x)) : 0;
    const tune = glowTune();
    const wide = glowWide && blob && tune.cover > 0 ? smooth(0, 1, t) : 0;
    const spreading = clamp(glowSpread.x);
    const carried = morphs && glowList && MORPH.closeSoft > 0.5 && !isOpen();
    const home = carried ? 1 - smooth(0, 1, t) : 0;
    const reach = a.height * sc * (glowList ? tune.selectReach + tune.selectSpread * spreading : tune.reach + tune.spread * spreading);
    const lit = glow.x > 4e-3 ? {
      x: lerp2(lerp2(glowAt.x, 0, home), blob?.x ?? 0, wide),
      y: lerp2(lerp2(glowAt.y - sway.y, 0, home), blob?.y ?? 0, wide),
      r: lerp2(lerp2(reach, Math.min(reach, a.height * sc * MORPH.closeGlowReach), home), Math.max(reach, 2 * tune.cover * Math.hypot(blob?.hx ?? 0, blob?.hy ?? 0)), wide),
      amount: Math.max(0, glow.x) * tune.amount * (glowList && !carried ? smooth(Math.min(tune.selectLeave, 0.99), 1, t) : 1),
      blob: glowWide || glowList ? 1 : 0,
      spill: tune.halo
    } : void 0;
    const edge = { hostLeft: host.clientLeft, hostTop: host.clientTop, left: content?.clientLeft ?? 0, top: content?.clientTop ?? 0 };
    const onPanel = !!morph && panelDrawn && (t >= 4e-3 || isOpen());
    const dpr = window.devicePixelRatio || 1;
    const snap = (v) => Math.round(v * dpr) / dpr;
    const seam = { left: snap(a.left), top: snap(a.top), right: snap(a.right), bottom: snap(a.bottom) };
    const whole = !!grown && card >= 0.999 && t >= MENU.labelTo;
    return { a, c, sc, stretch, seam, body, blob, t, card, out: out2, sway, ride, lit, edge, morph, grow: grown, onPanel, parted: grows ? whole : morphs ? !!blob && card >= 0.999 : card > 0 && !joined };
  };
  let measured = null;
  let fresh = false;
  const shape = () => {
    if (!fresh) {
      fresh = true;
      measured = measure2();
      queueMicrotask(() => fresh = false);
    }
    return measured;
  };
  const carry = (s) => {
    const set = (el, name, value, rest) => {
      if (!el) return;
      if (value === rest) el.style.removeProperty(name);
      else if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value);
    };
    const list = listOf();
    set(host, "--glass-sway-y", `${s.sway.y.toFixed(2)}px`, "0.00px");
    set(host, "--glass-sway-sx", s.sway.sx.toFixed(4), "1.0000");
    set(host, "--glass-sway-sy", s.sway.sy.toFixed(4), "1.0000");
    if (grows) {
      const away = s.grow ? smooth(MENU.labelFrom, Math.max(MENU.labelTo, MENU.labelFrom + 0.01), s.t) : 0;
      if (host && away > 0 !== "glassMorphing" in host.dataset) {
        if (away > 0) host.dataset.glassMorphing = "";
        else delete host.dataset.glassMorphing;
      }
      set(host, "--glass-label", (1 - away).toFixed(3), "1.000");
      set(host, "--glass-label-blur", `${(MENU.labelBlur * away).toFixed(2)}px`, "0.00px");
      const g = s.grow;
      const l2 = g?.list;
      const inset2 = g && l2 ? [g.cy - g.hy - l2.T, l2.L + l2.W - (g.cx + g.hx), l2.T + l2.H - (g.cy + g.hy), g.cx - g.hx - l2.L] : null;
      const cut = !!g && !!inset2 && out > 0 && inset2.some((v) => v > 0.5);
      set(list, "--glass-clip", cut ? `inset(${inset2.map((v) => `${v.toFixed(1)}px`).join(" ")} round ${g.r.toFixed(1)}px)` : "", "");
      const soft2 = out > 0 && out < 1 ? MENU.contentBlur * (1 - out) : 0;
      set(list, "--glass-soft", softBlur(soft2, 1), "");
      return;
    }
    if (!morphs) return set(list, "--glass-ride-y", `${s.ride.toFixed(2)}px`, "0.00px");
    const gone = smooth(0, MORPH.labelOut, s.t);
    if (host && gone > 0 !== "glassMorphing" in host.dataset) {
      if (gone > 0) host.dataset.glassMorphing = "";
      else delete host.dataset.glassMorphing;
    }
    set(host, "--glass-label", (1 - gone).toFixed(3), "1.000");
    set(host, "--glass-label-blur", `${(MORPH.labelBlur * gone).toFixed(2)}px`, "0.00px");
    const m = s.morph;
    const l = m?.list;
    const litAt = (x2, y2) => {
      if (!s.lit) return "";
      const d = Math.hypot(x2 - s.lit.x, y2 - s.lit.y) / Math.max(s.lit.r, 1);
      const a = s.lit.amount * Math.exp(-d * d);
      if (a < 0.02) return "";
      return `brightness(${(1 + a * CONTENT_GLOW.lift).toFixed(3)}) drop-shadow(0 0 ${(CONTENT_GLOW.bloom * Math.min(a, 1)).toFixed(1)}px rgb(255 255 255 / ${(CONTENT_GLOW.alpha * Math.min(a / 2, 1)).toFixed(3)}))`;
    };
    set(host, "--glass-lit", litAt(0, 0), "");
    set(list, "--glass-list-lit", m && s.lit?.blob ? litAt(m.cx - s.body.cx, m.cy - s.body.cy) : "", "");
    if (!m || !l || !s.c || Math.abs(open.x - 1) < 1e-3 && Math.abs(cross.x - 1) < 1e-3 && calm.x > 0.999 && drop.x > 0.9995) {
      for (const name of RIDE) set(list, name, "", "");
      return;
    }
    const fit = fitIn(m, (l.L + l.W / 2 - (s.c.left + s.c.width / 2)) * m.zoomX, (l.T + l.H / 2 - (s.c.top + s.c.height / 2)) * m.zoomY, l.W / 2 * m.zoomX, l.H / 2 * m.zoomY);
    const kx = m.zoomX * fit;
    const ky = m.zoomY * fit;
    const lx = l.L + l.W / 2;
    const ly = l.T + l.H / 2;
    const x = m.cx + (lx - (s.c.left + s.c.width / 2)) * kx;
    const y = m.cy + (ly - (s.c.top + s.c.height / 2)) * ky;
    const inset = [l.H / 2 + (m.cy - m.hy - y) / ky, l.W / 2 - (m.cx + m.hx - x) / kx, l.H / 2 - (m.cy + m.hy - y) / ky, l.W / 2 + (m.cx - m.hx - x) / kx];
    const soft = MORPH.contentBlur * (1 - smooth(0, 1, clamp(calm.x)));
    set(list, "--glass-ride-x", `${(x - lx).toFixed(2)}px`, "");
    set(list, "--glass-ride-y", `${(y - ly).toFixed(2)}px`, "");
    set(list, "--glass-zoom", `${kx.toFixed(4)} ${ky.toFixed(4)}`, "");
    set(list, "--glass-clip", `inset(${inset.map((v) => `${v.toFixed(1)}px`).join(" ")} round ${(m.r / kx).toFixed(1)}px / ${(m.r / ky).toFixed(1)}px)`, "");
    set(list, "--glass-soft", softBlur(soft, 2), "");
  };
  const lensFor = (box, s, page, repaint, card = 0) => {
    const unit = s.a.height * s.sc / DESIGN_HEIGHT2;
    return {
      width: box.W,
      height: box.H,
      unit,
      cx: s.body.cx - box.L,
      cy: s.body.cy - box.T,
      hx: s.body.hx,
      hy: s.body.hy,
      radius: 999,
      bodyX: 0,
      blob: s.blob,
      bevel: DESIGN_HEIGHT2 * 0.42,
      // The engine scales the shadow with `strength`, so both leave together as the card arrives.
      shadow: 0.12 * lerp2(0.55, 1, s.t),
      shadowSoftness: 34 * lerp2(0.6, 1, s.t),
      shadowOffset: 22 * lerp2(0.5, 1, s.t),
      strength: 1 - card,
      // (Only the surface is frosted, so its rim's frost can be set for the whole lens.)
      tune: { bendCurve: lerp2(1.6, CARD.bendCurve, card), bendDepth: lerp2(1, CARD.bendDepth, card), saturation: lerp2(1, CARD.saturation, card), frostEdge: CARD.frostEdge, fresnel: 1 - card },
      color: card > 0 ? mixRgb(tint, cardTint, card) : tint,
      border: card > 0 ? lightTone ? [0, 0, 0] : [1, 1, 1] : void 0,
      borderAlpha: card > 0 ? card * (lightTone ? LINE.alpha : LINE.darkAlpha) : void 0,
      borderWidth: card > 0 ? LINE.width : void 0,
      surface,
      edgeClear: 0.2,
      cursorLight: card < 0.5,
      // The light may spill past the surface's edge, never past the control's.
      glow: s.lit && (s.blob && !s.parted && s.lit.blob ? { ...s.lit, halo: { around: "blob", amount: s.out * s.lit.spill } } : s.lit),
      refraction: {
        paint: (back) => {
          const fill = rgbCss(surface);
          const recoloured = fill !== page.fill;
          page.fill = fill;
          back.fillStyle = fill;
          back.fillRect(0, 0, box.W, box.H);
          const target = back.canvas;
          const key = `${target.width}:${target.height}:${box.L}:${box.T}:${Math.round(scrollX)}:${Math.round(scrollY)}`;
          const now2 = performance.now();
          if (!page.ctx) page.ctx = page.canvas.getContext("2d");
          const region = { left: box.L, top: box.T, right: box.L + box.W, bottom: box.T + box.H };
          const rides = page.rigid && page.size === `${target.width}:${target.height}` && Math.abs(box.L - page.left + scrollX - page.sx) < 0.05 && Math.abs(box.T - page.top + scrollY - page.sy) < 0.05 && !page.pinned.some((el) => {
            const b = el.getBoundingClientRect();
            return b.width > 0 && b.height > 0 && b.right > region.left && b.left < region.right && b.bottom > region.top && b.top < region.bottom;
          });
          const aged = now2 - page.at > 120;
          const carried = rides && page.scrolled;
          page.scrolled = false;
          const again = !!page.ctx && (page.stale || key !== page.key && !rides || !moving && aged && !carried);
          clearTimeout(page.timer);
          page.timer = 0;
          if (carried && aged && !again && !moving) {
            whenSettled(
              (timer) => page.timer = timer,
              () => {
                page.stale = true;
                if (triggerView) triggerView.repaint = true;
                if (panelView) panelView.repaint = true;
                engine2?.wake();
              }
            );
          }
          if (page.ctx && again) {
            page.stale = false;
            page.key = key;
            page.at = now2;
            page.size = `${target.width}:${target.height}`;
            page.left = box.L;
            page.top = box.T;
            page.sx = scrollX;
            page.sy = scrollY;
            if (page.canvas.width !== target.width || page.canvas.height !== target.height) {
              page.canvas.width = target.width;
              page.canvas.height = target.height;
            }
            page.ctx.setTransform(1, 0, 0, 1, 0, 0);
            page.ctx.clearRect(0, 0, target.width, target.height);
            page.ctx.setTransform(back.getTransform());
            const found = { pinned: [], touched: false, loose: false };
            drawDom(page.ctx, document.body, {
              origin: { left: box.L, top: box.T },
              region,
              skip: (el) => el === host || el === content || el.hasAttribute("data-glass-skip"),
              onStale: () => {
                page.stale = true;
                repaint();
              },
              found
            });
            page.pinned = found.pinned;
            page.rigid = !found.loose && !found.touched;
          }
          back.save();
          back.setTransform(1, 0, 0, 1, 0, 0);
          back.drawImage(page.canvas, 0, 0);
          back.restore();
          return again || recoloured;
        },
        refract: 44,
        magnify: 0,
        dispersion: lerp2(0.12, 0, card),
        blurCenter: 0.35,
        blurEdge: 2.2,
        frost: lerp2(cover, cardCover, card),
        blur: CARD.blur * card,
        blurMix: CARD.frostMix
      },
      screenX: s.body.cx,
      screenY: s.body.cy
    };
  };
  const mirrorOf = (box, height) => ({
    height,
    paint: (around, reach) => {
      drawAround(around, document.body, { left: box.L, top: box.T, width: box.W, height: box.H }, reach, {
        skip: (el) => el === host || el === content || el.hasAttribute("data-glass-skip"),
        onStale: dirty
      });
    }
  });
  const single = (s, box) => s.grow && s.blob ? {
    cx: s.grow.cx - box.L,
    cy: s.grow.cy - box.T,
    hx: s.grow.hx,
    hy: s.grow.hy,
    radius: s.grow.r,
    blob: void 0,
    // (Kept inside the glass: a growing surface has no halo.)
    glow: s.lit && { ...s.lit, x: s.lit.x - s.blob.x, y: s.lit.y - s.blob.y, halo: void 0 },
    // Where this lens is on screen: the engine's light of a press (LIGHT) is measured from here.
    screenX: s.grow.cx,
    screenY: s.grow.cy
  } : null;
  const readColours = () => {
    if (!host || !engine2) return;
    const s = engine2.resolveColor(surfaceColorOf(host.parentElement));
    surface = [s[0], s[1], s[2]];
    let light2 = 0.2126 * s[0] + 0.7152 * s[1] + 0.0722 * s[2] > 0.5;
    tint = light2 ? [1, 1, 1] : [0, 0, 0];
    cover = TINT;
    cardCover = light2 ? CARD.tint : CARD.darkTint;
    cardTint = light2 ? [1, 1, 1] : CARD.dark;
    if ("glassFill" in host.dataset) {
      const had = "glassReady" in host.dataset;
      if (had) delete host.dataset.glassReady;
      const fill = engine2.resolveColor(getComputedStyle(host).backgroundColor);
      if (had) host.dataset.glassReady = "";
      if (fill[3] > 0.02) {
        tint = [fill[0], fill[1], fill[2]];
        cover = 1;
        cardCover = FILLED;
        cardTint = tint;
        light2 = 0.2126 * tint[0] + 0.7152 * tint[1] + 0.0722 * tint[2] > 0.5;
      }
    }
    lightTone = light2;
    const tone = light2 ? "light" : "dark";
    if (host.dataset.glassTone !== tone) host.dataset.glassTone = tone;
    if (content) {
      if (content.dataset.glassTone !== tone) content.dataset.glassTone = tone;
      panelRadius = parseFloat(getComputedStyle(content).borderTopLeftRadius) || 24;
      const width = `${host.offsetWidth}px`;
      if (matchWidth && content.style.width !== width) content.style.width = width;
    }
  };
  const setTrigger = (canvas) => {
    const el = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    engine2 = getGlassEngine();
    if (!canvas || !el || !ctx || !engine2) return () => {
    };
    const e = engine2;
    host = el;
    el.dataset.glassAnchor = "";
    if (tempo) el.dataset.glassTempo = tempo;
    const page = newPage();
    const pages = [page];
    const advance = (dt, still2) => {
      const goal = isOpen() ? 1 : 0;
      const live = !!panelRect();
      if (still2) {
        open.x = cross.x = calm.x = drop.x = goal;
        open.v = cross.v = calm.v = drop.v = bridge.x = bridge.v = recoil.x = recoil.v = 0;
        rebounding = false;
        stepItems(goal, dt, true);
        rec = [];
        rewind = null;
        if (!goal) release();
        return moving = false;
      }
      if (goal && open.x === 0 && !pushed) {
        if (!pressed && !glowHold && glow.x < 0.08) light(void 0, void 0, 1, false, true);
        for (const p of [...pages, panelPage]) if (p) p.stale = true;
        rec = [];
        recT = 0;
      }
      if (grows) {
        pushed = !!goal;
        if (goal && !live) return moving = true;
        const spring = goal ? { omega: 2 * Math.PI / Math.max(quick() ? QUICK.menu.open : MENU.open, 0.05), zeta: 1 - clamp(MENU.openBounce, 0, 0.95) } : { omega: 2 * Math.PI / Math.max(quick() ? QUICK.menu.close : MENU.close, 0.05), zeta: 1 - clamp(MENU.closeBounce, 0, 0.95) };
        moving = stepSpring2(open, goal, spring, dt);
        stepItems(goal, dt, false);
        if (!goal && open.x <= 0.012 && Math.abs(open.v) <= 0.15) {
          open.x = open.v = 0;
          if (!landed) {
            landed = true;
            stepItems(0, dt, true);
            release();
            dirty();
          }
          moving = false;
        } else landed = false;
        return moving;
      }
      if (quick()) {
        const pace = morphs ? QUICK.morph : QUICK.stretch;
        dt *= goal ? pace.open : pace.close;
      }
      if (goal) lingered = 0, rebounding = false;
      else if (morphs && rewind === null && open.x > 4e-3 && lingered < MORPH.closeDelay) {
        lingered += dt;
        return moving = true;
      }
      const soft = morphs && MORPH.closeSoft > 0.5;
      if (!goal && rewind === null && rec.length > 1 && open.x > 4e-3 && !soft) {
        const shown = (content?.querySelectorAll(ITEMS).length ?? 0) * TUNE2.itemsGap + TUNE2.itemsFade;
        let i = rec.length - 1;
        const rested = (f) => morphs ? Math.abs(f.open - 1) < 0.012 && Math.abs(f.cross - 1) < 0.012 && f.calm > 0.95 && Math.abs(f.rc) < 0.01 && f.drop > 0.995 : f.open >= 0.995 && f.bridge <= 0.02 && f.reveal >= shown;
        while (i > 0 && rested(rec[i])) i--;
        rewind = rec[Math.min(i + 1, rec.length - 1)].t;
      }
      if (goal && rewind !== null) {
        const at = rewind;
        rec = rec.filter((f) => f.t <= at);
        recT = at;
        rewind = null;
        open.v = cross.v = calm.v = bridge.v = recoil.v = 0;
        pushed = open.x > 0.02;
      }
      if (rewind !== null) {
        rewind -= dt * (morphs ? MORPH.closePace : TUNE2.closeSpeed / Math.max(TUNE2.openSpeed, 0.1));
        if (rewind <= 0) {
          rewind = null;
          rec = [];
          open.x = open.v = cross.x = cross.v = calm.x = calm.v = drop.x = drop.v = bridge.x = bridge.v = recoil.x = recoil.v = 0;
          pushed = snapped = wasJoined = false;
          stepItems(0, dt, true);
          rebound();
          release();
          dirty();
          return moving = rebounding;
        }
        let j = rec.length - 2;
        while (j > 0 && rec[j].t > rewind) j--;
        const f0 = rec[j];
        const f1 = rec[j + 1];
        const u = clamp((rewind - f0.t) / Math.max(f1.t - f0.t, 1e-4));
        open.x = lerp2(f0.open, f1.open, u);
        bridge.x = lerp2(f0.bridge, f1.bridge, u);
        recoil.x = lerp2(f0.rc, f1.rc, u);
        cross.x = lerp2(f0.cross, f1.cross, u);
        calm.x = lerp2(f0.calm, f1.calm, u);
        drop.x = lerp2(f0.drop, f1.drop, u);
        drop.v = 0;
        open.v = cross.v = calm.v = bridge.v = recoil.v = 0;
        snapped = f0.snapped;
        wasJoined = joined;
        stepItems(0, dt, false, lerp2(f0.reveal, f1.reveal, u));
        return moving = true;
      }
      if (morphs) {
        const back = { omega: soft ? MORPH.closeSpeed : MORPH.openSpeed * 1.5, zeta: 1 };
        const heavy = Math.max(MORPH.weight, 0.1);
        if (goal && !pushed) {
          pushed = true;
          if (open.x > 0.02) waited = Math.max(MORPH.openDelay, MORPH.dropDelay);
          else {
            waited = 0;
            recoil.v += MORPH.kick / heavy;
          }
        }
        if (!goal) pushed = false;
        const held = goal === 1 && waited < MORPH.openDelay;
        if (goal) waited += dt;
        const m12 = held || stepSpring2(open, goal, goal ? { omega: MORPH.openSpeed, zeta: MORPH.openDamping } : back, dt);
        const m22 = held || stepSpring2(cross, goal, goal ? { omega: MORPH.crossSpeed, zeta: MORPH.crossDamping } : back, dt);
        const m32 = held || stepSpring2(calm, goal, goal ? { omega: MORPH.calmSpeed, zeta: 1 } : back, dt);
        const falls = goal === 1 && waited >= MORPH.dropDelay;
        const m5 = goal === 1 && !falls || stepSpring2(drop, falls ? 1 : goal, goal ? { omega: MORPH.dropSpeed, zeta: Math.min(MORPH.dropDamping, 1) } : back, dt);
        let m42 = stepSpring2(recoil, 0, goal || rebounding ? { omega: MORPH.swingSpeed / Math.sqrt(heavy), zeta: Math.min(MORPH.swingDamping, 0.999) } : back, dt);
        if (m42 && Math.abs(recoil.x) < 6e-3 && Math.abs(recoil.v) < 0.02) {
          recoil.x = recoil.v = 0;
          m42 = false;
        }
        stepItems(goal, dt, false);
        if (!goal && Math.max(open.x, cross.x, calm.x) < 4e-3) {
          if (open.x || cross.x || calm.x) {
            rebound();
            m42 = rebounding;
          }
          open.x = open.v = cross.x = cross.v = calm.x = calm.v = drop.x = drop.v = 0;
          if (!m42) {
            recoil.x = recoil.v = 0;
            rebounding = false;
          }
          if (rebounding || !landed) {
            release();
            dirty();
          }
          landed = !rebounding;
          return moving = rebounding;
        }
        landed = false;
        moving = m12 || m22 || m32 || m42 || m5;
        if (goal && moving && rec.length < 1500) {
          recT += dt;
          rec.push({ t: recT, open: open.x, bridge: 0, rc: recoil.x, reveal, snapped: false, cross: cross.x, calm: calm.x, drop: drop.x });
        }
        return moving;
      }
      const weight = Math.max(TUNE2.weight, 0.1);
      const kick = TUNE2.kick / weight;
      const m1 = stepSpring2(open, goal, goal ? { omega: TUNE2.openSpeed, zeta: TUNE2.openDamping } : { omega: TUNE2.closeSpeed, zeta: 0.7 }, dt);
      const attached4 = live && (goal ? open.x < TUNE2.detachAt : true);
      const m2 = stepSpring2(bridge, attached4 ? 1 : 0, attached4 || !goal ? ATTACH : snapped ? LET_GO : { omega: TUNE2.snapSpeed, zeta: 1 }, dt);
      if (goal && !pushed && open.x > 0.02) {
        pushed = true;
        recoil.v += kick * 0.5;
      }
      if (!goal) pushed = snapped = false;
      if (wasJoined && !joined && goal && !snapped) {
        snapped = true;
        recoil.v += kick;
      }
      if (!wasJoined && joined && !goal) recoil.v += kick * 0.5;
      wasJoined = joined;
      let m3 = stepSpring2(recoil, 0, { omega: TUNE2.recoilSpeed / Math.sqrt(weight), zeta: Math.min(TUNE2.recoilDamping, 0.999) }, dt);
      if (m3 && Math.abs(recoil.x) < 6e-3 && Math.abs(recoil.v) < 0.02) {
        recoil.x = recoil.v = 0;
        m3 = false;
      }
      const m4 = stepItems(goal, dt, false);
      if (!goal && open.x < 4e-3) release();
      moving = m1 || m2 || m3 || m4;
      if (goal && moving && rec.length < 1500) {
        recT += dt;
        rec.push({ t: recT, open: open.x, bridge: bridge.x, rc: recoil.x, reveal, snapped, cross: 0, calm: 0, drop: 0 });
      }
      return moving;
    };
    const view = {
      canvas,
      ctx,
      dirty: true,
      visible: false,
      // The light around a choice is the engine's on a growing surface; the others bring their own (see `light`).
      choices: grows,
      // Shut, the control is a button, pulled after the pointer that holds it (see stepSwell).
      pull: true,
      grow: 1,
      // The one place the springs advance; the popup's view reports the same answer.
      step: (dt, still2) => {
        const now2 = isOpen();
        const snap = still2 || now2 !== wasOpen && byKey;
        wasOpen = now2;
        const morphing = advance(dt, snap);
        return stepSwell(dt, snap) || morphing;
      },
      lens: (refresh) => {
        if (refresh) readColours();
        const s = shape();
        if (!s) return null;
        carry(s);
        if (s.onPanel || s.grow && s.parted && panelDrawn) return null;
        const { a } = s;
        const thrownUp = morphs ? Math.ceil(Math.abs(MORPH.throw) * MORPH.kick / (Math.sqrt(Math.max(MORPH.weight, 0.1)) * Math.max(MORPH.swingSpeed, 1))) : 0;
        const longX = Math.ceil(Math.max(0, s.stretch.x - 1) * a.width * 0.5);
        const longY = Math.ceil(Math.max(0, s.stretch.y - 1) * a.height * 0.5);
        const box = {
          L: Math.floor(a.left - TRIGGER_PAD - longX),
          T: Math.floor(a.top - TRIGGER_PAD - thrownUp - longY),
          W: Math.ceil(a.width + 2 * (TRIGGER_PAD + longX)) + 1,
          H: Math.ceil(a.height * 1.8 + 2 * (TRIGGER_PAD + longY) + thrownUp) + 1
        };
        const kx = s.sc * s.stretch.x;
        const ky = s.sc * s.stretch.y;
        write2(canvas, "transform-origin", `${a.left + a.width / 2 - box.L}px ${a.top + a.height / 2 - box.T}px`);
        write2(canvas, "scale", kx === 1 && ky === 1 ? "" : kx === ky ? (1 / kx).toFixed(6) : `${(1 / kx).toFixed(6)} ${(1 / ky).toFixed(6)}`);
        const o = SEAM_OVERLAP;
        write2(
          canvas,
          "clip-path",
          s.c && panelDrawn && !s.parted ? `inset(${s.seam.top - box.T - o}px ${box.L + box.W - s.seam.right - o}px ${box.T + box.H - s.seam.bottom - o}px ${s.seam.left - box.L - o}px)` : ""
        );
        return {
          ...lensFor(box, s, page, dirty, s.grow ? s.card : 0),
          // What the control's rim mirrors while it is clear glass: the page around it. (Painted in its own fill it mirrors nothing, and neither does the surface: it is unlit.)
          reflection: mirrorOf(box, a.height),
          blob: s.parted ? void 0 : s.blob,
          ...single(s, box),
          left: box.L - a.left - s.edge.hostLeft,
          top: box.T - a.top - s.edge.hostTop
        };
      },
      drawn: () => {
        if (ready) return;
        ready = true;
        el.dataset.glassReady = "";
      },
      lost: () => {
        ready = false;
        delete el.dataset.glassReady;
        view.grow = 1;
        delete el.dataset.glassMorphing;
        if (content) content.dataset.glassOff = "";
        release();
      }
    };
    triggerView = view;
    const off = () => el.matches(":disabled, [aria-disabled='true']");
    const onDown = (ev) => {
      if (off() || ev.button > 0 || HANDED_ON.has(ev)) return;
      pressed = true;
      light(ev.clientX, ev.clientY);
      dirty();
    };
    const onUp = () => {
      pressed = false;
      dirty();
    };
    let waiting2 = null;
    const onGate = (ev) => {
      if (HANDED_ON.has(ev) || ev.button !== 0 || ev.pointerType === "touch" || !(ev.target instanceof Element)) return;
      const control = ev.target.closest("[aria-haspopup]");
      if (!control || !el.contains(control) || control.matches(":disabled, [data-disabled], [aria-disabled='true']")) return;
      if (control.getAttribute("aria-expanded") === "true" || isOpen()) return;
      ev.stopPropagation();
      waiting2 = { id: ev.pointerId, control };
      onDown(ev);
    };
    const onRelease = (ev) => {
      const held = waiting2;
      if (!held || ev.pointerId !== held.id) return;
      waiting2 = null;
      pressed = false;
      dirty();
      if (ev.type !== "pointerup" || !(ev.target instanceof Node) || !held.control.contains(ev.target)) return;
      const press = new PointerEvent("pointerdown", {
        bubbles: true,
        cancelable: true,
        composed: true,
        view: window,
        pointerId: ev.pointerId,
        pointerType: ev.pointerType,
        isPrimary: ev.isPrimary,
        button: 0,
        buttons: 1,
        // (As a mouse reports a press: one with no pressure reads as an assistive tool's.)
        pressure: 0.5,
        width: ev.width,
        height: ev.height,
        clientX: ev.clientX,
        clientY: ev.clientY,
        screenX: ev.screenX,
        screenY: ev.screenY,
        ctrlKey: ev.ctrlKey,
        shiftKey: ev.shiftKey,
        altKey: ev.altKey,
        metaKey: ev.metaKey
      });
      HANDED_ON.add(press);
      held.control.dispatchEvent(press);
      dirty();
    };
    const onEnter = (ev) => {
      if (ev.pointerType !== "mouse" || off()) return;
      hovered = true;
      dirty();
    };
    const onLeave = () => {
      pressed = hovered = false;
      dirty();
    };
    const onKey = () => {
      byKey = true;
    };
    const onPointer = () => {
      byKey = false;
    };
    addEventListener("keydown", onKey, { capture: true });
    addEventListener("pointerdown", onPointer, { capture: true });
    el.addEventListener("pointerdown", onGate, { capture: true });
    addEventListener("pointerup", onRelease, { capture: true });
    addEventListener("pointercancel", onRelease, { capture: true });
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    el.addEventListener("pointerenter", onEnter);
    el.addEventListener("pointerleave", onLeave);
    const io = new IntersectionObserver(([entry]) => {
      view.visible = entry.isIntersecting;
      dirty();
    });
    io.observe(el);
    const ro2 = new ResizeObserver(dirty);
    ro2.observe(el);
    const onScroll = (ev) => {
      if (!(ev.target instanceof Element)) {
        for (const p of [...pages, panelPage]) if (p) p.scrolled = true;
      }
      if (triggerView) triggerView.repaint = true;
      if (panelView) panelView.repaint = true;
      e.wake();
    };
    addEventListener("scroll", onScroll, { passive: true, capture: true });
    e.add(view);
    return () => {
      removeEventListener("keydown", onKey, { capture: true });
      removeEventListener("pointerdown", onPointer, { capture: true });
      el.removeEventListener("pointerdown", onGate, { capture: true });
      removeEventListener("pointerup", onRelease, { capture: true });
      removeEventListener("pointercancel", onRelease, { capture: true });
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      el.removeEventListener("pointerenter", onEnter);
      el.removeEventListener("pointerleave", onLeave);
      for (const name of ["--glass-sway-y", "--glass-sway-sx", "--glass-sway-sy", "--glass-label", "--glass-label-blur", "--glass-lit"]) el.style.removeProperty(name);
      delete el.dataset.glassAnchor;
      delete el.dataset.glassMorphing;
      setLabel("");
      pressed = hovered = false;
      e.remove(view);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      io.disconnect();
      ro2.disconnect();
      removeEventListener("scroll", onScroll, { capture: true });
      for (const p of pages) clearTimeout(p.timer);
      delete el.dataset.glassReady;
      delete el.dataset.glassTone;
      triggerView = null;
      host = null;
    };
  };
  let panelPage = null;
  const setPanel = (canvas, hold, cardShadow) => {
    const el = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !el || !ctx) return () => {
    };
    const e = getGlassEngine();
    if (!e) {
      el.dataset.glassOff = "";
      return () => {
      };
    }
    engine2 = e;
    content = el;
    holdEl = hold;
    const page = panelPage = newPage();
    const view = {
      canvas,
      ctx,
      dirty: true,
      // An open surface is drawn from its first frame: the observer below answers a frame late,
      // and a morphing surface is the only canvas its control has by then.
      visible: el.hasAttribute("data-open"),
      // The light around a choice is the engine's on a growing surface; the others bring their own (see `light`).
      choices: grows,
      step: () => moving,
      lens: (refresh) => {
        if (refresh) readColours();
        const s = shape();
        if (!s?.c || s.t < 4e-3 && !isOpen()) {
          panelDrawn = false;
          return null;
        }
        const { a, c } = s;
        const L = Math.floor(Math.min(a.left, c.left) - PAD);
        const carried = morphs ? way * MORPH.drop : 0;
        const T = Math.floor(Math.min(a.top, c.top) - PAD - Math.max(carried, 0));
        const box = { L, T, W: Math.ceil(Math.max(a.right, c.right) + PAD - L), H: Math.ceil(Math.max(a.bottom, c.bottom) + PAD_BOTTOM + Math.max(-carried, 0) - T) };
        const x0 = s.seam.left - L;
        const y0 = s.seam.top - T;
        write2(canvas, "clip-path", s.parted || s.morph ? "" : `path(evenodd,"M0 0H${box.W}V${box.H}H0Z M${x0} ${y0}H${s.seam.right - L}V${s.seam.bottom - T}H${x0}Z")`);
        if (cardShadow && s.blob) {
          const bx = s.body.cx + s.blob.x;
          const by = s.body.cy + s.blob.y;
          write2(
            cardShadow,
            "inset",
            `${(by - s.blob.hy - c.top - s.edge.top).toFixed(1)}px ${(c.right - bx - s.blob.hx - s.edge.left).toFixed(1)}px ${(c.bottom - by - s.blob.hy - s.edge.top).toFixed(1)}px ${(bx - s.blob.hx - c.left - s.edge.left).toFixed(1)}px`
          );
          write2(cardShadow, "border-radius", `${s.blob.r.toFixed(1)}px`);
          write2(cardShadow, "opacity", s.out.toFixed(3));
        }
        const alone = s.parted && s.blob && !s.grow ? {
          cx: s.body.cx + s.blob.x - box.L,
          cy: s.body.cy + s.blob.y - box.T,
          hx: s.blob.hx,
          hy: s.blob.hy,
          radius: s.blob.r,
          blob: void 0,
          // The same light, seen from the surface's own centre.
          // (A light kept to the control never reaches it.)
          glow: s.lit && s.lit.blob ? { ...s.lit, x: s.lit.x - s.blob.x, y: s.lit.y - s.blob.y, halo: { around: "body", amount: s.out * s.lit.spill } } : void 0,
          // Where this lens is on screen: the engine's light of a press (LIGHT) is measured from here.
          screenX: s.body.cx + s.blob.x,
          screenY: s.body.cy + s.blob.y
        } : {};
        const lightOf2 = !s.parted && !s.morph && triggerView ? triggerView : void 0;
        if (s.grow) return { ...lensFor(box, s, page, dirty, s.card), ...single(s, box), reflection: s.parted ? void 0 : mirrorOf(box, a.height), lightOf: lightOf2, left: L - c.left - s.edge.left, top: T - c.top - s.edge.top };
        return { ...lensFor(box, s, page, dirty, s.parted ? 1 : s.morph ? s.card : 0), ...alone, lightOf: lightOf2, left: L - c.left - s.edge.left, top: T - c.top - s.edge.top };
      },
      drawn: () => {
        if (panelDrawn) return;
        panelDrawn = true;
        if (triggerView) triggerView.dirty = true;
      },
      lost: () => {
        el.dataset.glassOff = "";
      }
    };
    panelView = view;
    const chosen = (item) => !!item && !item.matches("[data-disabled], [aria-disabled='true']");
    const onPick = (ev) => {
      if (ev.button > 0 || !(ev.target instanceof Element) || !chosen(ev.target.closest(PICKS))) return;
      light(ev.clientX, ev.clientY, 1, true);
      dirty();
    };
    const onKey = (ev) => {
      if (ev.key !== "Enter" && ev.key !== " ") return;
      const item = document.activeElement?.closest(PICKS) ?? el.querySelector(`${ITEMS}[data-highlighted]`);
      if (!chosen(item) || !el.contains(item)) return;
      const r = item.getBoundingClientRect();
      light(r.left + r.width / 2, r.top + r.height / 2, 1, true);
      dirty();
    };
    el.addEventListener("pointerdown", onPick);
    el.addEventListener("keydown", onKey);
    const own = /--glass-(?:items|out|gap|fade|ride-x|ride-y|zoom|clip|soft)\s*:[^;]*;?\s*/g;
    const mo = new MutationObserver((records) => {
      const now2 = (el.getAttribute("style") ?? "").replace(own, "");
      if (records.every((r) => r.attributeName === "style")) {
        if (records.some((r) => (r.oldValue ?? "").replace(own, "") !== now2)) {
          if (triggerView) triggerView.repaint = true;
          view.repaint = true;
          e.wake();
        }
        return;
      }
      if (isOpen()) view.visible = true;
      dirty();
    });
    mo.observe(el, { attributes: true, attributeOldValue: true, attributeFilter: ["data-open", "data-closed", "data-ending-style", "data-side", "style"] });
    const ro2 = new ResizeObserver(dirty);
    ro2.observe(el);
    const io = new IntersectionObserver(([entry]) => {
      view.visible = entry.isIntersecting;
      dirty();
    });
    io.observe(el);
    e.add(view);
    dirty();
    return () => {
      e.remove(view);
      el.removeEventListener("pointerdown", onPick);
      el.removeEventListener("keydown", onKey);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      mo.disconnect();
      ro2.disconnect();
      io.disconnect();
      delete el.dataset.glassTone;
      panelView = null;
      clearTimeout(page.timer);
      panelPage = null;
      panelDrawn = false;
      content = null;
      holdEl = null;
      dirty();
    };
  };
  const setTempo = (next) => {
    tempo = next;
    if (!host) return;
    if (next) host.dataset.glassTempo = next;
    else delete host.dataset.glassTempo;
  };
  return { setTrigger, setPanel, setTempo };
}

// js/popup.ts
var ROOT = "[data-glass-popup-root]";
var ANCHOR = "canvas[data-glass-popup-anchor]";
var SURFACE = "canvas[data-glass-popup-surface]";
var POPUP_ATTRIBUTES = ["data-glass-popup-root", "data-glass-popup-from", "data-glass-popup-match", "data-glass-popup-tempo"];
var POPUP_CSS2 = `${POPUP_CSS}
:is(${ANCHOR},${SURFACE}){position:absolute;z-index:-1;max-width:none;pointer-events:none;width:0;height:0}`;
var popups = /* @__PURE__ */ new Map();
var owners = /* @__PURE__ */ new Map();
var OPENINGS = ["stretch", "morph", "grow"];
function configOf(root) {
  const named = root.getAttribute("data-glass-popup-root");
  const opening = OPENINGS.includes(named) ? named : "stretch";
  const from = root.getAttribute("data-glass-popup-from") === "bottom" ? "bottom" : "top";
  const match = root.hasAttribute("data-glass-popup-match");
  return { opening, from, match, key: `${opening} ${from} ${match}` };
}
function tempoOf2(root) {
  const tempo = root.getAttribute("data-glass-popup-tempo");
  return tempo === "quick" || tempo === "default" ? tempo : void 0;
}
function popupOf(root) {
  const known = popups.get(root);
  if (known) return known;
  const { opening, from, match, key } = configOf(root);
  const morph = createMorph(match, opening, from);
  morph.setTempo(tempoOf2(root));
  const popup = { root, key, morph };
  popups.set(root, popup);
  return popup;
}
function attach3(popup, canvas, anchor) {
  let undo;
  if (anchor) undo = popup.morph.setTrigger(canvas);
  else {
    const content = canvas.parentElement;
    const hold = content?.querySelector(":scope > [data-glass-hold]") ?? null;
    const shadow = content?.querySelector(":scope > [data-glass-card-shadow]") ?? null;
    undo = popup.morph.setPanel(canvas, hold, shadow);
  }
  const part2 = { canvas, undo };
  if (anchor) popup.anchor = part2;
  else popup.surface = part2;
  owners.set(canvas, popup);
}
function detach3(popup, canvas) {
  const anchor = popup.anchor?.canvas === canvas;
  const part2 = anchor ? popup.anchor : popup.surface?.canvas === canvas ? popup.surface : void 0;
  owners.delete(canvas);
  if (!part2) return;
  part2.undo();
  if (anchor) popup.anchor = void 0;
  else popup.surface = void 0;
  if (!popup.anchor && !popup.surface && popups.get(popup.root) === popup) popups.delete(popup.root);
}
function syncPopupCanvas(canvas) {
  const anchor = canvas.matches(ANCHOR);
  if (!anchor && !canvas.matches(SURFACE)) return;
  const root = canvas.isConnected ? canvas.closest(ROOT) : null;
  const was = owners.get(canvas);
  if (was && was.root === root && (anchor ? was.anchor : was.surface)?.canvas === canvas) return;
  if (was) detach3(was, canvas);
  if (!root) return;
  const popup = popupOf(root);
  const taken = anchor ? popup.anchor : popup.surface;
  if (taken) detach3(popup, taken.canvas);
  attach3(popup, canvas, anchor);
}
function wakePopup(el) {
  if (!(el instanceof HTMLElement)) return;
  const popup = popups.get(el);
  if (!popup) return;
  if (!el.matches(ROOT) || configOf(el).key !== popup.key) {
    const canvases = [popup.anchor?.canvas, popup.surface?.canvas];
    for (const c of canvases) if (c) detach3(popup, c);
    popups.delete(el);
    for (const c of canvases) if (c) syncPopupCanvas(c);
    return;
  }
  popup.morph.setTempo(tempoOf2(el));
}
function popupsIn(node, into) {
  if (!(node instanceof Element)) return;
  if (node instanceof HTMLCanvasElement) {
    if (node.matches(`${ANCHOR},${SURFACE}`)) into.add(node);
    return;
  }
  for (const c of node.querySelectorAll(`${ANCHOR},${SURFACE}`)) into.add(c);
}

// js/reveal.ts
var REVEAL = "[data-glass-reveal]";
var REVEAL_ATTRIBUTES = ["data-glass-reveal", "data-glass-shown"];
var watched = /* @__PURE__ */ new Map();
var part = (root, name) => root.querySelector(`:scope > [data-glass-reveal-${name}]`);
var word = (root, keep) => part(root, keep ? "clip" : "face")?.querySelector(":scope > [data-glass-reveal-word]") ?? null;
function write(root, w) {
  const shown = root.getAttribute("data-glass-shown") === "true";
  const wide = w.wide;
  if (w.keep) {
    const clip = part(root, "clip");
    if (!clip) return;
    const open = `max(var(--glass-open, 0), ${shown ? 1 : 0})`;
    if (wide) {
      clip.style.maxWidth = "";
      clip.style.width = `calc(${wide.word}px * ${open})`;
    } else {
      clip.style.width = "";
      clip.style.maxWidth = `calc(999px * ${open})`;
    }
    clip.style.opacity = open;
    return;
  }
  root.style.width = wide ? `${shown ? wide.word : wide.icon}px` : "";
  const face = part(root, "face");
  const mark = part(root, "mark");
  if (face) {
    face.style.opacity = shown ? "1" : "0";
    face.style.width = wide || shown ? "" : "0px";
  }
  if (mark) mark.style.opacity = shown ? "0" : "1";
}
function measure(root, w) {
  const a = word(root, w.keep);
  const b = w.keep ? null : part(root, "mark");
  if (!a) return;
  const wordWidth = parseFloat(getComputedStyle(a).width);
  const icon = b ? parseFloat(getComputedStyle(b).width) : 0;
  if (wordWidth > 0 && (icon > 0 || !b) && !(w.wide && w.wide.word === wordWidth && w.wide.icon === icon)) {
    w.wide = { word: wordWidth, icon };
    write(root, w);
  }
}
function attach4(root) {
  const keep = root.getAttribute("data-glass-reveal") === "keep";
  const w = { keep, ro: new ResizeObserver(() => measure(root, w)) };
  watched.set(root, w);
  write(root, w);
  measure(root, w);
  const a = word(root, keep);
  const b = keep ? null : part(root, "mark");
  if (a) w.ro.observe(a);
  if (b) w.ro.observe(b);
}
function detach4(root) {
  const w = watched.get(root);
  if (!w) return;
  watched.delete(root);
  w.ro.disconnect();
}
function syncReveal(root) {
  const w = watched.get(root);
  if (!root.isConnected || !root.matches(REVEAL)) return detach4(root);
  if (!w) return attach4(root);
  if (w.keep !== (root.getAttribute("data-glass-reveal") === "keep")) {
    detach4(root);
    return attach4(root);
  }
  write(root, w);
}
function revealsIn(node, into) {
  if (!(node instanceof HTMLElement)) return;
  if (node.matches(REVEAL)) into.add(node);
  for (const r of node.querySelectorAll(REVEAL)) into.add(r);
}

// js/slide-effect.ts
init_engine();
var OPTION_UNITS = 80;
var FLICK2 = { speed: 0.6, from: 0.5, window: 80 };
var OPTICS = OPTION_UNITS * 1.35 / 120;
var SWELL = 0.12;
var STRETCH_W = 0.2;
var STRETCH_H = 0.12;
var TAIL = { omega: 17, zeta: 0.8 };
var NECK_SLOPE = 0.2;
var NECK_PINCH = 0.74;
var BULGE = 0.043;
var BULGE_REACH = 1.35;
var BULGE_SPEED = 0.8;
var MEMBRANE = { omega: 24, zeta: 0.32 };
var RUBBER_TRACK = 0.78;
var OVERFLOW = 16;
var WALL_GIVE = 0.75;
var SQUASH_RATE = 1.15;
var SQUASH = 0.2;
var SQUASH_TALL = 0.6;
var FILL_BULGE = 0.8;
var FILL_SHOWN = 6;
var REST2 = "inset(8px 0 round 999px)";
var HOLD_SECONDS = 0.9;
var HINT_EVERY = 4200;
var SHIMMER = { seconds: 2, spread: 2, reach: 75 };
var SPIN_AT = 0.6;
var SPIN = { omega: 18, zeta: 1 };
var DISSOLVE = { omega: 40, zeta: 1 };
var MORPH2 = { omega: 20, zeta: 1 };
var SWAP = { omega: 30, zeta: 1 };
var SWAP_SCALE = 0.25;
var SWAP_BLUR = 4;
var REFORM = 0.75;
var REOPEN = 0.09;
var POP = 0.12;
var POP_KICK_X = 29;
var POP_KICK_Y = 18.7;
var DRAWN = 0.99;
var DRAW = { omega: 13.4, zeta: 1 };
var HOME = { omega: 22, zeta: 0.75 };
var CHEVRON = [9.5, 5.5, 16, 12, 9.5, 18.5];
var CHECK = [4.5, 12.75, 10.5, 18.75, 19.5, 5.25];
var markPath = (k) => {
  const p = CHEVRON.map((from, i) => +lerp2(from, CHECK[i], k).toFixed(2));
  return `M${p[0]} ${p[1]}L${p[2]} ${p[3]}L${p[4]} ${p[5]}`;
};
function attachSlide(root, canvas, live, controller) {
  const ctx = canvas?.getContext("2d");
  if (!ctx) return;
  const part2 = (name) => root.querySelector(`[data-glass-slide="${name}"]`);
  const track = part2("track");
  const bed = part2("bed");
  const label = part2("label");
  const fill = part2("fill");
  const copy = part2("copy");
  const status = part2("status");
  const thumb = part2("thumb");
  const disc = part2("disc");
  const done = part2("done");
  const mark = part2("mark");
  const glyph = part2("glyph");
  const spinner = part2("spinner");
  const check = part2("check");
  if (!track || !bed || !label || !fill || !copy || !status || !thumb || !disc || !done || !mark || !spinner || !check) return;
  const ink = mark.querySelector('[data-glass-slide="ink"]');
  const checkPath = check.querySelector("path");
  let engine2 = getGlassEngine();
  const reduced2 = window.matchMedia("(prefers-reduced-motion: reduce)");
  let W = 0;
  let h = 0;
  let d = 0;
  let pad = 0;
  let travel = 1;
  let color = [1, 1, 1];
  let fillColor = [0.2, 0.57, 1];
  let surface = [1, 1, 1];
  let input = "none";
  let locked = live.current.state !== "idle";
  let arrived = locked;
  let reopening = false;
  let dragGoal = 0;
  let grab = 0;
  let finger = -1;
  let trail = [];
  let hold = 0;
  let keyValue = 0;
  let nudged = false;
  let lensOn = false;
  let valueNow = "";
  const x = { x: 0, v: 0 };
  const tail = { x: 0, v: 0 };
  let stretchX = 1;
  let stretchY = 1;
  let shown = 0;
  const swell = { x: 0, v: 0 };
  let margin = 8;
  let rim = 8;
  let shaped = false;
  let fillVeil = "";
  let homing = false;
  let bulged = false;
  const press = { x: 0, v: 0 };
  const collapse = { x: locked ? 1 : 0, v: 0 };
  const spin = { x: 0, v: 0 };
  const dissolve = { x: 0, v: 0 };
  const morph = { x: 0, v: 0 };
  const swap = { x: 0, v: 0 };
  const popX = { x: 0, v: 0 };
  const popY = { x: 0, v: 0 };
  let greeted = live.current.state === "success";
  let marks = "";
  let faded = false;
  let shimmering = false;
  let bands = [];
  const syncShimmer = () => {
    const band = part2("band");
    const lit = band?.firstElementChild;
    const on = !!band && !!lit && live.current.shimmers && view.visible && !faded && !reduced2.matches;
    if (on === shimmering) return;
    shimmering = on;
    bands.forEach((one) => one.cancel());
    bands = [];
    if (!on || !band || !lit) return;
    const to = `translateX(${SHIMMER.reach}%)`;
    const from = `translateX(${-SHIMMER.reach}%)`;
    const timing = { duration: SHIMMER.seconds * 1e3, iterations: Infinity };
    bands = [band.animate({ transform: [from, to] }, timing), lit.animate({ transform: [to, from] }, timing)];
  };
  let scratch2 = null;
  let litPicture = null;
  let litKey = "";
  const forgetLit = () => void (litKey = "");
  const paintBand = (back, origin) => {
    const band = shimmering ? part2("band") : null;
    const lit = band?.firstElementChild;
    if (!band || !lit) return;
    const at = lit.getBoundingClientRect();
    const lane = band.getBoundingClientRect();
    const wide = Math.ceil(at.width);
    const tall = Math.ceil(at.height);
    const pen = (scratch2 ??= document.createElement("canvas")).getContext("2d");
    const ink2 = (litPicture ??= document.createElement("canvas")).getContext("2d");
    if (!pen || !ink2 || !wide || !tall) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    scratch2.width = Math.ceil(wide * dpr);
    scratch2.height = Math.ceil(tall * dpr);
    const look = getComputedStyle(lit);
    const key = `${wide}|${tall}|${dpr}|${lit.textContent}|${look.color}|${look.font}|${look.letterSpacing}|${look.textTransform}|${look.direction}|${document.documentElement.lang}`;
    if (key !== litKey) {
      litKey = key;
      litPicture.width = scratch2.width;
      litPicture.height = scratch2.height;
      ink2.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawDom(ink2, lit, { origin: at });
    }
    pen.drawImage(litPicture, 0, 0);
    pen.setTransform(dpr, 0, 0, dpr, 0, 0);
    const mid = lane.left + lane.width / 2 - at.left;
    const half = SHIMMER.spread * (lit.textContent ?? "").length;
    const light = pen.createLinearGradient(mid - half, 0, mid + half, 0);
    light.addColorStop(0, "rgba(0,0,0,0)");
    light.addColorStop(0.5, "#000");
    light.addColorStop(1, "rgba(0,0,0,0)");
    pen.globalCompositeOperation = "destination-in";
    pen.fillStyle = light;
    pen.fillRect(0, 0, wide, tall);
    back.save();
    if (fillVeil !== "hidden") {
      const ahead = fill.getBoundingClientRect().right - origin.left;
      back.beginPath();
      back.rect(ahead, -1e4, 2e4, 2e4);
      back.clip();
    }
    back.globalAlpha = Number(label.style.opacity || 1);
    back.drawImage(scratch2, at.left - origin.left, at.top - origin.top, wide, tall);
    back.restore();
  };
  const measure2 = () => {
    W = root.offsetWidth;
    h = root.offsetHeight;
    d = thumb.offsetWidth;
    pad = (h - d) / 2;
    travel = Math.max(1, W - h);
    margin = Math.max(0, -bed.offsetTop);
    rim = Math.max(0, pad - fill.offsetTop);
    root.style.setProperty("--glass-slide-ink", getComputedStyle(fill).color);
    copy.style.width = `${W - h}px`;
    if (arrived && input === "none") x.x = tail.x = travel;
    if (engine2) {
      const c = engine2.resolveColor(getComputedStyle(disc).backgroundColor);
      color = [c[0], c[1], c[2]];
      const f = engine2.resolveColor(getComputedStyle(done).backgroundColor);
      fillColor = [f[0], f[1], f[2]];
      const page = engine2.resolveColor(surfaceColorOf(root.parentElement));
      surface = [page[0], page[1], page[2]];
    }
  };
  const write2 = () => {
    const p = clamp(x.x / travel);
    const c = clamp(collapse.x);
    const off = c * travel;
    const r = d / 2;
    const push = input === "drag" ? 0 : Math.max(0, -x.x);
    const squash = Math.min(SQUASH, SQUASH_RATE * push / d);
    const at = Math.max(x.x, -(pad + r * squash));
    shown = at;
    const back = Math.min(0, shown + r * squash);
    const tailAt = Math.max(0, tail.x - off - back);
    const headAt = Math.max(0, shown - off - back);
    const gap = headAt - tailAt;
    const shift = 12 * p;
    const speed = clamp(Math.abs(x.v) / (22 * d));
    const lead = Math.min(OVERFLOW, WALL_GIVE * Math.min(pad, Math.max(0, -at)));
    const stretch = Math.min(OVERFLOW, RUBBER_TRACK * Math.max(0, at - travel));
    stretchX = (1 + STRETCH_W * speed) * (1 - squash) * (1 + POP * popX.x);
    stretchY = (1 - STRETCH_H * speed) * (1 + SQUASH_TALL * squash) * (1 + POP * popY.x);
    disc.style.scale = Math.abs(stretchX - 1) > 4e-3 || Math.abs(stretchY - 1) > 4e-3 ? `${stretchX.toFixed(3)} ${stretchY.toFixed(3)}` : "";
    const fade2 = String(+((1 - 0.7 * p) * (1 - smooth(0, 1 / 3, c))).toFixed(3));
    const amp = Math.max(0, swell.x) * BULGE * h * (1 + BULGE_SPEED * speed);
    const reach = BULGE_REACH * d / 2;
    thumb.style.translate = `${shown.toFixed(2)}px`;
    track.style.left = `${(off - lead).toFixed(2)}px`;
    track.style.right = `${(-stretch).toFixed(2)}px`;
    fill.style.translate = `${(off + back).toFixed(2)}px`;
    fill.style.width = `${(Math.max(tailAt, headAt) + d).toFixed(2)}px`;
    const lift = amp * FILL_BULGE;
    if (gap > 0.5 || lift > 0.02) {
      const a = tailAt + r;
      const b = headAt + r;
      const rise = (at2) => lift * Math.exp(-(((at2 - b) / reach) ** 2));
      const steps = Math.max(1, Math.round((a - r) / 6));
      let upper = "";
      let lower = "";
      for (let i = 0; i <= steps; i++) {
        const at2 = r + (a - r) * i / steps;
        const up = rise(at2);
        upper += `L${at2.toFixed(1)} ${(rim - up).toFixed(2)}`;
        lower = `L${at2.toFixed(1)} ${(rim + d + up).toFixed(2)}${lower}`;
      }
      let end = a;
      let over = "";
      let under = "";
      if (gap > 0.5) {
        const waist = Math.min(NECK_SLOPE * gap, NECK_PINCH * r);
        const mid = (a + gap / 2).toFixed(1);
        const top = (rim + waist).toFixed(2);
        const low = (rim + d - waist).toFixed(2);
        over = `C${mid} ${top} ${mid} ${top} ${b.toFixed(1)} ${(rim - rise(b)).toFixed(2)}`;
        under = `C${mid} ${low} ${mid} ${low} ${a.toFixed(1)} ${(rim + d + rise(a)).toFixed(2)}`;
        end = b;
      }
      const first = rise(r);
      const last2 = rise(end);
      const cap = (by) => `A${r} ${(r + by).toFixed(2)} 0 0 1 `;
      fill.style.clipPath = `path('M${r} ${(rim - first).toFixed(2)}${upper}${over}${cap(last2)}${end.toFixed(1)} ${(rim + d + last2).toFixed(2)}${under}${lower}${cap(first)}${r} ${(rim - first).toFixed(2)}Z')`;
      shaped = true;
    } else if (shaped) {
      fill.style.clipPath = REST2;
      shaped = false;
    }
    const out = Math.max(tailAt, headAt) - 0.5;
    const show = live.current.fill ? lerp2(lensOn ? clamp(press.x) : 0, 1, clamp(out / FILL_SHOWN)) : 0;
    const veil = show < 0.01 ? "hidden" : show > 0.99 ? "" : String(+show.toFixed(3));
    if (veil !== fillVeil) {
      fillVeil = veil;
      fill.style.visibility = veil === "hidden" ? "hidden" : "";
      fill.style.opacity = veil === "hidden" ? "" : veil;
    }
    const width = W - off + lead + stretch;
    if (amp > 0.02 && width - h > 1) {
      const R = h / 2;
      const centre = pad + shown + d / 2 - off + lead;
      const rise = (at2) => amp * Math.exp(-(((at2 - centre) / reach) ** 2));
      const steps = Math.max(2, Math.round((width - h) / 6));
      let upper = "";
      let lower = "";
      for (let i = 0; i <= steps; i++) {
        const at2 = R + (width - h) * i / steps;
        const up = rise(at2);
        upper += `L${at2.toFixed(1)} ${(margin - up).toFixed(2)}`;
        lower = `L${at2.toFixed(1)} ${(margin + h + up).toFixed(2)}${lower}`;
      }
      const start = rise(R);
      const end = rise(width - R);
      const cap = (by) => `A${R} ${(R + by).toFixed(2)} 0 0 1 `;
      bed.style.clipPath = `path('M${R} ${(margin - start).toFixed(2)}${upper}${cap(end)}${(width - R).toFixed(1)} ${(margin + h + end).toFixed(2)}${lower}${cap(start)}${R} ${(margin - start).toFixed(2)}Z')`;
      bulged = true;
    } else if (bulged) {
      bed.style.clipPath = REST2;
      bulged = false;
    }
    label.style.translate = `${shift.toFixed(2)}px`;
    label.style.opacity = fade2;
    faded = +fade2 < 0.01;
    copy.style.translate = `${(shift - off - back).toFixed(2)}px`;
    copy.style.opacity = fade2;
    status.style.opacity = String(+smooth(0.5, 1, c).toFixed(3));
    const s = +clamp(spin.x).toFixed(3);
    const u = +clamp(dissolve.x).toFixed(3);
    const k = +clamp(morph.x).toFixed(3);
    const v = +clamp(swap.x).toFixed(3);
    const next = `${s} ${u} ${k} ${v} ${lensOn}`;
    if (next !== marks) {
      marks = next;
      done.style.opacity = lensOn ? "0" : String(+Math.sqrt(u).toFixed(3));
      bed.style.opacity = u > 0 ? String(+(1 - u).toFixed(3)) : "";
      disc.style.opacity = u > 0 && !lensOn ? String(+(1 - u).toFixed(3)) : "";
      mark.style.opacity = String(+((1 - s) * (1 - v)).toFixed(3));
      spinner.style.opacity = String(s);
      check.style.opacity = String(+((1 - s) * v).toFixed(3));
      if (ink && checkPath) {
        const d2 = markPath(k);
        ink.setAttribute("d", d2);
        checkPath.setAttribute("d", d2);
      } else if (glyph) {
        const leave2 = v > 0 && v < 1;
        glyph.style.scale = leave2 ? String(+lerp2(1, SWAP_SCALE, v).toFixed(3)) : "";
        glyph.style.filter = leave2 ? `blur(${+(SWAP_BLUR * v).toFixed(2)}px)` : "";
        check.style.scale = leave2 ? String(+lerp2(SWAP_SCALE, 1, v).toFixed(3)) : "";
        check.style.filter = leave2 ? `blur(${+(SWAP_BLUR * (1 - v)).toFixed(2)}px)` : "";
      }
    }
    const now2 = String(Math.round(p * 100));
    if (now2 !== valueNow) root.setAttribute("aria-valuenow", valueNow = now2);
  };
  const stopLens = () => {
    if (!lensOn) return;
    lensOn = false;
    press.x = press.v = 0;
    delete root.dataset.glassMoving;
    delete root.dataset.glassTraveling;
    view.dirty = true;
  };
  const startLens = () => {
    if (lensOn || !engine2 || !view.visible || reduced2.matches) return;
    measure2();
    lensOn = true;
  };
  const commit = () => {
    locked = true;
    input = "none";
    root.style.cursor = "";
  };
  let early = null;
  let active = false;
  const tick = (dt, still2) => {
    early = active && lensOn ? root.getBoundingClientRect() : null;
    active = step(dt, still2);
    return active;
  };
  const step = (dt, still2) => {
    let goal = locked ? travel : 0;
    if (input === "drag") {
      goal = dragGoal < 0 ? pad * dragGoal / (d / 2 - dragGoal) : Math.min(dragGoal, travel);
    } else if (input === "keys") goal = keyValue * travel;
    else if (input === "hold") {
      hold = still2 ? 1 : Math.min(1, hold + dt / HOLD_SECONDS);
      goal = hold * travel;
      if (hold >= 1) commit();
    }
    let moving = false;
    if (still2) {
      x.x = tail.x = goal;
      x.v = tail.v = swell.x = swell.v = 0;
      stopLens();
    } else {
      const following = input === "drag" || input === "hold";
      if (input !== "none") homing = false;
      const a = stepSpring2(x, goal, following ? SPRINGS.drag : homing ? HOME : SPRINGS.slide, dt);
      if (!a) homing = false;
      const open = lensOn && (following || Math.abs(x.x - goal) > d * 0.06);
      const b = lensOn && stepSpring2(press, open ? 1 : 0, SPRINGS.press, dt);
      if (lensOn) {
        const landing = locked && input === "none" && !live.current.fill && press.x > 0.5;
        if (!open && !landing) delete root.dataset.glassTraveling;
        else if ("glassMoving" in root.dataset) root.dataset.glassTraveling = "";
      }
      const c = stepSpring2(tail, x.x, TAIL, dt);
      const e = stepSpring2(swell, following ? 1 : 0, MEMBRANE, dt);
      moving = a || b || c || e;
    }
    if (locked && !arrived && !reopening && Math.abs(x.x - travel) <= d * 0.06) {
      arrived = true;
      nudged = true;
      live.current.run();
    }
    const target = arrived ? 1 : 0;
    let closing2 = false;
    if (still2) {
      collapse.x = target;
      collapse.v = 0;
    } else closing2 = stepSpring2(collapse, target, DRAW, dt);
    let freed = false;
    if (reopening && collapse.x <= REOPEN) {
      reopening = locked = false;
      freed = homing = true;
    }
    const now2 = live.current.state;
    const confirmed = now2 === "success" && input === "none" && collapse.x > DRAWN;
    if (confirmed && !greeted && !still2) {
      popX.v += POP_KICK_X;
      popY.v += POP_KICK_Y;
      engine2?.light(view, { on: disc, press: true, brief: true });
    }
    greeted = confirmed;
    const spinGoal = now2 === "pending" && collapse.x > SPIN_AT ? 1 : 0;
    const dissolveGoal = confirmed || now2 !== "success" && dissolve.x > 0.5 && collapse.x > REFORM ? 1 : 0;
    const morphGoal = confirmed ? 1 : 0;
    let marking = false;
    if (still2) {
      spin.x = spinGoal;
      dissolve.x = swap.x = dissolveGoal;
      morph.x = morphGoal;
      popX.x = popY.x = 0;
      spin.v = dissolve.v = morph.v = swap.v = popX.v = popY.v = 0;
    } else {
      const a = stepSpring2(spin, spinGoal, spinGoal ? SPIN : DISSOLVE, dt);
      const b = stepSpring2(dissolve, dissolveGoal, DISSOLVE, dt);
      const c = stepSpring2(morph, morphGoal, MORPH2, dt);
      const e = stepSpring2(swap, dissolveGoal, ink ? DISSOLVE : SWAP, dt);
      const f = stepSpring2(popX, 0, SPRINGS.hoverX, dt);
      const g = stepSpring2(popY, 0, SPRINGS.hoverY, dt);
      marking = a || b || c || e || f || g;
    }
    write2();
    syncShimmer();
    const glinting = shimmering && lensOn && press.x > 0.05;
    return moving || closing2 || marking || freed || glinting || input === "hold" && !still2;
  };
  let raf = 0;
  let last = 0;
  const loop = (now2) => {
    raf = 0;
    const dt = last ? Math.min((now2 - last) / 1e3, 1 / 30) : 1 / 60;
    last = now2;
    if (tick(dt, reduced2.matches)) raf = requestAnimationFrame(loop);
    else last = 0;
  };
  const wake = () => {
    if (engine2) engine2.wake();
    else if (!raf) raf = requestAnimationFrame(loop);
  };
  const view = {
    canvas,
    ctx,
    dirty: false,
    visible: false,
    step: tick,
    lens: (refresh) => {
      if (!lensOn || !engine2) return null;
      if (refresh) {
        measure2();
        forgetLit();
      }
      const p = clamp(press.x, -0.12, 1.15);
      const pc = clamp(press.x);
      const frost = 1 - pc;
      const spill = live.current.state !== "idle" ? 72 : 0;
      const padX = Math.round(d * 0.75 + 12) + OVERFLOW + spill;
      const padTop = Math.round(d * 0.3 + 6) + spill;
      const padBottom = Math.round(d * 1.1 + 8) + spill;
      const box = early ?? root.getBoundingClientRect();
      early = null;
      const cx = pad + shown + d / 2;
      const gl = engine2;
      return {
        left: -padX,
        top: -padTop,
        width: W + 2 * padX,
        height: h + padTop + padBottom,
        unit: d / OPTION_UNITS,
        cx: padX + cx,
        cy: padTop + h / 2,
        hx: d / 2 * (1 + SWELL * p) * stretchX,
        hy: d / 2 * (1 + SWELL * p) * stretchY,
        radius: 999,
        bodyX: 0,
        bevel: lerp2(OPTION_UNITS * 0.42, 62 * OPTICS, pc),
        shadow: 0.12 * lerp2(0.55, 1, pc),
        shadowSoftness: 34 * OPTICS * lerp2(0.6, 1, pc),
        shadowOffset: 22 * OPTICS * lerp2(0.5, 1, pc),
        strength: 1,
        color: mixRgb(color, fillColor, clamp(dissolve.x)),
        surface,
        edgeClear: 0,
        refraction: {
          // What lies beneath the thumb: the track, the label and the fill.
          paint: (back) => {
            back.translate(padX, padTop);
            drawDom(back, root, {
              origin: box,
              skip: (el) => el === canvas || el === thumb || el.dataset.glassSlide === "band",
              onStale: () => {
                view.dirty = true;
                gl.wake();
              }
            });
            paintBand(back, box);
          },
          refract: lerp2(6, 37, pc) * OPTICS * lerp2(0.06, 1, pc),
          magnify: 0.12 * pc,
          dispersion: 0.12 * pc,
          blurCenter: lerp2(0.35, 4, frost),
          blurEdge: lerp2(2.2, 4, frost),
          frost,
          // The track is painted whole on every frame the thumb moves, and the thumb reads only
          // what lies around it: only that part is uploaded.
          part: true
        },
        cursorLight: true,
        pointerLight: true,
        // With `mirror`, what the thumb's rim mirrors while it is held (clear): the page around the track.
        reflection: live.current.mirror ? {
          height: d,
          paint: (around, reach) => {
            drawAround(around, document.body, { left: box.left - padX, top: box.top - padTop, width: W + 2 * padX, height: h + padTop + padBottom }, reach, {
              skip: (el) => el === canvas || el === thumb || el.hasAttribute("data-glass-skip"),
              onStale: () => {
                view.dirty = true;
                gl.wake();
              }
            });
          }
        } : void 0,
        screenX: box.left + cx,
        screenY: box.top + h / 2
      };
    },
    // The flat disc hides only once the lens has drawn its first frame. The icon takes the
    // fill's text colour only while the glass is clear, never on the frosted glass at rest.
    drawn: () => {
      if (!lensOn || "glassMoving" in root.dataset) return;
      root.dataset.glassMoving = "";
      if (input !== "none" || press.x > 0.05) root.dataset.glassTraveling = "";
    },
    // The GPU context is gone: the plain disc takes over, on our own loop.
    lost: () => {
      engine2 = null;
      stopLens();
      wake();
    }
  };
  const usable = () => !locked && !live.current.disabled && live.current.state === "idle";
  const localX = (e) => e.clientX - root.getBoundingClientRect().left;
  const onMove = (e) => {
    if (input !== "drag" || e.pointerId !== finger) return;
    dragGoal = localX(e) - grab;
    const t = e.timeStamp;
    trail.push({ x: dragGoal, t });
    while (trail.length > 2 && t - trail[0].t > FLICK2.window) trail.shift();
    if (dragGoal >= travel) commit();
    wake();
  };
  const onUp = (e) => {
    if (input !== "drag" || e.pointerId !== finger) return;
    finger = -1;
    root.style.cursor = "";
    const way = clamp(dragGoal, 0, travel) / travel;
    const first = trail[0];
    const speed = first && e.timeStamp - first.t > 0 && e.timeStamp - first.t <= FLICK2.window * 2 ? (dragGoal - first.x) / (e.timeStamp - first.t) : 0;
    trail = [];
    if (e.type === "pointerup" && (way >= live.current.threshold || way >= FLICK2.from && speed >= FLICK2.speed)) commit();
    else input = "none";
    wake();
  };
  const onDown = (e) => {
    if (e.button !== 0 || input === "drag" || !usable()) return;
    const at = localX(e);
    const left = pad + x.x;
    if (at < left - 10 || at > left + d + 10) return;
    nudged = true;
    input = "drag";
    finger = e.pointerId;
    grab = at - x.x;
    dragGoal = x.x;
    trail = [{ x: x.x, t: e.timeStamp }];
    try {
      root.setPointerCapture(e.pointerId);
    } catch {
    }
    root.style.cursor = "grabbing";
    startLens();
    wake();
  };
  const onKeyDown = (e) => {
    if (!usable()) return;
    const k = e.key;
    const step2 = k === "ArrowRight" || k === "ArrowUp" ? 0.1 : k === "ArrowLeft" || k === "ArrowDown" ? -0.1 : k === "PageUp" ? 0.25 : k === "PageDown" ? -0.25 : 0;
    const holds = k === " " || k === "Enter";
    if (!step2 && !holds && k !== "Home" && k !== "End") return;
    e.preventDefault();
    if (input === "drag" || holds && e.repeat) return;
    nudged = true;
    if (holds) {
      input = "hold";
      hold = clamp(x.x / travel);
    } else {
      keyValue = k === "Home" ? 0 : k === "End" ? 1 : clamp((input === "keys" ? keyValue : 0) + step2);
      input = "keys";
      if (keyValue >= 0.999) commit();
      else if (keyValue <= 1e-3) input = "none";
    }
    startLens();
    wake();
  };
  const letGo = () => {
    if (input !== "hold" && input !== "keys") return;
    input = "none";
    wake();
  };
  const onKeyUp = (e) => {
    if (input === "hold" && (e.key === " " || e.key === "Enter")) letGo();
  };
  controller.current = {
    unlock: () => {
      if (!locked) return;
      arrived = false;
      reopening = true;
      input = "none";
      wake();
    },
    wake: () => {
      syncShimmer();
      wake();
    }
  };
  root.addEventListener("pointerdown", onDown);
  root.addEventListener("pointermove", onMove);
  root.addEventListener("pointerup", onUp);
  root.addEventListener("pointercancel", onUp);
  root.addEventListener("keydown", onKeyDown);
  root.addEventListener("keyup", onKeyUp);
  root.addEventListener("blur", letGo);
  const io = new IntersectionObserver(([entry]) => {
    view.visible = entry.isIntersecting;
    if (view.visible) {
      startLens();
      view.dirty = true;
      wake();
    }
    syncShimmer();
  });
  io.observe(root);
  const ro2 = new ResizeObserver(() => {
    measure2();
    write2();
    if (lensOn) view.dirty = true;
    wake();
  });
  ro2.observe(root);
  document.fonts?.addEventListener("loadingdone", forgetLit);
  const nudge = setInterval(() => {
    if (nudged || !live.current.hint || !usable() || input !== "none" || !view.visible || reduced2.matches || document.hidden) return;
    x.v = 8 * d;
    wake();
  }, HINT_EVERY);
  measure2();
  write2();
  engine2?.add(view);
  return () => {
    engine2?.remove(view);
    cancelAnimationFrame(raf);
    clearInterval(nudge);
    bands.forEach((one) => one.cancel());
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    io.disconnect();
    ro2.disconnect();
    document.fonts?.removeEventListener("loadingdone", forgetLit);
    root.removeEventListener("pointerdown", onDown);
    root.removeEventListener("pointermove", onMove);
    root.removeEventListener("pointerup", onUp);
    root.removeEventListener("pointercancel", onUp);
    root.removeEventListener("keydown", onKeyDown);
    root.removeEventListener("keyup", onKeyUp);
    root.removeEventListener("blur", letGo);
    root.style.cursor = "";
    delete root.dataset.glassMoving;
    delete root.dataset.glassTraveling;
    root.style.removeProperty("--glass-slide-ink");
    controller.current = null;
  };
}

// js/slide.ts
var ROOT2 = "[data-glass-slide-root]";
var SLIDE_ATTRIBUTES = [
  "data-state",
  "data-disabled",
  "data-shimmers",
  "data-threshold",
  "data-hint",
  "data-fill",
  "data-mirror",
  "data-pending-label",
  "data-success-label"
];
var SLIDE_CSS = `:where([data-glass-slide=bed],[data-glass-slide=fill]){clip-path:inset(8px 0 round 999px)}
[data-glass-slide-root]>canvas{position:absolute;z-index:30;max-width:none;pointer-events:none;width:0;height:0}`;
var slides = /* @__PURE__ */ new Map();
var stateOf = (root) => {
  const state2 = root.getAttribute("data-state");
  return state2 === "pending" || state2 === "success" ? state2 : "idle";
};
function read(root, slide) {
  const live = slide.live;
  live.threshold = Number(root.getAttribute("data-threshold") ?? 0.9);
  live.hint = root.getAttribute("data-hint") !== "false";
  live.disabled = root.hasAttribute("data-disabled");
  live.state = stateOf(root);
  live.fill = root.getAttribute("data-fill") !== "false";
  live.mirror = root.hasAttribute("data-mirror");
  live.shimmers = root.hasAttribute("data-shimmers");
}
function writeStatus(root, slide) {
  const state2 = slide.live.state;
  const text3 = state2 === "pending" ? root.getAttribute("data-pending-label") ?? "" : state2 === "success" ? root.getAttribute("data-success-label") ?? "" : "";
  if (!text3 || text3 === slide.status) return;
  slide.status = text3;
  const holder = root.querySelector('[data-glass-slide="status"]');
  if (!holder) return;
  const span = document.createElement("span");
  if (slide.touched) span.setAttribute("data-glass-in", "");
  span.textContent = text3;
  holder.replaceChildren(span);
}
function attach5(root) {
  const canvas = root.querySelector(":scope > canvas");
  if (!canvas) return;
  const slide = {
    dispose: void 0,
    controller: { current: null },
    live: {
      run: () => {
        slide.touched = true;
        root.dispatchEvent(new CustomEvent("confirm"));
      },
      threshold: 0.9,
      hint: true,
      disabled: false,
      state: "idle",
      fill: true,
      mirror: false,
      shimmers: false
    },
    touched: false,
    status: ""
  };
  read(root, slide);
  writeStatus(root, slide);
  slides.set(root, slide);
  slide.dispose = attachSlide(root, canvas, { current: slide.live }, slide.controller);
}
function syncSlide(root) {
  const slide = slides.get(root);
  if (!root.isConnected || !root.matches(ROOT2)) {
    if (!slide) return;
    slide.dispose?.();
    slides.delete(root);
    return;
  }
  if (!slide) return attach5(root);
  const was = slide.live.state;
  read(root, slide);
  writeStatus(root, slide);
  if (slide.live.state === "idle" && was !== "idle") slide.controller.current?.unlock();
  slide.controller.current?.wake();
}
function slidesIn(node, into) {
  const el = node instanceof Element ? node : node.parentElement;
  if (!el) return;
  const around = el.closest(ROOT2);
  if (around) into.add(around);
  for (const root of el.querySelectorAll(ROOT2)) into.add(root);
  for (const root of slides.keys()) if (!root.isConnected) into.add(root);
}
function wakeSlide(el) {
  if (el instanceof HTMLElement && slides.has(el)) syncSlide(el);
}

// js/swap.ts
var SWAP2 = "[data-glass-swap]";
var SWAP_CSS = `${SWAP2}{display:contents}
[data-glass-still] [data-glass-letter],[data-glass-still][data-glass-in]{animation:none}`;
function slotsIn(node, into) {
  if (!(node instanceof Element)) return;
  if (node.matches(SWAP2)) into.add(node);
  for (const slot of node.querySelectorAll(SWAP2)) into.add(slot);
}
function still(slots) {
  for (const slot of slots) {
    if (!slot.isConnected) continue;
    for (const face of slot.children) if (!face.hasAttribute("data-glass-still")) face.setAttribute("data-glass-still", "");
  }
}
function scanSwaps(root) {
  still(root.querySelectorAll(SWAP2));
}
function swapMutations(records) {
  const fresh = /* @__PURE__ */ new Set();
  for (const r of records) for (const n of r.addedNodes) slotsIn(n, fresh);
  still(fresh);
}

// js/badge.ts
init_engine();
var OPTION_UNITS2 = 80;
var OPTICS2 = OPTION_UNITS2 * 1.35 / 120;
var HOVER_SPEED = 3.5;
var HOVER_ACCEL = 1.6;
function attachBadge(canvas, { children, dotColor, speed, tint }) {
  const host = canvas?.parentElement;
  const ctx = canvas?.getContext("2d");
  const engine2 = getGlassEngine();
  if (!canvas || !host || !ctx || !engine2) return;
  let w = 0;
  let h = 0;
  let surface = [1, 1, 1];
  let paint = "blue";
  let ink = "white";
  let dot = "white";
  let font = "600 12px sans-serif";
  let offset = 0;
  let still2 = false;
  let rate = 1;
  let hovered = false;
  const snap = { canvas: document.createElement("canvas"), small: document.createElement("canvas"), stale: true, at: 0 };
  const measure2 = () => {
    w = host.offsetWidth;
    h = host.offsetHeight;
    const s = engine2.resolveColor(surfaceColorOf(host.parentElement));
    surface = [s[0], s[1], s[2]];
    const had = "glassReady" in host.dataset;
    if (had) delete host.dataset.glassReady;
    const st = getComputedStyle(host);
    const p = engine2.resolveColor(st.backgroundColor);
    if (had) host.dataset.glassReady = "";
    paint = rgbCss([p[0], p[1], p[2]]);
    ink = st.color;
    dot = dotColor ?? st.color;
    font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
    snap.stale = true;
  };
  const view = {
    canvas,
    ctx,
    dirty: true,
    visible: false,
    step: (dt, reduced2) => {
      still2 = reduced2;
      if (reduced2 || !view.visible) return false;
      rate += ((hovered ? HOVER_SPEED : 1) - rate) * Math.min(1, dt * HOVER_ACCEL);
      offset += dt * speed * rate;
      return true;
    },
    lens: (refresh) => {
      if (refresh || !w) measure2();
      if (w < 2 || h < 2) return null;
      const padX = 6;
      const padTop = 8;
      const padBottom = Math.round(h * 0.9 + 6);
      const box = host.getBoundingClientRect();
      return {
        left: -padX,
        top: -padTop,
        width: w + 2 * padX,
        height: h + padTop + padBottom,
        unit: h / OPTION_UNITS2,
        cx: padX + w / 2,
        cy: padTop + h / 2,
        hx: w / 2,
        hy: h / 2,
        radius: 999,
        bodyX: 0,
        bevel: OPTION_UNITS2 * 0.42,
        shadow: 0.1,
        shadowSoftness: 30 * OPTICS2,
        shadowOffset: 12 * OPTICS2,
        strength: 1,
        color: surface,
        surface,
        edgeClear: 0,
        refraction: {
          paint: (back) => {
            const dpr = back.getTransform().a;
            back.translate(padX, padTop);
            const now2 = performance.now();
            const W = back.canvas.width;
            const H = back.canvas.height;
            if (snap.stale || now2 - snap.at > 500) {
              snap.stale = false;
              snap.at = now2;
              const sw = Math.max(1, Math.round(W / 4));
              const sh = Math.max(1, Math.round(H / 4));
              snap.small.width = sw;
              snap.small.height = sh;
              const sc = snap.small.getContext("2d");
              if (sc) {
                sc.setTransform(dpr / 4, 0, 0, dpr / 4, padX * dpr / 4, padTop * dpr / 4);
                sc.fillStyle = rgbCss(surface);
                sc.fillRect(-padX, -padTop, W, H);
                const root = host.offsetParent ?? document.body;
                drawDom(sc, root, {
                  origin: { left: box.left, top: box.top },
                  region: { left: box.left - padX, top: box.top - padTop, right: box.right + padX, bottom: box.bottom + padBottom },
                  skip: (el) => el === host,
                  onStale: () => {
                    snap.stale = true;
                    view.dirty = true;
                    engine2.wake();
                  }
                });
              }
            }
            back.save();
            back.setTransform(1, 0, 0, 1, 0, 0);
            back.imageSmoothingQuality = "high";
            back.drawImage(snap.small, 0, 0, W, H);
            back.restore();
            back.globalAlpha = tint;
            back.fillStyle = paint;
            back.fillRect(-padX, -padTop, w + 2 * padX, h + padTop + padBottom);
            back.globalAlpha = 1;
            back.font = font;
            back.textBaseline = "middle";
            back.fillStyle = ink;
            const mid = h / 2 + 0.5;
            if (still2) {
              back.textAlign = "center";
              back.fillText(children, w / 2, mid);
              return;
            }
            const tw = back.measureText(children).width + 12;
            back.textAlign = "left";
            for (let x = -(offset % 1 * tw) - tw; x < w + tw; x += tw) {
              back.fillStyle = ink;
              back.fillText(children, x + 6, mid);
              back.fillStyle = dot;
              back.fillRect(x - 2, h / 2 - 1.5, 4, 4);
            }
          },
          refract: 22 * OPTICS2,
          magnify: 0.1,
          dispersion: 0.12,
          blurCenter: 0,
          blurEdge: 2.2,
          frost: 0
        },
        cursorLight: true,
        pointerLight: true,
        // What the rim of a clear badge mirrors: the page around it. A badge in its own
        // colour (`tint` above a clear button's 0.6) mirrors nothing.
        reflection: tint > 0.6 ? void 0 : {
          height: h,
          paint: (around, reach) => {
            drawAround(around, document.body, { left: box.left - padX, top: box.top - padTop, width: w + 2 * padX, height: h + padTop + padBottom }, reach, {
              skip: (el) => el === host || el.hasAttribute("data-glass-skip"),
              onStale: dirty
            });
          }
        },
        screenX: box.left + w / 2,
        screenY: box.top + h / 2
      };
    },
    drawn: () => {
      host.dataset.glassReady = "";
    },
    lost: () => {
      delete host.dataset.glassReady;
    }
  };
  const dirty = () => {
    view.dirty = true;
    engine2.wake();
  };
  const io = new IntersectionObserver(([entry]) => {
    view.visible = entry.isIntersecting;
    dirty();
  });
  io.observe(host);
  const ro2 = new ResizeObserver(dirty);
  ro2.observe(host);
  const parent = host.offsetParent;
  if (parent) ro2.observe(parent);
  const enter = (e) => {
    if (e.pointerType === "mouse") hovered = true;
  };
  const leave2 = () => {
    hovered = false;
  };
  parent?.addEventListener("pointerenter", enter);
  parent?.addEventListener("pointerleave", leave2);
  engine2.add(view);
  return () => {
    engine2.remove(view);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    io.disconnect();
    ro2.disconnect();
    parent?.removeEventListener("pointerenter", enter);
    parent?.removeEventListener("pointerleave", leave2);
    delete host.dataset.glassReady;
  };
}

// js/lens.ts
init_engine();
var OPTION_UNITS3 = 80;
var OPTICS3 = OPTION_UNITS3 * 1.35 / 120;
var TRAVEL_W = 0.12;
var TRAVEL_H = 0.35;
var HOLD = 100;
var GRACE = 80;
function cornerOf(el, w, h) {
  const v = getComputedStyle(el).borderTopLeftRadius;
  return v.endsWith("%") ? Math.min(w, h) * parseFloat(v) / 100 : parseFloat(v) || 0;
}
var svgCache2 = /* @__PURE__ */ new WeakMap();
function drawSvg2(ctx, el, color, x, y, w, h, redraw) {
  let byColor = svgCache2.get(el);
  if (!byColor) svgCache2.set(el, byColor = /* @__PURE__ */ new Map());
  let img = byColor.get(color);
  if (!img) {
    const clone = el.cloneNode(true);
    clone.removeAttribute("class");
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("width", String(w));
    clone.setAttribute("height", String(h));
    clone.style.color = color;
    img = new Image();
    img.onload = redraw;
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(clone))}`;
    byColor.set(color, img);
  }
  if (img.complete && img.naturalWidth) ctx.drawImage(img, x, y, w, h);
}
var visible = (c) => !!c && c !== "transparent" && !/rgba\(.*,\s*0\)$/.test(c) && !/\/\s*0\)$/.test(c);
function paintOptions(back, front, root, selectedColor, through, redraw) {
  const o = root.getBoundingClientRect();
  let lang;
  try {
    lang = Intl.getCanonicalLocales(document.documentElement.lang)[0];
  } catch {
  }
  const walk = (el) => {
    if (el instanceof HTMLCanvasElement || el.hasAttribute("data-glass-highlight")) return;
    const st = getComputedStyle(el);
    if (st.display === "none" || st.visibility === "hidden") return;
    const r = el.getBoundingClientRect();
    const x = r.left - o.left;
    const y = r.top - o.top;
    if (el instanceof SVGSVGElement) {
      if (r.width < 1 || r.height < 1) return;
      drawSvg2(back, el, through(st.color), x, y, r.width, r.height, redraw);
      drawSvg2(front, el, selectedColor, x, y, r.width, r.height, redraw);
      return;
    }
    if (st.display !== "contents" && r.width > 1 && r.height > 1) {
      const radius = Math.min(parseFloat(st.borderTopLeftRadius) || 0, r.width / 2, r.height / 2);
      if (visible(st.backgroundColor)) {
        back.beginPath();
        back.roundRect(x, y, r.width, r.height, radius);
        back.fillStyle = st.backgroundColor;
        back.fill();
      }
      const bw = parseFloat(st.borderTopWidth) || 0;
      if (bw > 0 && st.borderTopStyle !== "none" && visible(st.borderTopColor)) {
        back.beginPath();
        back.roundRect(x + bw / 2, y + bw / 2, r.width - bw, r.height - bw, Math.max(0, radius - bw / 2));
        back.lineWidth = bw;
        back.strokeStyle = st.borderTopColor;
        back.stroke();
      }
    }
    for (const n of el.childNodes) {
      if (n instanceof Element) walk(n);
      else if (n.nodeType === Node.TEXT_NODE && n.textContent?.trim()) {
        const range = document.createRange();
        range.selectNodeContents(n);
        const m = range.getBoundingClientRect();
        if (m.width < 1) continue;
        const raw = n.textContent.trim();
        const text3 = st.textTransform === "uppercase" ? raw.toLocaleUpperCase(lang) : st.textTransform === "lowercase" ? raw.toLocaleLowerCase(lang) : raw;
        for (const [ctx, color] of [
          [back, through(st.color)],
          [front, selectedColor]
        ]) {
          ctx.font = `${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
          ctx.letterSpacing = st.letterSpacing === "normal" ? "0px" : st.letterSpacing;
          ctx.textAlign = "left";
          ctx.textBaseline = "alphabetic";
          const mt = ctx.measureText(text3);
          ctx.fillStyle = color;
          ctx.fillText(text3, m.left - o.left, m.top - o.top + (m.height - mt.fontBoundingBoxAscent - mt.fontBoundingBoxDescent) / 2 + mt.fontBoundingBoxAscent);
        }
      }
    }
  };
  walk(root);
}
function attachLens(canvas, { orientation, disabled }, handle) {
  const root = canvas?.parentElement;
  const ctx = canvas?.getContext("2d");
  const engine2 = disabled ? null : getGlassEngine();
  if (!canvas || !root || !ctx || !engine2) return;
  const reduced2 = window.matchMedia("(prefers-reduced-motion: reduce)");
  let target = null;
  let active = false;
  let vertical = false;
  let pressed = false;
  let finger = -1;
  let byKey = false;
  let dragX = null;
  let dragY = null;
  let apart = false;
  let leaving = false;
  let holdTimer = 0;
  let graceTimer = 0;
  let fade2 = null;
  let color = [0, 0, 0];
  let surface = [1, 1, 1];
  let selectedColor = "white";
  let track = [1, 1, 1];
  const luminance = (c) => {
    const [r, g, b] = c.map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const reads = (css) => {
    const c = engine2.resolveColor(css);
    const a = luminance([0, 1, 2].map((i) => lerp2(track[i], c[i], c[3])));
    const b = luminance(track);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  };
  const through = (own) => reads(selectedColor) >= reads(own) ? selectedColor : own;
  const mx = { x: 0, v: 0 };
  const my = { x: 0, v: 0 };
  const mw = { x: 0, v: 0 };
  const mh = { x: 0, v: 0 };
  const mr = { x: 0, v: 0 };
  const press = { x: 0, v: 0 };
  const bud = { x: 1, v: 0 };
  const place2 = (b) => {
    mx.x = b.x;
    my.x = b.y;
    mw.x = b.w;
    mh.x = b.h;
    mr.x = b.r ?? Math.min(b.w, b.h) / 2;
    mx.v = my.v = mw.v = mh.v = mr.v = 0;
  };
  const options = () => [...root.querySelectorAll('[role="radio"], [role="tab"]')].map((el) => {
    const a = root.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    return { el, x: b.left - a.left + b.width / 2, y: b.top - a.top + b.height / 2, w: b.width, h: b.height };
  });
  const isColumn = (list) => list.length >= 2 && Math.min(...list.map((o) => o.x + o.w / 2)) > Math.max(...list.map((o) => o.x - o.w / 2)) && Math.max(...list.map((o) => o.y)) - Math.min(...list.map((o) => o.y)) > 0.5;
  const syncOrientation = () => {
    if (orientation === "vertical" || orientation === "horizontal") vertical = orientation === "vertical";
    else {
      const attr = root.getAttribute("aria-orientation") ?? root.getAttribute("data-orientation");
      vertical = attr === "vertical" || attr === "horizontal" ? attr === "vertical" : isColumn(options());
    }
    root.style.touchAction = vertical ? "pan-x" : "pan-y";
  };
  const clampGoal = (x, y, all, near, r) => {
    if (vertical) {
      const ys = all.map((o) => o.y);
      return { x: near.x, y: clamp(y, Math.min(...ys), Math.max(...ys)), w: near.w, h: near.h, r };
    }
    const xs = all.map((o) => o.x);
    return { x: clamp(x, Math.min(...xs), Math.max(...xs)), y: near.y, w: near.w, h: near.h, r };
  };
  const nearest = (x, y, list = options()) => {
    const col = vertical && isColumn(list);
    let best = null;
    let d = Infinity;
    for (const o of list) {
      const dd = vertical ? Math.abs(o.y - y) + (col ? 0 : Math.max(0, Math.abs(o.x - x) - o.w / 2) * 4) : Math.abs(o.x - x) + Math.abs(o.y - y) * 4;
      if (dd < d) {
        d = dd;
        best = o;
      }
    }
    return best;
  };
  const stop = () => {
    active = false;
    press.x = press.v = 0;
    apart = leaving = false;
    bud.x = 1;
    bud.v = 0;
    fade2?.cancel();
    fade2 = null;
    if (target) place2(target);
    delete root.dataset.glassMoving;
    delete root.dataset.glassTraveling;
    view.dirty = true;
    setTimeout(() => {
      const el = root.querySelector("[data-glass-highlight]")?.parentElement;
      if (!active && el) selectedColor = getComputedStyle(el).color;
    }, 400);
  };
  let wasTraveling = false;
  const start = () => {
    if (active || !target) return;
    place2(target);
    active = true;
  };
  const view = {
    canvas,
    ctx,
    dirty: false,
    visible: false,
    step: (dt, still2) => {
      if (!active || !target) return false;
      if (still2) {
        stop();
        return false;
      }
      let goal = target;
      const dragging = dragX !== null || dragY !== null;
      if (dragging) {
        const all = options();
        const px = dragX ?? mx.x;
        const py = dragY ?? my.x;
        const near = nearest(px, py, all);
        if (near && all.length) goal = clampGoal(px, py, all, near, target.r);
      } else if (apart) goal = { x: mx.x, y: my.x, w: mw.x, h: mh.x, r: target.r };
      const spring = dragging ? SPRINGS.drag : SPRINGS.slide;
      const a = stepSpring2(mx, goal.x, spring, dt);
      const b = stepSpring2(my, goal.y, spring, dt);
      const c = stepSpring2(mw, goal.w, spring, dt);
      const d = stepSpring2(mh, goal.h, spring, dt);
      const f = goal.r !== null && stepSpring2(mr, goal.r, spring, dt);
      const traveling = !dragging && Math.hypot(mx.x - goal.x, my.x - goal.y) > (vertical ? target.h : target.w) * 0.06;
      if (wasTraveling && !traveling && !pressed && !apart && !leaving) engine2.light(view, { brief: true });
      wasTraveling = traveling;
      const open = pressed || traveling || apart;
      if (!open || leaving) delete root.dataset.glassTraveling;
      else if ("glassMoving" in root.dataset) root.dataset.glassTraveling = "";
      const e = stepSpring2(press, open ? 1 : 0, SPRINGS.press, dt);
      const g = stepSpring2(bud, leaving ? 0 : 1, SPRINGS.press, dt);
      if (leaving && bud.x < 0.02) {
        stop();
        return false;
      }
      const moving = a || b || c || d || e || f || g;
      if (!moving && !pressed && !apart && !engine2.lit(view)) stop();
      return moving;
    },
    lens: () => {
      if (!active || !target) return null;
      const s = clamp(bud.x, 0, 1.15);
      if (s < 0.02) return null;
      const p = clamp(press.x, -0.12, 1.15);
      const pc = clamp(press.x);
      const frost = 1 - pc;
      const padX = 16;
      const tall = Math.max(target.h, mh.x);
      const padTop = Math.round(tall * 0.3 + 6);
      const padBottom = Math.round(tall * 1.1 + 8);
      const box = root.getBoundingClientRect();
      const unit = mh.x / OPTION_UNITS3 * s;
      const swell = 1 + TRAVEL_H * p;
      const hx = mw.x / 2 * (1 + TRAVEL_W * p) * s;
      const hy = mh.x / 2 * swell * s;
      const bevel = lerp2(OPTION_UNITS3 * 0.42, 62 * OPTICS3, pc);
      const pill = target.r === null;
      const radius = pill ? 999 : Math.min(mr.x * swell * s, hx, hy);
      return {
        left: -padX,
        top: -padTop,
        width: root.offsetWidth + 2 * padX,
        height: root.offsetHeight + padTop + padBottom,
        unit,
        cx: padX + mx.x,
        cy: padTop + my.x,
        hx,
        hy,
        radius,
        bodyX: 0,
        // Shading deeper than a square corner would meet in diagonal seams: the bevel stays
        // within the corner, and the bend keeps the depth it has on a pill.
        bevel: pill ? bevel : Math.min(bevel, radius / unit * 1.2),
        band: pill ? void 0 : bevel * 0.35,
        shadow: 0.12 * lerp2(0.55, 1, pc),
        shadowSoftness: 34 * OPTICS3 * lerp2(0.6, 1, pc),
        shadowOffset: 22 * OPTICS3 * lerp2(0.5, 1, pc),
        strength: pc,
        color,
        surface,
        edgeClear: 0,
        refraction: {
          paint: (back, front) => {
            back.translate(padX, padTop);
            front.translate(padX, padTop);
            paintOptions(back, front, root, selectedColor, through, () => {
              view.dirty = true;
              engine2.wake();
            });
          },
          refract: lerp2(6, 37, pc) * OPTICS3 * lerp2(0.06, 1, pc),
          magnify: 0.12 * pc,
          dispersion: 0.12 * pc,
          blurCenter: lerp2(0.35, 4, frost),
          blurEdge: lerp2(2.2, 4, frost),
          frost
        },
        cursorLight: true,
        pointerLight: true,
        // What the lens's rim mirrors while it travels (clear): the page around the options.
        reflection: {
          height: tall,
          paint: (around, reach) => {
            drawAround(around, document.body, { left: box.left - padX, top: box.top - padTop, width: root.offsetWidth + 2 * padX, height: root.offsetHeight + padTop + padBottom }, reach, {
              skip: (el) => el === canvas || el.hasAttribute("data-glass-skip"),
              onStale: () => {
                view.dirty = true;
                engine2.wake();
              }
            });
          }
        },
        screenX: box.left + mx.x,
        screenY: box.top + my.x
      };
    },
    // The flat highlight hides only once the lens has drawn its first frame.
    drawn: () => {
      if (!active || "glassMoving" in root.dataset) return;
      root.dataset.glassMoving = "";
      root.dataset.glassTraveling = "";
    },
    lost: () => {
      clearTimeout(holdTimer);
      clearTimeout(graceTimer);
      pressed = false;
      finger = -1;
      dragX = dragY = null;
      stop();
    }
  };
  const measure2 = () => {
    const hl = root.querySelector("[data-glass-highlight]");
    const el = hl?.parentElement;
    if (!hl || !el) return null;
    const a = root.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    if (b.width < 2 || b.height < 2) return null;
    const c = engine2.resolveColor(getComputedStyle(hl).backgroundColor);
    color = [c[0], c[1], c[2]];
    const s = engine2.resolveColor(surfaceColorOf(root.parentElement));
    surface = [s[0], s[1], s[2]];
    const t = engine2.resolveColor(getComputedStyle(root).backgroundColor);
    track = [lerp2(s[0], t[0], t[3]), lerp2(s[1], t[1], t[3]), lerp2(s[2], t[2], t[3])];
    const st = getComputedStyle(el);
    if (!active) selectedColor = st.color;
    let r = cornerOf(hl, b.width, b.height);
    if (st.overflowX !== "visible" || st.overflowY !== "visible") r = Math.max(r, cornerOf(el, b.width, b.height));
    const w = b.width;
    const h = b.height;
    return { x: b.left - a.left + w / 2, y: b.top - a.top + h / 2, w, h, r: r >= Math.min(w, h) / 2 - 0.5 ? null : r };
  };
  const sync2 = (slide) => {
    const keepColor = selectedColor;
    const old = target;
    const next = measure2();
    const same = !!next && !!old && Math.abs(next.x - old.x) < 0.5 && Math.abs(next.y - old.y) < 0.5 && Math.abs(next.w - old.w) < 0.5 && Math.abs(next.h - old.h) < 0.5 && next.r === old.r;
    if (same) return;
    if (apart) {
      apart = leaving = false;
      clearTimeout(graceTimer);
      fade2?.cancel();
      fade2 = null;
    }
    if (!slide || byKey || !next || !old || !view.visible || reduced2.matches) {
      target = next;
      if (active && !pressed) stop();
      return;
    }
    selectedColor = keepColor;
    start();
    target = next;
    engine2.wake();
  };
  handle.sync = sync2;
  sync2(false);
  let downX = 0;
  let downY = 0;
  let moved = false;
  const localX = (e) => e.clientX - root.getBoundingClientRect().left;
  const localY = (e) => e.clientY - root.getBoundingClientRect().top;
  const appear = () => {
    holdTimer = 0;
    if (!pressed || active || !target || !view.visible) return;
    const all = options();
    if (!all.length) return;
    const x = dragX ?? downX;
    const y = dragY ?? downY;
    const near = nearest(x, y, all);
    if (!near) return;
    place2(clampGoal(x, y, all, near, target.r));
    bud.x = bud.v = 0;
    press.x = 1;
    press.v = 0;
    apart = active = true;
    dragX = x;
    dragY = y;
    const hl = root.querySelector("[data-glass-highlight]");
    fade2 = hl?.animate([{ opacity: getComputedStyle(hl).opacity }, { opacity: 0 }], { duration: 140, easing: "ease-out", fill: "both" }) ?? null;
    engine2.wake();
  };
  const leave2 = () => {
    graceTimer = 0;
    if (!apart || pressed) return;
    leaving = true;
    fade2?.reverse();
    engine2.wake();
  };
  const onMove = (e) => {
    if (e.pointerId !== finger) return;
    const x = localX(e);
    const y = localY(e);
    if (!moved && Math.abs(vertical ? y - downY : x - downX) < 4) return;
    moved = true;
    if (vertical) dragY = y;
    else dragX = x;
    if (holdTimer) {
      clearTimeout(holdTimer);
      appear();
    }
    engine2.wake();
  };
  const onUp = (e) => {
    if (e.pointerId !== finger) return;
    finger = -1;
    removeEventListener("pointermove", onMove);
    removeEventListener("pointerup", onUp);
    removeEventListener("pointercancel", onUp);
    clearTimeout(holdTimer);
    holdTimer = 0;
    pressed = false;
    if (moved && (dragX !== null || dragY !== null) && e.type === "pointerup") {
      const near = nearest(dragX ?? mx.x, dragY ?? my.x);
      if (near && !near.el.querySelector("[data-glass-highlight]")) {
        near.el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0 }));
        near.el.click();
      } else apart = false;
    }
    if (apart) {
      if (e.type === "pointercancel") leave2();
      else graceTimer = window.setTimeout(leave2, GRACE);
    }
    dragX = dragY = null;
    engine2.wake();
  };
  const onDown = (e) => {
    byKey = false;
    if (e.button !== 0 || finger !== -1 || reduced2.matches || !target || !view.visible) return;
    const option = e.target instanceof Element ? e.target.closest('[role="radio"], [role="tab"]') : null;
    if (!option) return;
    clearTimeout(holdTimer);
    clearTimeout(graceTimer);
    if (leaving) stop();
    syncOrientation();
    pressed = true;
    finger = e.pointerId;
    moved = false;
    downX = localX(e);
    downY = localY(e);
    const other = !active && !option.querySelector("[data-glass-highlight]") && !option.matches(':disabled, [aria-disabled="true"], [data-disabled]');
    if (other) holdTimer = window.setTimeout(appear, HOLD);
    else start();
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onUp);
    engine2.wake();
  };
  const onKey = () => {
    byKey = true;
  };
  const onDragStart = (e) => {
    if (finger !== -1) e.preventDefault();
  };
  root.addEventListener("pointerdown", onDown);
  root.addEventListener("keydown", onKey, { capture: true });
  root.addEventListener("dragstart", onDragStart);
  const touchAction = root.style.touchAction;
  syncOrientation();
  const mo = new MutationObserver(() => syncOrientation());
  mo.observe(root, { attributes: true, attributeFilter: ["aria-orientation", "data-orientation"] });
  const io = new IntersectionObserver(([entry]) => {
    view.visible = entry.isIntersecting;
  });
  io.observe(root);
  const ro2 = new ResizeObserver(() => {
    syncOrientation();
    if (!active) sync2(false);
  });
  ro2.observe(root);
  engine2.add(view);
  return () => {
    engine2.remove(view);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    io.disconnect();
    ro2.disconnect();
    mo.disconnect();
    root.removeEventListener("pointerdown", onDown);
    root.removeEventListener("keydown", onKey, { capture: true });
    root.removeEventListener("dragstart", onDragStart);
    removeEventListener("pointermove", onMove);
    removeEventListener("pointerup", onUp);
    removeEventListener("pointercancel", onUp);
    clearTimeout(holdTimer);
    clearTimeout(graceTimer);
    fade2?.cancel();
    root.style.touchAction = touchAction;
    handle.sync = null;
    delete root.dataset.glassMoving;
    delete root.dataset.glassTraveling;
  };
}

// js/views.ts
var BADGE = "canvas[data-glass-badge]";
var LENS2 = "canvas[data-glass-lens]";
var BADGE_PROPS = ["data-badge-text", "data-badge-dot", "data-badge-speed", "data-badge-tint"];
var LENS_PROPS = ["data-lens-orientation", "data-lens-disabled"];
var LENS_VALUE = "data-lens-value";
var VIEW_ATTRIBUTES = ["data-glass-badge", ...BADGE_PROPS, "data-glass-lens", ...LENS_PROPS, LENS_VALUE];
var VIEW_CSS = `${BADGE}{position:absolute;max-width:none;pointer-events:none;width:0;height:0}
${LENS2}{position:absolute;z-index:30;max-width:none;pointer-events:none;width:0;height:0}`;
var attached3 = /* @__PURE__ */ new Map();
var kindOf2 = (c) => c.matches(BADGE) ? "badge" : c.matches(LENS2) ? "lens" : null;
function keyOf(c, kind) {
  return [kind, ...(kind === "badge" ? BADGE_PROPS : LENS_PROPS).map((n) => c.getAttribute(n) ?? "")].join("\0");
}
var number3 = (c, name, fallback) => {
  const v = c.getAttribute(name);
  const n = v === null || v.trim() === "" ? NaN : Number(v);
  return Number.isFinite(n) ? n : fallback;
};
function attach6(c, host, kind) {
  const st = c.style;
  st.position = "absolute";
  if (kind === "lens") st.zIndex = "30";
  st.maxWidth = "none";
  st.pointerEvents = "none";
  if (!st.width) st.width = "0";
  if (!st.height) st.height = "0";
  if (!c.hasAttribute("aria-hidden")) c.setAttribute("aria-hidden", "true");
  const a = { host, key: keyOf(c, kind), value: c.getAttribute(LENS_VALUE) };
  if (kind === "badge") {
    a.detach = attachBadge(c, {
      children: c.getAttribute("data-badge-text") ?? "",
      dotColor: c.getAttribute("data-badge-dot") ?? void 0,
      speed: number3(c, "data-badge-speed", 0.4),
      tint: number3(c, "data-badge-tint", 0.82)
    });
  } else {
    const o = c.getAttribute("data-lens-orientation");
    a.lens = { sync: null };
    a.detach = attachLens(
      c,
      {
        orientation: o === "horizontal" || o === "vertical" ? o : void 0,
        disabled: c.hasAttribute("data-lens-disabled") && c.getAttribute("data-lens-disabled") !== "false"
      },
      a.lens
    );
  }
  attached3.set(c, a);
}
function detach5(c) {
  const a = attached3.get(c);
  if (!a) return;
  attached3.delete(c);
  a.detach?.();
}
function syncView(c) {
  const a = attached3.get(c);
  const kind = c.isConnected ? kindOf2(c) : null;
  const host = c.parentElement;
  if (!kind || !host) return detach5(c);
  if (!a) return attach6(c, host, kind);
  if (a.host !== host || a.key !== keyOf(c, kind)) {
    detach5(c);
    return attach6(c, host, kind);
  }
  const value = c.getAttribute(LENS_VALUE);
  if (value !== a.value) {
    a.value = value;
    a.lens?.sync?.(true);
  }
}
function viewsIn(node, into) {
  if (!(node instanceof Element)) return;
  if (node instanceof HTMLCanvasElement && kindOf2(node)) into.add(node);
  for (const c of node.querySelectorAll(`${BADGE}, ${LENS2}`)) into.add(c);
}

// js/watch.ts
var started = false;
function syncCanvas(c) {
  sync(c);
  syncView(c);
  syncControl(c);
  syncPopupCanvas(c);
}
var CARD_CSS = "[data-glass-card]{--glass-card-tint:85%;--glass-card-tint-dark:62%;--glass-card-blur:3px}[data-glass-card][data-glass-dialog]{--glass-card-tint:60%;--glass-card-tint-dark:60%;--glass-card-blur:10.25px}[data-glass-dim]{--glass-dialog-dim:30%}";
function cancelOnCommandPeriod() {
  document.addEventListener(
    "keydown",
    (event) => {
      if (!event.metaKey || event.key !== ".") return;
      const pane = event.target instanceof Element ? event.target.closest("[data-glass-dialog]") : null;
      if (!pane) return;
      event.preventDefault();
      pane.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
    },
    { capture: true }
  );
}
function injectGlassStyles() {
  if (typeof document === "undefined" || document.querySelector("style[data-gleass]")) return;
  const style = document.createElement("style");
  style.setAttribute("data-gleass", "");
  style.textContent = `${GLASS_CSS}
${LAYER_CSS}
${VIEW_CSS}
${CONTROL_CSS}
${FIT_CSS}
${INPUT_CSS}
${SLIDE_CSS}
${POPUP_CSS2}
${GROUP_CSS}
${SWAP_CSS}
${CARD_CSS}
`;
  document.head.prepend(style);
}
function startGlass() {
  if (started || typeof document === "undefined") return;
  started = true;
  injectGlassStyles();
  cancelOnCommandPeriod();
  listenInputs();
  listenGroups();
  const root = document.documentElement;
  scanSwaps(root);
  for (const r of root.querySelectorAll(REVEAL)) syncReveal(r);
  for (const f of root.querySelectorAll("[data-glass-fit]")) syncFit(f);
  const hosts = /* @__PURE__ */ new Set();
  const errors = /* @__PURE__ */ new Set();
  inputsIn(root, hosts, errors);
  for (const h of hosts) syncInput(h);
  for (const e of errors) syncError(e);
  const slides2 = /* @__PURE__ */ new Set();
  slidesIn(root, slides2);
  const canvases = /* @__PURE__ */ new Set();
  layersIn(root, canvases);
  viewsIn(root, canvases);
  controlsIn(root, canvases);
  popupsIn(root, canvases);
  for (const c of canvases) syncCanvas(c);
  for (const s of slides2) syncSlide(s);
  new MutationObserver((records) => {
    swapMutations(records);
    const reveals = /* @__PURE__ */ new Set();
    const canvases2 = /* @__PURE__ */ new Set();
    const fits = /* @__PURE__ */ new Set();
    const hosts2 = /* @__PURE__ */ new Set();
    const errors2 = /* @__PURE__ */ new Set();
    const slides3 = /* @__PURE__ */ new Set();
    for (const r of records) {
      if (r.type === "attributes") {
        if (r.target instanceof HTMLCanvasElement) canvases2.add(r.target);
        else if (r.target instanceof HTMLElement) {
          reveals.add(r.target);
          wakeControl(r.target);
          wakeInput(r.target, r.attributeName);
          wakeSlide(r.target);
          wakePopup(r.target);
        }
        continue;
      }
      for (const n of [...r.addedNodes, ...r.removedNodes]) {
        revealsIn(n, reveals);
        layersIn(n, canvases2);
        viewsIn(n, canvases2);
        controlsIn(n, canvases2);
        popupsIn(n, canvases2);
      }
      for (const n of r.addedNodes) inputsIn(n, hosts2, errors2);
      slidesIn(r.target, slides3);
      if (r.addedNodes.length) fitsIn(r.target, fits);
    }
    for (const r of reveals) syncReveal(r);
    for (const f of fits) syncFit(f);
    for (const h of hosts2) syncInput(h);
    for (const e of errors2) syncError(e);
    for (const c of canvases2) syncCanvas(c);
    for (const s of slides3) syncSlide(s);
  }).observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [...LAYER_ATTRIBUTES, ...VIEW_ATTRIBUTES, ...CONTROL_ATTRIBUTES, ...REVEAL_ATTRIBUTES, ...INPUT_ATTRIBUTES, ...SLIDE_ATTRIBUTES, ...POPUP_ATTRIBUTES]
  });
}

// js/index.ts
init_engine();
export {
  GLASS_CSS,
  attachLayer,
  attachedLayers,
  followGlass,
  getGlassEngine,
  glassTempo,
  injectGlassStyles,
  lightGlass,
  setGlassTempo,
  startGlass,
  whenSettled
};
