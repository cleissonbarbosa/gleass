var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// vendor/liquid-glass/dom-snapshot.ts
function radiusOf(style, w, h) {
  const all = style.borderRadius;
  if (all && !all.includes("%") && !all.includes(" ") && !all.includes("/")) return Math.min(parseFloat(all) || 0, w / 2, h / 2);
  const first = style.borderTopLeftRadius;
  if (!first.includes("%") && !first.includes(" ") && first === style.borderTopRightRadius && first === style.borderBottomRightRadius && first === style.borderBottomLeftRadius)
    return Math.min(parseFloat(first) || 0, w / 2, h / 2);
  return CORNERS.map((corner) => {
    const [rx = "0", ry = rx] = style[`border${corner}Radius`].split(" ");
    return { x: Math.max(0, lengthOf(rx, w)), y: Math.max(0, lengthOf(ry, h)) };
  });
}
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
function isClean(source, key = "") {
  if (source instanceof HTMLCanvasElement && KNOWN_CLEAN.has(source)) return true;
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
  const head2 = first.replace(/\bin\s+[\w-]+(\s+\w+\s+hue)?/i, "").trim();
  const spaceOnly = head2 === "" && first !== "";
  if (gradient[2] === "linear") {
    let angle = Math.PI;
    let corner = "";
    let isDirection = spaceOnly;
    if (/^to\s/.test(head2)) {
      const v = /top/.test(head2) ? "t" : /bottom/.test(head2) ? "b" : "";
      const hz = /left/.test(head2) ? "l" : /right/.test(head2) ? "r" : "";
      if (v && hz) corner = v + hz;
      else angle = { t: 0, r: Math.PI / 2, b: Math.PI, l: Math.PI * 1.5 }[v || hz] ?? Math.PI;
      isDirection = true;
    } else if (/^-?[\d.]+(deg|grad|rad|turn)$/.test(head2)) {
      const n = parseFloat(head2);
      angle = head2.endsWith("turn") ? n * Math.PI * 2 : head2.endsWith("grad") ? n * Math.PI / 200 : head2.endsWith("rad") ? n : n * Math.PI / 180;
      isDirection = true;
    }
    const stops2 = parseStops(isDirection ? args.slice(1) : args, currentColor);
    return stops2 && { kind: "linear", repeating, stops: stops2, angle, corner };
  }
  const isShape = spaceOnly || /^(circle|ellipse|closest-|farthest-|at\s|-?[\d.]+(px|%))/.test(head2);
  const [shape = "", at = "center"] = isShape ? head2.split(/\s*\bat\s+/) : [];
  const size2 = shape.match(/-?[\d.]+(px|%)/g) ?? [];
  const stops = parseStops(isShape ? args.slice(1) : args, currentColor);
  return stops && {
    kind: "radial",
    repeating,
    stops,
    circle: /circle/.test(shape) || size2.length === 1,
    extent: /(closest|farthest)-(side|corner)/.exec(shape)?.[0] ?? "farthest-corner",
    size: size2,
    at
  };
}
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
    const fades2 = !isVisibleColor(stop.color);
    const fromBefore = fades2 && !!before && isVisibleColor(before.color);
    const toAfter = fades2 && !!after && isVisibleColor(after.color);
    if (fromBefore) list.push([p, clearOf(before.color)]);
    if (toAfter) list.push([p, clearOf(after.color)]);
    if (!fromBefore && !toAfter) list.push([p, stop.color]);
  });
  let from = list[0][0];
  let to = list[list.length - 1][0];
  const period = to - from;
  if (repeating && period > 1e-4) {
    const first = Math.floor(-from / period);
    const count2 = Math.ceil((reach - from) / period) - first;
    if (count2 > 200) return null;
    const one = list;
    list = [];
    for (let k = first; k < first + count2; k++) for (const [p, color] of one) list.push([p + k * period, color]);
    from += first * period;
    to = from + count2 * period;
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
    const size2 = sizes[n % sizes.length] ?? "auto";
    if (size2 === "cover" || size2 === "contain") {
      const k = (size2 === "cover" ? Math.max : Math.min)(area.w / tw, area.h / th);
      tw *= k;
      th *= k;
    } else {
      const [sw = "auto", sh = "auto"] = splitTop(size2, " ");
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
  let next2 = 0;
  lines.forEach((rect, i) => {
    let line = "";
    if (i === lines.length - 1) line = words.slice(next2).join(" ");
    else {
      while (next2 < words.length) {
        const candidate = line ? `${line} ${words[next2]}` : words[next2];
        if (line && ctx.measureText(candidate).width > rect.width + 1) break;
        line = candidate;
        next2++;
      }
    }
    if (!line || !isVisible(rect)) return;
    const lead = i === 0 && !rtl && /^\s/.test(raw) && rect.width - ctx.measureText(line).width > space * 0.5 ? space : 0;
    const baseline = rect.top - originY + (rect.height - (ascent + descent)) / 2 + ascent;
    ctx.fillText(line, rect.left - originX + lead, baseline);
  });
}
function blurBackdrop(ctx, box, radius, blurPx) {
  const matrix = ctx.getTransform();
  const scale = matrix.a;
  const scaleY = matrix.d;
  const left2 = Math.max(0, Math.floor(box.x * scale + matrix.e));
  const top = Math.max(0, Math.floor(box.y * scaleY + matrix.f));
  const w = Math.min(ctx.canvas.width, Math.ceil((box.x + box.w) * scale + matrix.e)) - left2;
  const h = Math.min(ctx.canvas.height, Math.ceil((box.y + box.h) * scaleY + matrix.f)) - top;
  if (w < 1 || h < 1) return;
  const pad = Math.ceil(blurPx * scale * 3);
  scratch ??= document.createElement("canvas");
  scratch.width = w + 2 * pad;
  scratch.height = h + 2 * pad;
  const copy = scratch.getContext("2d");
  if (!copy) return;
  copy.imageSmoothingEnabled = false;
  copy.drawImage(ctx.canvas, left2, top, w, h, pad, pad, w, h);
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
  ctx.clearRect(left2, top, w, h);
  ctx.filter = `blur(${blurPx * scale}px)`;
  ctx.drawImage(scratch, left2 - pad, top - pad);
  ctx.restore();
}
function maskOf(style, box) {
  const value = style.maskImage || style.webkitMaskImage;
  if (!value || value === "none" || !value.includes("gradient(")) return null;
  if (splitTop(value, ",").length !== 1) return null;
  const size2 = style.maskSize || "auto";
  const place3 = style.maskPosition || "0% 0%";
  if (size2 !== "auto" && size2 !== "auto auto" || !/^(0%|0px) (0%|0px)$/.test(place3)) return null;
  const sideways = /gradient\(\s*(to\s+(left|right)\s*,|(90|270|-90)deg)/.test(value);
  const span = sideways ? box.w : box.h;
  const text3 = value.replace(/calc\(\s*(-?[\d.]+)%\s*([+-])\s*([\d.]+)px\s*\)/g, (_, share, sign, px2) => `${span * Number(share) / 100 + (sign === "-" ? -1 : 1) * Number(px2)}px`);
  if (text3.includes("calc(")) return null;
  const image = parseImage(text3, style.color);
  return image && image.kind !== "url" ? image : null;
}
function paintMasked(ctx, box, mask, paint) {
  const matrix = ctx.getTransform();
  const left2 = Math.max(0, Math.floor(box.x * matrix.a + matrix.e));
  const top = Math.max(0, Math.floor(box.y * matrix.d + matrix.f));
  const w = Math.min(ctx.canvas.width, Math.ceil((box.x + box.w) * matrix.a + matrix.e)) - left2;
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
  before.drawImage(ctx.canvas, left2, top, w, h, 0, 0, w, h);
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
  after.drawImage(ctx.canvas, left2, top, w, h, 0, 0, w, h);
  try {
    for (const [side, mode] of [
      [before, "destination-out"],
      [after, "destination-in"]
    ]) {
      side.globalCompositeOperation = mode;
      side.setTransform(matrix.a, 0, 0, matrix.d, matrix.e - left2 + box.x * matrix.a, matrix.f - top + box.y * matrix.d);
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
  ctx.clearRect(left2, top, w, h);
  ctx.drawImage(pair[0], left2, top);
  ctx.globalCompositeOperation = "lighter";
  ctx.drawImage(pair[1], left2, top);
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
  const left2 = length(t[3] ?? t[1] ?? t[0], box.w);
  const w = Math.max(0, box.w - left2 - right);
  const h = Math.max(0, box.h - top - bottom);
  const shape = new Path2D();
  shape.roundRect(box.x + left2, box.y + top, w, h, Math.min(round ? length(round.trim().split(/\s+/)[0], Math.min(w, h)) : 0, w / 2, h / 2));
  return shape;
}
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
  const walk2 = (element, parentOpacity, isDeferred = false, style = getComputedStyle(element), measured) => {
    if (skip?.(element)) return;
    const display = style.display;
    if (display === "none" || style.visibility === "hidden") return;
    const opacity = parentOpacity * Number(style.opacity);
    if (opacity < 0.01) return;
    const position = isDeferred || element === root ? "" : style.position;
    if (position === "fixed" || position === "sticky") {
      deferred.push({ element, opacity: parentOpacity });
      found?.pinned.push(element);
      return;
    }
    const drawChildren = () => {
      const inFlexOrGrid = /flex|grid/.test(display);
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
        const position2 = childStyle.position;
        if (position2 !== "fixed" && position2 !== "sticky" && childStyle.display !== "contents") {
          rect2 = node.getBoundingClientRect();
          if (isEmpty(rect2) || !intersects(rect2)) continue;
        }
        const [layer, z] = layerOf(childStyle, inFlexOrGrid);
        children.push({ node, childStyle, layer, z, rect: rect2 });
      }
      children.sort((a, b) => a.layer - b.layer || a.z - b.z);
      for (const { node, childStyle, rect: rect2 } of children) {
        if (childStyle) walk2(node, opacity, false, childStyle, rect2);
        else if (node.nodeType === Node.TEXT_NODE) {
          ctx.globalAlpha = opacity;
          drawText(ctx, node, style, originX, originY, lang, intersects, range);
        }
      }
    };
    if (display === "contents") {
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
    let corners;
    const rounded = () => corners ??= radiusOf(style, rect.width, rect.height);
    const backdropBlur = /blur\(([\d.]+)px\)/.exec(style.backdropFilter);
    if (backdropBlur) blurBackdrop(ctx, box, rounded(), Number(backdropBlur[1]));
    ctx.globalAlpha = opacity;
    const hasBox = style.backgroundClip !== "text";
    const fill = hasBox ? style.backgroundColor : "";
    if (hasBox && isVisibleColor(fill)) {
      ctx.beginPath();
      ctx.roundRect(box.x, box.y, box.w, box.h, rounded());
      ctx.fillStyle = fill;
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
      ctx.roundRect(box.x, box.y, box.w, box.h, rounded());
      ctx.clip();
      paintBackgrounds(ctx, style, area, bounds, onStale);
      ctx.restore();
    }
    if (style.borderWidth !== "0px") {
      const sides = SIDES.map((side) => ({ width: parseFloat(style[`border${side}Width`]) || 0, line: style[`border${side}Style`], color: style[`border${side}Color`] }));
      const [top, right, bottom, left2] = sides.map((side) => side.width);
      const even = sides.every((side) => side.width === top && side.line === sides[0].line && side.color === sides[0].color);
      const outer = [[box.x, box.y], [box.x + box.w, box.y], [box.x + box.w, box.y + box.h], [box.x, box.y + box.h]];
      const inner = [[box.x + left2, box.y + top], [box.x + box.w - right, box.y + top], [box.x + box.w - right, box.y + box.h - bottom], [box.x + left2, box.y + box.h - bottom]];
      sides.forEach(({ width, line, color }, i) => {
        if (!(width > 0) || line === "none" || !isVisibleColor(color) || even && i > 0) return;
        ctx.save();
        ctx.beginPath();
        if (even) ctx.roundRect(box.x + width / 2, box.y + width / 2, box.w - width, box.h - width, insetRadius(rounded(), width / 2));
        else {
          const [a, b, c, d] = [outer[i], outer[(i + 1) % 4], inner[(i + 1) % 4], inner[i]];
          if (isRounded(rounded())) {
            ctx.roundRect(box.x, box.y, box.w, box.h, rounded());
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
      if (isLoaded(image, onStale) && isClean(image, src)) drawFitted(ctx, image, image.naturalWidth, image.naturalHeight, box, rounded(), style);
      return;
    }
    if (element instanceof HTMLVideoElement) {
      if (element.readyState >= 2 && element.videoWidth && isClean(element, element.currentSrc)) drawFitted(ctx, element, element.videoWidth, element.videoHeight, box, rounded(), style);
      return;
    }
    const clips = element !== root && style.overflow !== "visible" && element !== document.body && element !== document.documentElement;
    if (clips) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(box.x, box.y, box.w, box.h, rounded());
      ctx.clip();
    }
    drawChildren();
    if (clips) ctx.restore();
  };
  walk2(root, 1);
  for (let i = 0; i < deferred.length; i++) {
    if (pinnedIn) {
      const rect = deferred[i].element.getBoundingClientRect();
      if (!(rect.right > pinnedIn.left && rect.left < pinnedIn.right && rect.bottom > pinnedIn.top && rect.top < pinnedIn.bottom)) continue;
    }
    walk2(deferred[i].element, deferred[i].opacity, true);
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
var CORNERS, isRounded, insetRadius, isVisibleColor, lengthOf, KNOWN_CLEAN, verdicts, waiting, isSameOrigin, copies, svgCache, svgTaints, parsed, scratch, maskScratch, maskDepth, SIDES, past, isEmpty, locale;
var init_dom_snapshot = __esm({
  "vendor/liquid-glass/dom-snapshot.ts"() {
    "use strict";
    CORNERS = ["TopLeft", "TopRight", "BottomRight", "BottomLeft"];
    isRounded = (radius) => typeof radius === "number" ? radius > 0 : radius.some((corner) => corner.x > 0 && corner.y > 0);
    insetRadius = (radius, by) => typeof radius === "number" ? Math.max(0, radius - by) : radius.map((corner) => ({ x: Math.max(0, corner.x - by), y: Math.max(0, corner.y - by) }));
    isVisibleColor = (color) => !!color && color !== "transparent" && !/rgba\(.*,\s*0\)$/.test(color) && !/\/\s*0\)$/.test(color);
    lengthOf = (token, span) => token.endsWith("%") ? span * parseFloat(token) / 100 : parseFloat(token) || 0;
    KNOWN_CLEAN = /* @__PURE__ */ new WeakSet();
    verdicts = /* @__PURE__ */ new WeakMap();
    waiting = /* @__PURE__ */ new WeakMap();
    isSameOrigin = (src) => {
      try {
        const url = new URL(src, location.href);
        return url.protocol === "data:" || url.protocol === "blob:" || url.origin === location.origin;
      } catch {
        return false;
      }
    };
    copies = /* @__PURE__ */ new Map();
    svgCache = /* @__PURE__ */ new WeakMap();
    svgTaints = false;
    parsed = /* @__PURE__ */ new Map();
    maskScratch = [];
    maskDepth = 0;
    SIDES = ["Top", "Right", "Bottom", "Left"];
    past = (p, q) => [2 * p[0] - q[0], 2 * p[1] - q[1]];
    isEmpty = (rect) => rect.width <= 0 || rect.height <= 0 || rect.width <= 1 && rect.height <= 1;
  }
});

// vendor/liquid-glass/engine.ts
function stepSpring(s, target, { omega, zeta }, dt) {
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
function cohesionSoftness(height2) {
  if (!COHESION.on) return 0;
  return Math.min(Math.max(COHESION.reach * height2, COHESION.reachMin), Math.max(COHESION.reachMin, COHESION.reachMax));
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
    if (isVisibleColor2(c)) return c;
  }
  return getComputedStyle(document.documentElement).colorScheme.includes("dark") ? "black" : "white";
}
function createEngine(glCanvas = document.createElement("canvas"), views = /* @__PURE__ */ new Set(), drivers = /* @__PURE__ */ new Set()) {
  const gl = glCanvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!gl) return null;
  const compile2 = (type, src) => {
    const s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const vs = compile2(gl.VERTEX_SHADER, VERTEX);
  const fs = compile2(gl.FRAGMENT_SHADER, FRAGMENT);
  const program2 = gl.createProgram();
  if (!vs || !fs || !program2) return null;
  gl.attachShader(program2, vs);
  gl.attachShader(program2, fs);
  const attr = 0;
  gl.bindAttribLocation(program2, attr, "a");
  gl.linkProgram(program2);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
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
  const GLANCE_LEVEL = 2;
  const GLANCE_APART = 2;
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
`;
  const apartShader = compile2(gl.FRAGMENT_SHADER, APART);
  const apartProgram = gl.createProgram();
  if (apartShader && apartProgram) {
    gl.attachShader(apartProgram, vs);
    gl.attachShader(apartProgram, apartShader);
    gl.bindAttribLocation(apartProgram, attr, "a");
    gl.linkProgram(apartProgram);
  }
  let apart;
  const apartOf = () => {
    if (apart !== void 0) return apart;
    if (!apartShader || !apartProgram) return apart = null;
    if (parallel && !gl.getProgramParameter(apartProgram, parallel.COMPLETION_STATUS_KHR)) return null;
    const fbo = gl.createFramebuffer();
    const rb = gl.createRenderbuffer();
    if (!gl.getProgramParameter(apartProgram, gl.LINK_STATUS) || !fbo || !rb) return apart = null;
    gl.useProgram(apartProgram);
    gl.uniform1i(gl.getUniformLocation(apartProgram, "uWas"), 4);
    gl.uniform1i(gl.getUniformLocation(apartProgram, "uNext"), 5);
    gl.uniform1f(gl.getUniformLocation(apartProgram, "uApart"), (GLANCE_APART + 0.5) / 255);
    const level = gl.getUniformLocation(apartProgram, "uLevel");
    gl.useProgram(program2);
    return apart = { program: apartProgram, level, fbo, rb, w: 0, h: 0 };
  };
  const glancing = /* @__PURE__ */ new WeakMap();
  const glanceBack = (a) => {
    const g = glancing.get(a);
    if (!g || !gl.getQueryParameter(g.query, gl.QUERY_RESULT_AVAILABLE)) return;
    glancing.delete(a);
    const apart2 = gl.getQueryParameter(g.query, gl.QUERY_RESULT);
    gl.deleteQuery(g.query);
    if (!apart2 && a.since === g.since) settle(a);
  };
  const glanceLater = (a, devW, devH) => {
    const asked = glancing.get(a);
    if (asked) {
      gl.deleteQuery(asked.query);
      glancing.delete(a);
    }
    const m = apartOf();
    if (!m || !a.was.tex || !a.next.tex) return;
    const level = Math.min(GLANCE_LEVEL, Math.floor(Math.log2(Math.max(a.w, a.h))));
    const w = Math.max(1, a.w >> level);
    const h = Math.max(1, a.h >> level);
    gl.bindFramebuffer(gl.FRAMEBUFFER, m.fbo);
    if (m.w < w || m.h < h) {
      m.w = Math.max(m.w, w);
      m.h = Math.max(m.h, h);
      gl.bindRenderbuffer(gl.RENDERBUFFER, m.rb);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, m.w, m.h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, m.rb);
    }
    const query = gl.createQuery();
    if (query) {
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, a.was.tex);
      gl.activeTexture(gl.TEXTURE5);
      gl.bindTexture(gl.TEXTURE_2D, a.next.tex);
      gl.viewport(0, 0, w, h);
      gl.useProgram(m.program);
      gl.uniform1i(m.level, level);
      gl.beginQuery(gl.ANY_SAMPLES_PASSED, query);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.endQuery(gl.ANY_SAMPLES_PASSED);
      gl.useProgram(program2);
      gl.viewport(0, 0, devW, devH);
      glancing.set(a, { query, since: a.since });
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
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
    const shader = compile2(gl.FRAGMENT_SHADER, MIX);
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
    gl.useProgram(program2);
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
    gl.useProgram(program2);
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
  const FROST_PASS = { area: 15e4, sigma: 5, texel: 2.5, most: 3 };
  let frostPassAt = null;
  let linked = false;
  const ready = () => {
    if (gl.isContextLost()) return false;
    if (linked !== false) return linked === true;
    if (parallel && !gl.getProgramParameter(program2, parallel.COMPLETION_STATUS_KHR)) return false;
    if (!gl.getProgramParameter(program2, gl.LINK_STATUS)) {
      if (gl.isContextLost()) return false;
      linked = null;
      engine = null;
      teardown();
      for (const s of [vs, fs]) if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn("[liquid-glass] shader failed to compile", gl.getShaderInfoLog(s));
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      return false;
    }
    linked = true;
    gl.useProgram(program2);
    gl.uniform1i(gl.getUniformLocation(program2, "uBack"), 0);
    gl.uniform1i(gl.getUniformLocation(program2, "uFront"), 1);
    gl.uniform1i(gl.getUniformLocation(program2, "uAround"), 2);
    gl.uniform1i(gl.getUniformLocation(program2, "uFrostPic"), 3);
    frostPassAt = gl.getUniformLocation(program2, "uFrostPass");
    for (const v of views) v.dirty = true;
    return true;
  };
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
    if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program2, name));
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
    return stepSpring(s.glow, target, held2 ? { omega: 2 * Math.PI / Math.max(LIGHT.rise, 0.01), zeta: clamp(1 - LIGHT.riseBounce, 0.05, 1) } : { omega: 2 * Math.PI / Math.max(LIGHT.fade, 0.01), zeta: 1 }, dt);
  };
  const CHOICES = ":is([role=option],[role=menuitem],[data-glass-item],[data-glass-pick])";
  const flashes = /* @__PURE__ */ new Map();
  const flashTune = (small, brief = false) => {
    if (brief) return { ...flashTune(small), ...GLOW_BRIEF };
    if (small <= 0) return GLOW;
    if (small >= 1) return GLOW_SMALL;
    const mixed = { ...GLOW };
    for (const name of Object.keys(mixed)) mixed[name] = lerp(GLOW[name], GLOW_SMALL[name], small);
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
    const a = stepSpring(f.glow, lit ? f.level : 0, { omega: lit ? tune.riseSpeed : tune.fadeSpeed, zeta: 1 }, dt);
    const b = stepSpring(f.spread, lit || f.glow.x > 4e-3 ? 1 : 0, { omega: tune.spreadSpeed, zeta: 1 }, dt);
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
  const pulls2 = /* @__PURE__ */ new Map();
  const pulledOf = (v) => {
    let p = pulls2.get(v);
    if (!p) pulls2.set(v, p = { x: { x: 0, v: 0 }, y: { x: 0, v: 0 }, by: null, driftX: 0, driftY: 0, own: null, moved: "", scaled: "" });
    return p;
  };
  const restOf = (host, p) => {
    const r = host.getBoundingClientRect();
    return { x: r.left + r.width / 2 - p.x.x, y: r.top + r.height / 2 - p.y.x };
  };
  const letGo2 = (v, p) => {
    p.by = null;
    v.held = false;
  };
  const stepPull = (v, dt, still2) => {
    const p = pulls2.get(v);
    if (!p && v.grow === void 0) return false;
    const host = hostOf(v);
    if (!host) return false;
    const s = p ?? pulledOf(v);
    if (s.by && (v.pull !== true || !PULL.on)) letGo2(v, s);
    let sx = 1;
    let sy = 1;
    let moving = false;
    if (still2) {
      s.x.x = s.x.v = s.y.x = s.y.v = s.driftX = s.driftY = 0;
    } else if (s.by || s.x.x !== 0 || s.y.x !== 0 || s.x.v !== 0 || s.y.v !== 0 || s.driftX !== 0 || s.driftY !== 0) {
      const w = Math.max(host.offsetWidth, 1);
      const h = Math.max(host.offsetHeight, 1);
      const size2 = Math.max(w, h);
      const small = size2 <= PULL.smallUntil;
      let tx = 0;
      let ty = 0;
      const by = s.by;
      if (by) {
        const at2 = restOf(host, s);
        const dx = small ? by.nowX - by.x - (at2.x - by.cx) : by.nowX - clamp(by.nowX, at2.x - w / 2, at2.x + w / 2);
        const dy = small ? by.nowY - by.y - (at2.y - by.cy) : by.nowY - clamp(by.nowY, at2.y - h / 2, at2.y + h / 2);
        const limit = small ? PULL.smallReach + PULL.smallReachPerPx * size2 : Math.min(PULL.reachMax, PULL.reach + PULL.reachPerPx * size2);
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
      const spring2 = by ? { omega: 2 * Math.PI / (PULL.follow + PULL.followPerPx * by.size), zeta: 1 } : { omega: 2 * Math.PI / PULL.release, zeta: 1 - PULL.releaseBounce };
      const mx = stepSpring(s.x, tx, spring2, dt);
      const my = stepSpring(s.y, ty, spring2, dt);
      const most = small ? PULL.smallStretchMax : PULL.stretchMax;
      const along2 = (pull, length, drift) => Math.min(most, PULL.stretch * Math.abs(pull.x) / length + PULL.stretchPerSpeed * Math.abs(pull.v) + PULL.stretchPerDrift * Math.abs(drift));
      const kx = along2(s.x, w, s.driftX);
      const ky = along2(s.y, h, s.driftY);
      sx = (1 + kx) / Math.sqrt(1 + ky);
      sy = (1 + ky) / Math.sqrt(1 + kx);
      moving = !!by || mx || my || s.driftX !== 0 || s.driftY !== 0;
    }
    const on = Math.abs(s.x.x) > 0.01 || Math.abs(s.y.x) > 0.01;
    const px2 = `${s.x.x.toFixed(3)}px`;
    const py = `${s.y.x.toFixed(3)}px`;
    const moved = !on ? "" : s.own ? `calc(${s.own[0]} + ${px2}) calc(${s.own[1] ?? "0px"} + ${py})` : `${px2} ${py}`;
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
    const aim2 = mix2 > 0 && d > 0.5 ? Math.round(Math.atan2(dy, dx) * (360 / Math.PI)) * Math.PI / 360 : -Math.PI / 2;
    return { aim: aim2, mix: mix2 };
  };
  const shineOf = (lit, m) => {
    const shine = LIGHT.on && m.pointerLight !== false ? clamp(lit.glow.x) : 0;
    if (shine <= 0) return null;
    const pageL = 0.2126 * m.surface[0] + 0.7152 * m.surface[1] + 0.0722 * m.surface[2];
    const side = lit.onBlob && lit.blob ? Math.max(lit.blob.hx, lit.blob.hy) : Math.max(m.hx, m.hy);
    const span = clamp(LIGHT.size * 2 * side, LIGHT.sizeMin, Math.max(LIGHT.sizeMin, LIGHT.sizeMax));
    return [lit.x, lit.y, span, shine * clamp(lerp(LIGHT.strengthDark, LIGHT.strength, smooth(0.25, 0.6, pageL)))];
  };
  const NEAR2 = 4;
  const NEAR_NAMES = Array.from(
    { length: NEAR2 },
    (_, i) => ["uNear", "uNearShape", "uNearTint", "uNearLine", "uNearLook", "uNearShade", "uNearMirror", "uNearGlow", "uNearLight"].map((name) => `${name}[${i}]`)
  );
  const NEAR_PAIR = Array.from({ length: NEAR2 }, (_, i) => `uNearPair[${i}]`);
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
    const band2 = m.refraction ? (m.band ?? 0) * m.unit : 0;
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
      fr: Math.min(Math.max(radius, band2), Math.max(0, Math.min(m.hx, m.hy) - 0.5)) * g,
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
      for (const { b, k, join } of found.slice(0, NEAR2)) {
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
  const PART2 = { grain: 32, most: 0.85 };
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
    const span = (lo, hi, size2) => {
      const from = Math.max(0, Math.floor(clamp(lo * dpr, 0, size2) - reach));
      const to = Math.min(size2, Math.ceil(clamp(hi * dpr, 0, size2) + reach));
      const length = Math.min(size2, Math.ceil((to - from) / PART2.grain) * PART2.grain);
      return [Math.max(0, Math.min(from, size2 - length)), length];
    };
    const [x, w] = span(m.cx + Math.min(0, s * (m.bodyX - hx)) - push, m.cx + Math.max(0, s * (m.bodyX + hx)) + push, devW);
    const [y, h] = span(m.cy - s * hy - push, m.cy + s * hy + push, devH);
    return w * h < PART2.most * devW * devH ? { x, y, w, h } : null;
  };
  const holds = (held2, part2) => !held2 || !!part2 && held2.x <= part2.x && held2.y <= part2.y && held2.x + held2.w >= part2.x + part2.w && held2.y + held2.h >= part2.y + part2.h;
  const SHOWN2 = { pad: 3, most: 0.85 };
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
    const x0 = Math.max(0, Math.floor((cx - side) * k) - SHOWN2.pad);
    const x1 = Math.min(devW, Math.ceil((cx + side) * k) + SHOWN2.pad);
    const y0 = Math.max(0, Math.floor((cy - up) * k) - SHOWN2.pad);
    const y1 = Math.min(devH, Math.ceil((cy + down) * k) + SHOWN2.pad);
    if (!(x1 > x0 && y1 > y0)) return null;
    return (x1 - x0) * (y1 - y0) < SHOWN2.most * devW * devH ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
  };
  const draw = (v, refresh, repaint, read3, kept = false, lightOnly = false) => {
    const m = read3 !== void 0 ? read3 : v.lens(refresh);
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
      glanceBack(a);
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
        const same2 = a.pic.tex !== null && a.w === aw && a.h === ah && a.reach === reach;
        if (same2 && over > 0 && mixerOf()) {
          begun = true;
          a.since = now2;
          a.over = over;
          a.even = !!f.live;
          a.dx = (m.left - a.left) * AROUND_SCALE / aw;
          a.dy = -(m.top - a.top) * AROUND_SCALE / ah;
        } else if (!same2) a.since = 0;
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
    const band2 = r ? bezel ? bezel.depth / unit : m.band ?? 0 : 0;
    set("uBand", band2);
    const field2 = (corner) => Math.min(Math.max(corner, band2), Math.max(0, (Math.min(m.hx, m.hy) - 0.5) / unit));
    set("uFieldRadius", field2(radius));
    const [tl, tr, br, bl] = m.corners ? m.corners.map((corner) => Math.max(0, Math.min(corner, m.hx - 0.5, m.hy - 0.5) / unit)) : [radius, radius, radius, radius];
    set("uCorners", tl, tr, br, bl);
    set("uFieldCorners", field2(tl), field2(tr), field2(br), field2(bl));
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
    const look2 = mat?.color ?? m.color;
    set("uBlobLook", look2[0], look2[1], look2[2], Math.max(0, mat?.saturation ?? m.tune?.saturation ?? 1));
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
    const { aim: aim2, mix: lightMix } = aimOf(m);
    set("uLightDir", Math.cos(aim2), Math.sin(aim2));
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
    const count2 = near ? Math.min(NEAR2, near.length / NEAR_VALUES) : 0;
    set("uNearCount", count2);
    if (count2) set("uNearFade", Math.max(0.01, COHESION.lightFade));
    for (let i = 0; i < count2; i++) {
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
    if (picture && begun) glanceLater(picture, devW, devH);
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
    const only = shownOf(m, dpr, devW, devH, count2, !!glow?.halo);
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
  const stepDrivers = (dt) => {
    let moving = false;
    for (const step3 of [...drivers]) {
      if (step3(dt)) moving = true;
      else drivers.delete(step3);
    }
    return moving;
  };
  let coasting = false;
  let coastedAt = 0;
  let resumed = false;
  const coast = (now2) => {
    if (resumed) return;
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
    if (!ready()) {
      if (dead) return;
      stepDrivers(dt);
      wake();
      return;
    }
    const still2 = reduced2.matches;
    const target = pointer2.active && !still2 ? 1 : 0;
    const before = pointer2.mix;
    pointer2.mix += (target - pointer2.mix) * Math.min(1, dt * 6);
    if (Math.abs(pointer2.mix - target) < 2e-3) pointer2.mix = target;
    const relight = pointer2.moved || pointer2.mix !== before;
    pointer2.moved = false;
    let running2 = pointer2.mix !== target;
    busy = ranLast || running2;
    if (stepDrivers(dt)) running2 = busy = true;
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
      const pulled2 = stepPull(v, dt, still2);
      const moving = stepped || pulled2;
      const lit = stepLight(v, dt, still2);
      const flashing = stepFlash(v, dt, still2);
      const glowing = lit || flashing;
      if (moving || glowing) running2 = busy = true;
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
    if (relit) running2 = true;
    relit = false;
    if (running2) for (const a of pictured) a.busy = true;
    pictured.length = 0;
    ranLast = running2;
    if (running2) wake();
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
  const listeners = new AbortController();
  const { signal } = listeners;
  const listenWindow = (type, listener, options) => window.addEventListener(type, listener, { ...typeof options === "boolean" ? { capture: options } : options, signal });
  const scrolling = { at: 0, timer: 0, boxes: /* @__PURE__ */ new Set(), beside: /* @__PURE__ */ new Set() };
  const rested = () => {
    const left2 = AROUND_REST - (performance.now() - scrolling.at);
    if (left2 > 1) {
      scrolling.timer = window.setTimeout(rested, left2);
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
  listenWindow(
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
  listenWindow(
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
  }, { signal });
  listenWindow(
    "pointerdown",
    (e) => {
      if (!PULL.on || e.button !== 0 || reduced2.matches || !(e.target instanceof Node) || HANDED_ON.has(e)) return;
      let held2 = null;
      let heldHost = null;
      for (const v of views) {
        const host = hostOf(v);
        if (v.pull !== true || !host || !host.contains(e.target) || host.matches(':disabled, [data-disabled], [aria-disabled="true"]')) continue;
        if (pulls2.get(v)?.by) return;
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
  listenWindow(
    "pointermove",
    (e) => {
      for (const p of pulls2.values()) {
        if (p.by?.id !== e.pointerId) continue;
        p.by.nowX = e.clientX;
        p.by.nowY = e.clientY;
        wake();
      }
    },
    { passive: true, capture: true }
  );
  const unhold = (e) => {
    for (const [v, p] of pulls2) {
      if (p.by?.id !== e.pointerId) continue;
      letGo2(v, p);
      wake();
    }
  };
  listenWindow("pointerup", unhold, { passive: true, capture: true });
  listenWindow("pointercancel", unhold, { passive: true, capture: true });
  const lightMoved = () => {
    pointer2.moved = true;
    wake();
  };
  listenWindow(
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
  listenWindow(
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
  listenWindow("pointerup", lift, { passive: true, capture: true });
  listenWindow("pointercancel", lift, { passive: true, capture: true });
  listenWindow(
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
  listenWindow("pointerup", unflash, { passive: true, capture: true });
  listenWindow("pointercancel", unflash, { passive: true, capture: true });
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
  listenWindow("keydown", flashKey, true);
  listenWindow("keyup", flashKey, true);
  listenWindow(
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
  listenWindow("keydown", key, true);
  listenWindow("keyup", key, true);
  listenWindow(
    "focusout",
    () => {
      for (const s of lights.values()) s.key = false;
      wake();
    },
    true
  );
  const themeObserver = new MutationObserver(invalidateAll);
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "data-theme", "style"]
  });
  themeObserver.observe(document.body, { attributes: true, attributeFilter: ["data-theme"], subtree: true });
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", invalidateAll, { signal });
  listenWindow("resize", invalidateAll, { passive: true });
  const teardown = () => {
    dead = true;
    listeners.abort();
    themeObserver.disconnect();
    cancelAnimationFrame(raf);
    clearTimeout(scrolling.timer);
    for (const a of mirrored.values()) clearTimeout(a.timer);
    for (const v of views) {
      v.near = v.pulled = v.around = void 0;
      v.lost();
      v.ctx.clearRect(0, 0, v.canvas.width, v.canvas.height);
    }
    for (const [v, p] of pulls2) {
      const host = hostOf(v);
      v.held = false;
      if (host && p.moved) host.style.translate = "";
      if (host && p.scaled) host.style.scale = "";
    }
    pulls2.clear();
    startCoast();
  };
  glCanvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    teardown();
    glCanvas.addEventListener("webglcontextrestored", () => {
      if (!engine) return;
      const next2 = createEngine(glCanvas, views, drivers);
      if (!next2) {
        engine = null;
        return;
      }
      resumed = true;
      Object.assign(engine, next2);
      for (const v of views) {
        v.dirty = true;
        v.restored?.();
      }
      next2.wake();
    }, { once: true });
  }, { signal });
  return {
    add: (v) => {
      views.add(v);
      KNOWN_CLEAN.add(v.canvas);
      if (dead) v.lost();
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
      const pulled2 = pulls2.get(v);
      if (pulled2) {
        pulls2.delete(v);
        v.held = false;
        const host = hostOf(v);
        if (host && pulled2.moved) host.style.translate = "";
        if (host && pulled2.scaled) host.style.scale = "";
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
    drive: (step3) => {
      drivers.add(step3);
      if (dead) startCoast();
      else wake();
      return () => void drivers.delete(step3);
    },
    resolveColor
  };
}
function getGlassEngine() {
  if (typeof window === "undefined") return null;
  if (engine === void 0) engine = createEngine();
  return engine;
}
var GLOW, MIRROR, GLOW_SMALL, GLOW_BRIEF, MORPH_GLOW, MORPH_GLOW_SMALL, LIGHT, SPRINGS, PULL, COHESION, BUD, HANDED_ON, QUICK, tempoNow, tempoListeners, glassTempo, tempoOf, TEMPO_CSS, GOOEY, MORPH, MENU, lerp, clamp, smooth, mixRgb, rgbCss, isVisibleColor2, DESIGN_HEIGHT, DROP_NAMES, VERTEX, MIX, FRAGMENT, engine;
var init_engine = __esm({
  "vendor/liquid-glass/engine.ts"() {
    "use strict";
    init_dom_snapshot();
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
       * The pace of the opening, a spring's period in seconds (`open`) and its bounce: what lies on
       * the glass follows it (the label, the content, the frost, the corners). 0.94 settles in about
       * 0.59 s, as Popover's shape does.
       */
      open: 0.94,
      openBounce: 0.18,
      /** Closing: one spring for everything. 0.56 settles in about 0.42 s, as Popover's closing does. */
      close: 0.56,
      closeBounce: 0.1,
      /**
       * The shape, opening, along the way to the menu: the edge that leads (`reach`, a period in
       * seconds, and how far past the menu it lands, `reachBounce`) and the size (`size`,
       * `sizeBounce`). The size is there first and the edge lands past its place, so the whole body
       * is thrown past the menu and comes back.
       */
      reach: 0.43,
      reachBounce: 0.47,
      size: 0.33,
      sizeBounce: 0,
      /** The same across it: slower, and only a little past the menu. */
      reachAcross: 0.54,
      reachAcrossBounce: 0.28,
      sizeAcross: 0.58,
      sizeAcrossBounce: 0.2,
      /**
       * On the way the corners stay round: no tighter than `round` × the shape's shorter side (0.5: a
       * pill), until the pace is `roundFrom` of the way (0–1), easing to the menu's own corners by `roundUntil`.
       */
      round: 0.5,
      roundFrom: 0.55,
      roundUntil: 0.85,
      /** The control's label goes between these two points of the way (0–1), softening by `labelBlur` CSS px. */
      labelFrom: 0.01,
      labelTo: 0.12,
      labelBlur: 3,
      /** The menu's content shows between these two points, coming out of a blur of `contentBlur` CSS px (0 = none: the cheapest). */
      contentFrom: 0.3,
      contentTo: 0.7,
      /** Closing, the content does not wait for the glass: it is gone this long (seconds) after the close begins. */
      closeFade: 0.12,
      contentBlur: 8,
      /**
       * The content shows larger than it is by `contentZoom` (0.2: a fifth), from the edge by the
       * control, and is its own size by the end of the way; it starts to settle `contentZoomFrom` of the way along.
       */
      contentZoom: 0.22,
      contentZoomFrom: 0.45,
      /** The control's glass (clear, lit) gives way to the card's between these two points. */
      frostFrom: 0,
      frostTo: 0.3
    };
    lerp = (a, b, t) => a + (b - a) * t;
    clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
    smooth = (a, b, v) => {
      const t = clamp((v - a) / (b - a));
      return t * t * (3 - 2 * t);
    };
    mixRgb = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    rgbCss = (c) => `rgb(${Math.round(c[0] * 255)} ${Math.round(c[1] * 255)} ${Math.round(c[2] * 255)})`;
    isVisibleColor2 = (c) => !!c && c !== "transparent" && !/rgba\(.*,\s*0\)$/.test(c) && !/\/\s*0\)$/.test(c);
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
  let generation = 0;
  async function setUp() {
    const own = ++generation;
    const parallel = gl.getExtension("KHR_parallel_shader_compile");
    const compile2 = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };
    const vs = compile2(gl.VERTEX_SHADER, VERTEX2);
    const fs = compile2(gl.FRAGMENT_SHADER, FRAGMENT2);
    const program2 = gl.createProgram();
    gl.attachShader(program2, vs);
    gl.attachShader(program2, fs);
    gl.bindAttribLocation(program2, 0, "aPos");
    gl.bindAttribLocation(program2, 1, "aUv");
    gl.linkProgram(program2);
    if (parallel) while (own === generation && !gl.isContextLost() && !gl.getProgramParameter(program2, parallel.COMPLETION_STATUS_KHR)) await new Promise((done) => requestAnimationFrame(done));
    if (own !== generation || gl.isContextLost()) return false;
    if (!gl.getProgramParameter(program2, gl.LINK_STATUS)) {
      if (gl.isContextLost()) return false;
      for (const sh of [vs, fs]) if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.warn("[liquid-glass] control shader failed to compile", gl.getShaderInfoLog(sh));
      throw new Error("The glass shader did not link");
    }
    gl.useProgram(program2);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, QUAD, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
    const lens = gl.getUniformBlockIndex(program2, "Lens");
    gl.uniformBlockBinding(program2, lens, 0);
    const offsets = gl.getActiveUniforms(program2, gl.getUniformIndices(program2, [...UNIFORMS]), gl.UNIFORM_OFFSET);
    at = Object.fromEntries(UNIFORMS.map((name, i) => [name, offsets[i] / 4]));
    block = new Float32Array(gl.getActiveUniformBlockParameter(program2, lens, gl.UNIFORM_BLOCK_DATA_SIZE) / 4);
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, gl.createBuffer());
    gl.bufferData(gl.UNIFORM_BUFFER, block.byteLength, gl.DYNAMIC_DRAW);
    gl.uniform1i(gl.getUniformLocation(program2, "uBack"), 0);
    gl.uniform1i(gl.getUniformLocation(program2, "uFront"), 1);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    alive = true;
    return true;
  }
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
    for (const v of views) v.canvas.removeAttribute("data-glass-painted");
  });
  glCanvas.addEventListener("webglcontextrestored", () => {
    for (const v of views) {
      v.bgTex = v.fgTex = null;
      v.dirty = true;
    }
    glW = glCanvas.width;
    glH = glCanvas.height;
    void setUp().then((ok) => {
      if (!ok) return;
      for (const v of views) v.dirty = true;
      wake();
    }).catch((error) => console.warn("Liquid glass renderer unavailable after restore", error));
  });
  await setUp();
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
      moving = stepSpring(l.glow, target, held ? { omega: 2 * Math.PI / Math.max(LIGHT.rise, 0.01), zeta: Math.min(1, Math.max(0.05, 1 - LIGHT.riseBounce)) } : { omega: 2 * Math.PI / Math.max(LIGHT.fade, 0.01), zeta: 1 }, dt);
    }
    const shine = Math.min(1, Math.max(0, l.glow.x));
    const strength = themeOf(v.canvas) === "dark" ? LIGHT.strengthDark : LIGHT.strength;
    const span = Math.min(Math.max(LIGHT.sizeMin, LIGHT.sizeMax), Math.max(LIGHT.sizeMin, LIGHT.size * 2 * Math.max(v.lensHx, v.lensHy) * spec.unit));
    const next2 = shine > 0 ? [l.x / spec.unit, l.y / spec.unit, span / spec.unit, shine * Math.min(1, Math.max(0, strength))] : [0, 0, 1, 0];
    const changed = next2[0] !== u[0] || next2[1] !== u[1] || next2[2] !== u[2] || next2[3] !== u[3];
    if (changed) for (let i = 0; i < 4; i++) u[i] = next2[i];
    return { changed, moving };
  }
  function aimLight(v, spec) {
    const rect = v.canvas.getBoundingClientRect();
    const dx = pointer2.x - (rect.left + v.lensX * spec.unit);
    const dy = pointer2.y - (rect.top + v.lensY * spec.unit);
    const d = Math.hypot(dx, dy);
    const aim2 = d > 0.5 ? Math.round(Math.atan2(dy, dx) * (360 / Math.PI)) : v.aim;
    const mix = spec.cursorLight ? pointer2.mix : 0;
    const same2 = mix === v.u.lightMix && (mix === 0 || aim2 === v.aim);
    if (aim2 !== v.aim) {
      v.aim = aim2;
      v.u.lightDir[0] = Math.cos(aim2 * Math.PI / 360);
      v.u.lightDir[1] = Math.sin(aim2 * Math.PI / 360);
    }
    v.u.lightMix = mix;
    return !same2;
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
    v.canvas.toggleAttribute("data-glass-painted", true);
  }
  function render2(v, refresh) {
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
    let running2 = pointer2.mix !== mixTarget;
    for (const v of views) {
      const spec = v.spec();
      const moving = spec.step?.(dt, reducedMotion.matches) ?? false;
      if (moving) running2 = true;
      if (!v.visible) continue;
      const lit = pointerLight(v, spec, dt, reducedMotion.matches);
      if (lit.moving) running2 = true;
      if (moving || v.dirty || spec.alwaysRender) {
        const refresh = v.dirty;
        v.dirty = false;
        render2(v, refresh);
        if (spec.alwaysRender) running2 = true;
      } else if (relight && v.devW > 0) {
        const spec2 = v.spec();
        if (spec2.cursorLight && aimLight(v, spec2) || lit.changed) present(v);
      } else if (lit.changed && v.devW > 0) {
        present(v);
      }
    }
    if (running2) raf = requestAnimationFrame(tick);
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
          canvas.removeAttribute("data-glass-painted");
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

// js/accordion.ts
init_engine();

// js/accordion-effect.ts
init_engine();

// js/glass-layer.ts
init_dom_snapshot();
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
    const wait2 = Math.max(settleFrom, movedAt + SETTLE.after) - performance.now();
    if (wait2 > 0) return hold(window.setTimeout(settle, wait2));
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
@layer{:where([data-glass-host]){position:relative;isolation:isolate}}
/* Unlayered on purpose: once the glass draws, it must beat the host's own fill utilities. */
/* No grey flash on a tap: the glass answers the press itself. */
[data-glass-host],[data-glass-anchor]{-webkit-tap-highlight-color:transparent}
[data-glass-host][data-glass-ready]{background:transparent!important;border-color:transparent!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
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
  const ride = (i, dx, size2, out) => {
    const key = `${dx.toFixed(1)}|${size2.toFixed(3)}|${out.toFixed(3)}`;
    if (rode[i] === key) return;
    rode[i] = key;
    const style = buds[i].el.style;
    style.setProperty("--glass-drop-x", `${dx.toFixed(1)}px`);
    style.setProperty("--glass-drop-size", size2.toFixed(3));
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
  const setBend = (next2) => {
    if (bent === next2) return;
    bent = next2;
    if (next2) host.style.setProperty("--glass-bend", next2);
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
      const a = stepSpring(press, down ? 1 : 0, SPRINGS.press, dt);
      const b = stepSpring(growX, hov, SPRINGS.hoverX, dt);
      const c = stepSpring(growY, hov, SPRINGS.hoverY, dt);
      const d = stepSpring(scale, target2, SPRINGS.press, dt);
      const apart = opts.droplet === "apart" && view.visible && !pressed;
      const row = buds.length > 0;
      let e = hasDroplet ? stepSpring(drop, apart ? 1 : 0, row ? apart ? SPRINGS.budBody : SPRINGS.budIn : apart ? SPRINGS.dropletOut : SPRINGS.dropletIn, dt) : false;
      budClock = row && apart ? budClock + dt : 0;
      for (let i = 0; i < buds.length; i++) {
        const out = apart && budClock >= BUD.wait + (i ? BUD.lead + (i - 1) * BUD.stagger : 0);
        if (stepSpring(budSprings[i] ??= { x: 0, v: 0 }, out ? 1 : 0, out ? SPRINGS.budOut : SPRINGS.budIn, dt) || apart && !out) e = true;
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
        const px3 = pxOf(style.borderTopLeftRadius);
        corner = px3 >= Math.min(w, h) / 2 - 0.5 ? null : px3;
        const four = [px3, pxOf(style.borderTopRightRadius), pxOf(style.borderBottomRightRadius), pxOf(style.borderBottomLeftRadius)];
        corners = corner !== null && four.some((r) => Math.abs(r - px3) > 0.01) ? four : null;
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
          const next2 = mixRgb(surface, [fill[0], fill[1], fill[2]], fill[3]);
          const nextBorder = bw > 0 && bc[3] > 0.02 ? mixRgb(next2, [bc[0], bc[1], bc[2]], bc[3]) : null;
          unpaintable = cannot || fill[3] < 0.02 && !nextBorder;
          const now2 = sampled ? mixRgb(color[0], color[1], colorT) : next2;
          const nowBorder = sampled && border ? mixRgb(border[0], border[1], colorT) : nextBorder ?? next2;
          const changed = sampled && (now2.some((v, i) => Math.abs(v - next2[i]) > 4e-3) || !!border !== !!nextBorder);
          color = [now2, next2];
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
      const k = lerp(1, Math.min(PRESS_SCALE, maxScale()), p) / s;
      const grow = h * HOVER_GROW / s;
      const row = buds.length > 0;
      const t = hasDroplet ? clamp(drop.x, 0, row ? 1.2 : 1.06) : 0;
      const pull2 = row ? budPull * t : h * (1 + DROPLET_GAP) * t;
      const rise = budRise * (1 - t);
      const aside = Math.abs(budSide) * (1 - t);
      const sideways = Math.sign(budSide);
      const sh = Math.max(1, opts.restHeight ?? h);
      const hy = h / 2 * k + grow * growY.x;
      const dropX = (w / 2 - h / 2) * k + grow * lerp(growX.x - growY.x, growX.x * 0.5, smooth(0, 0.15, t));
      const swing = row ? Math.ceil((buds[buds.length - 1].x - (w / 2 - budPull)) * BUD.overshoot) + 2 : 0;
      const reach = Math.max(w / 2 * k + grow * growX.x, !row && t > 1e-3 ? dropX + hy : 0);
      const px2 = view.pulled?.sx ?? 1;
      const py = view.pulled?.sy ?? 1;
      const most = px2 === 1 && py === 1 ? 0 : Math.max(w, h) <= PULL.smallUntil ? PULL.smallStretchMax : PULL.stretchMax;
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
      const undo = px2 === 1 && py === 1 ? "" : `${(1 / px2).toFixed(6)} ${(1 / py).toFixed(6)}`;
      if (undo !== unstretched || undo && origin !== unstretchedAt) {
        canvas.style.transformOrigin = unstretchedAt = origin;
        canvas.style.scale = unstretched = undo;
      }
      const rect = host.getBoundingClientRect();
      const pc = clamp(press.x);
      const unit = sh / DESIGN_HEIGHT;
      const bevel = lerp(DESIGN_HEIGHT * 0.42, 62, pc);
      const radius = corner === null ? 999 : corner * (hy / (h / 2));
      const each = corners ? corners.map((r) => r * (hy / (h / 2))) : void 0;
      const { tint, blur, optics: o } = opts;
      const strength = Math.max(clamp(o?.light ?? 1, 0, 3), 1e-4);
      const bridge = h * 0.34 * py * smooth(0, 0.15, t) * (1 - smooth(0.8, 1, t));
      const dip = Math.hypot(hy * py, pull2 * k * px2 / 2) - hy * py;
      const droplets = !row ? void 0 : buds.flatMap((b, i) => {
        const d = Math.min(budSprings[i]?.x ?? 0, 1 + BUD.overshoot);
        const size2 = lerp(BUD.seed, 1, smooth(0, Math.min(1, BUD.grown + i * BUD.grownStep), d));
        const x = lerp(lerp(buds[0].x, b.x, clamp(BUD.from)), b.x, d);
        ride(i, x - b.x, size2, clamp(d));
        if (d <= 1e-3) return [];
        const soft = sh * BUD.softness * smooth(0, 0.15, d) * (1 - smooth(0.8, 1, d));
        return [{ x, y: b.y + rise / 2, r: b.r * size2, k: soft * (1 - 0.6 * closing2) }];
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
        hx: ((w / 2 - pull2 / 2) * k + grow * growX.x) * px2 + aside / 2,
        hy: hy * py + rise / 2,
        radius,
        corners: each,
        bodyX: -pull2 / 2 * k * px2 + sideways * aside / 2,
        droplets,
        droplet: !row && t > 1e-3 ? {
          x: dropX * px2,
          r: hy * py,
          k: lerp(bridge, Math.min(bridge, 4 * dip), closing2)
        } : void 0,
        // Shading bands deeper than a square corner would meet in diagonal seams: the bevel
        // stays within the corner, and the bend keeps the depth it has on a pill.
        bevel: (corner === null ? bevel : Math.min(bevel, radius / unit * 1.2)) * Math.max(0.05, o?.bevel ?? 1),
        band: corner === null || hasDroplet ? void 0 : bevel * 0.35 * Math.max(0.05, o?.bendDepth ?? 1),
        shadow: 0.12 * lerp(0.55, 1, pc) * Math.max(0, o?.shadow ?? 1) / strength,
        shadowSoftness: 34 * lerp(0.6, 1, pc) * Math.max(0.05, o?.shadowSoftness ?? 1),
        shadowOffset: 22 * lerp(0.5, 1, pc) * Math.max(0, o?.shadowOffset ?? 1),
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
            const rides2 = !live && still2 && page.size === `${target2.width}:${target2.height}` && Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05;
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
            const carried = rides2 && byScroll;
            const again = !!page.ctx && (page.stale || (holds ? recoloured : moved && !rides2 || aged && !carried));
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
            if (kept ? !rides2 || !byScroll && now2 - page.at > SETTLE.after : carried && aged && !again) {
              whenSettled(
                (timer) => page.timer = timer,
                () => {
                  page.stale = true;
                  view.repaint = true;
                  engine2.wake();
                }
              );
            }
            const read3 = `${target2.width}:${target2.height}:${ox}:${oy}`;
            const shifted = read3 !== page.read;
            page.read = read3;
            if (kept && shifted) movedAt = now2;
            return again || recoloured || shifted;
          },
          refract: lerp(44, 37, pc) * Math.max(0, o?.refraction ?? 1),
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
        scale: rect.width / Math.max(w * px2, 1e-3)
      };
    },
    drawn: () => {
      if (ready) return;
      ready = true;
      host.dataset.glassReady = "";
    },
    lost: () => {
      ready = false;
      page.stale = true;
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

// js/accordion-effect.ts
var MORPH2 = { seconds: 0.45, closeSeconds: 0.45, ease: [0.645, 0.045, 0.355, 1] };
var MORPH_QUICK = { seconds: 0.3, closeSeconds: 0.25 };
var STIFFNESS = 300;
var DAMPING = { bounce: 20, flat: 35 };
var TILES_QUICK = { stiffness: 545, bounce: 35, flat: 47 };
var GAP = 10;
var CORNER = 18;
var TILES = "[data-glass-accordion-item]";
var PILLS = "[data-glass-accordion-item],[data-glass-accordion-control]";
var px = (value) => `${value.toFixed(2)}px`;
function onFrames(advance) {
  let running2 = false;
  let release = null;
  let frame = 0;
  let last = 0;
  const tick = (now2) => {
    const dt = Math.min(0.064, Math.max(0, (now2 - last) / 1e3));
    last = now2;
    running2 = advance(dt);
    frame = running2 ? requestAnimationFrame(tick) : 0;
  };
  return {
    run() {
      if (running2) return;
      running2 = true;
      const engine2 = getGlassEngine();
      if (engine2) release = engine2.drive((dt) => running2 = advance(dt));
      else {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    },
    stop() {
      release?.();
      cancelAnimationFrame(frame);
    }
  };
}
function follow(hosts, own, placed) {
  for (const host of hosts) {
    const box = host.getBoundingClientRect();
    const at = `${box.left.toFixed(2)}|${box.top.toFixed(2)}|${box.width.toFixed(2)}|${box.height.toFixed(2)}`;
    if (!own.has(host) && at === placed.get(host)) continue;
    placed.set(host, at);
    host.dispatchEvent(new Event("glass-measure"));
  }
}
function bezier(x1, y1, x2, y2) {
  const at = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  const slope = (a, b, t) => 3 * a * (1 - t) ** 2 + 6 * (b - a) * t * (1 - t) + 3 * (1 - b) * t * t;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const d = slope(x1, x2, t);
      if (Math.abs(d) < 1e-6) break;
      t = Math.min(1, Math.max(0, t - (at(x1, x2, t) - x) / d));
    }
    return at(y1, y2, t);
  };
}
var EASE = bezier(...MORPH2.ease);
var tween = () => ({ from: 0, to: 0, x: 0, t: 0, d: 0, k: 1 });
function head(side, from, to, time) {
  const back = side.t < side.d && Math.abs(to - side.from) < 0.5;
  const come = side.d > 0 ? EASE(Math.min(1, side.t / side.d)) : 1;
  side.k = back ? Math.min(1, Math.max(0, come * side.k + (1 - side.k))) : 1;
  side.from = side.x = from;
  side.to = to;
  side.t = 0;
  side.d = (to >= from ? time.seconds : time.closeSeconds) * side.k;
}
function walk(side, dt) {
  side.t += dt;
  if (side.t >= side.d) {
    side.x = side.to;
    return false;
  }
  side.x = side.from + (side.to - side.from) * EASE(side.t / side.d);
  return true;
}
function bindPills(root, report, quick) {
  const pills = /* @__PURE__ */ new WeakMap();
  const placed = /* @__PURE__ */ new WeakMap();
  const reduced2 = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reported = "";
  const all = (selector) => [...root.querySelectorAll(selector)].filter((el) => el.closest("[data-glass-accordion]") === root);
  const part2 = (host, name) => host.querySelector(`:scope > [data-glass-accordion-clip] > [data-glass-accordion-${name}]`);
  const write2 = (host, pill) => {
    host.style.width = pill.moving ? px(pill.width.x) : "";
    host.style.height = pill.moving ? px(pill.height.x) : "";
  };
  const frames = onFrames((dt) => {
    const hosts = all(PILLS);
    const own = /* @__PURE__ */ new Set();
    let moving = false;
    for (const host of hosts) {
      const pill = pills.get(host);
      if (!pill?.moving) continue;
      const wide = walk(pill.width, dt);
      const tall = walk(pill.height, dt);
      pill.moving = wide || tall;
      write2(host, pill);
      own.add(host);
      moving ||= pill.moving;
    }
    follow(hosts, own, placed);
    return moving;
  });
  const aim2 = (still2) => {
    const hosts = all(TILES);
    const entries = hosts.map((host) => ({ value: host.getAttribute("data-glass-accordion-item") ?? "", disabled: host.hasAttribute("data-disabled") })).filter((entry) => entry.value);
    const key = JSON.stringify(entries);
    if (key !== reported) {
      reported = key;
      report(entries);
    }
    const own = /* @__PURE__ */ new Set();
    let opened = null;
    let closed = null;
    let moving = false;
    for (const host of hosts) {
      const open2 = host.hasAttribute("data-open");
      const pill = pills.get(host);
      if (!pill) {
        pills.set(host, { open: open2, width: tween(), height: tween(), moving: false });
        continue;
      }
      if (open2 === pill.open) continue;
      pill.open = open2;
      if (open2) opened = host;
      else closed = host;
      if (open2) lightGlass(host);
      const heading = part2(host, "heading");
      const card = part2(host, "panel");
      const leaving = open2 ? heading : card;
      const arriving = open2 ? card : heading;
      const grows = !!arriving && !still2 && !reduced2.matches;
      if (arriving && grows) {
        const was = leaving ?? arriving;
        const from = pill.moving ? { width: pill.width.x, height: pill.height.x } : { width: was.offsetWidth, height: was.offsetHeight };
        const time = quick() ? MORPH_QUICK : MORPH2;
        head(pill.width, from.width, arriving.offsetWidth, time);
        head(pill.height, from.height, arriving.offsetHeight, time);
      }
      pill.moving = grows;
      write2(host, pill);
      own.add(host);
      moving ||= pill.moving;
    }
    follow(all(PILLS), own, placed);
    if (moving) frames.run();
    const active = root.getRootNode().activeElement;
    if (!(active instanceof HTMLElement) || !root.contains(active)) return;
    const onLabel = !!active.closest("[data-glass-accordion-heading]");
    if (opened && onLabel) part2(opened, "panel")?.focus({ preventScroll: true });
    else if (closed && !onLabel && !hosts.some((host) => host.hasAttribute("data-open"))) part2(closed, "heading")?.querySelector("button")?.focus({ preventScroll: true });
  };
  aim2(true);
  const marked = (node) => node instanceof HTMLElement && (node.matches("[data-glass-accordion-item],[data-glass-accordion-panel]") || !!node.querySelector(TILES));
  const observer = new MutationObserver((records) => {
    if (records.some((record) => record.type === "attributes" || [...record.addedNodes, ...record.removedNodes].some(marked))) aim2(false);
  });
  observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-open", "data-disabled"] });
  return () => {
    observer.disconnect();
    frames.stop();
  };
}
var spring = (x) => ({ x, v: 0, to: x });
function step(s, stiffness, damping, dt) {
  if (s.x === s.to && s.v === 0) return false;
  const slices = Math.max(1, Math.ceil(dt / 25e-5));
  const h = dt / slices;
  for (let i = 0; i < slices; i++) {
    s.v += (-stiffness * (s.x - s.to) - damping * s.v) * h;
    s.x += s.v * h;
  }
  if (Math.abs(s.x - s.to) < 0.05 && Math.abs(s.v) < 0.5) {
    s.x = s.to;
    s.v = 0;
    return false;
  }
  return true;
}
function bindTiles(root, feel) {
  const tiles = /* @__PURE__ */ new WeakMap();
  const placed = /* @__PURE__ */ new WeakMap();
  const reduced2 = window.matchMedia("(prefers-reduced-motion: reduce)");
  const hostsOf = () => [...root.children].filter((el) => el.hasAttribute("data-glass-accordion-item"));
  const panelOf = (host) => [...host.children].find((el) => el.hasAttribute("data-glass-accordion-panel"));
  const write2 = (host, tile) => {
    const style = host.style;
    const edges = tile.marginTop.x !== tile.marginTop.to || tile.marginBottom.x !== tile.marginBottom.to || tile.top.x !== tile.top.to || tile.bottom.x !== tile.bottom.to;
    if (edges) {
      const top = px(Math.max(0, tile.top.x));
      const bottom = px(Math.max(0, tile.bottom.x));
      style.marginTop = px(tile.marginTop.x);
      style.marginBottom = px(tile.marginBottom.x);
      style.borderTopLeftRadius = style.borderTopRightRadius = top;
      style.borderBottomLeftRadius = style.borderBottomRightRadius = bottom;
    } else {
      style.marginTop = style.marginBottom = style.borderTopLeftRadius = style.borderTopRightRadius = style.borderBottomLeftRadius = style.borderBottomRightRadius = "";
    }
    const panel = panelOf(host);
    if (panel) {
      panel.style.height = tile.settled ? "" : px(Math.max(0, tile.height.x));
      panel.style.marginBottom = tile.settled || tile.height.x >= 0 ? "" : px(tile.height.x);
    }
  };
  const frames = onFrames((dt) => {
    const { k, c } = feel();
    const hosts = hostsOf();
    const own = /* @__PURE__ */ new Set();
    let moving = false;
    for (const host of hosts) {
      const tile = tiles.get(host);
      if (!tile) continue;
      const springs = [tile.height, tile.marginTop, tile.marginBottom, tile.top, tile.bottom];
      const was = springs.map((s) => s.x);
      const height2 = step(tile.height, k, c, dt);
      const edges = [tile.marginTop, tile.marginBottom, tile.top, tile.bottom].map((s) => step(s, k, c, dt)).some(Boolean);
      const settles = !height2 && tile.height.to > 0 && !tile.settled;
      if (settles) tile.settled = true;
      write2(host, tile);
      if (settles || springs.some((s, i) => s.x !== was[i])) own.add(host);
      moving ||= height2 || edges;
    }
    follow(hosts, own, placed);
    return moving;
  });
  const aim2 = (still2) => {
    const hosts = hostsOf();
    const open2 = hosts.map((host) => host.hasAttribute("data-open"));
    const own = /* @__PURE__ */ new Set();
    let moving = false;
    hosts.forEach((host, i) => {
      const above = i > 0 && open2[i - 1];
      const below = i < hosts.length - 1 && open2[i + 1];
      const rest2 = {
        marginTop: open2[i] ? GAP : i === 0 || above ? 0 : -1,
        marginBottom: open2[i] ? GAP : 0,
        top: open2[i] || i === 0 || above ? CORNER : 0,
        bottom: open2[i] || i === hosts.length - 1 || below ? CORNER : 0
      };
      const panel = panelOf(host);
      let tile = tiles.get(host);
      if (!tile) {
        tile = { height: spring(0), settled: open2[i], open: open2[i], marginTop: spring(rest2.marginTop), marginBottom: spring(rest2.marginBottom), top: spring(rest2.top), bottom: spring(rest2.bottom) };
        tiles.set(host, tile);
        return;
      }
      if (open2[i] && !tile.open && !still2 && !reduced2.matches) lightGlass(host);
      tile.open = open2[i];
      tile.marginTop.to = rest2.marginTop;
      tile.marginBottom.to = rest2.marginBottom;
      tile.top.to = rest2.top;
      tile.bottom.to = rest2.bottom;
      if (open2[i]) {
        if (!tile.settled) tile.height.to = panel?.firstElementChild?.offsetHeight ?? 0;
      } else {
        if (tile.settled) {
          tile.height.x = panel?.offsetHeight ?? 0;
          tile.height.v = 0;
          tile.settled = false;
        }
        tile.height.to = 0;
      }
      const springs = [tile.height, tile.marginTop, tile.marginBottom, tile.top, tile.bottom];
      const jumps = still2 || reduced2.matches;
      if (jumps) {
        for (const s of springs) {
          s.x = s.to;
          s.v = 0;
        }
        if (open2[i]) tile.settled = true;
      }
      const turned = springs.some((s) => s.x !== s.to || s.v !== 0);
      write2(host, tile);
      if (turned || jumps) own.add(host);
      moving ||= turned;
    });
    follow(hosts, own, placed);
    if (moving) frames.run();
  };
  aim2(true);
  const observer = new MutationObserver((records) => {
    if (records.some((record) => record.type === "attributes" || [...record.addedNodes, ...record.removedNodes].some((node) => node instanceof HTMLElement && (node.hasAttribute("data-glass-accordion-item") || node.hasAttribute("data-glass-accordion-panel"))))) aim2(false);
  });
  observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-open"] });
  return () => {
    observer.disconnect();
    frames.stop();
  };
}

// js/accordion.ts
var ROOT = "[data-glass-accordion-root]";
var STEP = "[data-glass-accordion-step]";
var ACCORDION_CSS = `${ROOT}{--glass-accordion-tint:60%;--glass-accordion-blur:10.25px}`;
var ACCORDION_ATTRIBUTES = ["data-glass-accordion-root", "data-open", "data-disabled"];
var accordions = /* @__PURE__ */ new Map();
var quickOf = (root) => (root.getAttribute("data-glass-accordion-tempo") ?? glassTempo()) === "quick";
function feelOf(root) {
  const bounce = root.getAttribute("data-glass-accordion-bounce") !== "false";
  return quickOf(root) ? { k: TILES_QUICK.stiffness, c: bounce ? TILES_QUICK.bounce : TILES_QUICK.flat } : { k: STIFFNESS, c: bounce ? DAMPING.bounce : DAMPING.flat };
}
var apiOf = (root) => root.api;
var openOf = (accordion, root) => accordion.entries.filter((entry) => root.querySelector(`[data-glass-accordion-item="${CSS.escape(entry.value)}"][data-open]`)).map((entry) => entry.value);
function next(entries, open2, offset) {
  let i = entries.findIndex((entry) => open2.includes(entry.value));
  if (i === -1) return void 0;
  do {
    i += offset;
  } while (entries[i]?.disabled);
  return entries[i];
}
function syncSteps(root) {
  const accordion = accordions.get(root);
  if (accordion?.variant !== "pills") return;
  const open2 = openOf(accordion, root);
  for (const step3 of root.querySelectorAll(STEP)) {
    if (step3.closest(ROOT) !== root) continue;
    const shown = open2.length > 0;
    const kind = step3.getAttribute("data-glass-accordion-step");
    step3.toggleAttribute("data-shown", shown);
    const button = step3.querySelector("ui-button");
    const press = step3.querySelector("button");
    if (press) press.inert = !shown;
    if (button && kind !== "close") button.toggleAttribute("disabled", !next(accordion.entries, open2, kind === "-1" ? -1 : 1));
  }
}
function bind(root) {
  const variant = root.getAttribute("data-glass-accordion-root") === "tiles" ? "tiles" : "pills";
  const known = accordions.get(root);
  if (known?.variant === variant) return;
  known?.undo();
  const accordion = { variant, entries: [], undo: () => {
  } };
  accordions.set(root, accordion);
  accordion.undo = variant === "tiles" ? bindTiles(root, () => feelOf(root)) : bindPills(
    root,
    (entries) => {
      accordion.entries = entries;
      syncSteps(root);
    },
    () => quickOf(root)
  );
  syncSteps(root);
}
function unbind(root) {
  accordions.get(root)?.undo();
  accordions.delete(root);
}
function accordionsIn(node, into) {
  if (!(node instanceof HTMLElement)) return;
  if (node.matches(ROOT)) into.add(node);
  for (const root of node.querySelectorAll(ROOT)) into.add(root);
  for (const root of accordions.keys()) if (!root.isConnected) into.add(root);
}
function syncAccordion(root) {
  if (root.isConnected && root.matches(ROOT)) bind(root);
  else unbind(root);
}
function wakeAccordion(el) {
  if (el.matches(ROOT)) return syncAccordion(el);
  const root = el.closest(ROOT);
  if (root) syncSteps(root);
}
function listenAccordions(tree) {
  tree.addEventListener("click", (event) => {
    const step3 = event.target instanceof Element ? event.target.closest(STEP) : null;
    const root = step3?.closest(ROOT);
    const accordion = root && accordions.get(root);
    const api = root && apiOf(root);
    if (!step3 || !root || !accordion || !api) return;
    const kind = step3.getAttribute("data-glass-accordion-step");
    if (kind === "close") {
      step3.querySelector("button")?.focus({ preventScroll: true });
      api.closeAll();
      return;
    }
    const to = next(accordion.entries, api.getValue(), kind === "-1" ? -1 : 1);
    if (to) api.setValue([to.value]);
  });
  tree.addEventListener("keydown", (event) => {
    if (!(event instanceof KeyboardEvent) || event.key !== "Escape" || event.defaultPrevented || !(event.target instanceof Element)) return;
    const root = event.target.closest(ROOT);
    const api = root && accordions.get(root)?.variant === "pills" ? apiOf(root) : void 0;
    if (!api?.getValue().length) return;
    if (api.closeAll()) event.preventDefault();
  });
}

// js/carousel.ts
init_engine();

// js/carousel-effect.ts
init_dom_snapshot();
var CAROUSEL = {
  /** A slide one whole step from the middle: its scale and its opacity. Further ones stay there. */
  scale: 0.9,
  dim: 0.5,
  /** A dot and the current one's bar: their width (px), and how long and on what curve one becomes the other (Chánh Đại's Apple Carousel). */
  dot: 8,
  bar: 24,
  /** The same in a carousel narrower than `narrow` (px), where the controls are 32 px and not 48. */
  small: { dot: 6, bar: 18 },
  narrow: 420,
  morph: "400ms cubic-bezier(0.645, 0.045, 0.355, 1)",
  /** A press that moves less than this (px) is a tap: on a neighbour, it brings that slide to the middle. */
  slop: 6,
  /** The ends of the window, where the slides blur and fade: how wide each is, the blur at the very edge (px), and in how many layers it gets there. (`fade` on GlassCarouselSlides takes the first two in an object; tried out in /carousel-lab.) */
  edge: "min(20cqw, 240px)",
  blur: 16,
  layers: 4,
  /**
   * The glass on the ends (`bend`), in shares of a slide's width. The law is that of HorizonX's
   * Glass Edge Slider; the numbers are ours, set in /carousel-lab on 2026-12-10 (theirs: push
   * 0.38, reach 0.132, swell 0.31, swellReach 0.157, bow 0.04, and no split): a long, soft push,
   * a little stronger along the middle line, a lighter swell over a longer way, and the colours parted a quarter wider than the push.
   * How far the edge pushes what is under it towards the middle (`push`) and over what length that
   * falls to 1/e (`reach`); how much taller a slide is at the very edge (`swell`) and that one's
   * length (`swellReach`); how much stronger the push is along the middle line than at the slides'
   * top and bottom (`bow`); and how deep the glass is, in reaches (`depth`): there the bend is
   * nothing. A window with less room beside its middle slide than
   * that gets a shallower glass of the same shape. `split` is ours: how far the glass parts the
   * colours, as a share of the push (red is pushed that much more, blue that much less; 0: not at
   * all). Tuned in /carousel-lab.
   */
  bend: { push: 2, reach: 2, swell: 0.095, swellReach: 0.89, bow: 0.31, depth: 3.15, split: 1.255 },
  /** How long the slides go on being read after the last time they were seen to move (ms): a spring's slow end falls within it. */
  watch: 240,
  /**
   * How softly the row comes to a slide it was sent to (a dot, a neighbour tapped, an arrow key,
   * the rotation): a critically damped spring of this many rad/s, which is the step of HorizonX's
   * Glass Edge Slider, read off its running preview on 2026-12-10 (the place it hands its shader,
   * frame by frame over three steps: 5.0 fits it to 0.0004 of a card). UI SDK's own spring to a
   * slide is 18.5 (a response of 0.34 s) and is not ours to set, so the row is only shown gliding: see GlassCarouselSlides.
   * A drag let go keeps UI SDK's spring.
   */
  glide: 5,
  /**
   * How the play button and the pill of dots arrive, the first time the carousel is seen: one
   * body, from `rise` px below, on `spring`; once that has `part` of its way left (0–1), the
   * button buds off the pill's end. That part is GlassSearch's, to the number: the
   * engine's BUD and SPRINGS.bud*, and how the icon comes with the droplet (`icon`: it begins
   * when the droplet is `from` of the way out and is all there at `to`, fading up, growing from
   * `scale` × its size and clearing out of `blur` px).
   */
  arrive: { rise: 40, spring: { omega: 10, zeta: 0.8 }, part: 0.15, icon: { from: 0.7, to: 0.99, scale: 0.4, blur: 7 } }
};
var fadeOf = (edge, vertical) => `linear-gradient(to ${vertical ? "bottom" : "right"}, transparent, black ${edge}, black calc(100% - ${edge}), transparent)`;
var UPRIGHT = "[data-glass-carousel][data-orientation=vertical]";
var UPRIGHT_CSS = `[data-glass-carousel-bent]>[data-glass-carousel-window][data-orientation=vertical]{-webkit-mask-image:linear-gradient(to bottom,transparent var(--b),black var(--m),black calc(100% - var(--m)),transparent calc(100% - var(--b)));mask-image:linear-gradient(to bottom,transparent var(--b),black var(--m),black calc(100% - var(--m)),transparent calc(100% - var(--b)))}
${UPRIGHT} [data-glass-carousel-dot]>span{width:${CAROUSEL.dot}px;height:${CAROUSEL.dot}px;transition-property:height,background-color}
${UPRIGHT} [data-glass-carousel-dot][data-selected]>span{width:${CAROUSEL.dot}px;height:${CAROUSEL.bar}px}
@container (max-height:${CAROUSEL.narrow}px){${UPRIGHT} [data-glass-carousel-dot]>span{width:${CAROUSEL.small.dot}px;height:${CAROUSEL.small.dot}px}${UPRIGHT} [data-glass-carousel-dot][data-selected]>span{width:${CAROUSEL.small.dot}px;height:${CAROUSEL.small.bar}px}}
${UPRIGHT} [data-glass-carousel-fill]{transform:scaleY(0);transform-origin:50% 0}
${UPRIGHT} [data-glass-carousel-dot][data-selected] [data-glass-carousel-fill]{transform:scaleY(1)}
@keyframes glass-carousel-fill-down{from{transform:scaleY(0)}}
${UPRIGHT}[data-playing] [data-glass-carousel-dot][data-selected] [data-glass-carousel-fill]{animation-name:glass-carousel-fill-down}
[data-glass-carousel-arriving]{opacity:0}
[data-glass-carousel-buds=dots] [data-glass-carousel-play],[data-glass-carousel-buds=steps] [data-glass-carousel-step]{opacity:0}
[data-glass-carousel]:not([data-playing]) [data-glass-carousel-bud-pause],[data-glass-carousel][data-playing] [data-glass-carousel-bud-play]{display:none}
@media (prefers-reduced-motion:reduce){${UPRIGHT} [data-glass-carousel-dot]>span{transition-property:background-color}}
`;
var CAROUSEL_CSS = `
[data-glass-carousel-face]{transform-origin:50% 50%;will-change:scale,opacity}
[data-glass-carousel-item]:not([data-active])>[data-glass-carousel-face]{scale:${CAROUSEL.scale};opacity:${CAROUSEL.dim}}
[data-glass-carousel-item] img{-webkit-user-drag:none}
[data-glass-carousel-bent]>[data-glass-carousel-window]{--b:var(--glass-carousel-bend);--m:var(--glass-carousel-meet);-webkit-mask-image:linear-gradient(to right,transparent var(--b),black var(--m),black calc(100% - var(--m)),transparent calc(100% - var(--b)));mask-image:linear-gradient(to right,transparent var(--b),black var(--m),black calc(100% - var(--m)),transparent calc(100% - var(--b)))}
[data-glass-carousel-glass]{visibility:hidden}
[data-glass-carousel-bent]>[data-glass-carousel-glass]{visibility:visible}
[data-glass-carousel-dot]>span{width:${CAROUSEL.dot}px;transition:width ${CAROUSEL.morph},background-color 150ms ease}
[data-glass-carousel-dot][data-selected]>span{width:${CAROUSEL.bar}px}
@container (max-width:${CAROUSEL.narrow}px){[data-glass-carousel-dot]>span{width:${CAROUSEL.small.dot}px}[data-glass-carousel-dot][data-selected]>span{width:${CAROUSEL.small.bar}px}}
[data-glass-carousel-fill]{transform:scaleX(0);transform-origin:0 50%}
[dir=rtl] [data-glass-carousel-fill]{transform-origin:100% 50%}
[data-glass-carousel-dot][data-selected] [data-glass-carousel-fill]{transform:scaleX(1)}
@keyframes glass-carousel-fill{from{transform:scaleX(0)}}
[data-glass-carousel][data-playing] [data-glass-carousel-dot][data-selected] [data-glass-carousel-fill]{animation:glass-carousel-fill var(--carousel-interval,5000ms) linear both}
[data-glass-carousel][data-paused] [data-glass-carousel-fill]{animation-play-state:paused!important}
@media (prefers-reduced-motion:reduce){[data-glass-carousel-fill]{animation:none!important}[data-glass-carousel-dot]>span{transition:background-color 150ms ease}}
${UPRIGHT_CSS}`;
var BENT = 16;
var MEET = 0.4;
var GUTTER = 8;
var BEND_VERTEX = `#version 300 es
in vec2 p;
void main(){gl_Position=vec4(p,0.,1.);}`;
var BEND_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uOrigin,uWindow,uAtlas,uCell;
uniform float uRatio,uCanvas,uDepth,uMeet,uPush,uReach,uSwell,uSwellReach,uBow,uCols,uSplit,uTurn;
uniform int uCount;
uniform vec4 uBox[${BENT}];
uniform vec2 uLook[${BENT}];
uniform sampler2D uPictures;
out vec4 o;
float fall(float d,float l){float e=exp(-uDepth/l);return max(0.,(exp(-d/l)-e)/(1.-e));}
vec4 slide(vec2 s,vec2 gx,vec2 gy){
for(int i=0;i<${BENT};i++){
if(i>=uCount)break;
vec4 b=uBox[i];
vec2 l=(s-b.xy)/b.zw;
if(abs(l.x)<1.&&abs(l.y)<1.){
float n=uLook[i].y;
vec2 cell=vec2(mod(n,uCols),floor(n/uCols))*(uCell+${GUTTER * 2}.)+${GUTTER}.;
vec2 k=uCell/(2.*b.zw)/uAtlas;
return textureGrad(uPictures,(cell+(l*.5+.5)*uCell)/uAtlas,gx*k,gy*k)*uLook[i].x;}}
return vec4(0.);}
vec2 turn(vec2 a){return uTurn>.5?a.yx:a;}
void main(){
vec2 at=turn(uOrigin+vec2(gl_FragCoord.x,uCanvas-gl_FragCoord.y)/uRatio);
float left=at.x,right=uWindow.x-at.x,mid=uWindow.y*.5;
float yn=clamp((at.y-mid)/(mid*1.3),-1.,1.);
float push=uPush*(1.+uBow*(1.-yn*yn))*(fall(left,uReach)-fall(right,uReach));
float swell=1.+uSwell*(fall(left,uSwellReach)+fall(right,uSwellReach));
vec2 s=turn(vec2(at.x+push,mid+(at.y-mid)/swell));
vec2 gx=dFdx(s),gy=dFdy(s);
vec4 c=slide(s,gx,gy);
if(uSplit>0.){
// (Each colour from its own place: red pushed further, blue less. Only where there is a slide
// at the point itself, and as solid as it is there: a colour that finds no slide at its own
// place keeps the point's, so no patch of one colour lies on the page beside a slide.)
vec2 far=turn(vec2(push*uSplit,0.));
vec4 r=slide(s+far,gx,gy),b=slide(s-far,gx,gy);
if(c.a>0.)c=vec4(r.a>0.?r.r/r.a*c.a:c.r,c.g,b.a>0.?b.b/b.a*c.a:c.b,c.a);}
// Past where the bend ends the glass hands over to the page: the slides come in under it (a mask,
// m) and the glass goes out by as much as keeps the two together exactly as solid as a slide is.
float m=clamp((min(left,right)-uDepth)/max(uMeet-uDepth,1.),0.,1.);
c*=(1.-m)/max(1.-c.a*m,1e-4);
o=c;}`;
var BEND_UNIFORMS = ["uOrigin", "uWindow", "uAtlas", "uCell", "uRatio", "uCanvas", "uDepth", "uMeet", "uPush", "uReach", "uSwell", "uSwellReach", "uBow", "uSplit", "uTurn", "uCols", "uCount", "uBox", "uLook"];
function linkBend(gl) {
  gl.getExtension("KHR_parallel_shader_compile");
  const program2 = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, BEND_VERTEX],
    [gl.FRAGMENT_SHADER, BEND_FRAGMENT]
  ]) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program2, shader);
    gl.deleteShader(shader);
  }
  gl.bindAttribLocation(program2, 0, "p");
  gl.linkProgram(program2);
  return program2;
}
function buildBend(gl, program2) {
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  if (parallel && !gl.getProgramParameter(program2, parallel.COMPLETION_STATUS_KHR)) return void 0;
  if (!gl.getProgramParameter(program2, gl.LINK_STATUS)) {
    gl.deleteProgram(program2);
    return null;
  }
  gl.useProgram(program2);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const at = {};
  for (const name of BEND_UNIFORMS) at[name] = gl.getUniformLocation(program2, name);
  return { program: program2, buffer, texture, at };
}
function makeBendRenderer() {
  const surface = document.createElement("canvas");
  const gl = surface.getContext("webgl2", { premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!gl) return null;
  let program2;
  let made;
  const link = () => {
    program2 = linkBend(gl);
    made = program2 ? void 0 : null;
  };
  surface.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    program2 = made = null;
  });
  surface.addEventListener("webglcontextrestored", link);
  link();
  return {
    surface,
    gl,
    sheet: null,
    version: -1,
    ready() {
      if (gl.isContextLost()) return null;
      if (made === void 0 && program2) made = buildBend(gl, program2);
      return made;
    }
  };
}
var bendRenderer;
function createBend(frame, viewport, canvases, tuned, again, vertical) {
  const sheet = document.createElement("canvas");
  const pen = sheet.getContext("2d");
  if (!pen) return null;
  if (bendRenderer === void 0) bendRenderer = makeBendRenderer();
  const renderer = bendRenderer;
  if (!renderer) return null;
  const { surface, gl } = renderer;
  const sides = canvases.map((canvas) => ({ canvas, ctx: canvas.getContext("2d") }));
  if (sides.some((side) => !side.ctx)) return null;
  let ratio = 1;
  let cell = { w: 0, h: 0 };
  let cols = 1;
  let version = 0;
  let stale = true;
  let depth = 0;
  let room2 = 0;
  let ready = false;
  let dead = false;
  const late = () => {
    if (dead) return;
    stale = true;
    again();
  };
  const picture = (items) => {
    const first = items[0].getBoundingClientRect();
    ratio = Math.min(2, window.devicePixelRatio || 1);
    cell = { w: Math.ceil(first.width * ratio), h: Math.ceil(first.height * ratio) };
    if (!cell.w || !cell.h) return false;
    cols = Math.max(1, Math.min(items.length, Math.floor(4096 / (cell.w + GUTTER * 2))));
    sheet.width = cols * (cell.w + GUTTER * 2);
    sheet.height = Math.ceil(items.length / cols) * (cell.h + GUTTER * 2);
    items.forEach((item, i) => {
      const face = item.firstElementChild;
      const was = face ? [face.style.scale, face.style.opacity, face.style.translate] : null;
      if (face) [face.style.scale, face.style.opacity, face.style.translate] = ["1", "1", "none"];
      const x = i % cols * (cell.w + GUTTER * 2) + GUTTER;
      const y = Math.floor(i / cols) * (cell.h + GUTTER * 2) + GUTTER;
      pen.save();
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.beginPath();
      pen.rect(x, y, cell.w, cell.h);
      pen.clip();
      pen.setTransform(ratio, 0, 0, ratio, x, y);
      drawDom(pen, item, { origin: item.getBoundingClientRect(), onStale: late });
      pen.restore();
      if (face && was) [face.style.scale, face.style.opacity, face.style.translate] = was;
    });
    version++;
    stale = false;
    return true;
  };
  const show = (on) => {
    if (on === ready) return;
    ready = on;
    frame.toggleAttribute("data-glass-carousel-bent", on);
  };
  const gone = () => show(false);
  surface.addEventListener("webglcontextlost", gone);
  surface.addEventListener("webglcontextrestored", late);
  let linking = 0;
  const paint = (items, slides3) => {
    if (dead) return false;
    const made = renderer.ready();
    if (made === void 0 && !linking) linking = requestAnimationFrame(() => {
      linking = 0;
      if (!dead) again();
    });
    if (!made) return false;
    if (!items.length || items.length > BENT) return false;
    const box = viewport.getBoundingClientRect();
    const outer = frame.getBoundingClientRect();
    const slide = slides3[0];
    const [along2, across, length] = vertical ? [box.height, box.width, slide?.h] : [box.width, box.height, slide?.w];
    if (!along2 || !length) return false;
    if (stale && !picture(items)) return false;
    const { push, reach, swell, swellReach, bow, depth: reaches, split } = tuned();
    const full = Math.max(1, reach * reaches * length);
    const room = Math.max(0, Math.floor((along2 - length) / 2));
    const now2 = Math.min(Math.round(full), room);
    if (now2 < 8) return false;
    const bent = Math.round(now2 * (1 - MEET));
    const by = bent / full;
    const pad = Math.max(16, Math.ceil(across * swell / 2) + 2);
    if (now2 !== depth || pad !== room2 || !ready) {
      depth = now2;
      room2 = pad;
      frame.style.setProperty("--glass-carousel-bend", `${bent}px`);
      frame.style.setProperty("--glass-carousel-meet", `${now2}px`);
      frame.style.setProperty("--glass-carousel-pad", `${pad}px`);
    }
    sides.forEach((side, n) => {
      const { canvas, ctx } = side;
      if (!ctx) return;
      const { at } = made;
      const deep = Math.round(now2 * ratio);
      const wide = Math.round((across + pad * 2) * ratio);
      const [w, h] = vertical ? [wide, deep] : [deep, wide];
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        canvas.style.width = `${w / ratio}px`;
        canvas.style.height = `${h / ratio}px`;
      }
      if (surface.width < w) surface.width = w;
      if (surface.height < h) surface.height = h;
      gl.viewport(0, 0, w, h);
      const x = n === 0 ? 0 : along2 - now2;
      const [left2, top] = vertical ? [-pad, x] : [x, -pad];
      canvas.style.left = `${box.left - outer.left + left2}px`;
      canvas.style.top = `${box.top - outer.top + top}px`;
      if (renderer.sheet !== sheet || renderer.version !== version) {
        renderer.sheet = sheet;
        renderer.version = version;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
      gl.uniform2f(at.uOrigin, left2, top);
      gl.uniform2f(at.uWindow, along2, across);
      gl.uniform1f(at.uTurn, vertical ? 1 : 0);
      gl.uniform2f(at.uAtlas, sheet.width, sheet.height);
      gl.uniform2f(at.uCell, cell.w, cell.h);
      gl.uniform1f(at.uRatio, ratio);
      gl.uniform1f(at.uCanvas, h);
      gl.uniform1f(at.uDepth, bent);
      gl.uniform1f(at.uMeet, now2);
      gl.uniform1f(at.uPush, push * length * by);
      gl.uniform1f(at.uReach, reach * length * by);
      gl.uniform1f(at.uSwell, swell);
      gl.uniform1f(at.uSwellReach, swellReach * length * by);
      gl.uniform1f(at.uBow, bow);
      gl.uniform1f(at.uSplit, split);
      gl.uniform1f(at.uCols, cols);
      gl.uniform1i(at.uCount, slides3.length);
      gl.uniform4fv(at.uBox, slides3.flatMap((b) => [b.x + b.w / 2 - box.left, b.y + b.h / 2 - box.top, b.w * b.scale / 2, b.h * b.scale / 2]));
      gl.uniform2fv(at.uLook, slides3.flatMap((b, i) => [b.opacity, i]));
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(surface, 0, surface.height - h, w, h, 0, 0, w, h);
    });
    return true;
  };
  return {
    /** What the slides show may have changed: picture them again at the next draw. */
    retake: () => stale = true,
    /** Draws the ends, or shows the slides themselves there when it cannot (no room for the glass, more slides than it draws, a context the browser took). */
    draw(items, slides3) {
      const drawn = paint(items, slides3);
      show(drawn);
      return drawn;
    },
    remove() {
      show(false);
      dead = true;
      cancelAnimationFrame(linking);
      surface.removeEventListener("webglcontextlost", gone);
      surface.removeEventListener("webglcontextrestored", late);
      if (renderer.sheet === sheet) renderer.sheet = null;
    }
  };
}
var rides = () => {
  const { from, to, scale, blur } = CAROUSEL.arrive.icon;
  const focus = `clamp(0, (var(--glass-drop-out, 1) - ${from}) / ${to - from}, 1)`;
  return { opacity: focus, scale: `calc(${scale} + ${1 - scale} * ${focus})`, filter: `blur(calc((1 - ${focus}) * ${blur}px))` };
};
function slides(viewport, content, holder, start, end, controller, vertical, bent, tuned) {
  const root = viewport?.closest("[data-glass-carousel]");
  if (!root) return null;
  let frame = 0;
  let until = 0;
  let live = true;
  let down = null;
  const glass = bent && start && end ? createBend(holder, viewport, [start, end], tuned, () => touch(), vertical) : null;
  const slides3 = () => Array.from(content.querySelectorAll(":scope > [data-glass-carousel-item]"));
  let shift = 0;
  let shiftSpeed = 0;
  let gap = 0;
  let gapSpeed = 0;
  let gliding = false;
  let aim2 = -1;
  let before = [];
  let wasMode = "rest";
  let pressed = false;
  let dragged = false;
  let last = 0;
  const free = viewport.style.scrollSnapType === "none";
  const ease4 = (x, v, dt) => {
    const w = CAROUSEL.glide;
    const c = v + w * x;
    const fall = Math.exp(-w * dt);
    return [(x + c * dt) * fall, (v - w * c * dt) * fall];
  };
  const glide = (boxes, middle) => {
    const now2 = performance.now();
    const dt = last ? Math.min(0.1, (now2 - last) / 1e3) : 0;
    last = now2;
    const holding = pressed || viewport.hasAttribute("data-dragging");
    if (viewport.hasAttribute("data-dragging")) dragged = true;
    const mode = holding ? "held" : !free && viewport.style.scrollSnapType === "none" ? "spring" : "rest";
    const offs = boxes.map((r) => (vertical ? r.top + r.height / 2 : r.left + r.width / 2) - middle);
    const page = controller.getPage() - 1;
    const off = offs[page] ?? 0;
    if (mode === "spring" && (wasMode !== "spring" || page !== aim2)) {
      if (wasMode !== "spring") gliding = wasMode === "rest" || !dragged;
      gap = (before[page] ?? off) + shift;
      gapSpeed = shiftSpeed;
      aim2 = page;
    }
    before = offs;
    if (mode === "held" && wasMode !== "held") dragged = false;
    if (mode === "held") {
      shiftSpeed = 0;
    } else if (mode === "spring" && gliding) {
      ;
      [gap, gapSpeed] = ease4(gap, gapSpeed, dt);
      shift = gap - off;
      shiftSpeed = gapSpeed;
    } else {
      ;
      [shift, shiftSpeed] = ease4(shift, shiftSpeed, dt);
      if (Math.abs(shift) < 0.05 && Math.abs(shiftSpeed) < 1) shift = shiftSpeed = 0;
    }
    if (mode === "rest" && shift === 0) last = 0;
    wasMode = mode;
    return shift;
  };
  const glides = () => shift !== 0 || shiftSpeed !== 0;
  const place3 = () => {
    const items = slides3();
    if (!items.length) return;
    const box = viewport.getBoundingClientRect();
    if (!(vertical ? box.height : box.width)) return;
    const middle = vertical ? box.top + box.height / 2 : box.left + box.width / 2;
    const gaps = getComputedStyle(content);
    const between = parseFloat(vertical ? gaps.rowGap : gaps.columnGap) || 0;
    const boxes = items.map((item) => item.getBoundingClientRect());
    const by = glide(boxes, middle);
    const bent2 = boxes.map((r) => {
      const [from, size3] = vertical ? [r.top, r.height] : [r.left, r.width];
      const far = Math.min(1, Math.abs((from + by + size3 / 2 - middle) / (size3 + between || 1)));
      return { x: vertical ? r.left : r.left + by, y: vertical ? r.top + by : r.top, w: r.width, h: r.height, scale: 1 - (1 - CAROUSEL.scale) * far, opacity: 1 - (1 - CAROUSEL.dim) * far };
    });
    const slid = by ? vertical ? `0 ${by.toFixed(2)}px` : `${by.toFixed(2)}px 0` : "";
    items.forEach((item, i) => {
      const face = item.firstElementChild;
      if (!face) return;
      face.style.scale = bent2[i].scale.toFixed(4);
      face.style.opacity = bent2[i].opacity.toFixed(4);
      if (face.style.translate !== slid) face.style.translate = slid;
    });
    glass?.draw(items, bent2);
  };
  const step3 = () => {
    place3();
    frame = performance.now() < until || glides() ? requestAnimationFrame(step3) : 0;
  };
  const touch = () => {
    if (!live) return;
    until = performance.now() + CAROUSEL.watch;
    if (!frame) frame = requestAnimationFrame(step3);
  };
  const onDown = (e) => {
    down = { x: e.clientX, y: e.clientY };
    pressed = true;
    touch();
  };
  const onUp = () => {
    pressed = false;
    touch();
  };
  const onMove = (e) => {
    if (e.buttons) touch();
  };
  const onClick = (e) => {
    const from = down;
    down = null;
    if (!from || Math.hypot(e.clientX - from.x, e.clientY - from.y) > CAROUSEL.slop) return;
    const hit = slides3().findIndex((item) => {
      const r = item.getBoundingClientRect();
      return vertical ? e.clientY >= r.top + shift && e.clientY <= r.bottom + shift : e.clientX >= r.left + shift && e.clientX <= r.right + shift;
    });
    if (hit >= 0 && hit + 1 !== controller.getPage()) controller.setPage(hit + 1);
  };
  viewport.addEventListener("scroll", touch, { passive: true });
  viewport.addEventListener("pointerdown", onDown, { passive: true });
  viewport.addEventListener("pointermove", onMove, { passive: true });
  viewport.addEventListener("click", onClick);
  window.addEventListener("pointerup", onUp, { passive: true });
  window.addEventListener("pointercancel", onUp, { passive: true });
  const moved = new MutationObserver(() => {
    place3();
    touch();
  });
  moved.observe(root, { attributes: true, attributeFilter: ["style"] });
  moved.observe(content, { attributes: true, attributeFilter: ["style"] });
  const grown = new MutationObserver(() => {
    glass?.retake();
    touch();
  });
  grown.observe(content, { childList: true, subtree: true });
  const sizeOf = () => {
    const r = viewport.getBoundingClientRect();
    return `${r.width} ${r.height}`;
  };
  let size2 = sizeOf();
  const sized = new ResizeObserver(() => {
    const next2 = sizeOf();
    if (next2 === size2) return;
    size2 = next2;
    glass?.retake();
    touch();
  });
  sized.observe(viewport);
  const written = new MutationObserver(() => {
    glass?.retake();
    touch();
  });
  if (glass) {
    written.observe(content, { characterData: true, subtree: true });
    written.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme"] });
    if (document.fonts && document.fonts.status !== "loaded")
      document.fonts.ready.then(() => {
        glass.retake();
        touch();
      });
  }
  place3();
  touch();
  const redraw = () => {
    place3();
    touch();
  };
  const stop = () => {
    live = false;
    cancelAnimationFrame(frame);
    viewport.removeEventListener("scroll", touch);
    viewport.removeEventListener("pointerdown", onDown);
    viewport.removeEventListener("pointermove", onMove);
    viewport.removeEventListener("click", onClick);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    moved.disconnect();
    grown.disconnect();
    sized.disconnect();
    written.disconnect();
    glass?.remove();
  };
  return { redraw, stop };
}

// js/carousel.ts
init_dom_snapshot();
var ROOT2 = "ui-carousel[data-glass-carousel]";
var COLUMN = "[data-glass-carousel-arrives]";
var PLAY = "[data-glass-carousel-play]";
var PILL = "ui-carousel-indicator-group[data-glass-host]";
var TWIN = "[data-glass-carousel-twin]";
var CAROUSEL_ATTRIBUTES = [
  "orientation",
  "data-glass-carousel-slide",
  "data-glass-carousel-height",
  "data-glass-carousel-fade",
  "data-glass-carousel-edge",
  "data-glass-carousel-blur",
  "data-glass-carousel-bend",
  "data-glass-carousel-play-label",
  "data-glass-carousel-pause-label"
];
var CAROUSEL_CSS2 = `${CAROUSEL_CSS}
${PLAY}:not([data-playing]) [data-glass-carousel-icon=pause],${PLAY}[data-playing] [data-glass-carousel-icon=play]{display:none}
`;
var carousels = /* @__PURE__ */ new Map();
var arrivals = /* @__PURE__ */ new Map();
var arrived = /* @__PURE__ */ new WeakSet();
var verticalOf = (root) => root.getAttribute("orientation") === "vertical";
function writeRoot(root, vertical) {
  const slide = root.dataset.glassCarouselSlide || (vertical ? "min(60cqh, 308px)" : "min(72cqw, 308px)");
  if (root.style.getPropertyValue("--glass-carousel-slide") !== slide) root.style.setProperty("--glass-carousel-slide", slide);
  const height2 = vertical ? root.dataset.glassCarouselHeight || "32rem" : "";
  if (root.style.height !== height2) root.style.height = height2;
}
function writeFrame(frame, vertical) {
  const fade3 = frame.dataset.glassCarouselFade !== "false";
  const bent = frame.hasAttribute("data-glass-carousel-bend");
  const edge = frame.dataset.glassCarouselEdge || (vertical ? CAROUSEL.edge.replace(/cqw/g, "cqh") : CAROUSEL.edge);
  const said = Number.parseFloat(frame.dataset.glassCarouselBlur ?? "");
  const blur = Number.isFinite(said) ? Math.max(0, said) : CAROUSEL.blur;
  const pad = bent ? "var(--glass-carousel-pad, 1rem)" : "1rem";
  const room = fade3 && blur > 0 ? `max(${pad}, ${Math.ceil(blur * 2.5)}px)` : pad;
  const roomy = fade3 || bent;
  const st = frame.style;
  const mask = roomy && fade3 ? fadeOf(edge, vertical) : "";
  st.setProperty("mask-image", mask);
  st.setProperty("-webkit-mask-image", mask);
  const [across, along2] = vertical ? ["inline", "block"] : ["block", "inline"];
  st.setProperty(`margin-${across}`, roomy ? `calc(${room} * -1)` : "");
  st.setProperty(`padding-${across}`, roomy ? room : "");
  st.setProperty(`margin-${along2}`, "");
  st.setProperty(`padding-${along2}`, "");
  for (const end of frame.querySelectorAll(":scope > [data-glass-carousel-blur-end]")) {
    const side = vertical ? end.dataset.glassCarouselBlurEnd === "end" ? "bottom" : "top" : end.dataset.glassCarouselBlurEnd === "end" ? "right" : "left";
    const es = end.style;
    for (const s of ["top", "bottom", "left", "right"]) es.setProperty(s, s === side ? "0" : "");
    es.setProperty(vertical ? "height" : "width", edge);
    es.setProperty(vertical ? "width" : "height", "");
    es.display = fade3 && blur > 0 ? "" : "none";
    Array.from(end.children).forEach((layer, i) => {
      const n = CAROUSEL.layers;
      const m = `linear-gradient(to ${side}, transparent ${i / n * 100}%, black ${(i + 1) / n * 100}%)`;
      const filter = `blur(${blur / 2 ** (n - 1 - i)}px)`;
      const ls = layer.style;
      ls.setProperty("mask-image", m);
      ls.setProperty("-webkit-mask-image", m);
      ls.setProperty("backdrop-filter", filter);
      ls.setProperty("-webkit-backdrop-filter", filter);
    });
  }
}
function bendOf(frame) {
  const written = frame?.getAttribute("data-glass-carousel-bend") ?? "";
  let own = {};
  try {
    own = written ? JSON.parse(written) : {};
  } catch {
    own = {};
  }
  return [{ ...CAROUSEL.bend, ...own }, written];
}
function controllerOf(root) {
  const api = () => root.api;
  return { getPage: () => api()?.getPage() ?? 1, setPage: (page) => api()?.setPage(page) };
}
function play(root, bound) {
  for (const button of root.querySelectorAll(PLAY)) {
    const playing2 = button.hasAttribute("data-playing");
    const label = playing2 ? button.dataset.glassCarouselPauseLabel : button.dataset.glassCarouselPlayLabel;
    if (label && button.getAttribute("aria-label") !== label) button.setAttribute("aria-label", label);
    const was = bound.playing.get(button);
    if (was !== void 0 && was !== playing2) {
      for (const icon of button.querySelectorAll("[data-glass-carousel-icon]")) if (!icon.hasAttribute("data-glass-in")) icon.setAttribute("data-glass-in", "");
    }
    bound.playing.set(button, playing2);
  }
}
function standUp(root, bound, vertical) {
  const pill = vertical ? root.querySelector(PILL) : null;
  if (pill === bound.pill) return;
  bound.sized?.disconnect();
  bound.sized = null;
  bound.pill = pill;
  if (!pill) return;
  const read3 = () => {
    const canvas = pill.querySelector(":scope > canvas[data-glass-layer]");
    const wide = String(pill.offsetWidth || 48);
    if (canvas && canvas.getAttribute("data-layer-rest-height") !== wide) canvas.setAttribute("data-layer-rest-height", wide);
  };
  read3();
  bound.sized = new ResizeObserver(read3);
  bound.sized.observe(pill);
}
var bodyOf = (column, steps) => column.querySelector(steps ? TWIN : PILL);
function playBefore(column) {
  const before = column.querySelector(PILL)?.previousElementSibling;
  return before?.matches("ui-carousel-play-toggle") ? before.querySelector(PLAY) : null;
}
function placeDrop(column, steps) {
  const pill = bodyOf(column, steps);
  const drop = pill?.querySelector(":scope > [data-glass-drop]");
  const marked = column.querySelectorAll("[data-glass-carousel-step]");
  if (steps && pill && marked.length === 2) {
    const [from, at] = [column.getBoundingClientRect(), marked[1].getBoundingClientRect()];
    pill.style.left = `${at.left - from.left - column.clientLeft}px`;
    pill.style.top = `${at.top - from.top - column.clientTop}px`;
    pill.style.width = `${at.width}px`;
    pill.style.height = `${at.height}px`;
  }
  const button = steps ? marked[0] : playBefore(column);
  if (pill && drop && button) {
    const [from, at] = [pill.getBoundingClientRect(), button.getBoundingClientRect()];
    drop.style.left = `${at.left - from.left - pill.clientLeft}px`;
    drop.style.top = `${at.top - from.top - pill.clientTop}px`;
    drop.style.width = `${at.width}px`;
    drop.style.height = `${at.height}px`;
  }
  pill?.dispatchEvent(new Event("glass-measure"));
}
function stage(column, steps, to) {
  const layer = bodyOf(column, steps)?.querySelector(":scope > canvas");
  const budding = to !== "done" && column.hasAttribute("data-glass-carousel-buds");
  if (layer) {
    if (budding) {
      if (layer.getAttribute("data-layer-droplet") !== to) layer.setAttribute("data-layer-droplet", to);
    } else layer.removeAttribute("data-layer-droplet");
  }
  placeDrop(column, steps);
}
function letGo(column, steps) {
  const pill = bodyOf(column, steps);
  const drop = pill?.querySelector(":scope > [data-glass-drop]");
  if (steps && pill) pill.style.visibility = "hidden";
  if (drop) drop.style.visibility = "hidden";
  drop?.removeAttribute("data-glass-drop");
  column.removeAttribute("data-glass-carousel-buds");
  for (const host of column.querySelectorAll("[data-glass-host]")) host.dispatchEvent(new Event("glass-measure"));
  stage(column, steps, "done");
  if (steps && pill) {
    pill.querySelector(":scope > canvas")?.removeAttribute("data-glass-layer");
    pill.style.display = "none";
  }
}
function arrive(column) {
  if (arrivals.has(column) || arrived.has(column)) return;
  const steps = column.dataset.glassCarouselArrives === "steps";
  const arrival = { steps, seen: null, timer: 0 };
  arrivals.set(column, arrival);
  const bud = steps ? column.querySelectorAll("[data-glass-carousel-step]").length === 2 : !!playBefore(column);
  column.setAttribute("data-glass-carousel-arriving", "");
  if (bud) column.setAttribute("data-glass-carousel-buds", steps ? "steps" : "dots");
  const pill = bodyOf(column, steps);
  const drop = pill?.querySelector(":scope > [data-glass-carousel-drop]");
  if (bud && drop) {
    drop.setAttribute("data-glass-drop", drop.dataset.glassCarouselDrop || "beside");
    drop.style.visibility = "";
  }
  if (steps && bud && pill) {
    pill.style.visibility = pill.style.display = "";
    pill.querySelector(":scope > canvas")?.setAttribute("data-glass-layer", "");
  }
  for (const ride of column.querySelectorAll("[data-glass-carousel-rides]")) for (const [k, v] of Object.entries(rides())) ride.style.setProperty(k, v);
  stage(column, steps, bud ? "merged" : "done");
  let begun = false;
  const clear = () => {
    column.style.translate = column.style.opacity = column.style.transition = "";
  };
  const done = () => {
    arrivals.delete(column);
    arrived.add(column);
    clear();
    column.removeAttribute("data-glass-carousel-arriving");
    letGo(column, steps);
    window.clearTimeout(arrival.timer);
    const tell = (more) => {
      for (const host of column.querySelectorAll("[data-glass-host]")) host.dispatchEvent(new Event("glass-measure"));
      if (more > 0) arrival.timer = window.setTimeout(tell, 240, more - 1);
    };
    arrival.timer = window.setTimeout(tell, 240, 1);
  };
  const begin = () => {
    if (begun) return;
    begun = true;
    arrival.seen?.disconnect();
    const engine2 = getGlassEngine();
    if (!engine2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      letGo(column, steps);
      column.style.transition = "opacity 300ms ease";
      column.style.opacity = "1";
      arrival.timer = window.setTimeout(done, 320);
      return;
    }
    const { rise, spring: spring2, part: part2 } = CAROUSEL.arrive;
    const up = { x: 1, v: 0 };
    const body = { x: 0, v: 0 };
    const out = { x: 0, v: 0 };
    let parted = !bud;
    let clock = 0;
    let rested = 0;
    const write2 = () => {
      column.style.translate = `0 ${(up.x * rise).toFixed(2)}px`;
      column.style.opacity = Math.min(1, Math.max(0, (1 - up.x) / 0.6)).toFixed(3);
    };
    write2();
    arrival.stop = engine2.drive((dt) => {
      stepSpring(up, 0, spring2, dt);
      write2();
      if (!parted && Math.abs(up.x) < part2) {
        parted = true;
        stage(column, steps, "apart");
      }
      if (parted && bud) {
        clock += dt;
        stepSpring(body, 1, SPRINGS.budBody, dt);
        if (clock >= BUD.wait) stepSpring(out, 1, SPRINGS.budOut, dt);
      }
      const still2 = (s, to) => Math.abs(s.x - to) < 2e-3 && Math.abs(s.v) < 0.02;
      const all = still2(up, 0) && parted && (!bud || still2(body, 1) && still2(out, 1));
      rested = all ? rested + dt : 0;
      if (rested < 0.1) return true;
      done();
      return false;
    });
    followGlass(column);
  };
  arrival.seen = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && begin(), { threshold: 0.6 });
  arrival.seen.observe(column);
}
function leave(column) {
  const arrival = arrivals.get(column);
  if (!arrival) return;
  arrivals.delete(column);
  arrival.seen?.disconnect();
  arrival.stop?.();
  window.clearTimeout(arrival.timer);
  column.style.translate = column.style.opacity = column.style.transition = "";
}
function unbind2(root) {
  const bound = carousels.get(root);
  if (!bound) return;
  carousels.delete(root);
  cancelAnimationFrame(bound.later);
  bound.handle?.stop();
  bound.watch.disconnect();
  bound.sized?.disconnect();
}
function carouselsIn(node, into) {
  if (node instanceof HTMLElement) {
    const root = node.closest(ROOT2);
    if (root) into.add(root);
    for (const r of node.querySelectorAll(ROOT2)) into.add(r);
  }
  for (const root of carousels.keys()) if (!root.isConnected) into.add(root);
}
function carouselAround(node, into) {
  if (node instanceof Element) {
    const root = node.closest(ROOT2);
    if (root) into.add(root);
  }
}
function syncCarousel(root) {
  for (const column of arrivals.keys()) if (!column.isConnected) leave(column);
  if (!root.isConnected || !root.matches(ROOT2)) return unbind2(root);
  let bound = carousels.get(root);
  if (!bound) {
    const made = {
      viewport: null,
      content: null,
      frame: null,
      canvases: [],
      vertical: false,
      bent: false,
      bend: CAROUSEL.bend,
      bendKey: "",
      handle: null,
      later: 0,
      playing: /* @__PURE__ */ new WeakMap(),
      watch: new MutationObserver(() => play(root, made)),
      pill: null,
      sized: null
    };
    made.watch.observe(root, { subtree: true, attributes: true, attributeFilter: ["data-playing"] });
    carousels.set(root, made);
    bound = made;
  }
  const vertical = verticalOf(root);
  writeRoot(root, vertical);
  const frame = root.querySelector(":scope > [data-glass-carousel-frame]");
  if (frame) writeFrame(frame, vertical);
  const viewport = frame?.querySelector("ui-carousel-viewport") ?? null;
  const content = viewport?.querySelector("ui-carousel-content") ?? null;
  const canvases = frame ? Array.from(frame.querySelectorAll(":scope > canvas[data-glass-carousel-glass]")) : [];
  const [bend, bendKey] = bendOf(frame);
  const bent = !!frame?.hasAttribute("data-glass-carousel-bend") && canvases.length === 2;
  bound.bend = bend;
  const same2 = bound.viewport === viewport && bound.content === content && bound.frame === frame && bound.vertical === vertical && bound.bent === bent && bound.canvases.length === canvases.length && bound.canvases.every((c, i) => c === canvases[i]);
  if (!same2) {
    Object.assign(bound, { viewport, content, frame, canvases, vertical, bent, bendKey });
    bound.handle?.stop();
    bound.handle = null;
    cancelAnimationFrame(bound.later);
    const b = bound;
    for (const c of canvases) KNOWN_CLEAN.add(c);
    if (viewport && content && frame)
      b.later = requestAnimationFrame(() => {
        b.later = 0;
        if (viewport.isConnected) b.handle = slides(viewport, content, frame, canvases[0] ?? null, canvases[1] ?? null, controllerOf(root), vertical, bent, () => b.bend);
      });
  } else if (bendKey !== bound.bendKey) {
    bound.bendKey = bendKey;
    bound.handle?.redraw();
  }
  for (const column of root.querySelectorAll(COLUMN)) arrive(column);
  play(root, bound);
  standUp(root, bound, vertical);
}

// js/date-reel.ts
init_engine();

// js/date-reel-engine.ts
init_engine();
var DATE_REEL = {
  row: 36,
  angle: 20 * Math.PI / 180,
  radius: 3.36,
  depth: 4,
  fade: 1.5,
  drag: 42,
  friction: 3,
  spring: { omega: 17.5, zeta: 1.04 },
  set: { omega: 12.75, zeta: 1.04 },
  stretch: { limit: 3, resistance: 0.5 },
  wheel: 60,
  wheelSpring: { omega: 52.5, zeta: 1.18 },
  stagger: 0.07,
  intro: 6,
  reveal: { duration: 0.36, ease: "cubic-bezier(.22,1,.36,1)", turn: 0.12 }
};
var SIDE = 5;
var NODES = SIDE * 2 + 1;
var onPageLang = (change) => {
  const watch2 = new MutationObserver(change);
  watch2.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  return () => watch2.disconnect();
};
var fade = (order) => `opacity ${DATE_REEL.reveal.duration}s ${DATE_REEL.reveal.ease} ${order * DATE_REEL.stagger}s`;
var mod = (a, n) => (a % n + n) % n;
var pad2 = (v) => String(v).padStart(2, "0");
var daysIn = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();
var index = (spec, value) => Math.round((value - spec.min) / spec.step);
var valueAt = (spec, i) => spec.min + (spec.cyclic ? mod(i, spec.count) : Math.max(0, Math.min(spec.count - 1, i))) * spec.step;
function compose(segments, mode, change) {
  const now2 = /* @__PURE__ */ new Date();
  const f = {};
  for (const s of segments) if (s.editable) f[s.type] = change[s.type] ?? s.value ?? void 0;
  const has = (t) => segments.some((s) => s.type === t);
  const twelve = has("dayPeriod");
  const hour24 = !has("hour") ? 0 : twelve ? (f.hour ?? (now2.getHours() % 12 || 12)) % 12 + ((f.dayPeriod ?? (now2.getHours() >= 12 ? 1 : 0)) === 1 ? 12 : 0) : f.hour ?? now2.getHours();
  let time = `${pad2(hour24)}:${pad2(f.minute ?? 0)}`;
  if (has("second")) time += `:${pad2(f.second ?? 0)}`;
  if (mode === "time") return time;
  const year = f.year ?? now2.getFullYear();
  const month = f.month ?? now2.getMonth() + 1;
  const day = Math.min(f.day ?? now2.getDate(), daysIn(year, month));
  const date = `${String(year).padStart(4, "0")}-${pad2(month)}-${pad2(day)}`;
  return mode === "date" ? date : `${date}T${time}`;
}
function nowValue(mode, step3) {
  const d = /* @__PURE__ */ new Date();
  d.setMinutes(Math.round(d.getMinutes() / step3) * step3, 0, 0);
  const time = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  const date = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  return mode === "time" ? time : mode === "date" ? date : `${date}T${time}`;
}
var Reels = class {
  reels = /* @__PURE__ */ new Map();
  raf = 0;
  last = 0;
  reduced = false;
  commit = () => {
  };
  /** When a key last went down in a reel: a value that changes just after it is the key's. */
  keyAt = -Infinity;
  wake() {
    if (this.raf || typeof window === "undefined") return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }
  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
  frame = (now2) => {
    this.raf = 0;
    const dt = Math.min(0.05, Math.max(0, (now2 - this.last) / 1e3));
    this.last = now2;
    let moving = false;
    for (const reel of this.reels.values()) {
      if (this.step(reel, dt)) moving = true;
      this.draw(reel);
    }
    if (moving) this.wake();
  };
  /** Sends a reel to an entry on the spring, from where it is and as fast as it goes. */
  settle(reel, target, { commit = false, wait: wait2 = 0, pace = DATE_REEL.spring } = {}) {
    reel.target = target;
    reel.pace = pace;
    reel.commit = commit;
    reel.wait = wait2;
    reel.motion = "spring";
    reel.spring.x = reel.pos;
    if (this.reduced) reel.wait = 0;
    this.wake();
  }
  /** The entry a reel would land on from where it is, going `delta` entries on (clamped when it ends). */
  land(reel, at) {
    const i = Math.round(at);
    return reel.spec.cyclic ? i : Math.max(0, Math.min(reel.spec.count - 1, i));
  }
  step(reel, dt) {
    if (reel.motion === "rest" || reel.motion === "drag") return false;
    if (reel.wait > 0) {
      reel.wait -= dt;
      return true;
    }
    if (this.reduced) {
      reel.pos = reel.target;
      return this.rest(reel);
    }
    if (reel.motion === "glide") {
      const left2 = (reel.target - reel.pos) * Math.exp(-reel.rate * dt);
      reel.pos = reel.target - left2;
      reel.spring.v = reel.rate * left2;
      if (Math.abs(left2) < 2e-3) {
        reel.pos = reel.target;
        return this.rest(reel);
      }
      return true;
    }
    if (reel.motion === "wheel") {
      reel.wheelIdle += dt;
      if (reel.wheelIdle > 0.15) reel.wheelTarget = this.land(reel, reel.wheelTarget);
      const moving2 = stepSpring(reel.spring, reel.wheelTarget, DATE_REEL.wheelSpring, dt);
      reel.pos = reel.spring.x;
      if (!moving2 && reel.wheelIdle > 0.15) {
        reel.target = reel.wheelTarget;
        return this.rest(reel);
      }
      return true;
    }
    const moving = stepSpring(reel.spring, reel.target, reel.pace, dt);
    reel.pos = reel.spring.x;
    return moving || !this.rest(reel);
  }
  /** The reel has landed: keep its position small, and hand UI SDK the entry if the user turned it there. */
  rest(reel) {
    const { spec } = reel;
    reel.motion = "rest";
    reel.spring.v = 0;
    if (spec.cyclic) {
      const wrapped = mod(reel.target, spec.count);
      reel.pos += wrapped - reel.target;
      reel.target = wrapped;
    }
    reel.spring.x = reel.pos;
    if (reel.commit) {
      reel.commit = false;
      const value = valueAt(spec, reel.target);
      if (value !== reel.value) {
        reel.value = value;
        this.commit(spec.type, value);
      }
    }
    return false;
  }
  /** Lays the reel's rows on the drum: up and down a circle, narrowed by perspective, faded as they turn away. */
  draw(reel) {
    const { row, angle, radius, depth, fade: fade3 } = DATE_REEL;
    const R = radius * row;
    const D = depth * R;
    const base = Math.round(reel.pos);
    for (let k = -SIDE; k <= SIDE; k++) {
      const i = base + k;
      const slot = mod(i, NODES);
      const off = i - reel.pos;
      const theta = off * angle;
      const inside = reel.spec.cyclic || i >= 0 && i < reel.spec.count;
      const text3 = inside ? reel.spec.label(valueAt(reel.spec, i)) : "";
      const visible2 = Math.abs(theta) < Math.PI / 2 - 1e-3;
      const cos = Math.cos(theta);
      const p = D / (D + R * (1 - cos));
      const transform = visible2 ? `translate3d(0px, ${(R * Math.sin(theta)).toFixed(2)}px, 0px) scale(${p.toFixed(4)}, ${(p * cos).toFixed(4)})` : "scale(0)";
      const opacity = visible2 ? Math.pow(cos, fade3).toFixed(3) : "0";
      for (const [nodes, lens] of [
        [reel.drum, false],
        [reel.lens, true]
      ]) {
        const node = nodes[slot];
        if (!node) continue;
        if (reel.shown[slot + (lens ? NODES : 0)] !== text3) {
          node.textContent = text3;
          reel.shown[slot + (lens ? NODES : 0)] = text3;
        }
        node.style.transform = transform;
        node.style.opacity = lens ? visible2 ? "1" : "0" : opacity;
      }
    }
  }
};
function specOf(segment, locale2, step3, years) {
  const { type } = segment;
  if (type === "month") {
    const fmt = new Intl.DateTimeFormat(locale2, { month: "short", timeZone: "UTC" });
    const names = Array.from({ length: 12 }, (_, m) => fmt.format(Date.UTC(2001, m, 1)));
    return { type, min: 1, count: 12, step: 1, cyclic: true, label: (v) => names[v - 1] ?? "" };
  }
  if (type === "year") return { type, min: years[0], count: years[1] - years[0] + 1, step: 1, cyclic: false, label: String };
  if (type === "dayPeriod") {
    const fmt = new Intl.DateTimeFormat(locale2, { hour: "numeric", hour12: true, timeZone: "UTC" });
    const name = (h) => fmt.formatToParts(Date.UTC(2001, 0, 1, h)).find((p) => p.type === "dayPeriod")?.value ?? (h < 12 ? "AM" : "PM");
    const names = [name(9), name(21)];
    return { type, min: 0, count: 2, step: 1, cyclic: false, label: (v) => names[v] ?? "" };
  }
  const s = type === "minute" ? step3 : 1;
  const twoDigits = type === "minute" || type === "second" || type === "hour" && segment.min === 0;
  return {
    type,
    min: segment.min,
    count: Math.floor((segment.max - segment.min) / s) + 1,
    step: s,
    cyclic: true,
    label: (v) => twoDigits ? pad2(v) : String(v)
  };
}
function reelSegments(reels) {
  return Array.from(reels.reels.values()).map(
    (r) => ({ type: r.spec.type, value: r.value, editable: true, key: r.spec.type, text: "", min: r.spec.min, max: r.spec.min + (r.spec.count - 1) * r.spec.step, empty: r.value === null, label: "" })
  );
}

// js/date-reel.ts
var ROOT3 = "[data-glass-date-reel]";
var INPUT = ":scope > ui-date-input, :scope > ui-time-input";
var SEGMENT = ":scope > ui-date-input-segment, :scope > ui-time-input-segment";
var pickers = /* @__PURE__ */ new Map();
var height = () => 2 * DATE_REEL.radius * DATE_REEL.row;
function segmentsOf(input) {
  return [...input.querySelectorAll(SEGMENT)].map((el) => {
    const key = el.getAttribute("segment") ?? "";
    const field2 = el.querySelector("input");
    if (!field2) return { key, type: "literal", text: el.textContent ?? "", value: null, min: 0, max: 0, empty: true, editable: false, label: "" };
    const now2 = field2.getAttribute("aria-valuenow");
    const value = now2 === null || now2 === "" ? null : Number(now2);
    return {
      key,
      type: field2.dataset.type ?? key,
      text: field2.value,
      value: value === null || Number.isNaN(value) ? null : value,
      min: Number(field2.getAttribute("aria-valuemin")) || 0,
      max: Number(field2.getAttribute("aria-valuemax")) || 0,
      empty: value === null,
      editable: true,
      label: field2.getAttribute("aria-label") ?? ""
    };
  });
}
function yearsOf(input) {
  const thisYear = (/* @__PURE__ */ new Date()).getFullYear();
  const min = input.getAttribute("min");
  const max = input.getAttribute("max");
  return [min ? Number(min.slice(0, 4)) || thisYear - 100 : thisYear - 100, max ? Number(max.slice(0, 4)) || thisYear + 20 : thisYear + 20];
}
var localeOf2 = (root) => root.dataset.locale || document.documentElement.lang || navigator.language;
function bind2(root) {
  const input = root.querySelector(INPUT);
  if (!input) return;
  const mode = root.dataset.mode || "datetime";
  const step3 = Number(root.dataset.minuteStep) || 1;
  const reels = new Reels();
  const picker = {
    root,
    input,
    mode,
    step: step3,
    locale: localeOf2(root),
    years: yearsOf(input),
    reels,
    segments: [],
    seen: "",
    columns: /* @__PURE__ */ new Map(),
    intro: root.dataset.intro === "false" ? "done" : "wait",
    undo: () => {
    }
  };
  pickers.set(root, picker);
  reels.commit = (type, v) => {
    const next2 = compose(picker.segments, picker.mode, { [type]: v });
    if (input.api?.setValue(next2) === false) {
      requestAnimationFrame(() => {
        if (pickers.get(root) !== picker || reels.reels.get(type)?.motion !== "rest") return;
        turnToValue(picker, type);
      });
    }
  };
  input.setAttribute("locale", picker.locale);
  const stopLang = onPageLang(() => {
    const locale2 = localeOf2(root);
    if (locale2 === picker.locale) return;
    picker.locale = locale2;
    input.setAttribute("locale", locale2);
    sync(picker);
  });
  if (!input.hasAttribute("value") && !input.hasAttribute("default-value") && input.api?.getValue() == null) input.api?.setValue(nowValue(mode, step3));
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  const read3 = () => reels.reduced = media.matches;
  read3();
  media.addEventListener("change", read3);
  const watch2 = new MutationObserver(() => sync(picker));
  watch2.observe(input, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-valuenow", "aria-valuemin", "aria-valuemax", "inputmode", "min", "max"] });
  let io = null;
  if (picker.intro === "wait") {
    root.setAttribute("data-reel-intro", "");
    io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io?.disconnect();
        let order = 0;
        for (const reel of reels.reels.values()) {
          const { spec } = reel;
          const to = reel.target;
          let from = to - DATE_REEL.intro - order;
          if (!spec.cyclic && from < 0) from = to + DATE_REEL.intro + order < spec.count ? to + DATE_REEL.intro + order : to === 0 ? Math.min(spec.count - 1, 1) : 0;
          reel.pos = from;
          reel.motion = "glide";
          reel.rate = DATE_REEL.friction;
          reel.wait = order * DATE_REEL.stagger + DATE_REEL.reveal.turn;
          reel.commit = false;
          reels.draw(reel);
          order++;
        }
        picker.intro = "play";
        fades(picker);
        root.removeAttribute("data-reel-intro");
        reels.wake();
      },
      { threshold: 0.5 }
    );
    io.observe(root);
  }
  picker.undo = () => {
    io?.disconnect();
    watch2.disconnect();
    stopLang();
    media.removeEventListener("change", read3);
    reels.stop();
    for (const column of picker.columns.values()) column.undo();
    root.removeAttribute("data-reel-intro");
  };
  sync(picker);
}
function unbind3(root) {
  pickers.get(root)?.undo();
  pickers.delete(root);
}
function fades(picker) {
  let order = 0;
  for (const column of picker.columns.values()) {
    const transition = fade(picker.intro === "play" ? order : 0);
    for (const drum of column.el.querySelectorAll(":scope > [data-reel-drum]")) drum.style.transition = transition;
    order++;
  }
}
function sync(picker) {
  const { input, reels } = picker;
  picker.years = yearsOf(input);
  picker.segments = segmentsOf(input);
  const band2 = input.querySelector(":scope > [data-reel-band]");
  if (band2) {
    band2.style.top = `${height() / 2 - DATE_REEL.row / 2}px`;
    band2.style.height = `${DATE_REEL.row}px`;
  }
  const els = /* @__PURE__ */ new Map();
  for (const el of input.querySelectorAll(SEGMENT)) {
    const segment = picker.segments.find((s) => s.key === el.getAttribute("segment"));
    if (segment?.editable) els.set(el, segment);
  }
  for (const [el, column] of picker.columns)
    if (!els.has(el)) {
      column.undo();
      picker.columns.delete(el);
    }
  let order = 0;
  let added = false;
  for (const [el, segment] of els) {
    let column = picker.columns.get(el);
    if (!column) {
      const made = makeColumn(picker, el, segment);
      if (!made) continue;
      column = made;
      picker.columns.set(el, column);
      added = true;
    }
    el.style.setProperty("--reel-i", String(order++));
    if (column.field.getAttribute("inputmode") !== "none") column.field.setAttribute("inputmode", "none");
    keepReel(picker, column, segment);
  }
  const types = new Set([...els.values()].map((s) => s.type));
  for (const type of [...reels.reels.keys()]) if (!types.has(type)) reels.reels.delete(type);
  if (added) fades(picker);
  const seen = picker.segments.map((s) => `${s.key}:${s.value}:${s.min}:${s.max}`).join("|") + `|${picker.locale}|${picker.years}`;
  if (added || seen !== picker.seen) turnToValue(picker);
  picker.seen = seen;
}
function keepReel(picker, column, segment) {
  const { reels } = picker;
  const key = `${segment.type}|${segment.min}|${segment.max}|${picker.locale}|${picker.step}|${picker.years[0]}|${picker.years[1]}`;
  const fresh = !column.spec || column.key !== key;
  if (fresh) {
    column.spec = specOf(segment, picker.locale, picker.step, picker.years);
    column.key = key;
    size(column);
  }
  const spec = column.spec;
  let reel = reels.reels.get(segment.type);
  if (reel && reel.el === column.el && reel.spec === spec) return;
  const raw = segment.value === null ? 0 : index(spec, segment.value);
  const at = spec.cyclic ? raw : Math.max(0, Math.min(spec.count - 1, raw));
  if (!reel) {
    reel = {
      spec,
      pos: at,
      target: at,
      value: segment.value,
      motion: "rest",
      spring: { x: at, v: 0 },
      pace: DATE_REEL.spring,
      rate: DATE_REEL.friction,
      wait: 0,
      commit: false,
      wheelTarget: at,
      wheelIdle: 0,
      drag: null,
      el: null,
      drum: [],
      lens: [],
      shown: []
    };
    reels.reels.set(segment.type, reel);
  } else if (reel.spec !== spec) {
    const resting = reel.motion === "rest";
    reel.spec = spec;
    if (resting) reel.pos = reel.target = reel.spring.x = at;
  }
  const [drum, lens] = column.el.querySelectorAll(":scope > [data-reel-drum]");
  reel.el = column.el;
  reel.drum = Array.from(drum?.children ?? []);
  reel.lens = Array.from(lens?.children ?? []);
  reel.shown = [];
  reels.draw(reel);
}
function size(column) {
  const sizer = column.el.querySelector(":scope > [data-reel-size]");
  const spec = column.spec;
  if (!sizer || !spec) return;
  const labels = Array.from({ length: Math.min(spec.count, 400) }, (_, i) => spec.label(spec.min + i * spec.step));
  sizer.replaceChildren(
    ...labels.map((label) => {
      const span = document.createElement("span");
      span.className = "col-start-1 row-start-1 whitespace-nowrap";
      span.textContent = label;
      return span;
    })
  );
}
function turnToValue(picker, only) {
  const { reels } = picker;
  const pace = performance.now() - reels.keyAt < 250 ? DATE_REEL.spring : DATE_REEL.set;
  let order = 0;
  for (const s of picker.segments) {
    if (!s.editable || only && s.type !== only) continue;
    const reel = reels.reels.get(s.type);
    if (!reel) continue;
    if (s.value === null) {
      reel.value = null;
      reel.commit = false;
      reel.el?.querySelector("input")?.removeAttribute("data-pressed");
      continue;
    }
    const want = reel.spec.cyclic ? index(reel.spec, s.value) : Math.max(0, Math.min(reel.spec.count - 1, index(reel.spec, s.value)));
    const current = reel.spec.cyclic ? mod(reel.target, reel.spec.count) : reel.target;
    reel.value = s.value;
    if (want === current) continue;
    if (reel.motion === "drag") continue;
    let to = want;
    if (reel.spec.cyclic) {
      const n = reel.spec.count;
      let d = mod(want - current, n);
      if (d > n / 2) d -= n;
      to = reel.target + d;
    }
    reels.settle(reel, to, { wait: order * DATE_REEL.stagger, pace });
    order++;
  }
}
function makeColumn(picker, el, segment) {
  const field2 = el.querySelector(":scope > input");
  if (!field2) return null;
  const { reels } = picker;
  const type = segment.type;
  const H = height();
  const row = DATE_REEL.row;
  el.setAttribute("data-reel", type);
  el.style.height = `${H}px`;
  const sizer = el.querySelector(":scope > [data-reel-size]");
  if (sizer) {
    sizer.style.height = `${row}px`;
    sizer.style.lineHeight = `${row}px`;
    sizer.style.marginTop = `${H / 2 - row / 2}px`;
  }
  const [, lens] = el.querySelectorAll(":scope > [data-reel-drum]");
  if (lens) {
    lens.style.top = `${H / 2 - row / 2}px`;
    lens.style.height = `${row}px`;
  }
  for (const [i, item] of [...el.querySelectorAll(":scope > [data-reel-drum] > [data-reel-item]")].entries()) {
    item.style.height = `${row}px`;
    item.style.marginTop = `${-row / 2}px`;
    item.style.lineHeight = `${row}px`;
    item.style.opacity = "0";
    if (i >= NODES) item.style.top = `${row / 2}px`;
  }
  const disabled = () => field2.disabled || picker.input.hasAttribute("data-disabled");
  const readOnly = () => field2.readOnly || picker.input.hasAttribute("data-readonly");
  const now2 = () => picker.segments.find((s) => s.key === el.getAttribute("segment"));
  const specNow = () => picker.columns.get(el)?.spec ?? specOf(segment, picker.locale, picker.step, picker.years);
  const onWheel = (e) => {
    const reel = reels.reels.get(type);
    if (!reel || disabled() || readOnly()) return;
    e.preventDefault();
    const spec = specNow();
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * el.clientHeight : e.deltaY;
    if (reel.motion !== "wheel") {
      reel.wheelTarget = reel.motion === "rest" ? reel.target : reel.pos;
      reel.spring.x = reel.pos;
    }
    reel.motion = "wheel";
    reel.commit = true;
    reel.wait = 0;
    reel.wheelIdle = 0;
    reel.wheelTarget += dy / DATE_REEL.wheel;
    if (!spec.cyclic) reel.wheelTarget = Math.max(0, Math.min(spec.count - 1, reel.wheelTarget));
    reels.wake();
  };
  const rowPx = DATE_REEL.drag;
  const onPointerDown = (e) => {
    const reel = reels.reels.get(type);
    if (!reel || disabled() || e.button !== 0) return;
    e.preventDefault();
    field2.dataset.pressed = "";
    field2.focus({ preventScroll: true });
    if (readOnly()) return;
    el.setPointerCapture(e.pointerId);
    reel.motion = "drag";
    reel.wait = 0;
    reel.drag = { y0: e.clientY, pos0: reel.pos, samples: [{ t: performance.now(), y: e.clientY }], moved: 0, pointer: e.pointerId };
    el.closest("[data-slot]")?.setAttribute("data-dragging", "");
  };
  const onPointerMove = (e) => {
    const reel = reels.reels.get(type);
    const drag = reel?.drag;
    if (!reel || !drag || drag.pointer !== e.pointerId) return;
    drag.moved = Math.max(drag.moved, Math.abs(e.clientY - drag.y0));
    drag.samples.push({ t: performance.now(), y: e.clientY });
    if (drag.samples.length > 8) drag.samples.shift();
    const raw = drag.pos0 - (e.clientY - drag.y0) / rowPx;
    const { limit, resistance } = DATE_REEL.stretch;
    const last = reel.spec.count - 1;
    reel.pos = reel.spec.cyclic ? raw : raw < 0 ? -rubberBand(-raw, limit, resistance) : raw > last ? last + rubberBand(raw - last, limit, resistance) : raw;
    reels.draw(reel);
  };
  const onPointerUp = (e) => {
    const reel = reels.reels.get(type);
    const drag = reel?.drag;
    if (!reel || !drag || drag.pointer !== e.pointerId) return;
    reel.drag = null;
    el.closest("[data-slot]")?.removeAttribute("data-dragging");
    const { spec } = reel;
    if (drag.moved < 4 && e.type === "pointerup") {
      const box = el.getBoundingClientRect();
      const R = DATE_REEL.radius * DATE_REEL.row;
      const y = Math.max(-1, Math.min(1, (e.clientY - (box.top + box.height / 2)) / R));
      const rows = Math.asin(y) / DATE_REEL.angle;
      reels.settle(reel, reels.land(reel, reel.pos + rows), { commit: true });
      return;
    }
    const time = performance.now();
    const recent = drag.samples.filter((s) => time - s.t < 60);
    const first = recent[0];
    const end = recent[recent.length - 1];
    const span = first && end ? (end.t - first.t) / 1e3 : 0;
    const v = span > 4e-3 ? -((end.y - first.y) / rowPx) / span : 0;
    reel.spring.v = v;
    const past3 = !spec.cyclic && (reel.pos < 0 || reel.pos > spec.count - 1);
    if (!past3 && Math.abs(v) > 0.5) {
      const target = reels.land(reel, reel.pos + v / DATE_REEL.friction);
      const rate = v / (target - reel.pos);
      if (rate > 1 && rate < 8) {
        reel.target = target;
        reel.rate = rate;
        reel.motion = "glide";
        reel.commit = true;
        reel.wait = 0;
        reels.wake();
        return;
      }
      reels.settle(reel, target, { commit: true });
      reel.spring.v = v;
      return;
    }
    reels.settle(reel, reels.land(reel, reel.pos), { commit: true });
  };
  const onKeyDownCapture = (e) => {
    reels.keyAt = performance.now();
    if (e.key !== "Shift" && e.target instanceof HTMLElement) delete e.target.dataset.pressed;
    const current = now2();
    if (readOnly() || disabled() || !current || current.value === null) return;
    const spec = specNow();
    const at = index(spec, current.value);
    let to = null;
    if (spec.type === "year") {
      const by = { ArrowUp: 1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key];
      if (e.key === "Home") to = 0;
      else if (e.key === "End") to = spec.count - 1;
      else if (by) to = Math.max(0, Math.min(spec.count - 1, at + by));
    } else if (spec.step > 1) {
      const by = { ArrowUp: 1, ArrowDown: -1, PageUp: 3, PageDown: -3 }[e.key];
      if (by) to = at + by;
    }
    if (to === null) return;
    e.preventDefault();
    e.stopPropagation();
    picker.input.api?.setValue(compose(reelSegments(reels), picker.mode, { [spec.type]: valueAt(spec, to) }));
  };
  const onBlur = () => {
    delete field2.dataset.pressed;
    const current = now2();
    const spec = specNow();
    if (spec.step === 1 || !current || current.value === null || current.value % spec.step === 0) return;
    picker.input.api?.setValue(compose(reelSegments(reels), picker.mode, { minute: valueAt(spec, index(spec, current.value)) }));
  };
  el.addEventListener("wheel", onWheel, { passive: false });
  el.addEventListener("pointerdown", onPointerDown);
  el.addEventListener("pointermove", onPointerMove);
  el.addEventListener("pointerup", onPointerUp);
  el.addEventListener("pointercancel", onPointerUp);
  el.addEventListener("keydown", onKeyDownCapture, true);
  field2.addEventListener("blur", onBlur);
  return {
    el,
    field: field2,
    type,
    key: "",
    spec: null,
    undo: () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("pointerdown", onPointerDown);
      el.removeEventListener("pointermove", onPointerMove);
      el.removeEventListener("pointerup", onPointerUp);
      el.removeEventListener("pointercancel", onPointerUp);
      el.removeEventListener("keydown", onKeyDownCapture, true);
      field2.removeEventListener("blur", onBlur);
    }
  };
}
function dateReelsIn(node, into) {
  if (node instanceof HTMLElement) {
    if (node.matches(ROOT3)) into.add(node);
    for (const root of node.querySelectorAll(ROOT3)) into.add(root);
  }
  for (const root of pickers.keys()) if (!root.isConnected) into.add(root);
}
function dateReelAround(node, into) {
  if (node instanceof HTMLElement && node.matches(ROOT3)) into.add(node);
}
function syncDateReel(root) {
  if (!root.isConnected || !root.matches(ROOT3)) return unbind3(root);
  const picker = pickers.get(root);
  if (picker) {
    const same2 = picker.input === root.querySelector(INPUT) && picker.mode === (root.dataset.mode || "datetime") && picker.step === (Number(root.dataset.minuteStep) || 1);
    if (same2) {
      const locale2 = localeOf2(root);
      if (locale2 !== picker.locale) {
        picker.locale = locale2;
        picker.input.setAttribute("locale", locale2);
      }
      return sync(picker);
    }
    unbind3(root);
  }
  bind2(root);
}
var DATE_REEL_ATTRIBUTES = ["data-mode", "data-minute-step", "data-locale"];
var DATE_REEL_CSS = `
${ROOT3} [data-reel-column][data-type=literal]{display:none!important}
${ROOT3} [data-reel-column]:has(>input[data-empty]:not([data-pressed]))>[data-reel-drum]{visibility:hidden}
${ROOT3} [data-reel-column]>input[data-empty]{text-align:center}
${ROOT3} [data-reel-column]>input[data-empty]::placeholder{color:var(--color-neutral-500,#737373)}
`;

// js/counter-effect.ts
var REEL = {
  /** Milliseconds a drum takes for one number. */
  stepDur: 130,
  /** Milliseconds between one column starting and the next. */
  stagger: 90,
  ease: [0.35, -0.02, 0.43, 1],
  /** The neighbours of the digit in the middle: how small, how far (em), how dim. */
  sideScale: 0.7,
  sideOffset: 0.52,
  sideOpacity: 0.17,
  /** The digit in the middle while the drum turns: its size and its blur (em). */
  centerScale: 0.9,
  centerBlur: 0.042,
  /** The target pulling back before it lands: how long, how small, how far up (em). */
  anticDur: 100,
  anticScale: 0.94,
  anticLift: 0.125,
  /** The spring it lands on, and how far past its size it goes. */
  landDur: 740,
  landPeak: 1.03
};
var sideBlur = (em) => Math.max(0.067 * em, 0.171 * em - 2.1);
var STEP2 = 50 * Math.PI / 180;
var ENTER_MS = 120;
var FADE_END = 1.8;
var LAND_AT = 0.6;
var ARRIVE_AT = 0.29;
var CLEAR_MS = 200;
var CSS2 = `
.t-reel{--reel-cell:1.2em;display:inline-flex;align-items:center;height:var(--reel-cell);font-variant-numeric:tabular-nums;white-space:pre}
.t-reel-col{position:relative;display:inline-block;height:var(--reel-cell);line-height:var(--reel-cell)}
.t-reel-sizer{visibility:hidden}
.t-reel-digit{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;will-change:transform,filter,opacity}
.t-reel-sep{display:inline-block;height:var(--reel-cell);line-height:var(--reel-cell)}
@media (prefers-reduced-motion:reduce){.t-reel-digit{filter:none!important}}
`;
function bezier2([x1, y1, x2, y2]) {
  const at = (a, b, t) => 3 * a * t * (1 - t) * (1 - t) + 3 * b * t * t * (1 - t) + t * t * t;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    let t = x;
    for (let i = 0; i < 20; i++) {
      if (at(x1, x2, t) < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return at(y1, y2, t);
  };
}
var ease = bezier2(REEL.ease);
function smooth2(x) {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
}
function wave(s) {
  return s >= 1 ? 0 : Math.exp(-3 * s) * Math.cos(3 * Math.PI * s) * (1 - s);
}
var WAVE_TROUGH = (() => {
  let low = 0;
  for (let i = 1; i < 400; i++) low = Math.min(low, wave(i / 400));
  return -low;
})();
var isDigit = (ch) => ch >= "0" && ch <= "9";
function buildColumns(el, str) {
  el.replaceChildren();
  const cols = [];
  for (const ch of str) {
    if (!isDigit(ch)) {
      const sep = document.createElement("span");
      sep.className = "t-reel-sep";
      sep.textContent = ch;
      el.appendChild(sep);
      continue;
    }
    const col = document.createElement("span");
    col.className = "t-reel-col";
    const sizer = document.createElement("span");
    sizer.className = "t-reel-sizer";
    sizer.textContent = "0";
    col.appendChild(sizer);
    const cells = [];
    for (let d = 0; d < 10; d++) {
      const cell = document.createElement("span");
      cell.className = "t-reel-digit";
      cell.textContent = String(d);
      col.appendChild(cell);
      cells.push(cell);
    }
    el.appendChild(col);
    cols.push({ cells, digit: +ch, pos: +ch, from: +ch, total: 0, dir: 1, start: 0, carried: false, done: true });
  }
  return cols;
}
function rest(col, digit) {
  col.pos = digit;
  col.cells.forEach((cell, d) => {
    cell.style.transform = "none";
    cell.style.filter = "none";
    cell.style.zIndex = "";
    cell.style.opacity = d === digit ? "1" : "0";
  });
}
function look(dist, middle) {
  const angle = Math.min(dist * STEP2, Math.PI / 2);
  const face = (Math.cos(angle) - Math.cos(STEP2)) / (1 - Math.cos(STEP2));
  return {
    angle,
    scale: REEL.sideScale + (middle - REEL.sideScale) * face,
    back: dist <= 1 ? 1 + (REEL.sideOpacity - 1) * dist : REEL.sideOpacity * (1 - (dist - 1) / (FADE_END - 1))
  };
}
function place(col, pos, spread, middle, o, land2) {
  const radius = o.offset / Math.sin(STEP2);
  col.cells.forEach((cell, d) => {
    let p = ((d - pos) % 10 + 10) % 10;
    if (p > 5) p -= 10;
    const dist = Math.abs(p);
    if (dist >= FADE_END) {
      cell.style.opacity = "0";
      return;
    }
    const l = look(dist, middle);
    let y = (p < 0 ? 1 : -1) * radius * Math.sin(l.angle);
    const blur = (o.centerBlur + (o.sideBlur - o.centerBlur) * Math.min(dist, 1)) * spread;
    const away = Math.max(0, Math.min(1, (dist - 0.3) / 0.5));
    let opacity = l.back * (1 - (1 - spread) * away);
    let scale = l.scale;
    let z = 100 - Math.round(dist * 10);
    if (land2 && d === col.digit) {
      y = y * land2.arrive + land2.lift;
      scale = land2.scale;
      opacity = land2.opacity;
      z = 200;
    }
    cell.style.transform = `translateY(${y.toFixed(2)}px) scale(${scale.toFixed(4)})`;
    cell.style.filter = blur > 0.01 ? `blur(${blur.toFixed(2)}px)` : "none";
    cell.style.opacity = opacity.toFixed(3);
    cell.style.zIndex = String(z);
  });
}
function step2(c, t, o) {
  if (c.done) return false;
  const local = t - c.start;
  if (local <= 0) return true;
  const share = c.total > 0 ? local / (c.total * REEL.stepDur) : 1;
  const left2 = c.total * (1 - (c.carried ? Math.min(1, share) : ease(share)));
  const pos = c.from + c.dir * (c.total - left2);
  c.pos = pos;
  const enter = c.carried ? 1 : Math.min(1, local / ENTER_MS);
  if (c.landAt === void 0 && left2 < LAND_AT) c.landAt = t;
  const since = c.landAt === void 0 ? -1 : t - c.landAt;
  if (since >= REEL.anticDur + REEL.landDur) {
    rest(c, c.digit);
    c.done = true;
    return false;
  }
  const middle = 1 + (REEL.centerScale - 1) * enter;
  let spread = enter;
  let land2 = null;
  if (since >= 0) {
    if (!c.landFrom) c.landFrom = look(left2, middle);
    const arrive3 = 1 - smooth2(since / (REEL.anticDur + REEL.landDur * ARRIVE_AT));
    if (since < REEL.anticDur) {
      const a = smooth2(since / REEL.anticDur);
      land2 = {
        scale: c.landFrom.scale + (REEL.anticScale - c.landFrom.scale) * a,
        lift: -o.anticLift * a,
        opacity: c.landFrom.back + (1 - c.landFrom.back) * a,
        arrive: arrive3
      };
    } else {
      const sp = since - REEL.anticDur;
      const sn = sp / REEL.landDur;
      const w = wave(sn);
      land2 = {
        scale: sn < 1 / 6 ? 1 + (REEL.anticScale - 1) * w : 1 - (REEL.landPeak - 1) * w / WAVE_TROUGH,
        lift: -o.anticLift * w,
        opacity: 1,
        arrive: arrive3
      };
      spread = 1 - Math.min(1, sp / CLEAR_MS);
    }
  }
  place(c, pos, spread, middle, o, land2);
  return true;
}
function roll(el, s, text3, value, follow2) {
  if (s.cols && text3 === s.text) {
    s.value = value;
    return;
  }
  cancelAnimationFrame(s.raf);
  const before = s.cols;
  const cols = buildColumns(el, text3);
  const dir = follow2 && value < s.value ? -1 : 1;
  const oldDigits = s.text.replace(/\D/g, "");
  s.cols = cols;
  s.text = text3;
  s.value = value;
  if (!before || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    cols.forEach((c) => rest(c, c.digit));
    return;
  }
  const em = parseFloat(getComputedStyle(el).fontSize) || 16;
  const o = { offset: REEL.sideOffset * em, sideBlur: sideBlur(em), centerBlur: REEL.centerBlur * em, anticLift: REEL.anticLift * em };
  const now2 = performance.now();
  cols.forEach((c, i) => {
    const fromEnd = cols.length - 1 - i;
    const was = before[before.length - 1 - fromEnd];
    c.carried = !!was && !was.done;
    if (was && c.carried && was.digit === c.digit && was.start <= now2) {
      Object.assign(c, { from: was.from, total: was.total, dir: was.dir, start: was.start, carried: was.carried, landAt: was.landAt, landFrom: was.landFrom, done: false });
      step2(c, now2, o);
      return;
    }
    c.from = c.carried ? (was.pos % 10 + 10) % 10 : +(oldDigits[oldDigits.length - 1 - fromEnd] ?? 0);
    c.dir = dir;
    c.total = ((c.digit - c.from) * dir % 10 + 10) % 10;
    if (c.carried && c.total > 9.5) {
      c.dir = -dir;
      c.total = 10 - c.total;
    }
    c.start = c.carried ? now2 : now2 + i * REEL.stagger;
    c.done = !c.carried && c.from === c.digit;
    if (c.done) rest(c, c.digit);
    else if (c.carried) step2(c, now2 + 0.01, o);
    else rest(c, c.from);
  });
  const tick = () => {
    const t = performance.now();
    let running2 = false;
    for (const c of cols) if (step2(c, t, o)) running2 = true;
    if (running2) s.raf = requestAnimationFrame(tick);
  };
  tick();
}

// js/counter.ts
var COUNTER_CSS = CSS2;
var COUNTER_ATTRIBUTES = ["data-glass-counter", "data-glass-counter-text", "data-glass-counter-value", "data-glass-counter-follow"];
var COUNTER = "[data-glass-counter]";
var SHOWN = "ui-slider-value";
var states = /* @__PURE__ */ new WeakMap();
function countersIn(node, found) {
  if (!(node instanceof Element)) return;
  if (node.matches(COUNTER)) found.add(node);
  for (const c of node.querySelectorAll(COUNTER)) found.add(c);
}
function counterChanged(target, found) {
  if (target instanceof HTMLElement && target.matches(COUNTER)) found.add(target);
}
function counterShown(target, found) {
  if (!(target instanceof Element) || target.localName !== SHOWN) return;
  for (const c of target.parentElement?.querySelectorAll(`:scope > ${COUNTER}`) ?? []) found.add(c);
}
function numberOf(reel) {
  const text3 = reel.getAttribute("data-glass-counter-text");
  if (text3 !== null) return { text: text3, value: Number(reel.getAttribute("data-glass-counter-value")) };
  const shown = reel.parentElement?.querySelector(`:scope > ${SHOWN}`);
  const value = reel.closest("ui-slider")?.value;
  return { text: shown?.textContent ?? "", value: Number(Array.isArray(value) ? value[0] : value) };
}
function syncCounter(reel) {
  let s = states.get(reel);
  if (!reel.isConnected) {
    if (s) cancelAnimationFrame(s.raf);
    states.delete(reel);
    return;
  }
  const { text: text3, value } = numberOf(reel);
  if (!text3) return;
  if (!s) states.set(reel, s = { text: text3, value, cols: null, raf: 0 });
  roll(reel, s, text3, value, reel.hasAttribute("data-glass-counter-follow"));
}

// vendor/liquid-glass/controls/glass/draw.ts
function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(w, 0), Math.max(h, 0), rr);
}
function drawTrack(ctx, o) {
  const { x, y, length, height: height2, fillEnd } = o;
  roundRect(ctx, x, y - height2 / 2, length, height2, height2 / 2);
  ctx.fillStyle = o.track;
  ctx.fill();
  const end = Math.max(x + height2, fillEnd);
  if (fillEnd <= x || (o.fillOpacity ?? 1) <= 0) return;
  ctx.save();
  ctx.globalAlpha = o.fillOpacity ?? 1;
  roundRect(ctx, x, y - height2 / 2, end - x, height2, height2 / 2);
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
function stepSpring2(s, target, omega, zeta, dt) {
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
var lerp2 = (a, b, t) => a + (b - a) * t;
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
function pressedLens(press, rest2, lens, frostAtRest, o = sliderOptics) {
  const p = Math.max(-0.12, Math.min(1.15, press));
  const pc = saturate(press);
  const hx = lerp2(rest2.w / 2, lens.w / 2, p);
  const hy = lerp2(rest2.h / 2, lens.h / 2, p);
  const frost = frostAtRest * (1 - pc);
  const clear = 1 - frost;
  return {
    hx,
    hy,
    radius: Math.min(lerp2(rest2.h / 2, o.cornerRadius, pc), Math.min(hx, hy) - 1),
    bevel: Math.max(lerp2(rest2.h * 0.42, o.bevelWidth, pc), 2),
    refract: lerp2(o.restRefraction, o.refraction, pc) * lerp2(0.06, 1, clear),
    mag: o.magnification * pc,
    disp: o.dispersion * clear,
    blurCenter: lerp2(o.blurCenter, o.frostBlur, frost),
    blurEdge: lerp2(o.blurEdge, o.frostBlur, frost),
    frost,
    rim: o.rimIntensity * lerp2(0.04, 1, clear),
    caustic: o.causticStrength * clear,
    // A fully frosted (white) pill is flat: no inner shading bands or top dimming.
    inner: o.innerShading * clear,
    topRefl: o.topReflection * clear,
    // Only clear glass casts a shadow; a frosted pill sits flat.
    shadowOpacity: o.shadowOpacity * lerp2(0.55, 1, pc) * clear,
    shadowSoftness: o.shadowSoftness * lerp2(0.6, 1, pc),
    shadowOffset: o.shadowOffset * lerp2(0.5, 1, pc)
  };
}

// js/controls.ts
init_dom_snapshot();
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
var SWITCH_HOST = `ui-switch:has(>${SWITCH})`;
var CHECKBOX_HOST = `ui-checkbox:has(>${CHECKBOX})`;
var CHECKABLE_HOST = `:is(${SWITCH_HOST},${CHECKBOX_HOST})`;
var RANGE_HOST = `ui-slider-track:has(>${RANGE})`;
var CONTROL_CSS = `${ALL}{position:absolute;pointer-events:none;max-width:none}
/* The real controls keep their focus and layout. UI SDK places the thumb and sets data-checked. */
${CHECKABLE_HOST}::before,${CHECKABLE_HOST}::after,${RANGE_HOST}::before,${RANGE_HOST}>ui-slider-thumb::after{
  content:"";pointer-events:none;position:absolute;box-sizing:border-box;border-radius:inherit
}
${CHECKABLE_HOST}::before{inset:0;background:ButtonFace;border:2px solid ButtonText}
${CHECKABLE_HOST}[data-checked]::before{background:Highlight}
${SWITCH_HOST}::after{inset:16% 54% 16% 7%;background:ButtonText}
${SWITCH_HOST}[data-checked]::after{left:54%;right:7%;background:HighlightText}
${CHECKBOX_HOST}::after{content:none}
${CHECKBOX_HOST}[data-checked]::after{
  content:"";inset:18% 34% 30%;border:solid HighlightText;border-width:0 3px 3px 0;border-radius:0;transform:rotate(45deg)
}
${RANGE_HOST}::before{inset:calc(50% - 2px) 0 auto;height:4px;background:ButtonText}
${RANGE_HOST}>ui-slider-thumb::after{width:18px;height:18px;left:50%;top:50%;translate:-50% -50%;border:2px solid ButtonText;border-radius:50%;background:Highlight}
:is(${ALL}):not([data-glass-painted]){visibility:hidden}
@media not (forced-colors:active) {
  ${CHECKABLE_HOST}:has(>canvas[data-glass-painted])::before,${CHECKABLE_HOST}:has(>canvas[data-glass-painted])::after,
  ${RANGE_HOST}:has(>canvas[data-glass-painted])::before,${RANGE_HOST}:has(>canvas[data-glass-painted])>ui-slider-thumb::after{display:none}
}
@media (forced-colors:active) {
  /* Preserve the chosen system palette on the marks. Canvas pixels themselves are never remapped. */
  ${CHECKABLE_HOST}::before,${CHECKABLE_HOST}::after,${RANGE_HOST}::before,${RANGE_HOST}>ui-slider-thumb::after{forced-color-adjust:none}
  ${CHECKABLE_HOST}[data-disabled]{opacity:1}
  ${CHECKABLE_HOST}[data-disabled]::before{border-color:GrayText}
  ${CHECKABLE_HOST}[data-disabled][data-checked]::before{background:GrayText}
  ${SWITCH_HOST}[data-disabled]:not([data-checked])::after{background:GrayText}
  ${ALL},[data-glass-slide-root]>canvas,canvas:is([data-glass-layer],[data-glass-popup-anchor],[data-glass-popup-surface],
    [data-glass-badge],[data-glass-lens],[data-glass-carousel-glass],[data-glass-gather],[data-sweep-band]){visibility:hidden!important}
  [data-glass-host],[data-glass-host][data-glass-ready],[data-glass-popup],[data-glass-anchor]{
    background:ButtonFace!important;color:ButtonText!important;border:1px solid ButtonText!important
  }
  /* Forced colours suppress the box shadows used for keyboard focus rings. */
  :where([data-glass-host],[data-glass-anchor],[data-glass-item],[data-glass-carousel-window]):focus-visible,
  :where([data-glass-host],[data-glass-popup],[data-glass-anchor]) :focus-visible,
  ui-tabs:has(>ui-tabs-list[data-glass-host]) ui-tabs-panel:focus-visible,
  [data-glass-date-reel] [data-reel-column]:has(>input:focus-visible){
    outline:2px solid Highlight;outline-offset:2px
  }
  /* The bend normally redraws the masked edges on the hidden canvases. */
  [data-glass-carousel-window]{-webkit-mask-image:none!important;mask-image:none!important}
  [data-glass-ready] [data-glass-fallback]{visibility:visible}
  [data-glass-highlight],[data-glass-slide=disc]{opacity:1!important;outline:2px solid Highlight;outline-offset:-2px}
}
`;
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
var rendererWarningShown = false;
function glassCanvas(canvas, spec) {
  KNOWN_CLEAN.add(canvas);
  let disposed = false;
  let handle = null;
  Promise.resolve().then(() => (init_runtime(), runtime_exports)).then(({ getGlassRuntime: getGlassRuntime2 }) => getGlassRuntime2()).then((runtime2) => runtime2.createView(canvas, spec)).then((view) => {
    if (disposed) view.dispose();
    else handle = view;
  }).catch((error) => {
    if (!rendererWarningShown) console.warn("Liquid glass renderer unavailable", error);
    rendererWarningShown = true;
  });
  return {
    invalidate: () => handle?.invalidate(),
    dispose: () => {
      disposed = true;
      handle?.dispose();
      handle = null;
    }
  };
}
function place2(canvas, left2, top, width, height2) {
  const st = canvas.style;
  st.left = `${left2}px`;
  st.top = `${top}px`;
  st.width = `${width}px`;
  st.height = `${height2}px`;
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
  const read3 = () => ({
    size: oneOf(canvas.getAttribute("data-switch-size"), ["sm", "md", "lg"], "md"),
    color: text(canvas, "data-switch-color"),
    lensScale: number(canvas, "data-switch-lens-scale", 1.55),
    refraction: number(canvas, "data-switch-refraction", 26),
    knobBounce: number(canvas, "data-switch-knob-bounce", 0.3)
  });
  let p = read3();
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
        const a = s.dragPos !== null ? stepSpring2(s.pos, target, 40, 1, dt) : stepSpring2(s.pos, target, 15, 1 - p.knobBounce, dt);
        const b = stepSpring2(s.press, s.pressed || travelling ? 1 : 0, PRESS.omega, PRESS.zeta, dt);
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
    place2(canvas, -S_MARGIN.x * unit, -S_MARGIN.top * unit, (S_TRACK.w + S_MARGIN.x * 2) * unit, (S_TRACK.h + S_MARGIN.top + S_MARGIN.bottom) * unit);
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
    const next2 = !d.moved ? !on() : Math.abs(speed) >= FLICK.speed ? speed > 0 : (s.dragPos ?? 0) > 0.5;
    s.dragPos = null;
    pointerToggled = true;
    if (next2 !== on()) control.api?.setChecked(next2, { reason: "press", event: e });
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
      p = read3();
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
  const read3 = () => {
    const shape = oneOf(canvas.getAttribute("data-checkbox-shape"), ["rounded", "circle"], "rounded");
    return {
      box: boxSizes[oneOf(canvas.getAttribute("data-checkbox-size"), ["sm", "md", "lg"], "md")],
      radius: shape === "circle" ? BOX / 2 : 30,
      color: text(canvas, "data-checkbox-color"),
      swell: number(canvas, "data-checkbox-swell", 1.18)
    };
  };
  let p = read3();
  const on = () => control.checked === true;
  let pressed = false;
  const sim = { fill: { x: on() ? 1 : 0, v: 0 }, press: { x: 0, v: 0 } };
  const sizeOf = () => {
    const unit = p.box / BOX;
    return { unit, width: (BOX + C_MARGIN.x * 2) * unit, height: (BOX + C_MARGIN.top + C_MARGIN.bottom) * unit };
  };
  const view = glassCanvas(canvas, () => {
    const { box, radius, swell, color } = p;
    const { unit, width, height: height2 } = sizeOf();
    return {
      width,
      height: height2,
      unit,
      cursorLight: true,
      step(dt, reduced2) {
        const s = sim;
        if (reduced2) {
          s.fill = { x: on() ? 1 : 0, v: 0 };
          s.press = { x: pressed ? 1 : 0, v: 0 };
          return false;
        }
        const a = stepSpring2(s.fill, on() ? 1 : 0, 18, 1, dt);
        const b = stepSpring2(s.press, pressed ? 1 : 0, PRESS.omega, PRESS.zeta, dt);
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
    const { unit, width, height: height2 } = sizeOf();
    place2(canvas, -C_MARGIN.x * unit, -C_MARGIN.top * unit, width, height2);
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
      p = read3();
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
  ].map(([px2, py]) => [cx + px2 * b, cy + py * b]);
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
var rangeAreaHeight = (size2) => REST.h * (trackHeights[size2] / R_TRACK) + 8;
function attachRange(canvas, area, slider) {
  const read3 = () => ({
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
  let p = read3();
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
  const look2 = () => {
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
    const { scale, optics, held } = look2();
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
        const moving = stepSpring2(s.value, fraction, Math.max(p.motionSmoothing, 0.01), 1, dt);
        const speed = s.value.v * length;
        const stretch = Math.max(-0.04, Math.min(0.04, speed * 3e-5 * p.motionStretch));
        s.stretch += (stretch - s.stretch) * Math.min(1, dt * 18);
        const zeta = Math.min(1, Math.max(0.05, 1 - p.pressBounce));
        const pressing = stepSpring2(s.press, pressTarget, Math.max(p.pressSpeed, 0.01), zeta, dt);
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
    place2(canvas, -R_MARGIN.x * unit, areaH / 2 - R_MARGIN.top * unit, areaW + R_MARGIN.x * 2 * unit, (R_MARGIN.top + R_MARGIN.bottom) * unit);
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
    const { min, max, step: step3 } = bounds();
    slider.api?.setValue(Math.min(max, Math.max(min, Math.round(v / step3) * step3)), { reason: "drag", event: e });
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
      p = read3();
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

// js/dialog.ts
var PART = ":is(ui-dialog-close, ui-alert-dialog-close)[data-glass-work]";
function workOf(part2, read3 = () => part2.getAttribute("data-glass-work")) {
  return new Promise((resolve, reject) => {
    let started2 = false;
    let frames = 0;
    const look2 = () => {
      if (!part2.isConnected) return resolve();
      const work = read3();
      if (work === "running") started2 = true;
      else if (started2 || ++frames > 2) {
        if (work === "failed") reject(new Error("The work of this Close part failed."));
        else resolve();
        return;
      }
      requestAnimationFrame(look2);
    };
    requestAnimationFrame(look2);
  });
}
function listenDialogs(tree) {
  tree.addEventListener(
    "action",
    (event) => {
      const part2 = event.target instanceof Element ? event.target.closest(PART) : null;
      const detail = event.detail;
      if (!part2 || event.target !== part2 || typeof detail?.waitUntil !== "function") return;
      const work = workOf(part2);
      work.catch(() => {
      });
      detail.waitUntil(work);
    },
    true
  );
}

// js/files.ts
var PICKER = "ui-file-input[data-glass-files]";
var REMOVE = "[data-glass-file-remove]";
var PREVIEW = "img[data-glass-file-preview]";
var TRIGGER = "[data-glass-file-trigger]";
var FILES_ATTRIBUTES = ["data-glass-files", "data-glass-file-preview"];
var count = 0;
var keys = /* @__PURE__ */ new WeakMap();
var byKey = /* @__PURE__ */ new Map();
var forget = typeof FinalizationRegistry === "undefined" ? null : new FinalizationRegistry((key) => byKey.delete(key));
function fileKey(file) {
  let key = keys.get(file);
  if (key) return key;
  key = `file-${++count}`;
  keys.set(file, key);
  byKey.set(key, new WeakRef(file));
  forget?.register(file, key);
  return key;
}
function fileOf(key) {
  return byKey.get(key)?.deref();
}
function wanted(picker) {
  const files = [];
  for (const key of (picker.getAttribute("data-glass-files") ?? "").split(" ")) {
    const file = key ? fileOf(key) : void 0;
    if (file) files.push(file);
  }
  return files;
}
var same = (a, b) => a.length === b.length && a.every((file, i) => file === b[i]);
function syncFiles(picker) {
  const p = picker;
  if (!p.isConnected || !p.matches(":defined")) return;
  const files = wanted(p);
  if (same(p.value ?? [], files)) return;
  const announcement = p.announcement;
  p.announcement = () => null;
  try {
    p.value = files;
  } finally {
    p.announcement = announcement;
  }
}
var urls = /* @__PURE__ */ new WeakMap();
function syncPreview(img) {
  const shown = urls.get(img);
  const key = img.getAttribute("data-glass-file-preview") ?? "";
  if (!img.isConnected || shown?.key !== key) {
    if (shown) URL.revokeObjectURL(shown.url);
    urls.delete(img);
  }
  if (!img.isConnected || urls.has(img)) return;
  const file = fileOf(key);
  if (!file) return;
  const url = URL.createObjectURL(file);
  urls.set(img, { key, url });
  img.src = url;
}
function filesIn(node, pickers2, previews) {
  if (!(node instanceof Element)) return;
  if (node.matches(PICKER)) pickers2.add(node);
  if (node.matches(PREVIEW)) previews.add(node);
  for (const p of node.querySelectorAll(PICKER)) pickers2.add(p);
  for (const i of node.querySelectorAll(PREVIEW)) previews.add(i);
}
function wakeFiles(el, attribute) {
  if (attribute === "data-glass-files" && el.matches(PICKER)) syncFiles(el);
  else if (attribute === "data-glass-file-preview" && el instanceof HTMLImageElement) syncPreview(el);
}
var afterRender = (run) => requestAnimationFrame(() => requestAnimationFrame(run));
function removeButtons(picker) {
  return [...picker.querySelectorAll(REMOVE)].filter((b) => b.closest(PICKER) === picker);
}
function listenFiles(tree) {
  tree.addEventListener(
    "valuechange",
    (event) => {
      const picker = event.target instanceof HTMLElement && event.target.matches(PICKER) ? event.target : null;
      if (picker) afterRender(() => syncFiles(picker));
    },
    true
  );
  tree.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest(REMOVE) : null;
    const picker = button?.closest(PICKER);
    if (!button || !picker || button.matches(":disabled")) return;
    const file = fileOf(button.getAttribute("data-glass-file-remove") ?? "");
    if (!file) return;
    const index2 = removeButtons(picker).indexOf(button);
    const focused = button.contains(tree.activeElement);
    if (!picker.api?.removeFile(file, { reason: "remove-press", event }) || !focused) return;
    afterRender(() => {
      if (button.isConnected) return;
      const left2 = removeButtons(picker);
      const next2 = left2[index2] ?? left2[index2 - 1] ?? picker.querySelector(TRIGGER);
      next2?.focus();
    });
  });
}

// js/fit.ts
var FIT = "[data-glass-fit]";
var SIZER = ":scope > [data-glass-fit-sizer]";
var fade2 = (to) => `linear-gradient(${to},transparent,#000 8px,#000 calc(100% - 8px),transparent)`;
var FIT_CSS = `[data-glass-action-label]{mask-image:${fade2("to right")},${fade2("to bottom")};mask-composite:intersect;-webkit-mask-image:${fade2("to right")},${fade2("to bottom")};-webkit-mask-composite:source-in;scale:var(--glass-bend,1)}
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

// js/group.ts
var ITEM = "[data-glass-group-reveal]";
var TOUCH_HOLD = 1200;
var GROUP_CSS = `${ITEM}{padding-inline:calc(var(--glass-pad,0px) * max(var(--glass-open,0), var(--glass-item-open,0)))}${ITEM}[data-glass-open]{--glass-item-open:1}`;
var closing = /* @__PURE__ */ new WeakMap();
function turn(item, open2, after = 0) {
  clearTimeout(closing.get(item));
  const go = () => {
    item.toggleAttribute("data-glass-open", open2);
    item.querySelector(":scope [data-glass-reveal]")?.setAttribute("data-glass-shown", String(open2));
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
function listenGroups(tree) {
  tree.addEventListener("pointerover", (event) => {
    if (!(event instanceof PointerEvent)) return;
    const item = crossed(event);
    if (item) turn(item, true);
  });
  tree.addEventListener("pointerout", (event) => {
    if (!(event instanceof PointerEvent)) return;
    const item = crossed(event);
    if (item) turn(item, false, event.pointerType === "touch" ? TOUCH_HOLD : 0);
  });
  tree.addEventListener("focusin", (event) => {
    const item = event.target instanceof HTMLElement && event.target.matches(ITEM) ? event.target : null;
    if (item?.matches(":focus-visible")) turn(item, true);
  });
  tree.addEventListener("focusout", (event) => {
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
  const left2 = (t) => Math.exp(-zeta * omega * t) * (Math.cos(damped * t) + zeta * omega / damped * Math.sin(damped * t));
  const seconds = Math.log(1e3 * Math.hypot(1, zeta * omega / damped)) / (zeta * omega);
  const steps = 48;
  const points = Array.from({ length: steps + 1 }, (_, i) => (i === steps ? 1 : 1 - left2(seconds * i / steps)).toFixed(4));
  return { ms: Math.round(seconds * 1e3), easing: `linear(${points.join(", ")})` };
}
var reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
function now(animation) {
  const time = document.timeline.currentTime;
  if (time !== null) animation.startTime = time;
  return animation;
}
var isControl = (el) => el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
var inputOf = (host) => host.querySelector("input, textarea");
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
  else if (attribute === "aria-invalid" && isControl(el)) {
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
  const running2 = shaking.get(el);
  if (running2?.playState === "running" && Number(running2.currentTime ?? 0) < 60) return;
  running2?.cancel();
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
  const field2 = control.closest('[data-slot="field"]');
  if (!field2) return;
  for (const error of field2.querySelectorAll(ERROR)) {
    if (error.closest('[data-slot="field"]') !== field2) continue;
    const match = error.getAttribute("data-match");
    const mine = match === null ? !control.validity.valid : match === "true" || match === "false" ? false : !!control.validity[match];
    if (mine && performance.now() - state(error).born > 100) replace(error, true);
  }
}
function replace(error, fresh = false) {
  const s = state(error);
  for (const p of s.pills) if (!p.leaving) leave2(error, p);
  if (!fresh) return;
  const holder = error.querySelector(":scope > [data-glass-pills]");
  const carrier = error.querySelector(":scope > ui-field-error");
  if (!holder || !carrier) return;
  s.born = performance.now();
  const el = document.createElement("span");
  el.setAttribute("data-glass-pill", "");
  const own = error.getAttribute("data-pill-class");
  if (own) el.className = own;
  for (const node of carrier.childNodes) el.append(node.cloneNode(true));
  for (const own2 of el.querySelectorAll("[id]")) own2.removeAttribute("id");
  holder.append(el);
  const pill = { el, leaving: false, arrival: null, timer: 0 };
  s.pills.push(pill);
  const { from, spring: spring2 } = INPUT_ERROR;
  const curve2 = springCurve(spring2);
  pill.arrival = reduced() ? el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: "ease-out" }) : now(
    el.animate(
      [
        { opacity: 0, transform: `translateY(${from.y}px) scale(${from.scale})`, filter: `blur(${from.blur}px)` },
        { opacity: 1, transform: "translateY(0px) scale(1)", filter: "blur(0px)" }
      ],
      { duration: curve2.ms, easing: curve2.easing }
    )
  );
  const after = Number(error.getAttribute("data-hide-after") ?? INPUT_ERROR.hideAfter);
  if (after > 0) pill.timer = setTimeout(() => leave2(error, pill), after);
  told(error, s);
}
function leave2(error, pill) {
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
  error.dispatchEvent(new CustomEvent("pillchange", { bubbles: true, detail: { shown } }));
}
function listenInputs(tree) {
  tree.addEventListener("click", (event) => {
    const button = event.target?.closest?.(`${HOST} > button[data-glass-drop]`);
    const host = button?.parentElement;
    if (!host || !host.hasAttribute("data-glass-out")) return;
    const field2 = uiInputOf(host);
    field2?.api?.clear({ reason: "clear-press", event });
    field2?.api?.focus();
  });
  tree.addEventListener(
    "invalid",
    (event) => {
      const control = event.target;
      if (!isControl(control)) return;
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
function sync2(c) {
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
init_dom_snapshot();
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
  const open2 = { x: 0, v: 0 };
  const bridge = { x: 0, v: 0 };
  const recoil = { x: 0, v: 0 };
  const cross = { x: 0, v: 0 };
  const calm = { x: 0, v: 0 };
  const edgeA = { x: 0, v: 0 };
  const sizeA = { x: 0, v: 0 };
  const edgeX = { x: 0, v: 0 };
  const sizeX = { x: 0, v: 0 };
  const shapeSprings = [edgeA, sizeA, edgeX, sizeX];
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
  const setLabel = (next2) => {
    if (label === next2) return;
    label = next2;
    if (!host) return;
    if (next2) host.dataset.glassLabel = next2;
    else delete host.dataset.glassLabel;
  };
  let glowSmall = 0;
  const smallness = (width, height2) => 1 - smooth(2, 2.4, width / Math.max(height2, 1));
  const glowTune = () => {
    const wideSet = morphs ? MORPH_GLOW : GLOW;
    const smallSet = morphs ? MORPH_GLOW_SMALL : GLOW_SMALL;
    if (glowSmall <= 0) return wideSet;
    if (glowSmall >= 1) return smallSet;
    const mixed = { ...wideSet };
    for (const key of Object.keys(mixed)) mixed[key] = lerp(wideSet[key], smallSet[key], glowSmall);
    return mixed;
  };
  let glowLevel = 0;
  let hovered = false;
  let pressed = false;
  let byKey2 = false;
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
      const follows = still2 ? goal : smooth(MENU.contentFrom, Math.max(MENU.contentTo, MENU.contentFrom + 0.01), clamp(open2.x));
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
      if (open2.x > TUNE2.itemsAt) reveal = Math.min(reveal + dt, 99);
    } else {
      out = Math.max(0, out - dt / LIST_OUT);
      if (!out) reveal = 0;
    }
    const st = content.style;
    const put = (name, value) => {
      if (st.getPropertyValue(name) !== value) st.setProperty(name, value);
    };
    const items = content.querySelectorAll(ITEMS);
    const count2 = items.length;
    if (reveal === 0) lastPlace = -1;
    else if (lastPlace < 0 || count2 !== placed) {
      lastPlace = 0;
      placed = count2;
      for (const el of items) lastPlace = Math.max(lastPlace, parseFloat(el.style.getPropertyValue("--glass-i") || getComputedStyle(el).getPropertyValue("--glass-i")) || 0);
    }
    const fade3 = Math.max(TUNE2.itemsFade, 0.01);
    put("--glass-items", (lastPlace < 0 ? reveal : Math.min(reveal, Math.max(lastPlace, count2) * TUNE2.itemsGap + fade3)).toFixed(3));
    put("--glass-out", out.toFixed(3));
    put("--glass-gap", String(TUNE2.itemsGap));
    put("--glass-fade", String(fade3));
    const arriving = !morphs && !grows && (!!goal || fixed !== void 0) && reveal < count2 * TUNE2.itemsGap + TUNE2.itemsFade;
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
    const on = opening2 ? open2.x < tune.coverUntil : pressed || triggerView?.held === true || glowHold > 0;
    glowHold = Math.max(0, glowHold - dt);
    const a = stepSpring(glow, on ? glowLevel : 0, { omega: on ? tune.riseSpeed : opening2 ? tune.coverFadeSpeed : tune.fadeSpeed, zeta: 1 }, dt);
    const b = stepSpring(glowSpread, on || glow.x > 4e-3 ? 1 : 0, { omega: tune.spreadSpeed, zeta: 1 }, dt);
    return glowHold > 0 || a || b && glow.x > 4e-3;
  };
  const maxScale = () => 1 + 2 * MAX_GROW_PX2 / Math.max(host?.offsetWidth ?? 1, 1);
  const stepSwell = (dt, still2) => {
    if (!host) return false;
    const shut = !isOpen() && open2.x < 4e-3;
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
    const a = stepSpring(swPress, down ? 1 : 0, SPRINGS.press, dt);
    const b = stepSpring(swX, hov, SPRINGS.hoverX, dt);
    const c = stepSpring(swY, hov, SPRINGS.hoverY, dt);
    const d = stepSpring(swScale, target, SPRINGS.press, dt);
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
    const sk = lerp(1, Math.min(PRESS_SCALE2, maxScale()), clamp(swPress.x, -0.12, 1.15));
    const grow = a.height * HOVER_GROW2;
    const c = panelRect();
    const b = clamp(bridge.x, 0, 1.1);
    const thrown = Math.round(recoil.x * 128) / 128;
    const rc = morphs ? 0 : thrown;
    if (c) dir = c.top < a.top ? -1 : 1;
    const hold = c ? b * smooth(0, 0.6, clamp(open2.x)) : 0;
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
      const y = clamp(open2.x, -0.04, 1.08);
      const t2 = clamp(y);
      const edge2 = dir < 0 ? a.top : a.bottom;
      const panelNear = dir < 0 ? c.bottom : c.top;
      const panelFar = dir < 0 ? c.top : c.bottom;
      const jolt = dir * TUNE2.panelJolt * rc * smooth(0, 0.35, t2);
      const near = lerp(edge2 - dir * 6, panelNear - dir * TUNE2.neckPull * b, smooth(0, NEAR_EDGE, t2)) + jolt;
      const far = lerp(edge2 - dir, panelFar, y) + jolt * 0.5;
      const hx = lerp(a.width * 0.3, c.width / 2, y) * (1 - 0.012 * rc);
      const hy = Math.max(Math.abs(far - near) / 2, 0.5);
      out2 = smooth(0, 48, dir * (far - edge2));
      const small = 1 - smooth(2, 2.4, a.width / a.height);
      const k = Math.max(lerp(TUNE2.neckSoftness, TUNE2.smallNeckSoftness, small) * b * smooth(0, 90, dir * (far - edge2)), 0.05);
      joined = k > 2 * Math.max(dir * (near - (body.cy + dir * body.hy)), 0);
      blob = {
        x: lerp(body.cx, c.left + c.width / 2, t2) - body.cx,
        y: (near + far) / 2 - body.cy,
        hx,
        hy,
        // Still attached, the panel is rounder: surface tension lets go as the neck does.
        r: Math.min(lerp(panelRadius, panelRadius * 1.8, b), hx, hy),
        k,
        // The bridge spans the whole trigger at first and gathers into a neck at its middle. On a
        // small control a neck that narrow would stand out as a ridge: there it is no thinner
        // than the control's height allows, and the softness fades towards its far edge.
        neck: { x: 0, w: Math.max(a.width * lerp(0.2, 0.6, clamp(b)), small * a.height * lerp(TUNE2.smallNeck, TUNE2.smallNeckWide, clamp(b))) },
        fade: { amount: clamp(TUNE2.smallEdgeFade) * small, reach: TUNE2.smallEdgeReach },
        // One surface from start to finish: the card's glass, melted into the control's at the neck.
        material: surfaceGlass()
      };
    }
    let morph;
    if (c && morphs && content) {
      const tall = Math.abs(c.height - a.height) >= Math.abs(c.width - a.width);
      const lead = open2.x;
      const follow2 = cross.x;
      const lean = clamp(1 - MORPH.pinch * (lead - follow2), 0.5, 1.3);
      const hx = Math.max(lerp(lerp(Math.min(body.hx, body.hy), body.hx, clamp(MORPH.seed)), c.width / 2, tall ? follow2 : lead) * (tall ? lean : 1), 1);
      const hy = Math.max(lerp(body.hy, c.height / 2, tall ? lead : follow2) * (tall ? 1 : lean), 1);
      const cx = lerp(body.cx, c.left + c.width / 2, tall ? follow2 : lead);
      const cy = lerp(body.cy, c.top + c.height / 2, tall ? lead : follow2) - way * MORPH.drop * (clamp(lead) - Math.min(drop.x, clamp(lead)));
      const r2 = Math.min(lerp(Math.min(hx, hy), panelRadius, smooth(Math.min(MORPH.cornersFrom, 0.99), 1, clamp(calm.x))), hx, hy);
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
        zoomX: lerp(1, clamp(even * clamp(fx / even, 1 / MAX_STRETCH, MAX_STRETCH), 0.1, 1.5), clamp(MORPH.zoom)),
        zoomY: lerp(1, clamp(even * clamp(fy / even, 1 / MAX_STRETCH, MAX_STRETCH), 0.1, 1.5), clamp(MORPH.zoom)),
        list: list && { L: c.left + content.clientLeft + list.offsetLeft, T: c.top + content.clientTop + list.offsetTop, W: list.offsetWidth, H: list.offsetHeight }
      };
    }
    let grown;
    if (c && grows && content) {
      const p = open2.x;
      const apartY = c.top >= a.bottom - 0.5 || c.bottom <= a.top + 0.5;
      const apartX = c.left >= a.right - 0.5 || c.right <= a.left + 0.5;
      const offX = Math.abs(c.left + c.width / 2 - body.cx) / Math.max(c.width, 1);
      const offY = Math.abs(c.top + c.height / 2 - body.cy) / Math.max(c.height, 1);
      const alongY = apartY === apartX ? offY >= offX : apartY;
      const axis = (c0, h0, c1, h1, e, s) => {
        const dh = h1 - h0;
        const w = clamp(Math.abs(c1 - c0) / Math.max(Math.abs(dh), 1));
        const q = lerp(e, s, w);
        return { half: Math.max(h0 + dh * q, 0.5), mid: c0 + (c1 - c0) * e + w * Math.sign(c1 - c0) * dh * (e - q) };
      };
      const X = axis(body.cx, body.hx, c.left + c.width / 2, c.width / 2, alongY ? edgeX.x : edgeA.x, alongY ? sizeX.x : sizeA.x);
      const Y = axis(body.cy, body.hy, c.top + c.height / 2, c.height / 2, alongY ? edgeA.x : edgeX.x, alongY ? sizeA.x : sizeX.x);
      const hx = X.half;
      const hy = Y.half;
      const cx = X.mid;
      const cy = Y.mid;
      const half = Math.min(hx, hy);
      const far = clamp(p);
      const own = lerp(Math.min(body.hx, body.hy), Math.min(panelRadius, half), far);
      const round = Math.min(half, Math.max(own, 2 * MENU.round * half));
      const r2 = Math.min(half, lerp(own, round, 1 - smooth(MENU.roundFrom, Math.max(MENU.roundUntil, MENU.roundFrom + 0.01), far)));
      const list = listOf();
      out2 = smooth(0, 48, 2 * Math.max(hx - body.hx, hy - body.hy));
      blob = { x: cx - body.cx, y: cy - body.cy, hx, hy, r: r2, k: 0.05, material: surfaceGlass() };
      grown = { cx, cy, hx, hy, r: r2, alongY, dir: Math.sign(alongY ? c.top + c.height / 2 - body.cy : c.left + c.width / 2 - body.cx) || 1, list: list && { L: c.left + content.clientLeft + list.offsetLeft, T: c.top + content.clientTop + list.offsetTop, W: list.offsetWidth, H: list.offsetHeight } };
    }
    const t = clamp(open2.x);
    const card = !c ? 0 : grows ? smooth(MENU.frostFrom, Math.max(MENU.frostTo, MENU.frostFrom + 0.01), t) : morphs ? smooth(MORPH.frostFrom, Math.max(MORPH.frostTo, MORPH.frostFrom + 0.01), clamp(calm.x)) : (1 - smooth(0, 0.35, clamp(b))) * smooth(0.35, 0.8, t);
    const sway = { y: body.cy - (a.top + a.height / 2), sx: 1 + (3.2 * rc - 1.5 * hold) / (a.width / 2), sy: 1 + (hold - 2 * rc) / (a.height / 2) };
    const ride = c ? 0.75 * dir * TUNE2.panelJolt * rc * smooth(0, 0.35, clamp(open2.x)) : 0;
    const tune = glowTune();
    const wide = glowWide && blob && tune.cover > 0 ? smooth(0, 1, t) : 0;
    const spreading = clamp(glowSpread.x);
    const carried = morphs && glowList && MORPH.closeSoft > 0.5 && !isOpen();
    const home = carried ? 1 - smooth(0, 1, t) : 0;
    const reach = a.height * sc * (glowList ? tune.selectReach + tune.selectSpread * spreading : tune.reach + tune.spread * spreading);
    const lit = glow.x > 4e-3 ? {
      x: lerp(lerp(glowAt.x, 0, home), blob?.x ?? 0, wide),
      y: lerp(lerp(glowAt.y - sway.y, 0, home), blob?.y ?? 0, wide),
      r: lerp(lerp(reach, Math.min(reach, a.height * sc * MORPH.closeGlowReach), home), Math.max(reach, 2 * tune.cover * Math.hypot(blob?.hx ?? 0, blob?.hy ?? 0)), wide),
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
    const set = (el, name, value, rest2) => {
      if (!el) return;
      if (value === rest2) el.style.removeProperty(name);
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
      const far = clamp((s.t - MENU.contentZoomFrom) / Math.max(1 - MENU.contentZoomFrom, 0.01));
      const z = g && l2 && out > 0 ? 1 + MENU.contentZoom * (1 - far) ** 1.5 : 1;
      const zoomed = Math.abs(z - 1) > 5e-4;
      const rx = g && l2 && zoomed && !g.alongY ? g.dir * (z - 1) * l2.W / 2 : 0;
      const ry = g && l2 && zoomed && g.alongY ? g.dir * (z - 1) * l2.H / 2 : 0;
      set(list, "--glass-zoom", zoomed ? z.toFixed(4) : "", "");
      set(list, "--glass-ride-x", rx ? `${rx.toFixed(2)}px` : "", "");
      set(list, "--glass-ride-y", ry ? `${ry.toFixed(2)}px` : "", "");
      const lx2 = l2 ? l2.L + l2.W / 2 : 0;
      const ly2 = l2 ? l2.T + l2.H / 2 : 0;
      const inset2 = g && l2 ? [l2.H / 2 + (g.cy - g.hy - ry - ly2) / z, l2.W / 2 - (g.cx + g.hx - rx - lx2) / z, l2.H / 2 - (g.cy + g.hy - ry - ly2) / z, l2.W / 2 + (g.cx - g.hx - rx - lx2) / z] : null;
      const cut = !!g && !!inset2 && out > 0 && inset2.some((v) => v > 0.5);
      set(list, "--glass-clip", cut ? `inset(${inset2.map((v) => `${v.toFixed(1)}px`).join(" ")} round ${(g.r / z).toFixed(1)}px)` : "", "");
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
    if (!m || !l || !s.c || Math.abs(open2.x - 1) < 1e-3 && Math.abs(cross.x - 1) < 1e-3 && calm.x > 0.999 && drop.x > 0.9995) {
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
      shadow: 0.12 * lerp(0.55, 1, s.t),
      shadowSoftness: 34 * lerp(0.6, 1, s.t),
      shadowOffset: 22 * lerp(0.5, 1, s.t),
      strength: 1 - card,
      // (Only the surface is frosted, so its rim's frost can be set for the whole lens.)
      tune: { bendCurve: lerp(1.6, CARD.bendCurve, card), bendDepth: lerp(1, CARD.bendDepth, card), saturation: lerp(1, CARD.saturation, card), frostEdge: CARD.frostEdge, fresnel: 1 - card },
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
          const rides2 = page.rigid && page.size === `${target.width}:${target.height}` && Math.abs(box.L - page.left + scrollX - page.sx) < 0.05 && Math.abs(box.T - page.top + scrollY - page.sy) < 0.05 && !page.pinned.some((el) => {
            const b = el.getBoundingClientRect();
            return b.width > 0 && b.height > 0 && b.right > region.left && b.left < region.right && b.bottom > region.top && b.top < region.bottom;
          });
          const aged = now2 - page.at > 120;
          const carried = rides2 && page.scrolled;
          page.scrolled = false;
          const again = !!page.ctx && (page.stale || key !== page.key && !rides2 || !moving && aged && !carried);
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
        dispersion: lerp(0.12, 0, card),
        blurCenter: 0.35,
        blurEdge: 2.2,
        frost: lerp(cover, cardCover, card),
        blur: CARD.blur * card,
        blurMix: CARD.frostMix
      },
      screenX: s.body.cx,
      screenY: s.body.cy
    };
  };
  const mirrorOf = (box, height2) => ({
    height: height2,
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
        open2.x = cross.x = calm.x = drop.x = goal;
        open2.v = cross.v = calm.v = drop.v = bridge.x = bridge.v = recoil.x = recoil.v = 0;
        for (const sp of shapeSprings) sp.x = goal, sp.v = 0;
        rebounding = false;
        stepItems(goal, dt, true);
        rec = [];
        rewind = null;
        if (!goal) release();
        return moving = false;
      }
      if (goal && open2.x === 0 && !pushed) {
        if (!pressed && !glowHold && glow.x < 0.08) light(void 0, void 0, 1, false, true);
        for (const p of [...pages, panelPage]) if (p) p.stale = true;
        rec = [];
        recT = 0;
      }
      if (grows) {
        pushed = !!goal;
        if (goal && !live) return moving = true;
        const spring2 = goal ? { omega: 2 * Math.PI / Math.max(quick() ? QUICK.menu.open : MENU.open, 0.05), zeta: 1 - clamp(MENU.openBounce, 0, 0.95) } : { omega: 2 * Math.PI / Math.max(quick() ? QUICK.menu.close : MENU.close, 0.05), zeta: 1 - clamp(MENU.closeBounce, 0, 0.95) };
        moving = stepSpring(open2, goal, spring2, dt);
        const pace = quick() ? QUICK.menu.open / Math.max(MENU.open, 0.05) : 1;
        const own = (period, bounce) => goal ? { omega: 2 * Math.PI / Math.max(period * pace, 0.05), zeta: 1 - clamp(bounce, 0, 0.95) } : spring2;
        const m12 = stepSpring(edgeA, goal, own(MENU.reach, MENU.reachBounce), dt);
        const m22 = stepSpring(sizeA, goal, own(MENU.size, MENU.sizeBounce), dt);
        const m32 = stepSpring(edgeX, goal, own(MENU.reachAcross, MENU.reachAcrossBounce), dt);
        const m42 = stepSpring(sizeX, goal, own(MENU.sizeAcross, MENU.sizeAcrossBounce), dt);
        moving = moving || m12 || m22 || m32 || m42;
        stepItems(goal, dt, false);
        if (!goal && open2.x <= 0.012 && Math.abs(open2.v) <= 0.15) {
          open2.x = open2.v = 0;
          for (const sp of shapeSprings) sp.x = sp.v = 0;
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
      else if (morphs && rewind === null && open2.x > 4e-3 && lingered < MORPH.closeDelay) {
        lingered += dt;
        return moving = true;
      }
      const soft = morphs && MORPH.closeSoft > 0.5;
      if (!goal && rewind === null && rec.length > 1 && open2.x > 4e-3 && !soft) {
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
        open2.v = cross.v = calm.v = bridge.v = recoil.v = 0;
        pushed = open2.x > 0.02;
      }
      if (rewind !== null) {
        rewind -= dt * (morphs ? MORPH.closePace : TUNE2.closeSpeed / Math.max(TUNE2.openSpeed, 0.1));
        if (rewind <= 0) {
          rewind = null;
          rec = [];
          open2.x = open2.v = cross.x = cross.v = calm.x = calm.v = drop.x = drop.v = bridge.x = bridge.v = recoil.x = recoil.v = 0;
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
        open2.x = lerp(f0.open, f1.open, u);
        bridge.x = lerp(f0.bridge, f1.bridge, u);
        recoil.x = lerp(f0.rc, f1.rc, u);
        cross.x = lerp(f0.cross, f1.cross, u);
        calm.x = lerp(f0.calm, f1.calm, u);
        drop.x = lerp(f0.drop, f1.drop, u);
        drop.v = 0;
        open2.v = cross.v = calm.v = bridge.v = recoil.v = 0;
        snapped = f0.snapped;
        wasJoined = joined;
        stepItems(0, dt, false, lerp(f0.reveal, f1.reveal, u));
        return moving = true;
      }
      if (morphs) {
        const back = { omega: soft ? MORPH.closeSpeed : MORPH.openSpeed * 1.5, zeta: 1 };
        const heavy = Math.max(MORPH.weight, 0.1);
        if (goal && !pushed) {
          pushed = true;
          if (open2.x > 0.02) waited = Math.max(MORPH.openDelay, MORPH.dropDelay);
          else {
            waited = 0;
            recoil.v += MORPH.kick / heavy;
          }
        }
        if (!goal) pushed = false;
        const held = goal === 1 && waited < MORPH.openDelay;
        if (goal) waited += dt;
        const m12 = held || stepSpring(open2, goal, goal ? { omega: MORPH.openSpeed, zeta: MORPH.openDamping } : back, dt);
        const m22 = held || stepSpring(cross, goal, goal ? { omega: MORPH.crossSpeed, zeta: MORPH.crossDamping } : back, dt);
        const m32 = held || stepSpring(calm, goal, goal ? { omega: MORPH.calmSpeed, zeta: 1 } : back, dt);
        const falls = goal === 1 && waited >= MORPH.dropDelay;
        const m5 = goal === 1 && !falls || stepSpring(drop, falls ? 1 : goal, goal ? { omega: MORPH.dropSpeed, zeta: Math.min(MORPH.dropDamping, 1) } : back, dt);
        let m42 = stepSpring(recoil, 0, goal || rebounding ? { omega: MORPH.swingSpeed / Math.sqrt(heavy), zeta: Math.min(MORPH.swingDamping, 0.999) } : back, dt);
        if (m42 && Math.abs(recoil.x) < 6e-3 && Math.abs(recoil.v) < 0.02) {
          recoil.x = recoil.v = 0;
          m42 = false;
        }
        stepItems(goal, dt, false);
        if (!goal && Math.max(open2.x, cross.x, calm.x) < 4e-3) {
          if (open2.x || cross.x || calm.x) {
            rebound();
            m42 = rebounding;
          }
          open2.x = open2.v = cross.x = cross.v = calm.x = calm.v = drop.x = drop.v = 0;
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
          rec.push({ t: recT, open: open2.x, bridge: 0, rc: recoil.x, reveal, snapped: false, cross: cross.x, calm: calm.x, drop: drop.x });
        }
        return moving;
      }
      const weight = Math.max(TUNE2.weight, 0.1);
      const kick = TUNE2.kick / weight;
      const m1 = stepSpring(open2, goal, goal ? { omega: TUNE2.openSpeed, zeta: TUNE2.openDamping } : { omega: TUNE2.closeSpeed, zeta: 0.7 }, dt);
      const attached4 = live && (goal ? open2.x < TUNE2.detachAt : true);
      const m2 = stepSpring(bridge, attached4 ? 1 : 0, attached4 || !goal ? ATTACH : snapped ? LET_GO : { omega: TUNE2.snapSpeed, zeta: 1 }, dt);
      if (goal && !pushed && open2.x > 0.02) {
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
      let m3 = stepSpring(recoil, 0, { omega: TUNE2.recoilSpeed / Math.sqrt(weight), zeta: Math.min(TUNE2.recoilDamping, 0.999) }, dt);
      if (m3 && Math.abs(recoil.x) < 6e-3 && Math.abs(recoil.v) < 0.02) {
        recoil.x = recoil.v = 0;
        m3 = false;
      }
      const m4 = stepItems(goal, dt, false);
      if (!goal && open2.x < 4e-3) release();
      moving = m1 || m2 || m3 || m4;
      if (goal && moving && rec.length < 1500) {
        recT += dt;
        rec.push({ t: recT, open: open2.x, bridge: bridge.x, rc: recoil.x, reveal, snapped, cross: 0, calm: 0, drop: 0 });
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
        const snap = still2 || now2 !== wasOpen && byKey2;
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
      byKey2 = true;
    };
    const onPointer = () => {
      byKey2 = false;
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
        delete el.dataset.glassOff;
        panelDrawn = true;
        if (triggerView) triggerView.dirty = true;
      },
      lost: () => {
        panelDrawn = false;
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
      const item = el.getRootNode().activeElement?.closest(PICKS) ?? el.querySelector(`${ITEMS}[data-highlighted]`);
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
  const setTempo = (next2) => {
    tempo = next2;
    if (!host) return;
    if (next2) host.dataset.glassTempo = next2;
    else delete host.dataset.glassTempo;
  };
  return { setTrigger, setPanel, setTempo };
}

// js/popup.ts
var ROOT4 = "[data-glass-popup-root]";
var ANCHOR = "canvas[data-glass-popup-anchor]";
var SURFACE = "canvas[data-glass-popup-surface]";
var POPUP_ATTRIBUTES = ["data-glass-popup-root", "data-glass-popup-from", "data-glass-popup-match", "data-glass-popup-tempo", "data-glass-popup-solid"];
var SOLID_CSS = "[data-glass-popup][data-glass-off][data-glass-solid]{background:#fff;border-color:rgb(0 0 0 / .1);-webkit-backdrop-filter:none;backdrop-filter:none}\n:is(.dark,[data-theme=dark]) [data-glass-popup][data-glass-off][data-glass-solid]{background:#262626;border-color:rgb(255 255 255 / .15)}";
var POPUP_CSS2 = `${POPUP_CSS}
:is(${ANCHOR},${SURFACE}){position:absolute;z-index:-1;max-width:none;pointer-events:none;width:0;height:0}
${SOLID_CSS}`;
var popups = /* @__PURE__ */ new Map();
var owners = /* @__PURE__ */ new Map();
var OPENINGS = ["stretch", "morph", "grow"];
function configOf(root) {
  const named = root.getAttribute("data-glass-popup-root");
  const opening = OPENINGS.includes(named) ? named : "stretch";
  const from = root.getAttribute("data-glass-popup-from") === "bottom" ? "bottom" : "top";
  const match = root.hasAttribute("data-glass-popup-match");
  const solid = root.hasAttribute("data-glass-popup-solid");
  return { opening, from, match, solid, key: `${opening} ${from} ${match} ${solid}` };
}
function tempoOf2(root) {
  const tempo = root.getAttribute("data-glass-popup-tempo");
  return tempo === "quick" || tempo === "default" ? tempo : void 0;
}
function popupOf(root) {
  const known = popups.get(root);
  if (known) return known;
  const { opening, from, match, solid, key } = configOf(root);
  const morph = solid ? null : createMorph(match, opening, from);
  morph?.setTempo(tempoOf2(root));
  const popup = { root, key, morph };
  popups.set(root, popup);
  return popup;
}
function toneOf(color) {
  const m = color.match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/);
  if (!m) return null;
  const [r, g, b] = [m[1], m[2], m[3]].map((v) => {
    const c = Number(v) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.5 ? "dark" : "light";
}
function solidify(content) {
  const had = content.hasAttribute("data-glass-off");
  content.setAttribute("data-glass-off", "");
  content.setAttribute("data-glass-solid", "");
  content.removeAttribute("data-glass-arriving");
  const shadow = content.querySelector(":scope > [data-glass-card-shadow]");
  for (const name of ["inset", "border-radius", "opacity"]) shadow?.style.removeProperty(name);
  const tone = () => {
    const next2 = toneOf(getComputedStyle(content).backgroundColor);
    if (next2 && content.dataset.glassTone !== next2) content.dataset.glassTone = next2;
  };
  tone();
  const mo = new MutationObserver(() => {
    if (content.hasAttribute("data-open")) tone();
  });
  mo.observe(content, { attributes: true, attributeFilter: ["data-open"] });
  return () => {
    mo.disconnect();
    content.removeAttribute("data-glass-solid");
    if (!had) content.removeAttribute("data-glass-off");
    delete content.dataset.glassTone;
  };
}
function attach3(popup, canvas, anchor) {
  let undo;
  const content = canvas.parentElement;
  if (!popup.morph) undo = anchor || !content ? () => {
  } : solidify(content);
  else if (anchor) undo = popup.morph.setTrigger(canvas);
  else {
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
  const root = canvas.isConnected ? canvas.closest(ROOT4) : null;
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
  if (!el.matches(ROOT4) || configOf(el).key !== popup.key) {
    const canvases = [popup.anchor?.canvas, popup.surface?.canvas];
    for (const c of canvases) if (c) detach3(popup, c);
    popups.delete(el);
    for (const c of canvases) if (c) syncPopupCanvas(c);
    return;
  }
  popup.morph?.setTempo(tempoOf2(el));
}
function popupsIn(node, into) {
  if (!(node instanceof Element)) return;
  if (node instanceof HTMLCanvasElement) {
    if (node.matches(`${ANCHOR},${SURFACE}`)) into.add(node);
    return;
  }
  for (const c of node.querySelectorAll(`${ANCHOR},${SURFACE}`)) into.add(c);
}

// js/search.ts
init_engine();

// js/search-values.ts
var HEIGHT = 48;
var DROPLETS = 4;
var SEARCH_QUICK = {
  opening: { mass: 1, stiffness: 545, damping: 47 },
  closing: { mass: 1, stiffness: 841, damping: 58 },
  rowMs: 250,
  rowBackMs: 200
};
var SEARCH = {
  /** The gap between droplets, and between the field and the first one (px). */
  gap: 8,
  /** The field keeps at least this much of itself (px) when its droplets are out: fewer come out of a narrow one. */
  bodyMin: 120,
  /**
   * The field growing into its results, and shutting over them: its height rides a spring with
   * some weight. More `mass` makes it slower to start and to stop (and, past what `damping`
   * holds, it swings past its place before it settles); more `stiffness` pulls it there harder;
   * more `damping` calms it. Shutting is the softer of the two, so an emptied field never snaps.
   */
  opening: { mass: 7, stiffness: 586, damping: 132 },
  closing: { mass: 4, stiffness: 307, damping: 132 },
  /** Typed in while its droplets are out, the field takes them back in first: it opens this much later (ms). */
  meltMs: 91,
  /** The text's own room follows the field's end: over this long as the droplets come out (ms), and this long as they go back in. */
  rowMs: 500,
  rowBackMs: 248,
  /**
   * A droplet's icon rides with its droplet and comes in as it lands: it begins to show once the
   * droplet is `iconFrom` of the way out (0–1) and is all there at `iconTo`. On the way it fades
   * up, grows from its own centre (from `iconScale` × its size) and clears out of `iconBlur` px
   * of blur. Each droplet has its own way out, so the icons come in order.
   */
  iconFrom: 0.7,
  iconTo: 0.99,
  iconScale: 0.4,
  iconBlur: 7,
  /** A placeholder too long for the field flows through it at this speed (px a second), its two copies this far apart (px). */
  flowSpeed: 44,
  flowGap: 40,
  /** With `arrive`: the field comes in over this long (ms), from this much larger (×). */
  arriveMs: 149,
  arriveScale: 1.1
};
var FLOW_FADE = "linear-gradient(to right,transparent,#000 14px,#000 calc(100% - 14px),transparent)";
var ARRIVE_CSS = `
@keyframes glass-search-in{from{opacity:0;scale:var(--glass-search-from,1.1);filter:blur(4px)}}
[data-glass-arrive]{animation:glass-search-in var(--glass-search-ms,149ms) cubic-bezier(.2,.9,.3,1.12)}
@keyframes glass-search-fade{from{opacity:0}}
@media (prefers-reduced-motion:reduce){[data-glass-arrive]{animation:glass-search-fade .15s ease-out}}
`;

// js/search.ts
var ROOT5 = "[data-glass-search]";
var DROP = "[data-glass-search-drop]";
var ROW = "flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl px-2.5 py-1.5 outline-none select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 data-[highlighted]:bg-current/10 data-[pending]:opacity-60";
var FOCUS = `clamp(0, (var(--glass-drop-out, 1) - ${SEARCH.iconFrom}) / ${Math.max(0.01, SEARCH.iconTo - SEARCH.iconFrom)}, 1)`;
var SEARCH_CSS = `${ARRIVE_CSS}
${ROOT5}[data-glass-arrive]{--glass-search-from:${SEARCH.arriveScale};--glass-search-ms:${SEARCH.arriveMs}ms}
${DROP}{translate:var(--glass-drop-x,0px) 0;scale:var(--glass-drop-size,1)}
${DROP}>[data-glass-search-icon]{opacity:${FOCUS};scale:calc(${SEARCH.iconScale} + ${1 - SEARCH.iconScale} * ${FOCUS});filter:blur(calc((1 - ${FOCUS}) * ${SEARCH.iconBlur}px))}
[data-glass-search-host]:not([data-glass-apart]) ${DROP}{pointer-events:none}
[data-glass-search-host]:not([data-glass-apart]):not([data-glass-ready]) ${DROP}{opacity:0}
[data-glass-search-host][data-glass-melting] [data-glass-search-top]{display:none}
[data-glass-search-placeholder]:not([data-glass-flow]) [data-glass-search-copy]{display:none}
[data-glass-search-placeholder][data-glass-flow]{mask-image:${FLOW_FADE};-webkit-mask-image:${FLOW_FADE}}
[data-glass-search-placeholder][data-glass-flow] [data-glass-search-flow]>span{padding-right:${SEARCH.flowGap}px}`;
var SEARCH_ATTRIBUTES = ["data-glass-search-active", "data-state"];
var searches = /* @__PURE__ */ new Map();
var timeOf = (root) => (root.getAttribute("data-glass-search-tempo") ?? glassTempo()) === "quick" ? SEARCH_QUICK : SEARCH;
function partsOf(root) {
  const host = root.querySelector("[data-glass-search-host]");
  const clip = host?.querySelector("[data-glass-search-clip]");
  const body = host?.querySelector("[data-glass-search-body]");
  const row = host?.querySelector("[data-glass-search-row]");
  const room = host?.querySelector("[data-glass-search-room]");
  const ghost = host?.querySelector("[data-glass-search-ghost]");
  return host && clip && body && row && room && ghost ? { host, clip, body, row, room, ghost } : null;
}
function bind3(root) {
  const parts = partsOf(root);
  if (!parts) return;
  const { host, body } = parts;
  const search = {
    root,
    parts,
    spring: { x: HEIGHT, v: 0 },
    bodyHeight: 0,
    width: 0,
    focused: false,
    hovered: false,
    rested: false,
    apart: false,
    melting: false,
    restTimer: 0,
    meltTimer: 0,
    open: false,
    aimed: "",
    stop: () => {
    },
    let: "",
    picture: [],
    undo: () => {
    }
  };
  searches.set(root, search);
  const ro2 = new ResizeObserver(() => {
    search.bodyHeight = body.offsetHeight;
    search.width = host.offsetWidth;
    update(search);
  });
  ro2.observe(body);
  ro2.observe(host);
  ro2.observe(parts.room);
  const focusin = () => {
    search.focused = true;
    update(search);
  };
  const focusout = (event) => {
    if (event.relatedTarget instanceof Node && root.contains(event.relatedTarget)) return;
    search.focused = false;
    update(search);
  };
  const enter = (event) => {
    if (event.pointerType !== "mouse") return;
    search.hovered = true;
    update(search);
  };
  const leave4 = () => {
    search.hovered = false;
    update(search);
  };
  const press = (event) => {
    if (event.target instanceof Element && event.target.closest('button, input, [role="option"]')) return;
    event.preventDefault();
    root.querySelector("input")?.focus();
  };
  const pick = (event) => {
    if (event.target instanceof Element && event.target.closest("button")) root.querySelector("input")?.focus();
  };
  const action = (event) => {
    if (event.target !== root) return;
    const detail = event.detail;
    if (typeof detail?.waitUntil !== "function") return;
    const items = root.querySelectorAll("ui-command-item[data-glass-work]");
    for (const item of items) {
      if (item.closest("ui-command") === root && item.getAttribute("value") === detail.value) {
        const key = detail.value;
        detail.waitUntil(workOf(root, () => root.glassPendingItems?.includes(key) ? "running" : "idle"));
        break;
      }
    }
  };
  root.addEventListener("action", action);
  root.addEventListener("focusin", focusin);
  root.addEventListener("focusout", focusout);
  root.addEventListener("pointerenter", enter);
  root.addEventListener("pointerleave", leave4);
  host.addEventListener("pointerdown", press);
  host.addEventListener("click", pick);
  search.undo = () => {
    ro2.disconnect();
    root.removeEventListener("action", action);
    root.removeEventListener("focusin", focusin);
    root.removeEventListener("focusout", focusout);
    root.removeEventListener("pointerenter", enter);
    root.removeEventListener("pointerleave", leave4);
    host.removeEventListener("pointerdown", press);
    host.removeEventListener("click", pick);
    clearTimeout(search.restTimer);
    clearTimeout(search.meltTimer);
    search.stop();
  };
  search.bodyHeight = body.offsetHeight;
  search.width = host.offsetWidth;
  search.open = host.getAttribute("data-state") === "open";
  update(search, true);
}
function unbind4(root) {
  searches.get(root)?.undo();
  searches.delete(root);
}
function update(search, seen = false) {
  const { root, parts } = search;
  const { host, row } = parts;
  const time = timeOf(root);
  const active = root.hasAttribute("data-glass-search-active");
  const open2 = host.getAttribute("data-state") === "open";
  const drops = [...host.children].filter((el) => el instanceof HTMLElement && el.matches(DROP));
  const fit = Math.min(DROPLETS, Math.floor((search.width - SEARCH.bodyMin) / (HEIGHT + SEARCH.gap)));
  const droplets = drops.length > 1 && fit > 1 ? drops.slice(0, fit) : [];
  const waitable = (search.focused || search.hovered) && !active && droplets.length > 0;
  if (!waitable) {
    clearTimeout(search.restTimer);
    search.restTimer = 0;
    search.rested = false;
  } else if (!search.rested && !search.restTimer) {
    const after = Number(root.getAttribute("data-glass-search-after") ?? 2e3);
    search.restTimer = window.setTimeout(
      () => {
        search.restTimer = 0;
        search.rested = true;
        update(search);
      },
      Math.max(0, Number.isFinite(after) ? after : 2e3)
    );
  }
  const apart = waitable && search.rested;
  if (apart !== search.apart) {
    search.apart = apart;
    clearTimeout(search.meltTimer);
    search.melting = !apart;
    if (!apart)
      search.meltTimer = window.setTimeout(() => {
        search.melting = false;
        update(search);
      }, SEARCH.meltMs);
  }
  host.toggleAttribute("data-glass-apart", apart);
  host.toggleAttribute("data-glass-melting", search.melting);
  const canvas = host.querySelector(":scope > canvas[data-glass-layer]");
  if (canvas && canvas.getAttribute("data-layer-droplet") !== (apart ? "apart" : "merged")) canvas.setAttribute("data-layer-droplet", apart ? "apart" : "merged");
  drops.forEach((drop) => {
    const i = droplets.indexOf(drop);
    const shown = i !== -1;
    drop.toggleAttribute("data-glass-drop", shown);
    drop.hidden = !shown;
    drop.style.right = shown ? `${(droplets.length - 1 - i) * (HEIGHT + SEARCH.gap)}px` : "";
    if (apart) drop.removeAttribute("aria-hidden");
    else drop.setAttribute("aria-hidden", "true");
    drop.tabIndex = apart ? 0 : -1;
  });
  const let_ = droplets.length ? String(droplets.length) : "";
  if (let_ !== search.let) {
    search.let = let_;
    host.dispatchEvent(new Event("glass-measure"));
  }
  row.style.paddingRight = `${apart ? droplets.length * (HEIGHT + SEARCH.gap) + 8 : 14}px`;
  row.style.transitionDuration = `${apart ? time.rowMs : time.rowBackMs}ms`;
  root.querySelector("input")?.setAttribute("aria-expanded", String(open2));
  flow(search);
  leave3(search, open2, seen);
  aim(search, open2, time);
}
function flow(search) {
  const holder = search.parts.room.querySelector("[data-glass-search-placeholder]");
  const sizer = holder?.querySelector("[data-glass-search-sizer]");
  if (!holder || !sizer) return;
  const width = sizer.offsetWidth > search.parts.room.clientWidth + 0.5 ? sizer.offsetWidth : 0;
  holder.toggleAttribute("data-glass-flow", width > 0);
  const marquee = holder.querySelector("[data-glass-search-flow]");
  if (!marquee) return;
  marquee.toggleAttribute("data-glass-marquee", width > 0);
  if (width) marquee.style.setProperty("--glass-marquee-duration", `${((width + SEARCH.flowGap) / Math.max(1, SEARCH.flowSpeed)).toFixed(2)}s`);
  else marquee.style.removeProperty("--glass-marquee-duration");
}
function leave3(search, open2, seen) {
  const { body, ghost } = search.parts;
  if (open2) {
    if (seen) search.picture = [...body.children].flatMap((el) => {
      if (el === ghost || el.matches("ui-command-empty")) return [];
      if (!el.matches("ui-command-list")) return [el.cloneNode(true)];
      const rows = [...el.querySelectorAll("ui-command-item")];
      if (!rows.length) return [];
      const list = document.createElement("div");
      list.className = "max-h-[min(20rem,60vh)] overflow-hidden p-1.5";
      rows.forEach((item, i) => {
        const copy = document.createElement("div");
        copy.className = ROW;
        if (i === 0) copy.setAttribute("data-highlighted", "");
        copy.innerHTML = item.innerHTML;
        list.append(copy);
      });
      return [list];
    });
    if (ghost.firstChild) ghost.replaceChildren();
    search.root.removeAttribute("data-glass-leaving");
  } else if (search.open) {
    ghost.replaceChildren(...search.picture);
    search.root.toggleAttribute("data-glass-leaving", search.picture.length > 0);
  }
  search.open = open2;
}
function left(search) {
  search.parts.ghost.replaceChildren();
  search.picture = [];
  search.root.removeAttribute("data-glass-leaving");
}
function aim(search, open2, time) {
  const goal = HEIGHT + (open2 && !search.melting ? search.bodyHeight : 0);
  const key = `${goal}|${open2}|${time === SEARCH_QUICK}`;
  if (key === search.aimed) return;
  search.aimed = key;
  search.stop();
  search.stop = () => {
  };
  const { host: el, clip: inside } = search.parts;
  const spring2 = search.spring;
  const land2 = () => {
    spring2.x = goal;
    spring2.v = 0;
    el.style.height = inside.style.height = `${goal}px`;
    el.dispatchEvent(new Event("glass-measure"));
    if (!open2) left(search);
  };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return land2();
  const growing = Math.abs(spring2.v) > 0.5;
  if (open2 && !growing && spring2.x > HEIGHT + 0.5) return land2();
  const advance = (dt) => {
    const { mass, stiffness, damping } = open2 ? time.opening : time.closing;
    const m = Math.max(0.05, mass);
    const k = Math.max(1, stiffness);
    const moving = stepSpring(spring2, goal, { omega: Math.sqrt(k / m), zeta: Math.max(0.05, damping) / (2 * Math.sqrt(k * m)) }, Math.min(dt, 1 / 30));
    inside.style.height = el.style.height;
    el.style.height = `${Math.max(HEIGHT * 0.85, spring2.x).toFixed(2)}px`;
    el.dispatchEvent(new Event("glass-measure"));
    if (!moving) land2();
    return moving;
  };
  let done = false;
  const engine2 = getGlassEngine();
  if (engine2) {
    const release = engine2.drive((dt) => !done && advance(dt));
    search.stop = () => {
      done = true;
      release();
    };
    return;
  }
  let raf = 0;
  let last = 0;
  const tick = (now2) => {
    const dt = last ? (now2 - last) / 1e3 : 1 / 60;
    last = now2;
    if (advance(dt)) raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  search.stop = () => cancelAnimationFrame(raf);
}
function searchesIn(node, into) {
  if (node instanceof HTMLElement) {
    if (node.matches(ROOT5)) into.add(node);
    for (const root of node.querySelectorAll(ROOT5)) into.add(root);
  }
  for (const root of searches.keys()) if (!root.isConnected) into.add(root);
}
function searchAround(node, into) {
  const around = (node instanceof Element ? node : node.parentElement)?.closest(ROOT5);
  if (around) into.add(around);
}
function syncSearch(root) {
  if (!root.isConnected) return unbind4(root);
  const known = searches.get(root);
  if (!known) return bind3(root);
  const parts = partsOf(root);
  if (!parts || parts.host !== known.parts.host || parts.body !== known.parts.body) {
    unbind4(root);
    return bind3(root);
  }
  known.parts = parts;
  update(known, true);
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
    const open2 = `max(var(--glass-open, 0), ${shown ? 1 : 0})`;
    if (wide) {
      clip.style.maxWidth = "";
      clip.style.width = `calc(${wide.word}px * ${open2})`;
    } else {
      clip.style.width = "";
      clip.style.maxWidth = `calc(999px * ${open2})`;
    }
    clip.style.opacity = open2;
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
init_dom_snapshot();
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
var MORPH3 = { omega: 20, zeta: 1 };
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
  const p = CHEVRON.map((from, i) => +lerp(from, CHECK[i], k).toFixed(2));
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
  const shared = getGlassEngine();
  let engine2 = shared;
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
  let arrived2 = locked;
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
    const band2 = part2("band");
    const lit = band2?.firstElementChild;
    const on = !!band2 && !!lit && live.current.shimmers && view.visible && !faded && !reduced2.matches;
    if (on === shimmering) return;
    shimmering = on;
    bands.forEach((one) => one.cancel());
    bands = [];
    if (!on || !band2 || !lit) return;
    const to = `translateX(${SHIMMER.reach}%)`;
    const from = `translateX(${-SHIMMER.reach}%)`;
    const timing = { duration: SHIMMER.seconds * 1e3, iterations: Infinity };
    bands = [band2.animate({ transform: [from, to] }, timing), lit.animate({ transform: [to, from] }, timing)];
  };
  let scratch2 = null;
  let litPicture = null;
  let litKey = "";
  const forgetLit = () => void (litKey = "");
  const paintBand = (back, origin) => {
    const band2 = shimmering ? part2("band") : null;
    const lit = band2?.firstElementChild;
    if (!band2 || !lit) return;
    const at = lit.getBoundingClientRect();
    const lane = band2.getBoundingClientRect();
    const wide = Math.ceil(at.width);
    const tall = Math.ceil(at.height);
    const pen = (scratch2 ??= document.createElement("canvas")).getContext("2d");
    const ink2 = (litPicture ??= document.createElement("canvas")).getContext("2d");
    if (!pen || !ink2 || !wide || !tall) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    scratch2.width = Math.ceil(wide * dpr);
    scratch2.height = Math.ceil(tall * dpr);
    const look2 = getComputedStyle(lit);
    const key = `${wide}|${tall}|${dpr}|${lit.textContent}|${look2.color}|${look2.font}|${look2.letterSpacing}|${look2.textTransform}|${look2.direction}|${document.documentElement.lang}`;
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
    if (arrived2 && input === "none") x.x = tail.x = travel;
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
    const fade3 = String(+((1 - 0.7 * p) * (1 - smooth(0, 1 / 3, c))).toFixed(3));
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
    const show = live.current.fill ? lerp(lensOn ? clamp(press.x) : 0, 1, clamp(out / FILL_SHOWN)) : 0;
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
    label.style.opacity = fade3;
    faded = +fade3 < 0.01;
    copy.style.translate = `${(shift - off - back).toFixed(2)}px`;
    copy.style.opacity = fade3;
    status.style.opacity = String(+smooth(0.5, 1, c).toFixed(3));
    const s = +clamp(spin.x).toFixed(3);
    const u = +clamp(dissolve.x).toFixed(3);
    const k = +clamp(morph.x).toFixed(3);
    const v = +clamp(swap.x).toFixed(3);
    const next2 = `${s} ${u} ${k} ${v} ${lensOn}`;
    if (next2 !== marks) {
      marks = next2;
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
        const leave4 = v > 0 && v < 1;
        glyph.style.scale = leave4 ? String(+lerp(1, SWAP_SCALE, v).toFixed(3)) : "";
        glyph.style.filter = leave4 ? `blur(${+(SWAP_BLUR * v).toFixed(2)}px)` : "";
        check.style.scale = leave4 ? String(+lerp(SWAP_SCALE, 1, v).toFixed(3)) : "";
        check.style.filter = leave4 ? `blur(${+(SWAP_BLUR * (1 - v)).toFixed(2)}px)` : "";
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
    active = step3(dt, still2);
    return active;
  };
  const step3 = (dt, still2) => {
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
      const a = stepSpring(x, goal, following ? SPRINGS.drag : homing ? HOME : SPRINGS.slide, dt);
      if (!a) homing = false;
      const open2 = lensOn && (following || Math.abs(x.x - goal) > d * 0.06);
      const b = lensOn && stepSpring(press, open2 ? 1 : 0, SPRINGS.press, dt);
      if (lensOn) {
        const landing = locked && input === "none" && !live.current.fill && press.x > 0.5;
        if (!open2 && !landing) delete root.dataset.glassTraveling;
        else if ("glassMoving" in root.dataset) root.dataset.glassTraveling = "";
      }
      const c = stepSpring(tail, x.x, TAIL, dt);
      const e = stepSpring(swell, following ? 1 : 0, MEMBRANE, dt);
      moving = a || b || c || e;
    }
    if (locked && !arrived2 && !reopening && Math.abs(x.x - travel) <= d * 0.06) {
      arrived2 = true;
      nudged = true;
      live.current.run();
    }
    const target = arrived2 ? 1 : 0;
    let closing2 = false;
    if (still2) {
      collapse.x = target;
      collapse.v = 0;
    } else closing2 = stepSpring(collapse, target, DRAW, dt);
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
      const a = stepSpring(spin, spinGoal, spinGoal ? SPIN : DISSOLVE, dt);
      const b = stepSpring(dissolve, dissolveGoal, DISSOLVE, dt);
      const c = stepSpring(morph, morphGoal, MORPH3, dt);
      const e = stepSpring(swap, dissolveGoal, ink ? DISSOLVE : SWAP, dt);
      const f = stepSpring(popX, 0, SPRINGS.hoverX, dt);
      const g = stepSpring(popY, 0, SPRINGS.hoverY, dt);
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
        bevel: lerp(OPTION_UNITS * 0.42, 62 * OPTICS, pc),
        shadow: 0.12 * lerp(0.55, 1, pc),
        shadowSoftness: 34 * OPTICS * lerp(0.6, 1, pc),
        shadowOffset: 22 * OPTICS * lerp(0.5, 1, pc),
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
          refract: lerp(6, 37, pc) * OPTICS * lerp(0.06, 1, pc),
          magnify: 0.12 * pc,
          dispersion: 0.12 * pc,
          blurCenter: lerp(0.35, 4, frost),
          blurEdge: lerp(2.2, 4, frost),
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
    restored: () => {
      cancelAnimationFrame(raf);
      raf = last = 0;
      engine2 = shared;
      if (input !== "none") startLens();
    },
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
    const left2 = pad + x.x;
    if (at < left2 - 10 || at > left2 + d + 10) return;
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
    const step4 = k === "ArrowRight" || k === "ArrowUp" ? 0.1 : k === "ArrowLeft" || k === "ArrowDown" ? -0.1 : k === "PageUp" ? 0.25 : k === "PageDown" ? -0.25 : 0;
    const holds = k === " " || k === "Enter";
    if (!step4 && !holds && k !== "Home" && k !== "End") return;
    e.preventDefault();
    if (input === "drag" || holds && e.repeat) return;
    nudged = true;
    if (holds) {
      input = "hold";
      hold = clamp(x.x / travel);
    } else {
      keyValue = k === "Home" ? 0 : k === "End" ? 1 : clamp((input === "keys" ? keyValue : 0) + step4);
      input = "keys";
      if (keyValue >= 0.999) commit();
      else if (keyValue <= 1e-3) input = "none";
    }
    startLens();
    wake();
  };
  const letGo2 = () => {
    if (input !== "hold" && input !== "keys") return;
    input = "none";
    wake();
  };
  const onKeyUp = (e) => {
    if (input === "hold" && (e.key === " " || e.key === "Enter")) letGo2();
  };
  controller.current = {
    unlock: () => {
      if (!locked) return;
      arrived2 = false;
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
  root.addEventListener("blur", letGo2);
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
    shared?.remove(view);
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
    root.removeEventListener("blur", letGo2);
    root.style.cursor = "";
    delete root.dataset.glassMoving;
    delete root.dataset.glassTraveling;
    root.style.removeProperty("--glass-slide-ink");
    controller.current = null;
  };
}

// js/slide.ts
var ROOT6 = "[data-glass-slide-root]";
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
var slides2 = /* @__PURE__ */ new Map();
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
  slides2.set(root, slide);
  slide.dispose = attachSlide(root, canvas, { current: slide.live }, slide.controller);
}
function syncSlide(root) {
  const slide = slides2.get(root);
  if (!root.isConnected || !root.matches(ROOT6)) {
    if (!slide) return;
    slide.dispose?.();
    slides2.delete(root);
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
  const around = el.closest(ROOT6);
  if (around) into.add(around);
  for (const root of el.querySelectorAll(ROOT6)) into.add(root);
  for (const root of slides2.keys()) if (!root.isConnected) into.add(root);
}
function wakeSlide(el) {
  if (el instanceof HTMLElement && slides2.has(el)) syncSlide(el);
}

// vendor/liquid-glass/glass-sweep.ts
init_dom_snapshot();
init_engine();

// vendor/liquid-glass/glass-gather.ts
init_dom_snapshot();
init_engine();
var GATHER = {
  span: 420,
  reach: 1.15,
  in: 360,
  release: 220,
  run: 1100,
  ramp: 140,
  ringIn: 120,
  peek: 0.08,
  tight: 28,
  pull: 0.16,
  falloff: 0.45,
  haze: 16,
  crest: 22,
  trough: 8,
  wake: 14,
  split: 2
};
var RETAKE = 120;
var VERTEX3 = `#version 300 es
in vec2 aPos;
out vec2 vUV;
void main() {
  vUV = aPos * 0.5 + 0.5;
  vUV.y = 1.0 - vUV.y;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;
var FRAGMENT3 = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 outColor;
uniform sampler2D uPage;
uniform vec2  uRes;     // the field, CSS px
uniform float uDpr;
uniform vec2  uO;       // the point, CSS px from the field's top left
uniform float uSpan;    // the length the lean is measured by, CSS px
uniform float uReach;   // where the field ends, CSS px from the point
uniform float uScale;   // 0..1, how hard the page moves, by the span
uniform float uGather;  // 0..1, pull towards the point (a lean its caller drives: up to 2)
uniform float uHaze;    // 0..1, how much the gather softens
uniform float uFront;   // the crest, CSS px from the point
uniform float uWidth;   // crest half-width, CSS px
uniform float uRing;    // 0..1, ripple strength (fades as it travels)
uniform vec2  uLean;    // the pull at the point, and the share of the span it fades over
uniform vec4  uWave;    // the haze, the crest, the trough and the wake, CSS px
uniform float uSplit;   // how far apart the colours are read at the crest, CSS px
uniform vec4  uKeep;    // what is left as it is: its centre and its half size, CSS px (no size: nothing is)
uniform float uKeepR;   // its corner radius, CSS px
uniform float uKeepSoft; // how far in from its edge the picture fades out, CSS px (0: at the edge)

vec4 page(vec2 p, float lod) {
  return textureLod(uPage, clamp(p / uRes, vec2(0.0), vec2(1.0)), lod);
}

vec4 soft(vec2 p, float r) {
  if (r < 0.4) return page(p, 0.0);
  float lod = max(0.0, log2(r * uDpr / 5.0));
  vec4 acc = page(p, lod);
  for (int i = 1; i < 16; i++) {
    float fi = float(i);
    float a = fi * 2.39996;
    acc += page(p + vec2(cos(a), sin(a)) * sqrt(fi / 16.0) * r, lod);
  }
  return acc / 16.0;
}

void main() {
  vec2 px = vUV * uRes;
  vec2 d = px - uO;
  float dist = length(d);
  vec2 dir = dist > 0.001 ? d / dist : vec2(0.0);
  // The field ends where nothing is moved any more: past it the page itself shows.
  float within = 1.0 - smoothstep(0.6 * uReach, uReach, dist);

  // Gather: read further out near the point, so the page there is drawn in towards it. The
  // softening rings it: the point is where something is about to stand, and the blur comes in around it.
  float near = exp(-dist / (uLean.y * uSpan));
  vec2 move = d * uGather * uLean.x * near;
  float blur = uHaze * uWave.x * uScale * near * near * smoothstep(48.0, 48.0 + 0.22 * uSpan, dist);

  // The crest pushes the page on as it passes and a weaker trough behind it pulls back, so the
  // surface ripples and springs flat. It runs out of the point, every way alike.
  float u = (dist - uFront) / uWidth;
  float crest = exp(-u * u);
  float trough = exp(-pow(abs((u + 2.6) / 1.4), 2.0));
  move -= dir * (crest * uWave.y - trough * uWave.z) * uRing * uScale;
  // Heaviest just behind the crest, easing out ahead of it and over a longer run behind.
  blur += uWave.w * uScale * uRing * exp(-pow(abs((u * 0.5 + 0.2) / 0.9), 2.0));

  move *= within;
  blur *= within;

  // The picture shows only where it differs from the page under it.
  float shown = smoothstep(0.2, 1.2, length(move) + blur);
  // What was pressed is left as it is, live: the page leans in around it.
  if (uKeep.z > 0.0) {
    vec2 q = abs(px - uKeep.xy) - uKeep.zw + uKeepR;
    // (A box of room around what was pressed lets the picture go softly, over its room: light
    // that reaches past the glass, a lit thumb's halo, fades there and is not cut off on a line.)
    shown *= smoothstep(-0.5 - uKeepSoft, 0.5, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uKeepR);
  }
  // Where it does not show, the picture is not read at all. (Only this: the lines above stay as
  // they are written. Keeping the ripple's own lines for when a ripple runs would spare three
  // exponentials a pixel, and the compiler then rounds one value in two million another way.)
  if (shown <= 0.0) {
    outColor = vec4(0.0);
    return;
  }

  vec2 sp = px + move;
  vec4 col = soft(sp, blur);

  // A hairline of colour either side of the crest, as soft as the page around it.
  float split = crest * uRing * uSplit * uScale * within;
  if (split > 0.3) {
    float lod = max(0.0, log2(blur * uDpr / 5.0));
    col.r = page(sp + dir * split, lod).r;
    col.b = page(sp - dir * split, lod).b;
  }

  outColor = vec4(col.rgb * shown, shown);
}`;
var SHOWS = 0.19;
function shownWithin(a, b, l, reach) {
  const most = (dist) => dist * a * Math.exp(-dist / l) + b * Math.exp(-2 * dist / l);
  if (a * l / Math.E + b * Math.exp(-96 / l) < SHOWS) return 0;
  if (most(reach) >= SHOWS) return reach;
  let lo = Math.min(l, reach);
  if (most(lo) < SHOWS) return lo;
  let hi = reach;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (most(mid) >= SHOWS) lo = mid;
    else hi = mid;
  }
  return hi;
}
var field;
function fieldOf() {
  if (field !== void 0) return field;
  field = null;
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  const picture = document.createElement("canvas");
  const ctx = picture.getContext("2d");
  if (!gl || !ctx) return null;
  const compile2 = (type, source) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };
  const vs = compile2(gl.VERTEX_SHADER, VERTEX3);
  const fs = compile2(gl.FRAGMENT_SHADER, FRAGMENT3);
  const program2 = gl.createProgram();
  if (!vs || !fs || !program2) return null;
  gl.attachShader(program2, vs);
  gl.attachShader(program2, fs);
  gl.linkProgram(program2);
  if (!gl.getProgramParameter(program2, gl.LINK_STATUS)) {
    for (const s of [vs, fs]) if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn("[liquid-glass] gather shader failed to compile", gl.getShaderInfoLog(s));
    return null;
  }
  gl.useProgram(program2);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const attr = gl.getAttribLocation(program2, "aPos");
  gl.enableVertexAttribArray(attr);
  gl.vertexAttribPointer(attr, 2, gl.FLOAT, false, 0, 0);
  gl.uniform1i(gl.getUniformLocation(program2, "uPage"), 0);
  const at = {};
  for (const name of ["uRes", "uDpr", "uO", "uSpan", "uReach", "uScale", "uGather", "uHaze", "uFront", "uWidth", "uRing", "uLean", "uWave", "uSplit", "uKeep", "uKeepR", "uKeepSoft"]) at[name] = gl.getUniformLocation(program2, name);
  canvas.setAttribute("aria-hidden", "true");
  canvas.setAttribute("data-glass-skip", "");
  canvas.setAttribute("data-glass-gather", "");
  canvas.style.cssText = "position:fixed;z-index:2147482999;pointer-events:none;margin:0";
  canvas.addEventListener("webglcontextlost", () => {
    running?.end();
    field = null;
  });
  field = { canvas, gl, at, tex: null, tw: 0, th: 0, picture, ctx };
  return field;
}
var running = null;
var ease2 = (t) => t * t * (3 - 2 * t);
function play2(point, options, frame, fixed) {
  if (!canGather()) return null;
  const engine2 = getGlassEngine();
  const f = fieldOf();
  if (!engine2 || !f) return null;
  const { canvas, gl, at, picture, ctx } = f;
  const span = Math.max(120, options.span ?? GATHER.span);
  const reach = span * GATHER.reach;
  const left2 = Math.max(0, Math.floor(point.x - reach));
  const top = Math.max(0, Math.ceil(options.above ?? 0), Math.floor(point.y - reach));
  const right = Math.min(innerWidth, Math.ceil(point.x + reach));
  const bottom = Math.min(innerHeight, Math.ceil(point.y + reach));
  const w = right - left2;
  const h = bottom - top;
  if (w < 8 || h < 8) return null;
  const dpr = Math.min(2, devicePixelRatio || 1);
  const from = running?.gather ?? 0;
  running?.end();
  const skip = (el) => el.hasAttribute("data-glass-skip") || !!options.skip?.(el);
  let stale = false;
  const take = () => {
    stale = false;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = surfaceColorOf(document.body);
    ctx.fillRect(0, 0, w, h);
    drawDom(ctx, document.body, { origin: { left: left2, top }, region: { left: left2, top, right, bottom }, skip, onStale: () => void (stale = true) });
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.generateMipmap(gl.TEXTURE_2D);
  };
  const moving = () => document.getAnimations().some((animation) => {
    if (animation.playState !== "running") return false;
    const target = animation.effect?.target;
    if (!target) return false;
    for (let el = target; el; el = el.parentElement) if (skip(el)) return false;
    const box = target.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && box.right > left2 && box.left < right && box.bottom > top && box.top < bottom;
  });
  picture.width = Math.round(w * dpr);
  picture.height = Math.round(h * dpr);
  canvas.width = picture.width;
  canvas.height = picture.height;
  canvas.style.left = `${left2}px`;
  canvas.style.top = `${top}px`;
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.activeTexture(gl.TEXTURE0);
  if (!f.tex || f.tw !== picture.width || f.th !== picture.height) {
    if (f.tex) gl.deleteTexture(f.tex);
    f.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, f.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(picture.width, picture.height))) + 1, gl.RGBA8, picture.width, picture.height);
    f.tw = picture.width;
    f.th = picture.height;
  } else gl.bindTexture(gl.TEXTURE_2D, f.tex);
  take();
  let takenAt = performance.now();
  const scale = clamp(span / 600, 0.25, 1);
  const width = 0.5 * reach / Math.sqrt(GATHER.tight);
  gl.uniform2f(at.uRes, w, h);
  gl.uniform1f(at.uDpr, dpr);
  gl.uniform2f(at.uO, point.x - left2, point.y - top);
  gl.uniform1f(at.uSpan, span);
  gl.uniform1f(at.uReach, reach);
  gl.uniform1f(at.uScale, scale);
  gl.uniform1f(at.uWidth, width);
  const pull = GATHER.pull;
  const fades2 = GATHER.falloff * span;
  const hazePx = (options.haze ?? GATHER.haze) * scale;
  gl.uniform2f(at.uLean, pull, GATHER.falloff);
  gl.uniform4f(at.uWave, options.haze ?? GATHER.haze, GATHER.crest, GATHER.trough, GATHER.wake);
  gl.uniform1f(at.uSplit, GATHER.split);
  const keepRadius = options.keep ? parseFloat(getComputedStyle(options.keep).borderTopLeftRadius) || 0 : 0;
  const keepSoft = Math.max(0, options.soft ?? 0);
  let keptAt = "";
  const keepWhere = () => {
    const kept = options.keep?.getBoundingClientRect();
    const where = kept ? `${kept.left},${kept.top},${kept.width},${kept.height}` : "";
    if (!kept || where === keptAt) return;
    keptAt = where;
    gl.uniform4f(at.uKeep, kept.left + kept.width / 2 - left2, kept.top + kept.height / 2 - top, kept.width / 2, kept.height / 2);
    gl.uniform1f(at.uKeepR, Math.min(kept.width / 2, kept.height / 2, keepRadius));
    const drawn = options.keep instanceof HTMLElement && options.keep.offsetWidth ? kept.width / options.keep.offsetWidth : 1;
    gl.uniform1f(at.uKeepSoft, keepSoft * drawn);
  };
  gl.uniform4f(at.uKeep, 0, 0, 0, 0);
  gl.uniform1f(at.uKeepR, 0);
  gl.uniform1f(at.uKeepSoft, 0);
  keepWhere();
  const began = performance.now();
  let ended = false;
  let release = () => {
  };
  const end = () => {
    if (ended) return;
    ended = true;
    release();
    removeEventListener("scroll", scrolled, { capture: true });
    removeEventListener("resize", end);
    canvas.remove();
    if (running === run) running = null;
  };
  const scrolled = () => {
    if (!fixed?.()) end();
  };
  const run = { end, gather: from };
  running = run;
  let blank = true;
  const step3 = () => {
    if (ended) return false;
    const now2 = performance.now();
    if (!fixed?.()) {
      if (stale) take();
      else if (now2 - takenAt >= RETAKE) {
        takenAt = now2;
        if (moving()) take();
      }
    }
    if (options.keep?.isConnected && !fixed?.()) keepWhere();
    const page = frame(now2 - began, from, reach);
    if (!page) {
      end();
      return false;
    }
    run.gather = page.gather;
    const far = page.ring > 0 ? reach : shownWithin(Math.abs(page.gather) * pull, Math.abs(page.haze) * hazePx, fades2, reach);
    if (far <= 0) {
      if (!blank) {
        blank = true;
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      return true;
    }
    blank = false;
    gl.uniform1f(at.uGather, page.gather);
    gl.uniform1f(at.uHaze, page.haze);
    gl.uniform1f(at.uFront, page.front);
    gl.uniform1f(at.uRing, page.ring);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const x0 = Math.max(0, Math.floor((point.x - left2 - far - 1) * dpr));
    const x1 = Math.min(canvas.width, Math.ceil((point.x - left2 + far + 1) * dpr));
    const y0 = Math.max(0, Math.floor((point.y - top - far - 1) * dpr));
    const y1 = Math.min(canvas.height, Math.ceil((point.y - top + far + 1) * dpr));
    const part2 = x1 - x0 < canvas.width || y1 - y0 < canvas.height;
    if (part2) {
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(x0, canvas.height - y1, Math.max(0, x1 - x0), Math.max(0, y1 - y0));
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (part2) gl.disable(gl.SCISSOR_TEST);
    return true;
  };
  addEventListener("scroll", scrolled, { capture: true, passive: true });
  addEventListener("resize", end);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  document.body.appendChild(canvas);
  release = engine2.drive(step3);
  return { end, canvas };
}
function canGather() {
  if (typeof window === "undefined" || document.hidden) return false;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  return !!getGlassEngine() && !!fieldOf();
}
function gatherPage(point, options = {}) {
  let top0 = 1;
  const run = play2(point, options, (t, from, reach) => {
    if (t < GATHER.in) {
      const pull = t / GATHER.in;
      top0 = from + (1 - from) * ease2(pull) * pull;
      return { gather: top0, haze: top0, front: 0, ring: 0 };
    }
    const since = t - GATHER.in;
    const k = clamp(since / GATHER.run);
    if (k >= 1) return null;
    const gather = top0 * Math.max(0, 1 - since / GATHER.release) ** 2;
    const front = (GATHER.peek + (1 - GATHER.peek) * (1 - (1 - k) ** 2.4)) * reach;
    const ring = (1 - k) ** 1.2 * ease2(clamp(since / GATHER.ramp)) * ease2(clamp(since / GATHER.ringIn));
    return { gather, haze: gather, front, ring };
  });
  return run && run.end;
}
function warmLean(point, options = {}) {
  if (running) return;
  play2(point, options, () => null)?.end();
}
var DEEPEST = 2;
function leanPage(point, options = {}) {
  let gather = 0;
  let haze2 = 0;
  let front = 0;
  let ring = 0;
  let fixed = false;
  const run = play2(
    point,
    options,
    (_t, _from, reach) => ({ gather, haze: haze2, front: front * reach, ring }),
    () => fixed
  );
  return run && {
    lean: (to, soft = to) => {
      gather = clamp(to, 0, DEEPEST);
      haze2 = clamp(soft);
    },
    ripple: (along2, strength) => {
      front = clamp(along2);
      ring = clamp(strength, 0, DEEPEST);
    },
    still: () => void (fixed = true),
    end: run.end,
    canvas: run.canvas
  };
}

// vendor/liquid-glass/glass-wave-model.ts
var PALETTES = {
  colorful: {
    colors: [
      [255, 201, 21],
      [126, 196, 255],
      [180, 40, 230],
      [235, 100, 160],
      [255, 176, 122],
      [154, 160, 255],
      [127, 217, 238]
    ],
    ahead: [255, 122, 182],
    behind: [90, 190, 255]
  },
  green: {
    colors: [
      [53, 186, 0],
      [140, 235, 90],
      [0, 196, 110],
      [190, 250, 130],
      [40, 160, 60],
      [110, 225, 160],
      [90, 210, 40]
    ],
    ahead: [196, 255, 120],
    behind: [0, 150, 70]
  },
  ocean: {
    colors: [
      [40, 120, 255],
      [90, 200, 255],
      [20, 80, 200],
      [120, 230, 240],
      [60, 150, 255],
      [150, 180, 255],
      [0, 180, 220]
    ],
    ahead: [150, 230, 255],
    behind: [30, 70, 220]
  },
  sunset: {
    colors: [
      [255, 140, 60],
      [255, 90, 120],
      [255, 200, 80],
      [240, 70, 90],
      [255, 170, 120],
      [220, 90, 200],
      [255, 120, 80]
    ],
    ahead: [255, 220, 120],
    behind: [200, 60, 160]
  },
  mono: {
    colors: [
      [240, 240, 245],
      [200, 205, 215],
      [255, 255, 255],
      [170, 175, 190],
      [225, 228, 235],
      [190, 195, 205],
      [245, 245, 250]
    ],
    ahead: [255, 255, 255],
    behind: [160, 165, 180]
  }
};
function defaultStyle(type) {
  const base = {
    type,
    anticipation: 0.5,
    travel: 2.28,
    launchGap: 0,
    linger: -0.35,
    rimFade: 3.03,
    returnSpeed: 1.45,
    pull: 24,
    inhale: 56,
    gatherGlow: 0.33,
    gatherDots: 1,
    amplitude: 34,
    lensWidth: 150,
    aberration: 0.78,
    swell: 22,
    blur: 18,
    blurAhead: 90,
    blurBehind: 240,
    lead: 130,
    tail: 300,
    strength: 0.92,
    rimWidth: 14,
    rimUnevenness: 1,
    rimStrength: 0.82,
    rimSoftness: 343,
    cornerRadius: 62,
    rimPulse: 0.6,
    hairlineWidth: 1.5,
    hairlineOpacity: 0.9,
    hairlineWhite: 0.95,
    hairlineLinger: 0.47,
    hairlineFade: 3,
    orientation: 0.5,
    particleCount: 64,
    particleSize: 1.8,
    particleReach: 150,
    particleFlight: 30,
    particleGap: 24,
    particleLife: 2.19,
    particleSpread: 1,
    palette: PALETTES.colorful
  };
  if (type !== "center") return base;
  return {
    ...base,
    anticipation: 0.25,
    travel: 3.43,
    rimFade: 2.51,
    hairlineLinger: 0.96,
    strength: 0.6,
    rimStrength: 0.6,
    aberration: 0,
    gatherGlow: 0,
    gatherDots: 0,
    particleCount: 89,
    particleLife: 3.93,
    particleSpread: 0.64,
    palette: PALETTES.green,
    cornerRadius: 48,
    pull: 14.4,
    inhale: 33.6,
    amplitude: 20.4,
    lensWidth: 90,
    swell: 13.2,
    blur: 10.8,
    blurAhead: 54,
    blurBehind: 144,
    lead: 78,
    tail: 180,
    rimSoftness: 205.8,
    particleReach: 90,
    particleFlight: 18,
    particleGap: 11
  };
}
function duration(s) {
  return s.anticipation + Math.max(s.travel * 0.6, s.linger + s.rimFade, s.linger + s.hairlineLinger + s.hairlineFade, s.particleLife);
}
function bezierEase(x1, y1, x2, y2) {
  const b = (s, a, c) => {
    const r = 1 - s;
    return 3 * r * r * s * a + 3 * r * s * s * c + s * s * s;
  };
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 24; i++) {
      const s = (lo + hi) / 2;
      if (b(s, x1, x2) < x) lo = s;
      else hi = s;
    }
    return b((lo + hi) / 2, y1, y2);
  };
}
var EASING = bezierEase(0.22, 1, 0.36, 1);
var curve = [0.22, 1, 0.36, 1];
var curveFn = EASING;
function frontEasing(s) {
  const a = s.easeX1 ?? 0.22;
  const b = s.easeY1 ?? 1;
  const c = s.easeX2 ?? 0.36;
  const d = s.easeY2 ?? 1;
  if (a === 0.22 && b === 1 && c === 0.36 && d === 1) return EASING;
  if (a !== curve[0] || b !== curve[1] || c !== curve[2] || d !== curve[3]) {
    curve = [a, b, c, d];
    curveFn = bezierEase(Math.min(Math.max(a, 0), 1), b, Math.min(Math.max(c, 0), 1), d);
  }
  return curveFn;
}
var RIM_EASING = bezierEase(0.42, 0, 0.58, 1);
var smooth3 = (a, b, x) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};
function newFront() {
  return {
    ox: 0,
    oy: 0,
    tilt: 0,
    spine: 0,
    radius: 0,
    moved: 0,
    squash: 1,
    time: 0,
    energy: 0,
    swell: 0,
    width: 0,
    height: 0,
    gravity: 0,
    glow: 0,
    clearRadius: 0,
    hairClearRadius: 0,
    rim: 0,
    sparkle: 0,
    flying: 0,
    launched: false,
    hasCleared: false,
    ring: false,
    sideways: false,
    hold: 0
  };
}
var COVER_ZONE = 60;
var ARC_SQUASH = 1.4;
var RELEASE = 0.22;
var GATHERED_GLOW = 0.5;
var OVERSHOOT = 100;
var MAX_TILT = 0.45;
var SETTLE_START = 0.2;
var SETTLE_END = 0.55;
function waveFront(progress, source, width, height2, style, focus, out) {
  const dur = duration(style);
  const t = Math.min(Math.max(progress, 0), 1) * dur;
  const sinceLaunch = t - style.anticipation;
  const gathered = smooth3(0, Math.max(style.anticipation, 1e-3), t);
  const x = Math.min(Math.max(sinceLaunch / style.travel, 0), 1);
  const moved = frontEasing(style)(x);
  const ring = style.type === "center";
  const sideways = style.type === "horizontal";
  const fullSquash = ring ? 1 : ARC_SQUASH;
  const midX = source.x + source.w / 2;
  const midY = source.y + source.h / 2;
  const startRadius = Math.min(source.w, source.h) / 2;
  const length = sideways ? source.h : source.w;
  const startSpine = ring ? 0 : Math.max(0, length / 2 - startRadius);
  const turned = sideways ? Math.PI / 2 : 0;
  const ax = Math.cos(turned);
  const ay = Math.sin(turned);
  let lean = 0;
  if (!ring && focus) {
    const off = sideways ? focus.y - midY : focus.x - midX;
    lean = Math.min(Math.max(off / Math.max(length / 2, 1), -1), 1);
  }
  const fullShift = lean * length / 2 * style.orientation;
  const fullLean = lean * style.orientation * MAX_TILT;
  const fullTilt = turned + fullLean;
  const opening = smooth3(0, 0.45, moved);
  const cs = Math.cos(fullTilt);
  const sn = Math.sin(fullTilt);
  let reach = 0;
  for (let i = 0; i < 4; i++) {
    const dx = (i & 1 ? width : 0) - midX - fullShift * ax;
    const dy = (i & 2 ? height2 : 0) - midY - fullShift * ay;
    reach = Math.max(reach, Math.hypot((cs * dx + sn * dy) * fullSquash, -sn * dx + cs * dy));
  }
  const crossed2 = reach + (style.swell + COVER_ZONE) * fullSquash;
  const settling = 1 - smooth3(SETTLE_START, SETTLE_END, x);
  const launchRadius = startRadius + Math.max(style.launchGap, 0);
  const radius = sinceLaunch < 0 ? launchRadius + style.inhale * (1 - gathered) : launchRadius + (crossed2 + OVERSHOOT - launchRadius) * moved;
  const gatheredGlow = Math.min(GATHERED_GLOW * Math.max(style.gatherGlow, 0), 1);
  const clearStart = startRadius - style.rimSoftness;
  const clearEnd = reach + (style.rimSoftness + style.swell) * fullSquash;
  const f = out ?? newFront();
  const facing = smooth3(0, 0.1, moved);
  f.ox = midX + fullShift * facing * ax;
  f.oy = midY + fullShift * facing * ay;
  f.tilt = turned + fullLean * facing;
  f.spine = startSpine * (1 - opening);
  f.radius = radius;
  f.moved = moved;
  f.squash = 1 + (fullSquash - 1) * smooth3(0, 0.5, moved);
  f.time = t;
  f.energy = smooth3(0, 0.05, x) * settling;
  f.swell = style.swell * smooth3(0, 0.3, moved);
  f.width = width;
  f.height = height2;
  f.gravity = style.pull * gathered * (1 - smooth3(0, RELEASE, sinceLaunch));
  f.glow = sinceLaunch < 0 ? gatheredGlow * gathered : (gatheredGlow + (1 - gatheredGlow) * smooth3(0, 0.07, x)) * settling;
  f.clearRadius = clearStart + (clearEnd - clearStart) * RIM_EASING((sinceLaunch - style.linger) / Math.max(style.rimFade, 0.01));
  f.hairClearRadius = clearStart + (clearEnd - clearStart) * RIM_EASING((sinceLaunch - style.linger - style.hairlineLinger) / Math.max(style.hairlineFade, 0.01));
  f.rim = style.rimStrength * smooth3(0, 0.1, x) * (1 - smooth3(0.9, 1, t / dur));
  f.sparkle = smooth3(0, Math.max(style.anticipation, 1e-3) * 0.35, t);
  f.flying = Math.max(sinceLaunch, 0);
  f.launched = sinceLaunch > 0;
  f.hasCleared = radius > crossed2;
  f.ring = ring;
  f.sideways = sideways;
  f.hold = ring ? startRadius : 0;
  return f;
}
var LUMPS = 7;
var LUMP_BUFFER = new Float32Array(LUMPS * 3);
var lumpHash = (i, a, b) => {
  const v = Math.sin(i * a + b) * 43758.5453;
  return v - Math.floor(v);
};
function rimLumps(time, width, height2, cornerRadius, pulse) {
  const ex = Math.max(width / 2 - cornerRadius, 0);
  const ey = Math.max(height2 / 2 - cornerRadius, 0);
  const perimeter = 4 * (ex + ey + 0.5 * Math.PI * cornerRadius);
  const out = LUMP_BUFFER;
  for (let i = 0; i < LUMPS; i++) {
    const a = lumpHash(i, 12.9898, 1.3);
    const b = lumpHash(i, 78.233, 4.1);
    const c = lumpHash(i, 39.425, 2.7);
    const centre = perimeter * (i + 0.35 * a) / LUMPS + time * (-22 + 44 * b) * (1 + 2 * pulse);
    const length = perimeter / LUMPS * (0.2 + 0.25 * c);
    const breath = (0.25 + 0.3 * pulse) * Math.sin(time * (1.1 + 1.2 * a) * (1 + pulse) + i * 2.4);
    out[i * 3] = centre;
    out[i * 3 + 1] = length;
    out[i * 3 + 2] = (0.2 + 2.6 * b) * (1 + breath);
  }
  return out;
}
var FAN = 0.22;
var BOW = 0.3;
var pHash = (i, n, salt) => {
  const v = Math.sin(i * 12.9898 + n * 78.233 + salt * 37.719) * 43758.5453;
  return v - Math.floor(v);
};
function makeParticles(style) {
  const out = [];
  for (let k = 0; k < Math.round(style.particleCount); k++) {
    const i = k + 1;
    const scatter = (step3) => i * step3 % 1;
    const small = scatter(0.5497004779);
    out.push({
      index: i,
      column: (scatter(0.7548776662) * 2 - 1) * 0.92,
      heading: scatter(0.7548776662) * 2 * Math.PI,
      pace: 0.35 + 0.72 * Math.sqrt(scatter(0.8191725134)),
      drift: 15 + 50 * scatter(0.6710436067),
      sway: 3 + 11 * scatter(0.4142135624),
      swayRate: 2.5 + 3.5 * scatter(0.7320508076),
      twinkleRate: 8 + 12 * scatter(0.2360679775),
      phase: scatter(0.6180339887) * 2 * Math.PI,
      life: style.particleLife * (0.4 + 0.6 * scatter(0.6457513111)),
      size: style.particleSize * (0.55 + 0.45 * small * small),
      brightness: 0.3 + 0.7 * scatter(0.6055512755),
      hop: 0.16 + 0.14 * scatter(0.1231056256),
      hopOffset: scatter(0.472135955)
    });
  }
  return out;
}
function particleAt(p, front, source, style, out = { x: 0, y: 0, a: 0 }) {
  const twinkle = 0.5 + 0.5 * Math.sin(front.time * p.twinkleRate + p.phase);
  const glint = p.brightness * (0.7 + 0.3 * twinkle);
  const spread = Math.min(Math.max(style.particleSpread, 0), 1);
  const midX = source.x + source.w / 2;
  const midY = source.y + source.h / 2;
  if (!front.launched) {
    const hops = front.time / p.hop + p.hopOffset;
    const count2 = Math.floor(hops);
    const along2 = hops - count2;
    const hopping = smooth3(0, 0.25, along2) * (1 - smooth3(0.55, 1, along2));
    const ending = 1 - smooth3(style.anticipation * 0.75, style.anticipation, front.time);
    const a2 = front.sparkle * hopping * ending * glint * style.gatherDots;
    if (front.ring) {
      const angle = pHash(p.index, count2, 1) * 2 * Math.PI;
      const nearest2 = Math.min(source.w, source.h) / 2 + style.particleGap + style.particleFlight;
      const away2 = nearest2 + Math.max(style.particleReach - nearest2, 0) * pHash(p.index, count2, 2);
      const d = away2 - style.particleFlight * along2 * along2;
      out.x = midX + Math.cos(angle) * d;
      out.y = midY + Math.sin(angle) * d;
      out.a = a2;
      return out;
    }
    const half = (front.sideways ? source.h : source.w) / 2;
    const face = (front.sideways ? source.w : source.h) / 2;
    const x = (pHash(p.index, count2, 1) * 2 - 1) * (half + 24);
    const nearest = style.particleGap + style.particleFlight;
    const away = nearest + Math.max(style.particleReach - nearest, 0) * pHash(p.index, count2, 2);
    const corner = Math.min(source.w, source.h) / 2;
    const far = face + away;
    const landing = Math.min(Math.max(x, -half + corner), half - corner);
    const startX = front.sideways ? midX + far : midX + x;
    const startY = front.sideways ? midY + x : midY - far;
    const dx = (front.sideways ? midX + face : midX + landing) - startX;
    const dy = (front.sideways ? midY + landing : midY - face) - startY;
    const len = Math.max(Math.hypot(dx, dy), 1);
    const travelled = style.particleFlight * along2 * along2;
    out.x = startX + dx / len * travelled;
    out.y = startY + dy / len * travelled;
    out.a = a2;
    return out;
  }
  const burning = 1 - smooth3(p.life * 0.55, p.life, front.flying);
  const a = burning * glint;
  const swaying = p.sway * Math.sin(p.swayRate * front.flying + p.phase) * Math.min(front.flying / 0.25, 1);
  if (front.ring) {
    const edge = Math.min(source.w, source.h) / 2;
    const d = edge + ((front.radius - edge) * p.pace + p.drift * front.flying) * spread;
    const dx = Math.cos(p.heading);
    const dy = Math.sin(p.heading);
    out.x = front.ox + dx * d - dy * swaying;
    out.y = front.oy + dy * d + dx * swaying;
    out.a = a;
    return out;
  }
  const start = Math.min(source.w, source.h) / 2;
  const widening = 1 + FAN * front.moved * p.pace * spread;
  const xx = p.column * (front.sideways ? source.h : source.w) / 2 * widening + swaying;
  const h = (start + (front.radius - start) * p.pace * spread) * (1 - BOW * p.column * p.column) + p.drift * front.flying * spread;
  const cs = Math.cos(front.tilt);
  const sn = Math.sin(front.tilt);
  out.x = front.ox + cs * xx + sn * h;
  out.y = front.oy + sn * xx - cs * h;
  out.a = a;
  return out;
}
function oklab(c) {
  const lin = (v) => {
    const x = v / 255;
    return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  };
  const [r, g, b] = [lin(c[0]), lin(c[1]), lin(c[2])];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

// vendor/liquid-glass/glass-wave-renderer.ts
var VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;
var BLUR_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uStep;
uniform float uSigma;
out vec4 outColor;
void main() {
  float r = ceil(uSigma * 3.0);
  vec4 acc = vec4(0.0);
  float wsum = 0.0;
  for (float i = -48.0; i <= 48.0; i += 1.0) {
    if (abs(i) > r) continue;
    float w = exp(-0.5 * i * i / (uSigma * uSigma));
    acc += texture(uTex, vUv + uStep * i) * w;
    wsum += w;
  }
  outColor = acc / wsum;
}`;
var COPY_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform float uLod;
out vec4 outColor;
void main() { outColor = textureLod(uTex, vUv, uLod); }`;
var MAIN_FRAG = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform vec2 uPx;
uniform float uF[19];
uniform sampler2D uC0;
uniform sampler2D uC1;
uniform sampler2D uC2;
uniform sampler2D uR0;
uniform sampler2D uR1;
uniform sampler2D uR2;
uniform int uContent;
uniform int uRevealed;
uniform int uLens;
uniform int uLive;
uniform int uSame;
uniform int uRound;
uniform float uFloor;
uniform float uRelease;
uniform float uAmplitude;
uniform float uLensWidth;
uniform float uAberration;
uniform float uBlur;
uniform float uBlurAhead;
uniform float uBlurBehind;
uniform float uNear;
uniform vec3 uPal[9];
uniform int uPalCount;
uniform vec3 uAhead;
uniform vec3 uBehind;
uniform float uLead;
uniform float uTail;
uniform float uStrength;
uniform float uRimWidth;
uniform float uRimSoftness;
uniform float uCorner;
uniform float uUneven;
uniform float uPulse;
uniform float uHairW;
uniform float uHairO;
uniform float uHairWhite;
uniform vec3 uLumps[${LUMPS}];
out vec4 outColor;

const float coverZone = ${COVER_ZONE.toFixed(1)};
const float PI = 3.14159265;

struct Field { float d; vec2 n; vec2 q; vec2 raw; float g; };

float heldAt(vec2 p) {
  if (uF[16] <= 0.0) return 1.0;
  return smoothstep(uF[16] * 0.9, uF[16] * 1.8, length(p - vec2(uF[0], uF[1])));
}

Field fieldAt(vec2 p) {
  vec2 raw = p - vec2(uF[0], uF[1]);
  float cs = cos(uF[14]), sn = sin(uF[14]);
  vec2 q = vec2(cs * raw.x + sn * raw.y, -sn * raw.x + cs * raw.y);
  float spine = uF[2], radius = uF[3], squash = uF[4], time = uF[5], swell = uF[7];
  float mx = q.x * squash;
  vec2 v = vec2(max(abs(mx) - spine, 0.0), q.y);
  float l = max(length(v), 1e-3);
  vec2 grad = vec2(v.x * sign(q.x) * squash, v.y) / l;
  float g = max(length(grad), 1e-3);
  float bend;
  if (uF[15] > 0.5) {
    float a = atan(q.y, q.x);
    bend = 0.62 * sin(2.0 * a + time * 1.1) + 0.38 * sin(3.0 * a - time * 1.5 + 1.7);
  } else {
    float s = mx * 0.0058;
    bend = 0.62 * sin(s + time * 1.1) + 0.38 * sin(s * 2.1 - time * 1.5 + 1.7);
  }
  vec2 n = grad / g;
  Field o;
  o.d = (l - radius) / g + swell * bend;
  o.n = vec2(cs * n.x - sn * n.y, sn * n.x + cs * n.y);
  o.q = q;
  o.raw = raw;
  o.g = g;
  return o;
}

/* The progressive blur, as the stacked blurred copies: near over sharp, far
   over that, each taking over where the last ends.

   Every read names its level. These calls sit inside branches that differ
   from one pixel to the next, where the derivatives a plain texture() picks
   its mip level from are undefined: along each branch's boundary it would
   read a far smaller level, and draw the boundary as a thin dotted line. */
vec3 side(sampler2D a, sampler2D b, sampler2D c, vec2 s, float tn, float tf) {
  vec2 uv = clamp(s, vec2(0.5), uSize - 0.5) / uSize;
  vec3 col = textureLod(a, uv, 0.0).rgb;
  if (tn > 0.0) col = mix(col, textureLod(b, uv, 0.0).rgb, tn);
  if (tf > 0.0) col = mix(col, textureLod(c, uv, 0.0).rgb, tf);
  return col;
}

const vec3 spectrum[5] = vec3[5](
  vec3(0.571, 0.0, 0.0), vec3(0.343, 0.206, 0.0), vec3(0.086, 0.588, 0.086), vec3(0.0, 0.206, 0.343), vec3(0.0, 0.0, 0.571)
);

vec3 lensed(int which, vec2 s, vec2 split, float tn, float tf) {
  if (dot(split, split) < 0.0625) {
    return which == 0 ? side(uC0, uC1, uC2, s, tn, tf) : side(uR0, uR1, uR2, s, tn, tf);
  }
  vec3 o = vec3(0.0);
  for (int i = 0; i < 5; i++) {
    float along = float(i) / 4.0 * 2.0 - 1.0;
    vec3 c = which == 0 ? side(uC0, uC1, uC2, s + split * along, tn, tf) : side(uR0, uR1, uR2, s + split * along, tn, tf);
    o += c * spectrum[i];
  }
  return o;
}

float continuousRectSDF(vec2 p, vec2 halfSize, float radius) {
  float a = min(radius * 1.528665, min(halfSize.x, halfSize.y));
  vec2 q = abs(p) - (halfSize - a);
  if (q.x <= 0.0 || q.y <= 0.0) return max(abs(p.x) - halfSize.x, abs(p.y) - halfSize.y);
  const float n = 3.26;
  vec2 u = q / a;
  float norm = pow(pow(u.x, n) + pow(u.y, n), 1.0 / n);
  vec2 gg = pow(u / max(norm, 1e-4), vec2(n - 1.0));
  return (norm - 1.0) * a / max(length(gg), 1e-3);
}

/* The area's edge: the continuous corners of an iOS screen, or the circular
   ones CSS draws. */
float edgeSDF(vec2 p, vec2 halfSize, float radius) {
  if (uRound == 0) return continuousRectSDF(p, halfSize, radius);
  float r = min(radius, min(halfSize.x, halfSize.y));
  vec2 q = abs(p) - (halfSize - r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec2 perimeterAt(vec2 p, vec2 halfSize, float r) {
  float ex = max(halfSize.x - r, 0.0);
  float ey = max(halfSize.y - r, 0.0);
  float arc = 0.5 * PI * r;
  float P = 4.0 * (ex + ey + arc);
  float ax = abs(p.x), ay = abs(p.y);
  if (ax > ex && ay > ey) {
    vec2 v = p - vec2(sign(p.x) * ex, sign(p.y) * ey);
    float a, base;
    if (p.x >= 0.0 && p.y < 0.0) { a = atan(v.x, -v.y); base = ex; }
    else if (p.x >= 0.0) { a = atan(v.y, v.x); base = ex + arc + 2.0 * ey; }
    else if (p.y >= 0.0) { a = atan(-v.x, v.y); base = 3.0 * ex + 2.0 * arc + 2.0 * ey; }
    else { a = atan(-v.y, -v.x); base = 3.0 * ex + 3.0 * arc + 4.0 * ey; }
    return vec2(base + r * clamp(a, 0.0, 0.5 * PI), P);
  }
  bool sideHit = ax > ex ? true : (ay > ey ? false : (halfSize.x - ax) < (halfSize.y - ay));
  if (sideHit) return vec2(p.x >= 0.0 ? ex + arc + (p.y + ey) : 3.0 * ex + 3.0 * arc + 2.0 * ey + (ey - p.y), P);
  return vec2(p.y < 0.0 ? (p.x >= 0.0 ? p.x : P + p.x) : ex + 2.0 * arc + 2.0 * ey + (ex - p.x), P);
}

float rimThickness(float s, float P) {
  float t = 0.08;
  for (int i = 0; i < ${LUMPS}; i++) {
    float ds = s - uLumps[i].x;
    ds -= P * floor(ds / P + 0.5);
    float k = ds / uLumps[i].y;
    t += uLumps[i].z * exp(-k * k);
  }
  return t / 1.0498;
}

float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))) - 0.5; }

vec3 paletteAt(float u) {
  float x = fract(u) * float(uPalCount);
  int i = min(int(x), uPalCount - 1);
  int j = i + 1 == uPalCount ? 0 : i + 1;
  float m = fract(x);
  m = m * m * (3.0 - 2.0 * m);
  return mix(uPal[i], uPal[j], m);
}

vec3 oklabToSRGB(vec3 c) {
  float l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
  float m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
  float s = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
  l = l * l * l; m = m * m * m; s = s * s * s;
  vec3 lin = clamp(vec3(
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
  ), 0.0, 1.0);
  return mix(12.92 * lin, 1.055 * pow(lin, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), lin));
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uPx.y - gl_FragCoord.y) * (uSize.x / uPx.x);

  if (uLive == 0) {
    outColor = vec4(uRevealed == 1 ? textureLod(uR0, p / uSize, 0.0).rgb : textureLod(uC0, p / uSize, 0.0).rgb, 1.0);
    return;
  }

  Field w = fieldAt(p);
  float energy = uF[6], gravity = uF[10];
  float held = heldAt(p);

  // \u2500\u2500\u2500 The two screens, through the swell (waveLens) \u2500\u2500\u2500
  vec2 s = p;
  vec2 split = vec2(0.0);
  if (uLens == 1) {
    float u = w.d / (uLensWidth * (w.d > 0.0 ? 0.85 : 1.5));
    float lift = exp(-u * u);
    float r = max(length(w.raw), 1.0);
    vec2 swollen = w.n * energy * uAmplitude * lift * held;
    vec2 inward = w.raw / r;
    s = p - swollen + inward * gravity * exp(-r / 900.0) * held;
    split = (swollen - inward * gravity * exp(-r / 240.0) * held) * uAberration;
  }
  // The progressive blur, read where the pixel is (waveBlurMask).
  float bu = w.d / (w.d > 0.0 ? uBlurAhead : uBlurBehind);
  float radius = energy * uBlur * exp(-bu * bu) * held;
  float tn = clamp(radius / max(uNear, 1e-3), 0.0, 1.0);
  tn = tn * tn * (3.0 - 2.0 * tn);
  float tf = clamp((radius - uNear) / max(uBlur - uNear, 1e-3), 0.0, 1.0);
  tf = tf * tf * (3.0 - 2.0 * tf);

  float cover = 1.0;
  if (uContent == 1 && uF[17] > 0.5) cover = smoothstep(-coverZone, coverZone, w.d);
  if (uContent == 0) cover = 0.0;

  // How much of this pixel the canvas owns. All of it when opaque; over a
  // page, only what the wave changes: where the lens moves, splits or blurs
  // the screen, and where the revealed screen has taken over from the
  // content the page is still showing. Each reaches 1 well before its
  // effect can be seen, so the hand-over to the page has no seam.
  float own = uFloor;
  if (own < 1.0) {
    float moved = max(smoothstep(0.03, 0.4, length(s - p)), smoothstep(0.03, 0.4, length(split)));
    own = max(own, max(moved, smoothstep(0.0, 0.6, radius)));
    // (Ours, for a whole page: behind the front the page itself is the revealed screen already, so
    // the canvas lets go of it uRelease points behind the front. 0: it keeps all of it, as the package does.)
    float kept = uRelease > 0.0 ? smoothstep(-uRelease - 40.0, -uRelease, w.d) : 1.0;
    if (uSame == 0 && uContent == 1) own = max(own, (1.0 - smoothstep(0.9, 1.0, cover)) * kept);
  }

  vec3 col = vec3(0.0);
  if (own > 0.0) {
    if (uSame == 1) {
      col = lensed(0, s, split, tn, tf);
    } else {
      bool showRevealed = uRevealed == 1 && w.d <= coverZone + 6.0 && cover < 1.0;
      if (showRevealed) col = lensed(1, s, split, tn, tf);
      if (cover > 0.0) col = mix(col, lensed(0, s, split, tn, tf), cover);
    }
  }

  // \u2500\u2500\u2500 The colour (waveBand) \u2500\u2500\u2500
  float d = w.d, time = uF[5], glow = uF[11], rim = uF[13];
  vec2 c = p - uSize * 0.5;
  float inset = max(-edgeSDF(c, uSize * 0.5, uCorner), 0.0);
  bool nearEdge = rim > 0.0 && inset < max(uRimWidth * 2.2 * (1.0 + 1.9 * uUneven), uHairW * 0.5 + 0.75);
  if (glow <= 0.0 && !nearEdge) {
    outColor = vec4((col + dither(gl_FragCoord.xy) / 255.0) * own, own);
    return;
  }
  bool ring = uF[15] > 0.5;
  float turn = atan(w.q.y, w.q.x);
  float along = w.q.x * 0.0068;
  float lobes = ring
    ? 0.5 + 0.5 * sin(2.0 * turn + time * 1.4) * cos(turn - time * 0.7 + 1.2)
    : 0.5 + 0.5 * sin(along * 1.3 + time * 1.4) * cos(along * 0.6 - time * 0.7 + 1.2);
  float bandA = 0.0;
  if (glow > 0.0 && d < uLead) {
    if (d >= 0.0) {
      float k = 1.0 - d / uLead;
      bandA = k * k * k * (k * (k * 6.0 - 15.0) + 10.0);
    } else {
      bandA = pow(1.0 - clamp(-d / (uTail * mix(0.6, 1.3, lobes)), 0.0, 1.0), 2.3);
    }
    bandA *= glow * uStrength * mix(0.6, 1.0, exp(-inset / 140.0)) * held;
  }
  float aroundA = atan(c.y / uSize.y, c.x / uSize.x);
  float rimA = 0.0;
  float hairA = 0.0;
  float shimmer = 0.5;
  if (nearEdge) {
    vec2 edge = perimeterAt(c, uSize * 0.5, uCorner);
    float thickness = 1.0;
    if (uUneven > 0.0) thickness = max(1.0 + (rimThickness(edge.x, edge.y) - 1.0) * uUneven, 0.04);
    float hk = inset / (uRimWidth * thickness);
    float hug = exp(-hk * hk);
    float reached = 1.0 - smoothstep(-uLead * 0.7, uLead * 0.5, d);
    float kept = smoothstep(-uRimSoftness, uRimSoftness, d + (uF[3] - uF[12]) / w.g);
    shimmer = 0.5 + 0.5 * sin(time * 3.4 - edge.x / edge.y * 4.0 * PI);
    rimA = hug * reached * kept * rim * mix(1.0, 0.7 + 0.3 * shimmer, uPulse);
    if (uHairW > 0.0) {
      float line = 1.0 - smoothstep(uHairW * 0.5, uHairW * 0.5 + 0.75, inset);
      float hairKept = smoothstep(-uRimSoftness, uRimSoftness, d + (uF[3] - uF[18]) / w.g);
      hairA = line * reached * hairKept * rim * uHairO
        * mix(0.5, 1.0, smoothstep(0.1, 1.5, thickness))
        * mix(1.0, 0.55 + 0.45 * shimmer, uPulse);
    }
  }
  float a = 1.0 - (1.0 - bandA) * (1.0 - rimA);
  float total = 1.0 - (1.0 - a) * (1.0 - hairA);
  if (total <= 0.0005) {
    outColor = vec4((col + dither(gl_FragCoord.xy) / 255.0) * own, own);
    return;
  }
  float flow = 0.62 + (ring ? turn / (2.0 * PI) : along * 0.2) + time * 0.13 + d * 0.0015 + (ring ? 0.0 : 0.05 * sin(w.q.y * 0.009 + time));
  vec3 lab = paletteAt(flow);
  lab = mix(lab, uAhead, 0.5 * exp(-pow(abs((d - 30.0) / 50.0), 2.0)));
  lab = mix(lab, uBehind, 0.5 * exp(-pow(abs((d + 84.0) / 72.0), 2.0)));
  lab.yz *= 1.22;
  lab = mix(lab, vec3(0.99, 0.0, 0.0), 0.7 * exp(-pow(abs((d + 8.0) / 26.0), 2.0)));
  vec3 rimLab = paletteAt(aroundA / (2.0 * PI) + time * (0.12 + 0.25 * uPulse) + inset * 0.0012);
  rimLab.yz *= 1.1;
  lab = mix(lab, rimLab, rimA / (rimA + bandA + 1e-4));
  vec3 rgb = oklabToSRGB(lab);
  if (hairA > 0.0) {
    vec3 hair = mix(oklabToSRGB(rimLab), vec3(1.0), uHairWhite * (0.5 + 0.5 * shimmer));
    rgb = (rgb * a * (1.0 - hairA) + hair * hairA) / total;
  }
  float noise = dither(gl_FragCoord.xy) * 2.0 / 255.0;
  // The colour over the screens, as the band view over the transition \u2014
  // premultiplied, so it lies as well over the page where the canvas is clear.
  float over = clamp(total + noise, 0.0, 1.0);
  outColor = vec4(col * own * (1.0 - over) + clamp(rgb + noise, 0.0, 1.0) * over, 1.0 - (1.0 - own) * (1.0 - over));
}`;
var DOT_VERT = `#version 300 es
in vec3 aDot;
uniform vec2 uSize;
uniform float uPoint;
out float vA;
void main() {
  vec2 clip = vec2(aDot.x / uSize.x * 2.0 - 1.0, 1.0 - aDot.y / uSize.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
  gl_PointSize = uPoint;
  vA = aDot.z;
}`;
var DOT_FRAG = `#version 300 es
precision highp float;
in float vA;
uniform float uScale;
uniform float uPoint;
out vec4 outColor;
void main() {
  float a = fract(vA);
  float size = floor(vA) / 10.0;
  float r = length(gl_PointCoord - 0.5) * uPoint;
  float edge = size * uScale * 0.5;
  float cov = clamp(edge - r + 0.5, 0.0, 1.0);
  outColor = vec4(vec3(1.0) * a * cov, a * cov);
}`;
function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(`${type === gl.VERTEX_SHADER ? "vertex" : "fragment"} shader: ${gl.isContextLost() ? "context lost" : gl.getShaderInfoLog(sh)}`);
  }
  return sh;
}
function program(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(p, 0, "aPos");
  gl.bindAttribLocation(p, 0, "aDot");
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "link");
  const cache = /* @__PURE__ */ new Map();
  const loc = (name) => {
    if (!cache.has(name)) cache.set(name, gl.getUniformLocation(p, name));
    return cache.get(name);
  };
  return { p, loc };
}
var SCREEN_UNIFORMS = ["uC0", "uC1", "uC2", "uR0", "uR1", "uR2"];
var NEAR = 7;
function pixelSize(source) {
  const s = source;
  return {
    w: s.naturalWidth || s.videoWidth || s.displayWidth || s.width || 1,
    h: s.naturalHeight || s.videoHeight || s.displayHeight || s.height || 1
  };
}
var WaveRenderer = class {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.alpha = !!options.alpha;
    const gl = canvas.getContext("webgl2", {
      antialias: false,
      premultipliedAlpha: true,
      alpha: this.alpha,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false
    });
    this.ok = !!gl;
    this.gl = gl;
    if (!gl) {
      this.quad = this.dots = null;
      this.main = this.blur = this.copy = this.dot = null;
      return;
    }
    this.main = program(gl, VERT, MAIN_FRAG);
    this.blur = program(gl, VERT, BLUR_FRAG);
    this.copy = program(gl, VERT, COPY_FRAG);
    this.dot = program(gl, DOT_VERT, DOT_FRAG);
    this.quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.dots = gl.createBuffer();
  }
  gl;
  quad;
  dots;
  main;
  blur;
  copy;
  dot;
  screens = { content: null, revealed: null };
  blank = null;
  sizePt = { w: 1, h: 1 };
  farBlur = -1;
  /* Reused every frame, so a wave allocates nothing as it plays. */
  field = new Float32Array(19);
  dotsSize = 0;
  pal = new Float32Array(27);
  palKey = null;
  ahead = new Float32Array(3);
  behind = new Float32Array(3);
  alpha;
  ok;
  /** True once the browser has taken the context away; make a new renderer
      on the canvas when `webglcontextrestored` fires. */
  get lost() {
    return !this.ok || this.gl.isContextLost();
  }
  /** The largest picture a screen can hold, per side, in pixels. */
  get maxTextureSize() {
    return this.ok ? this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE) : 0;
  }
  /** Whether a screen has been given for this slot. */
  has(which) {
    return !!this.screens[which];
  }
  texture(w, h, source, mip = false) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  }
  target(w, h) {
    const gl = this.gl;
    const tex = this.texture(w, h);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, w, h };
  }
  drop(t) {
    if (!t) return;
    this.gl.deleteTexture(t.tex);
    this.gl.deleteFramebuffer(t.fb);
  }
  quadDraw(prog) {
    const gl = this.gl;
    gl.useProgram(prog.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  /** A blurred copy of `sharp` into `into` (made, or remade at a new size):
      downsampled so the kernel stays short, then blurred along x and y.
      `sigmaPt` is the blur radius in points. */
  blurred(sharp, w, h, sigmaPt, into) {
    const gl = this.gl;
    const pxPerPt = w / this.sizePt.w;
    const sigmaPx = sigmaPt * pxPerPt;
    const f = Math.max(1, Math.round(sigmaPx / 5));
    const dw = Math.max(1, Math.round(w / f));
    const dh = Math.max(1, Math.round(h / f));
    let small = into;
    if (!small || small.w !== dw || small.h !== dh) {
      this.drop(small);
      small = this.target(dw, dh);
    }
    const tmp = this.scratch(dw, dh);
    gl.viewport(0, 0, dw, dh);
    gl.bindFramebuffer(gl.FRAMEBUFFER, small.fb);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sharp);
    gl.useProgram(this.copy.p);
    gl.uniform1i(this.copy.loc("uTex"), 0);
    gl.uniform1f(this.copy.loc("uLod"), Math.log2(f));
    this.quadDraw(this.copy);
    const sigma = sigmaPx / f;
    gl.useProgram(this.blur.p);
    gl.uniform1i(this.blur.loc("uTex"), 0);
    gl.uniform1f(this.blur.loc("uSigma"), Math.max(sigma, 0.01));
    gl.bindFramebuffer(gl.FRAMEBUFFER, tmp.fb);
    gl.bindTexture(gl.TEXTURE_2D, small.tex);
    gl.uniform2f(this.blur.loc("uStep"), 1 / dw, 0);
    this.quadDraw(this.blur);
    gl.bindFramebuffer(gl.FRAMEBUFFER, small.fb);
    gl.bindTexture(gl.TEXTURE_2D, tmp.tex);
    gl.uniform2f(this.blur.loc("uStep"), 0, 1 / dh);
    this.quadDraw(this.blur);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return small;
  }
  /** A scratch target per size, kept for the next blur. */
  scratches = /* @__PURE__ */ new Map();
  scratch(w, h) {
    const key = `${w}x${h}`;
    let t = this.scratches.get(key);
    if (!t) {
      t = this.target(w, h);
      this.scratches.set(key, t);
    }
    return t;
  }
  /** A screen — any picture WebGL can read, drawn at the backing resolution —
        with its blurred copies. `widthPt` × `heightPt` is the wave's area.
  
        With only the content given, both sides of the wave show it, as both
        sides of the app's wave show the same morphing view; give the revealed
        screen too and the wave carries one into the other. Called again while
        a screen changes: the textures are refilled in place. */
  setScreen(source, widthPt, heightPt, blurPt, which = "content") {
    if (!this.ok) return;
    const gl = this.gl;
    const { w, h } = pixelSize(source);
    this.sizePt.w = widthPt;
    this.sizePt.h = heightPt;
    let s = this.screens[which];
    if (s && (s.w !== w || s.h !== h)) {
      this.dropScreen(s);
      s = null;
    }
    if (!s) {
      s = { sharp: this.texture(w, h, source, true), near: null, far: null, w, h };
    } else {
      gl.bindTexture(gl.TEXTURE_2D, s.sharp);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    s.near = this.blurred(s.sharp, s.w, s.h, NEAR, s.near);
    s.far = this.blurred(s.sharp, s.w, s.h, Math.max(blurPt, NEAR), s.far);
    this.screens[which] = s;
    this.farBlur = blurPt;
  }
  /** The wave's area in points, where no screen has said it: a renderer
      over a page can draw the colour alone. */
  setSize(widthPt, heightPt) {
    this.sizePt.w = Math.max(widthPt, 1);
    this.sizePt.h = Math.max(heightPt, 1);
  }
  /** Lets a screen go: the revealed one, to go back to one screen on both
      sides, or the content, to draw the colour alone. */
  clearScreen(which) {
    if (!this.ok) return;
    this.dropScreen(this.screens[which]);
    this.screens[which] = null;
  }
  dropScreen(s) {
    if (!s) return;
    this.gl.deleteTexture(s.sharp);
    this.drop(s.near);
    this.drop(s.far);
  }
  /** Writes `source` over part of a screen, its top left corner at pixel
      (x, y): a part of the element that changes while the wave is out, such
      as a canvas animating under it. Call `reblur` once the frame's patches
      are in, so the blurred copies carry them too. */
  patchScreen(which, source, x, y) {
    if (!this.ok) return;
    const s = this.screens[which];
    if (!s) return;
    const { w, h } = pixelSize(source);
    if (x < 0 || y < 0 || x + w > s.w || y + h > s.h) return;
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, s.sharp);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  /** Remakes a screen's blurred copies from its sharp one, after patches. */
  reblur(which) {
    if (!this.ok) return;
    const s = this.screens[which];
    if (!s) return;
    s.near = this.blurred(s.sharp, s.w, s.h, NEAR, s.near);
    s.far = this.blurred(s.sharp, s.w, s.h, Math.max(this.farBlur, NEAR), s.far);
  }
  /** Remake the far copies when the style's blur radius moves. */
  setBlur(blurPt) {
    if (!this.ok || blurPt === this.farBlur) return;
    this.farBlur = blurPt;
    for (const s of [this.screens.content, this.screens.revealed]) {
      if (s) s.far = this.blurred(s.sharp, s.w, s.h, Math.max(blurPt, NEAR), s.far);
    }
  }
  /** Empties the canvas: over a page, the page alone shows. */
  clear() {
    if (!this.ok) return;
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  /** A single clear texel, bound where a screen is missing. */
  blankTexture() {
    if (!this.blank) {
      const gl = this.gl;
      this.blank = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.blank);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    }
    return this.blank;
  }
  /** One frame. `front` null draws the content at rest — or, over a page,
        nothing: the page is the picture.
  
        Without a content screen an opaque renderer has nothing to draw; one
        over a page draws the colour, the rim and the dots alone. */
  render(front, style, lumps, dots, options = {}) {
    if (!this.ok) return;
    const content = this.screens.content;
    if (!content && !this.alpha) return;
    if (!front && this.alpha) {
      this.clear();
      return;
    }
    const revealed = options.same ? content : this.screens.revealed ?? content;
    const gl = this.gl;
    const pw = this.canvas.width;
    const ph = this.canvas.height;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, pw, ph);
    gl.disable(gl.BLEND);
    const m = this.main;
    gl.useProgram(m.p);
    const blank = content ? null : this.blankTexture();
    for (let i = 0; i < 6; i++) {
      const s = i < 3 ? content : revealed;
      const t = !s ? blank : i % 3 === 0 ? s.sharp : i % 3 === 1 ? s.near.tex : s.far.tex;
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(m.loc(SCREEN_UNIFORMS[i]), i);
    }
    gl.uniform2f(m.loc("uSize"), this.sizePt.w, this.sizePt.h);
    gl.uniform2f(m.loc("uPx"), pw, ph);
    const live = !!front;
    gl.uniform1i(m.loc("uLive"), live ? 1 : 0);
    if (!front) {
      gl.uniform1i(m.loc("uRevealed"), 0);
      this.quadDraw(m);
      return;
    }
    const gain = content ? Math.min(Math.max(options.gain ?? 1, 0), 1) : 0;
    const energy = front.energy * gain;
    const gravity = front.gravity * gain;
    const f = this.field;
    f[0] = front.ox;
    f[1] = front.oy;
    f[2] = front.spine;
    f[3] = front.radius;
    f[4] = front.squash;
    f[5] = front.time;
    f[6] = energy;
    f[7] = front.swell;
    f[8] = front.width;
    f[9] = front.height;
    f[10] = gravity;
    f[11] = front.glow;
    f[12] = front.clearRadius;
    f[13] = front.rim;
    f[14] = front.tilt;
    f[15] = front.ring ? 1 : 0;
    f[16] = front.hold;
    f[17] = front.launched ? 1 : 0;
    f[18] = front.hairClearRadius;
    gl.uniform1fv(m.loc("uF"), f);
    const acting = energy > 0;
    gl.uniform1i(m.loc("uContent"), front.hasCleared ? 0 : 1);
    gl.uniform1i(m.loc("uRevealed"), front.launched ? 1 : 0);
    gl.uniform1i(m.loc("uLens"), acting || gravity > 0 ? 1 : 0);
    gl.uniform1i(m.loc("uSame"), options.same || revealed === content ? 1 : 0);
    gl.uniform1i(m.loc("uRound"), options.round ? 1 : 0);
    gl.uniform1f(m.loc("uFloor"), Math.min(Math.max(options.floor ?? (this.alpha ? 0 : 1), 0), 1));
    gl.uniform1f(m.loc("uRelease"), Math.max(options.release ?? 0, 0));
    gl.uniform1f(m.loc("uAmplitude"), style.amplitude);
    gl.uniform1f(m.loc("uLensWidth"), style.lensWidth);
    gl.uniform1f(m.loc("uAberration"), style.aberration);
    gl.uniform1f(m.loc("uBlur"), acting ? Math.max(style.blur, NEAR) : 0);
    gl.uniform1f(m.loc("uBlurAhead"), style.blurAhead);
    gl.uniform1f(m.loc("uBlurBehind"), style.blurBehind);
    gl.uniform1f(m.loc("uNear"), NEAR);
    const colors = Math.min(style.palette.colors.length, 9);
    if (this.palKey !== style.palette) {
      this.palKey = style.palette;
      for (let i = 0; i < colors; i++) this.pal.set(oklab(style.palette.colors[i]), i * 3);
      this.ahead.set(oklab(style.palette.ahead));
      this.behind.set(oklab(style.palette.behind));
    }
    gl.uniform3fv(m.loc("uPal"), this.pal);
    gl.uniform1i(m.loc("uPalCount"), Math.max(colors, 1));
    gl.uniform3fv(m.loc("uAhead"), this.ahead);
    gl.uniform3fv(m.loc("uBehind"), this.behind);
    gl.uniform1f(m.loc("uLead"), style.lead);
    gl.uniform1f(m.loc("uTail"), style.tail);
    gl.uniform1f(m.loc("uStrength"), style.strength);
    gl.uniform1f(m.loc("uRimWidth"), style.rimWidth);
    gl.uniform1f(m.loc("uRimSoftness"), style.rimSoftness);
    gl.uniform1f(m.loc("uCorner"), style.cornerRadius);
    gl.uniform1f(m.loc("uUneven"), style.rimUnevenness);
    gl.uniform1f(m.loc("uPulse"), style.rimPulse);
    gl.uniform1f(m.loc("uHairW"), style.hairlineWidth);
    gl.uniform1f(m.loc("uHairO"), style.hairlineOpacity);
    gl.uniform1f(m.loc("uHairWhite"), style.hairlineWhite);
    gl.uniform3fv(m.loc("uLumps"), lumps);
    this.quadDraw(m);
    if (dots && dots.count > 0) {
      const d = this.dot;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(d.p);
      gl.uniform2f(d.loc("uSize"), this.sizePt.w, this.sizePt.h);
      const scale = pw / this.sizePt.w;
      gl.uniform1f(d.loc("uScale"), scale);
      gl.uniform1f(d.loc("uPoint"), Math.ceil((style.particleSize + 1) * scale) + 2);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dots);
      if (this.dotsSize < dots.data.length) {
        gl.bufferData(gl.ARRAY_BUFFER, dots.data.byteLength, gl.DYNAMIC_DRAW);
        this.dotsSize = dots.data.length;
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, dots.data, 0, dots.count * 3);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.POINTS, 0, dots.count);
      gl.disable(gl.BLEND);
    }
  }
  /** Draws a frame nobody sees. A driver puts off the last of the work on a
      program until it first draws with it, and that would otherwise land in
      the first frame of the first wave. Call it with the screens in, at
      rest: the canvas is left clear. */
  prime(front, style, lumps, dots, options = {}) {
    if (!this.ok) return;
    const gl = this.gl;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, 1, 1);
    this.render(front, style, lumps, dots, options);
    gl.disable(gl.SCISSOR_TEST);
    this.clear();
  }
  /* Frees the textures and programs, but keeps the context: React's strict
     mode mounts the same canvas again straight after, and a lost context
     would not come back. The canvas going away frees it. */
  dispose() {
    if (!this.ok) return;
    const gl = this.gl;
    this.dropScreen(this.screens.content);
    this.dropScreen(this.screens.revealed);
    this.screens = { content: null, revealed: null };
    if (this.blank) gl.deleteTexture(this.blank);
    this.blank = null;
    for (const t of this.scratches.values()) this.drop(t);
    this.scratches.clear();
    for (const p of [this.main, this.blur, this.copy, this.dot]) gl.deleteProgram(p.p);
    gl.deleteBuffer(this.quad);
    gl.deleteBuffer(this.dots);
  }
};

// vendor/liquid-glass/glass-sweep.ts
var FROM = ["top", "bottom", "left", "right", "center"];
var SWEEP = {
  look: "wave",
  wave: {},
  letGo: 240,
  from: "top",
  colors: null,
  edge: 0,
  tones: 1,
  soft: 0,
  dusk: 0,
  wake: 600,
  line: 30,
  dots: 0.5,
  linger: 0.5,
  drag: 0.2,
  dragCurve: 3,
  dragHaze: 1,
  warm: 3e3,
  gather: 1500,
  hold: 1.35,
  strike: 1.8,
  sink: 0,
  beat: 0,
  snap: 700,
  ripple: 1,
  rippleRun: 900,
  release: 1200,
  run: 1700,
  ramp: 140,
  peek: 0.08,
  tight: 15,
  curve: 0.4,
  alpha: 1.1,
  brightness: 1.8,
  dim: 1.8,
  swell: 0.3,
  palette: {
    a: [0.3868, 0.4775, 0.9051],
    b: [0.3987, 0.2431, 0.0931],
    c: [0.5, 0.5, 0.5],
    d: [0.4333, 0.0268, 0.7671]
  }
};
var SWEEP_CSS = `
html[data-sweep] { view-transition-name: root !important; }
html[data-sweep] [data-sweep-unnamed] { view-transition-name: none !important; }
html[data-sweep] [data-glass-gather] { view-transition-name: sweep-lean !important; }
html[data-sweep] [data-sweep-band] { view-transition-name: sweep-band !important; }
html[data-sweep] [data-sweep-kept] { view-transition-name: sweep-keep !important; }
@keyframes sweep-hold { from { opacity: 1; } to { opacity: 1; } }
html[data-sweep]::view-transition { pointer-events: none; }
html[data-sweep]::view-transition-group(*) { animation: sweep-hold 86400s linear both; }
html[data-sweep]::view-transition-image-pair(*) { isolation: auto; }
html[data-sweep]::view-transition-old(*),
html[data-sweep]::view-transition-new(*) { animation: none; mix-blend-mode: normal; opacity: 1; }
html[data-sweep]::view-transition-old(root) { z-index: 2; }
html[data-sweep]::view-transition-new(root) { z-index: 1; }
html[data-sweep]::view-transition-group(sweep-lean) { z-index: 2147483645; }
html[data-sweep]::view-transition-group(sweep-band) { z-index: 2147483646; }
html[data-sweep]::view-transition-group(sweep-keep) { z-index: 2147483647; }
html[data-sweep]::view-transition-old(sweep-lean),
html[data-sweep]::view-transition-old(sweep-band),
html[data-sweep]::view-transition-old(sweep-keep) { display: none; }
html[data-sweep]::view-transition-old(sweep-keep):only-child { display: block; }
`;
var FREEZE = 200;
var INPUT2 = ["pointerdown", "wheel", "keydown"];
var VERTEX4 = `
attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`;
var FRAGMENT4 = `
precision mediump float;
uniform vec2  uRes;
uniform float uTime;
uniform float uProgress;    // 0..1 along the travel
uniform float uAlpha;
uniform float uTight;
uniform vec2  uTravel;      // where the crest starts and ends, in screens from the side it leaves
uniform float uFrom;        // 0 top, 1 bottom, 2 left, 3 right, 4 a ring from uOrigin
uniform vec2  uOrigin;      // where the ring opens, in pixels from the top left corner
uniform float uEdge;        // how far in from the edges its colour is left, in pixels (0: none)
uniform float uWake;        // how long the wake behind the front is, in pixels (0: a crest)
uniform float uLine;        // how thick the pale line at the front is, in pixels
uniform float uDots;        // how many specks of light the wake carries, 0..1
uniform float uDpr;
uniform float uLinger;      // how far past an edge the front is when its colour has gone, in screens
uniform vec4  uUnder;       // what a ring comes out from under: its centre and half size, in pixels (no size: nothing)
uniform float uUnderR;      // its corner radius, in pixels
uniform float uUnderA;      // 0..1, how much of it is still kept clear of the band
uniform float uDusk;        // 0..1, how much the page away from uOrigin darkens (while it leans in)
uniform float uTones;       // how far the colours run across the band and along it
uniform float uStops;       // 1: four colours of its own, 0: the palette
uniform vec3  uC0;
uniform vec3  uC1;
uniform vec3  uC2;
uniform vec3  uC3;
uniform float uHue;
uniform float uBrightness;
uniform float uSwell;
uniform float uCurve;       // how far the ends trail the middle, in screen heights
uniform float uCenter;      // where the curve centres, 0..1 across
uniform vec3  uPalA;
uniform vec3  uPalB;
uniform vec3  uPalC;
uniform vec3  uPalD;

#define PI 3.14159265359

vec3 pal(float t) {
  if (uStops < 0.5) return uPalA + uPalB * cos(2.0 * PI * (uPalC * t + uPalD));
  // Four colours in a ring, each run into the next.
  float f = fract(t) * 4.0;
  float k = smoothstep(0.0, 1.0, fract(f));
  if (f < 1.0) return mix(uC0, uC1, k);
  if (f < 2.0) return mix(uC1, uC2, k);
  if (f < 3.0) return mix(uC2, uC3, k);
  return mix(uC3, uC0, k);
}

// The page under the band darkens a little while it leans in, least at the point it leans towards.
vec4 dusked(vec4 c) {
  if (uDusk <= 0.0) return c;
  vec2 at = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  float near = exp(-distance(at, uOrigin) / (0.45 * min(uRes.x, uRes.y)));
  return vec4(c.rgb, c.a + (1.0 - c.a) * uDusk * (1.0 - near));
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 s = vec2(uv.x, 1.0 - uv.y);   // from the top left corner
  // What a ring comes out from under is left clear: the band is drawn around it, not over it.
  float clear = 1.0;
  if (uUnder.z > 0.0) {
    vec2 q = abs(s * uRes - uUnder.xy) - uUnder.zw + uUnderR;
    float edge = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uUnderR;
    clear = mix(1.0, smoothstep(-0.5 * uDpr, 0.5 * uDpr, edge), uUnderA);
  }
  float pos = uTravel.x + uProgress * (uTravel.y - uTravel.x);
  float cross = s.x;
  float unit = uRes.y;   // what d is measured in, in pixels
  float d;
  if (uFrom > 3.5) {
    // A ring: how far out from where it opened, in screen heights.
    d = distance(s * uRes, uOrigin) / uRes.y - pos;
  } else {
    // A band: away from the side it leaves, down the screen from the top.
    bool sideways = uFrom > 1.5;
    float axis = sideways ? s.x : s.y;
    if (sideways) cross = s.y;
    if (mod(uFrom, 2.0) > 0.5) axis = 1.0 - axis;
    float shape = sideways ? uRes.x / uRes.y : uRes.y / uRes.x;
    if (sideways) unit = uRes.x;

    // The ends trail the middle on a parabola.
    float c = (cross - uCenter) / 0.5;
    float cc = clamp(c, -1.0, 1.0);
    d = axis - pos + uCurve * cc * cc;
    // Measured square to the band, not along its travel: its slanted ends would come out thinner.
    // Past the end of the curve (a band centred on something near a side of the screen runs
    // straight from there on) the measure is let go over a quarter of the screen, not at once:
    // the band would change its width along a line.
    float bend = 2.0 * uCurve * cc / 0.5 * (1.0 - smoothstep(1.0, 1.5, abs(c))) * shape;
    d /= sqrt(1.0 + bend * bend);
  }
  if (uWake > 0.5 && uStops > 0.5) {
    // A front with a wake. From the front back: a pale line, the light colour, the vivid one,
    // then the deep one thinning out; ahead of it, a faint dark haze.
    float far = d * unit;
    vec2 at = s * uRes;
    float turn = uFrom > 3.5 ? atan(at.y - uOrigin.y, at.x - uOrigin.x) / (2.0 * PI) : cross;
    float uneven = 1.0 + uTones * (sin(turn * 2.0 * PI * 3.0 + uTime * 0.6) * 0.18 + sin(turn * 2.0 * PI * 7.0 - uTime * 0.4) * 0.08);
    float b = max(-far, 0.0) / (uWake * uneven);
    float a = max(far, 0.0) / (uWake * 0.3);
    vec3 wakeCol = b < 0.07 ? mix(uC3, uC2, b / 0.07) : b < 0.22 ? mix(uC2, uC1, (b - 0.07) / 0.15) : mix(uC1, uC0, clamp((b - 0.22) / 0.4, 0.0, 1.0));
    float wakeA = step(far, 0.0) * min(0.9 * exp(-b * 4.5) + 0.35 * (1.0 - smoothstep(0.35, 1.0, b)), 1.0);
    float hazeA = step(0.0, far) * 0.45 * exp(-a * a * 1.6);
    vec3 rgb = uC0 * 0.45 * hazeA + wakeCol * wakeA;
    float alpha = hazeA + wakeA;

    // Specks of light in the wake, each in a cell of its own, coming and going.
    vec2 cell = floor(at / (16.0 * uDpr));
    float h = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
    vec2 spot = (cell + 0.2 + 0.6 * vec2(fract(h * 17.0), fract(h * 71.0))) * 16.0 * uDpr;
    float speck = step(1.0 - uDots * 0.35, h) * (1.0 - smoothstep(0.5 * uDpr, 1.5 * uDpr, distance(at, spot)));
    speck *= (0.5 + 0.5 * sin(uTime * 3.0 + h * 40.0)) * step(far, 0.0) * (1.0 - smoothstep(0.1, 1.0, b));
    rgb = rgb * (1.0 - speck) + vec3(speck);
    alpha = alpha * (1.0 - speck) + speck;

    // The colour it leaves on the edges of the screen: pale as it arrives, then vivid, then deep, then gone.
    float behindIt = max(-d, 0.0);
    float inset = min(min(at.x, uRes.x - at.x), min(at.y, uRes.y - at.y)) / max(uEdge, 1.0);
    float age = clamp(behindIt / uLinger, 0.0, 1.0);
    vec3 rimCol = age < 0.12 ? mix(uC3, uC2, age / 0.12) : age < 0.4 ? mix(uC2, uC1, (age - 0.12) / 0.28) : mix(uC1, uC0, (age - 0.4) / 0.6);
    rimCol = mix(rimCol, uC0, clamp(inset * 0.6, 0.0, 1.0));
    float rimA = exp(-inset * inset) * smoothstep(0.0, 0.04, behindIt) * (1.0 - smoothstep(0.55, 1.0, age)) * step(0.5, uEdge);
    rgb = rgb * (1.0 - rimA) + rimCol * rimA;
    alpha = alpha * (1.0 - rimA) + rimA;

    // The line at the front, over all of it.
    float line = 0.85 * exp(-far * far / (uLine * uLine));
    rgb = rgb * (1.0 - line) + mix(uC3, vec3(1.0), 0.6) * line;
    alpha = alpha * (1.0 - line) + line;

    float k = min(uAlpha, 1.0);
    gl_FragColor = dusked(vec4(rgb * uBrightness * k, alpha * k) * clear);
    return;
  }

  float band = exp(-d * d * uTight);

  // The slope of the crest, as if it stood up from the page: the colours turn with it.
  float slope = -2.0 * d * uTight * band;
  vec3 N = normalize(vec3(0.0, -slope * 0.18, 1.0));

  // A short, faint wake behind the crest, and a halo while it is mid-screen.
  float behind = max(-d, 0.0);
  float trail = smoothstep(0.0, 0.08, behind) * (1.0 - smoothstep(0.12, 0.65, behind)) * 0.10;
  float halo = exp(-d * d * 2.5) * 0.05 * 4.0 * uProgress * (1.0 - uProgress);
  // The colour it leaves on the edges of the screen, where it has passed.
  vec2 px = s * uRes;
  float inset = min(min(px.x, uRes.x - px.x), min(px.y, uRes.y - px.y)) / max(uEdge, 1.0);
  float rim = exp(-inset * inset) * smoothstep(0.0, 0.12, behind) * step(0.5, uEdge);
  float intensity = clamp(max(band, trail) + halo * (1.0 - band) + rim, 0.0, 1.0);

  float ripple = sin(cross * 12.0 + uv.y * 3.0 + uTime * 0.40) * 0.015;
  float t = N.y * 0.08 + uv.y * 0.90 + cross * 0.16 + ripple + uHue + uTime * 0.04;
  // Several tones at once: the colours run across the band, front to back, and drift along it.
  float along = uFrom > 3.5 ? atan(s.y * uRes.y - uOrigin.y, s.x * uRes.x - uOrigin.x) / (2.0 * PI) : cross;
  t += uTones * (d * 2.4 + sin(along * 2.0 * PI * 2.0 + uTime * 0.30) * 0.14 + sin(along * 2.0 * PI * 5.0 - uTime * 0.22) * 0.06);
  // Neighbouring hues run into one another instead of standing in lanes (less so with tones on: they would run into one).
  float near = mix(0.18, 0.05, clamp(uTones, 0.0, 1.0));
  vec3 col = (pal(t) * 0.50 + pal(t - near) * 0.25 + pal(t + near) * 0.25) * uBrightness;

  vec3 H = normalize(normalize(vec3(0.35, 0.55, 0.9)) + vec3(0.0, 0.0, 1.0));
  float fresnel = pow(1.0 - clamp(N.z, 0.0, 1.0), 3.0);
  float spec = pow(clamp(dot(N, H), 0.0, 1.0), 80.0);

  // Weaker as it comes on and as it leaves the screen.
  float entry = mix(0.2, 1.0, 4.0 * uProgress * (1.0 - uProgress));
  float bodyA = intensity * uAlpha * entry;
  float high = band * uAlpha * entry * uSwell;
  vec3 emit = (col * fresnel * 0.55 + vec3(spec) * 1.1) * high;
  gl_FragColor = dusked(vec4(col * bodyA + emit, min(bodyA + (fresnel * 0.4 + spec * 0.9) * high, 1.0)) * clear);
}`;
var band;
function bandOf() {
  if (band !== void 0) return band;
  band = null;
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true, depth: false, stencil: false });
  if (!gl) return null;
  const compile2 = (type, source) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };
  const vs = compile2(gl.VERTEX_SHADER, VERTEX4);
  const fs = compile2(gl.FRAGMENT_SHADER, FRAGMENT4);
  const program2 = gl.createProgram();
  if (!vs || !fs || !program2) return null;
  gl.attachShader(program2, vs);
  gl.attachShader(program2, fs);
  gl.linkProgram(program2);
  if (!gl.getProgramParameter(program2, gl.LINK_STATUS)) {
    console.warn("[sweep] the band shader failed to compile", gl.getShaderInfoLog(fs));
    return null;
  }
  gl.useProgram(program2);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const attr = gl.getAttribLocation(program2, "a");
  gl.enableVertexAttribArray(attr);
  gl.vertexAttribPointer(attr, 2, gl.FLOAT, false, 0, 0);
  const at = {};
  for (const name of ["uRes", "uTime", "uProgress", "uAlpha", "uTight", "uTravel", "uHue", "uBrightness", "uSwell", "uCurve", "uCenter", "uFrom", "uOrigin", "uEdge", "uWake", "uLine", "uDots", "uDpr", "uLinger", "uUnder", "uUnderR", "uUnderA", "uDusk", "uTones", "uStops", "uC0", "uC1", "uC2", "uC3", "uPalA", "uPalB", "uPalC", "uPalD"]) at[name] = gl.getUniformLocation(program2, name);
  canvas.setAttribute("aria-hidden", "true");
  canvas.setAttribute("data-glass-skip", "");
  canvas.setAttribute("data-sweep-band", "");
  canvas.style.cssText = "position:fixed;left:0;top:0;z-index:2147483000;pointer-events:none;margin:0";
  canvas.addEventListener("webglcontextlost", () => {
    canvas.remove();
    band = void 0;
  });
  bringCss();
  band = { canvas, gl, at, hue: Math.random() * 0.4, born: performance.now() };
  return band;
}
function bringCss() {
  if (document.querySelector("style[data-sweep-css]")) return;
  const css = document.createElement("style");
  css.setAttribute("data-sweep-css", "");
  css.textContent = SWEEP_CSS;
  document.head.appendChild(css);
}
function unname(marked) {
  const walk2 = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_ELEMENT);
  let el = walk2.nextNode();
  while (el) {
    let shown = true;
    if (!marked.has(el) && !el.hasAttribute("data-glass-gather") && !el.hasAttribute("data-sweep-band")) {
      const style = getComputedStyle(el);
      const name = style.getPropertyValue("view-transition-name");
      if (name && name !== "none") {
        el.setAttribute("data-sweep-unnamed", "");
        marked.add(el);
      }
      shown = style.display !== "none";
    }
    el = shown ? walk2.nextNode() : past2(walk2);
  }
}
function past2(walk2) {
  do {
    if (walk2.nextSibling()) return walk2.currentNode;
  } while (walk2.parentNode());
  return null;
}
function rename(marked) {
  for (const el of marked) el.removeAttribute("data-sweep-unnamed");
  marked.clear();
}
var wave2;
var PHONE = 393 * 852;
var MOST = 9e6;
var AT_ONCE = { anticipation: 0, pull: 0, inhale: 0, gatherGlow: 0, gatherDots: 0 };
function waveOf() {
  if (wave2 !== void 0) return wave2;
  wave2 = null;
  const canvas = document.createElement("canvas");
  const renderer = new WaveRenderer(canvas, { alpha: true });
  if (!renderer.ok) return null;
  canvas.setAttribute("aria-hidden", "true");
  canvas.setAttribute("data-glass-skip", "");
  canvas.setAttribute("data-sweep-band", "");
  canvas.style.cssText = "position:fixed;left:0;top:0;z-index:2147483000;pointer-events:none;margin:0";
  const picture = () => {
    const made2 = document.createElement("canvas");
    made2.setAttribute("aria-hidden", "true");
    made2.setAttribute("data-glass-skip", "");
    made2.style.cssText = "position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none";
    return made2;
  };
  const made = { canvas, renderer, pictures: [picture(), picture()], cut: null };
  canvas.addEventListener("webglcontextlost", () => {
    canvas.remove();
    for (const p of made.pictures) p.remove();
    wave2 = void 0;
  });
  bringCss();
  try {
    const css = document.createElement("style");
    css.setAttribute("data-sweep-cut", "");
    document.head.appendChild(css);
    const sheet = css.sheet;
    if (sheet) {
      sheet.insertRule("html[data-sweep]::view-transition-old(root) {}", 0);
      sheet.insertRule("html[data-sweep]::view-transition-new(sweep-lean) {}", 1);
      made.cut = [sheet.cssRules[0], sheet.cssRules[1]];
    }
  } catch {
  }
  wave2 = made;
  return made;
}
var rgb255 = (hex) => {
  const [r, g, b] = rgb(hex);
  return [r * 255, g * 255, b * 255];
};
var blend = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function paletteOf(colors, pal) {
  if (colors) {
    const [deep, vivid, light, pale] = [0, 1, 2, 3].map((i) => rgb255(colors[i % colors.length]));
    return { colors: [vivid, light, deep, pale, vivid, blend(light, pale, 0.5), blend(vivid, deep, 0.5)], ahead: pale, behind: deep };
  }
  const at = (t) => [0, 1, 2].map((i) => clamp(pal.a[i] + pal.b[i] * Math.cos(2 * Math.PI * (pal.c[i] * t + pal.d[i]))) * 255);
  return { colors: [0, 1, 2, 3, 4, 5, 6].map((i) => at(i / 7)), ahead: blend(at(0.2), [255, 255, 255], 0.45), behind: blend(at(0.7), [0, 0, 0], 0.3) };
}
function turnBehindWave({ point, keep, under, span, above, work, change, S, from, colors, taken, engine: engine2, w }) {
  playing = true;
  const pressed = keep instanceof HTMLElement ? keep : null;
  const focused = pressed?.contains(document.activeElement) ? document.activeElement : null;
  if (pressed) pressed.inert = true;
  const giveBack = () => {
    if (!pressed || !pressed.inert) return;
    pressed.inert = false;
    if (focused?.isConnected && document.activeElement === document.body) focused.focus({ preventScroll: true });
  };
  const { canvas, renderer, pictures } = w;
  const root = document.documentElement;
  const W = innerWidth;
  const H = innerHeight;
  const held = taken?.lean.canvas.isConnected ? taken : null;
  let lean = held ? held.lean : leanAround(point, span, keep, above);
  const leanFrom = held?.gather ?? 0;
  const hazeFrom = held?.haze ?? 0;
  const sunk = sinking(keep, point, S.sink, leanFrom);
  const after = () => S.beat > 0 ? wait(S.beat) : void 0;
  const ring = from === "center";
  const type = ring ? "center" : from === "left" || from === "right" ? "horizontal" : "vertical";
  const flipX = from === "right";
  const flipY = from === "top";
  const k = clamp(Math.sqrt(W * H / PHONE), 0.6, 2.2);
  const vw = W / k;
  const vh = H / k;
  const style = defaultStyle(type);
  const into = style;
  for (const [key, v] of Object.entries({ ...AT_ONCE, ...S.wave })) if (typeof v === "number" && Number.isFinite(v)) into[key] = v;
  style.palette = paletteOf(colors, S.palette);
  style.cornerRadius = 0;
  style.hairlineWidth /= Math.sqrt(k);
  style.particleSize /= Math.sqrt(k);
  const total = duration(style);
  const particles = makeParticles(style);
  const dots = { data: new Float32Array(particles.length * 3), count: 0 };
  const front = newFront();
  const spot = { x: 0, y: 0, a: 0 };
  const over = ring && under?.isConnected ? under.getBoundingClientRect() : null;
  const px2 = flipX ? W - point.x : point.x;
  const py = flipY ? H - point.y : point.y;
  let css;
  if (ring) css = over && over.width > 0 ? { x: over.left, y: over.top, w: over.width, h: over.height } : { x: px2 - 29 * k, y: py - 29 * k, w: 58 * k, h: 58 * k };
  else if (type === "horizontal") {
    const long = Math.min(H * 0.5, 240 * k);
    css = { x: -20 * k, y: py - long / 2, w: 40 * k, h: long };
  } else {
    const long = Math.min(W - 48 * k, 345 * k);
    css = { x: px2 - long / 2, y: H - 20 * k, w: long, h: 40 * k };
  }
  const src = { x: css.x / k, y: css.y / k, w: css.w / k, h: css.h / k };
  const bs = Math.min(2, devicePixelRatio || 1, Math.sqrt(MOST / (W * H)));
  const PW = Math.max(1, Math.round(W * bs));
  const PH = Math.max(1, Math.round(H * bs));
  const skip = (el) => el.hasAttribute("data-glass-skip") || el === keep;
  const take = (which, slot) => {
    const picture = pictures[which];
    if (!picture.isConnected) document.body.appendChild(picture);
    if (picture.width !== PW || picture.height !== PH) {
      picture.width = PW;
      picture.height = PH;
    }
    const ctx = picture.getContext("2d");
    if (!ctx) return false;
    ctx.setTransform(flipX ? -bs : bs, 0, 0, flipY ? -bs : bs, flipX ? PW : 0, flipY ? PH : 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = surfaceColorOf(document.body);
    ctx.fillRect(0, 0, W, H);
    drawDom(ctx, document.body, { origin: { left: 0, top: 0 }, region: { left: 0, top: 0, right: W, bottom: H }, skip });
    renderer.setScreen(picture, vw, vh, style.blur, slot);
    return true;
  };
  canvas.width = PW;
  canvas.height = PH;
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  canvas.style.transform = flipX || flipY ? `scale(${flipX ? -1 : 1}, ${flipY ? -1 : 1})` : "";
  renderer.clear();
  const ahead = (dx = 0, dy = 0) => {
    const l = front.radius - COVER_ZONE;
    if (l <= 0) return "none";
    const points = [];
    const add = (x, y) => points.push(`${(x - dx).toFixed(1)}px ${(y - dy).toFixed(1)}px`);
    for (const [x, y] of [[-0.02, -0.02], [1.02, -0.02], [1.02, 1.02], [-0.02, 1.02], [-0.02, -0.02]]) add(x * W, y * H);
    const cs = Math.cos(front.tilt);
    const sn = Math.sin(front.tilt);
    for (let i = 0; i <= 56; i++) {
      const turn3 = i / 56 * Math.PI * 2;
      const qx = ((Math.cos(turn3) >= 0 ? front.spine : -front.spine) + l * Math.cos(turn3)) / front.squash;
      const qy = l * Math.sin(turn3);
      const x = (front.ox + cs * qx - sn * qy) * k;
      const y = (front.oy + sn * qx + cs * qy) * k;
      add(flipX ? W - x : x, flipY ? H - y : y);
    }
    return `polygon(evenodd, ${points.join(", ")})`;
  };
  const release = COVER_ZONE + style.swell + 12;
  let phase = "waiting";
  const began = performance.now();
  let readyAt = 0;
  let snapFrom = 0;
  let runAt = 0;
  let breakFrom = 1;
  let now2 = { gather: leanFrom, haze: hazeFrom };
  let two = false;
  let transition = null;
  let keptFade = null;
  const unnamed = /* @__PURE__ */ new Set();
  const uncut = () => {
    for (const rule of w.cut ?? []) rule.style.clipPath = "";
  };
  const leave4 = () => {
    const early = !!transition && !front.hasCleared;
    transition?.skipTransition();
    lean?.end();
    lean = null;
    giveBack();
    if (early && two) {
      two = false;
      take(1, "content");
    }
  };
  const release_ = (event) => {
    leave4();
    if (event instanceof PointerEvent && event.isPrimary && event.button === 0) handOn(event);
  };
  const settle = () => {
    transition = null;
    keptFade?.cancel();
    keptFade = null;
    uncut();
    for (const type2 of INPUT2) removeEventListener(type2, release_, true);
    root.removeAttribute("data-sweep");
    rename(unnamed);
    keep?.removeAttribute("data-sweep-kept");
    if (phase === "run") leave4();
  };
  const run = () => {
    runAt = performance.now();
    breakFrom = now2.gather;
    phase = "run";
  };
  const alone = (changed) => changed.catch(() => {
  }).then(() => {
    leave4();
    two = false;
    take(0, "content");
    requestAnimationFrame(run);
  });
  const turn2 = () => {
    phase = "turn";
    lean?.still();
    take(0, "content");
    document.body.appendChild(canvas);
    unname(unnamed);
    root.setAttribute("data-sweep", "");
    if (over) keep?.setAttribute("data-sweep-kept", "");
    let changed = Promise.resolve();
    let late = false;
    const vt = document.startViewTransition(async () => {
      changed = Promise.resolve().then(change);
      late = !await Promise.race([changed.then(() => true, () => true), wait(FREEZE).then(() => false)]);
      if (!late) {
        two = take(1, "revealed");
        unname(unnamed);
      }
    });
    transition = vt;
    vt.finished.catch(() => {
    }).then(settle);
    vt.ready.then(
      () => {
        if (late) {
          vt.skipTransition();
          void alone(changed);
          return;
        }
        if (over) {
          try {
            keptFade = root.animate({ opacity: [1, 0] }, { duration: 1e3, fill: "both", easing: "linear", pseudoElement: "::view-transition-old(sweep-keep)" });
            keptFade.pause();
          } catch {
          }
        }
        for (const type2 of INPUT2) addEventListener(type2, release_, { capture: true, passive: true });
        run();
      },
      () => void alone(changed)
    );
  };
  const finish = () => {
    lean?.end();
    lean = null;
    sunk.end();
    transition?.skipTransition();
    uncut();
    if (!renderer.lost) renderer.clear();
    canvas.remove();
    playing = false;
    giveBack();
  };
  Promise.all([work, wait(S.gather)]).then(after).then(
    () => {
      readyAt = performance.now();
      snapFrom = now2.gather;
      phase = "snap";
    },
    // The work failed: the page is let go and nothing turns.
    finish
  );
  const farthest = over ? Math.max(...[over.left, over.right].flatMap((x) => [over.top, over.bottom].map((y) => Math.hypot(x - (over.left + over.width / 2), y - (over.top + over.height / 2))))) : 0;
  engine2.drive(() => {
    if (!playing) return false;
    const time = performance.now();
    let { gather, haze: haze2 } = now2;
    if (phase === "waiting" || phase === "snap") {
      const pull = clamp((time - began) / (S.gather + S.beat));
      gather = leanFrom + Math.max(0, S.hold - leanFrom) * ease3(pull) * pull;
      haze2 = hazeFrom;
      if (phase === "snap") {
        const top = Math.max(S.strike, snapFrom);
        const length = top > 0 ? S.snap * (1 - snapFrom / top) : 0;
        const blow = length > 0 ? clamp((time - readyAt) / length) : 1;
        gather = snapFrom + (top - snapFrom) * land(blow);
        haze2 = hazeFrom + (1 - hazeFrom) * ease3(blow);
        if (blow >= 1) {
          now2 = { gather, haze: haze2 };
          lean?.lean(gather, haze2);
          sunk.to(gather);
          turn2();
          return true;
        }
      }
    } else if (phase === "run") {
      if (renderer.lost) {
        finish();
        return false;
      }
      const since = time - runAt;
      const p = clamp(since / (total * 1e3));
      const go = Math.max(0, 1 - since / Math.max(1, S.letGo)) ** 2;
      gather = breakFrom * go;
      haze2 = Math.min(1, breakFrom) * go;
      if (p >= 1) {
        finish();
        return false;
      }
      waveFront(p, src, vw, vh, style, null, front);
      if (transition) {
        if (front.hasCleared) leave4();
        else if (w.cut) {
          w.cut[0].style.clipPath = ahead();
          const box = lean?.canvas.getBoundingClientRect();
          w.cut[1].style.clipPath = box ? ahead(box.left, box.top) : "";
        }
        if (keptFade) keptFade.currentTime = ease3(clamp((front.radius * k - farthest - 24) / (0.3 * H))) * 1e3;
      }
      let count2 = 0;
      for (const particle of particles) {
        particleAt(particle, front, src, style, spot);
        if (spot.a <= 2e-3) continue;
        dots.data[count2 * 3] = spot.x;
        dots.data[count2 * 3 + 1] = spot.y;
        dots.data[count2 * 3 + 2] = Math.floor(particle.size * 10) + Math.min(spot.a, 0.999);
        count2++;
      }
      dots.count = count2;
      renderer.setSize(vw, vh);
      renderer.setBlur(style.blur);
      renderer.render(front, style, rimLumps(p * total, vw, vh, 0, style.rimPulse), dots, { floor: 0, gain: 1, round: true, same: !two, release: two ? release : 0 });
    }
    now2 = { gather, haze: haze2 };
    lean?.lean(gather, haze2);
    sunk.to(gather);
    return true;
  });
  return true;
}
var ease3 = (t) => t * t * (3 - 2 * t);
var land = (t) => 1 - (1 - t) ** 3;
var rgb = (hex) => {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.replace(/./g, "$&$&") : h, 16) || 0;
  return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
};
var wait = (ms) => new Promise((done) => setTimeout(done, ms));
function handOn(press) {
  const onClick = (event) => {
    stop();
    if (event.target !== document.documentElement) return;
    const target = document.elementFromPoint(press.clientX, press.clientY);
    if (!(target instanceof HTMLElement) || target === document.documentElement) return;
    event.stopImmediatePropagation();
    target.closest("a[href], button, input, select, textarea, summary, [tabindex]")?.focus({ preventScroll: true });
    target.click();
  };
  const timer = setTimeout(() => stop(), 1500);
  const stop = () => {
    clearTimeout(timer);
    removeEventListener("click", onClick, true);
  };
  addEventListener("click", onClick, true);
}
function veilOf({ zone, along: along2, lag, center, sideways, far }) {
  const coarse = 4;
  const across = 96;
  const crest = lag + zone;
  const rows = Math.ceil((crest + zone + 1.5 * along2) / coarse);
  const length = rows * coarse;
  const canvas = document.createElement("canvas");
  canvas.width = sideways ? rows : across;
  canvas.height = sideways ? across : rows;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const picture = ctx.createImageData(canvas.width, canvas.height);
  for (let i = 0; i < across; i++) {
    const cc = clamp(((i + 0.5) / across - center) / 0.5, -1, 1);
    const front = crest - lag * cc * cc;
    for (let j = 0; j < rows; j++) {
      const t = clamp(((j + 0.5) * coarse - front + zone) / (2 * zone));
      const row = far ? rows - 1 - j : j;
      picture.data[(sideways ? i * canvas.width + row : row * canvas.width + i) * 4 + 3] = Math.round(255 * t * t * (3 - 2 * t));
    }
  }
  ctx.putImageData(picture, 0, 0);
  const url = canvas.toDataURL("image/png");
  const read3 = new Image();
  read3.src = url;
  read3.decode?.().catch(() => {
  });
  return { url, length, crest, read: read3 };
}
var playing = false;
var canSweep = () => typeof document !== "undefined" && !document.hidden && typeof document.startViewTransition === "function" && !matchMedia("(prefers-reduced-motion: reduce)").matches;
var leanAround = (at, span, keep, above) => leanPage(at, { span: span ?? Math.min(innerWidth, innerHeight), keep, soft: roomOf(keep), above, skip: keep && ((element) => element === keep) });
var roomOf = (keep) => {
  if (!keep?.hasAttribute("data-sweep-keep")) return 0;
  const style = getComputedStyle(keep);
  return Math.max(0, Math.min(parseFloat(style.paddingTop), parseFloat(style.paddingRight), parseFloat(style.paddingBottom), parseFloat(style.paddingLeft)) || 0);
};
function sinking(keep, point, sink, from) {
  const el = sink > 0 && keep instanceof HTMLElement ? keep : null;
  if (!el) return { to: (_gather) => {
  }, end: () => {
  } };
  const box = el.getBoundingClientRect();
  const was = { origin: el.style.transformOrigin, transform: el.style.transform };
  el.style.transformOrigin = `${point.x - box.left}px ${point.y - box.top}px`;
  return {
    to: (gather) => void (el.style.transform = `scale(${(1 / (1 + sink * GATHER.pull * Math.max(0, gather - from))).toFixed(4)})`),
    end: () => {
      el.style.transformOrigin = was.origin;
      el.style.transform = was.transform;
    }
  };
}
var pulled = null;
function sweepPage({ at: point, keep, under = keep, span, above, tune, work, change, ...own }) {
  const S = { ...SWEEP, ...tune };
  const from = own.from ?? S.from;
  const given = own.colors !== void 0 ? own.colors : S.colors;
  const taken = pulled;
  pulled = null;
  const engine2 = canSweep() && !playing ? getGlassEngine() : null;
  const w = engine2 && S.look === "wave" ? waveOf() : null;
  if (engine2 && w) return turnBehindWave({ point, keep, under, span, above, work, change, S, from, colors: given?.length ? given : null, taken, engine: engine2, w });
  const b = engine2 && bandOf();
  if (!engine2 || !b) {
    taken?.lean.end();
    return false;
  }
  playing = true;
  const pressed = keep instanceof HTMLElement ? keep : null;
  const focused = pressed?.contains(document.activeElement) ? document.activeElement : null;
  if (pressed) pressed.inert = true;
  const { canvas, gl, at } = b;
  const root = document.documentElement;
  const W = innerWidth;
  const H = innerHeight;
  const dpr = Math.min(2, devicePixelRatio || 1);
  const held = taken?.lean.canvas.isConnected ? taken : null;
  let lean = held ? held.lean : leanAround(point, span, keep, above);
  const leanFrom = held?.gather ?? 0;
  const hazeFrom = held?.haze ?? 0;
  const sunk = sinking(keep, point, S.sink, leanFrom);
  const after = () => S.beat > 0 ? wait(S.beat) : void 0;
  const colors = given?.length ? given : null;
  const ring = from === "center";
  const sideways = from === "left" || from === "right";
  const far = from === "bottom" || from === "right";
  const waked = S.wake > 0 && !!colors;
  const linger = Math.max(0.2, S.linger);
  const tail = waked ? linger : Math.max(0.2, Math.sqrt(4.6 / S.tight));
  const reach = Math.hypot(Math.max(point.x, W - point.x), Math.max(point.y, H - point.y)) / H;
  const travel = ring ? { start: 0, end: reach + tail } : { start: -0.2, end: 1 + tail + S.curve };
  const center = clamp(sideways ? point.y / H : point.x / W);
  const place3 = (across, along3) => {
    const a2 = far ? 1 - along3 : along3;
    return sideways ? [a2 * W, across * H] : [across * W, a2 * H];
  };
  const ahead = (k, dx = 0, dy = 0) => {
    const pos = travel.start + (travel.end - travel.start) * k;
    const points = [];
    const add = (x, y) => points.push(`${(x - dx).toFixed(1)}px ${(y - dy).toFixed(1)}px`);
    if (ring) {
      const corners = [[-0.02, -0.02], [1.02, -0.02], [1.02, 1.02], [-0.02, 1.02], [-0.02, -0.02]];
      for (const [x, y] of corners) add(x * W, y * H);
      for (let i = 0; i <= 48; i++) {
        const turn3 = i / 48 * Math.PI * 2;
        add(point.x + Math.cos(turn3) * pos * H, point.y + Math.sin(turn3) * pos * H);
      }
      return `polygon(evenodd, ${points.join(", ")})`;
    }
    for (let i = 0; i <= 32; i++) {
      const u = -0.02 + 1.04 * i / 32;
      const cc = clamp((u - center) / 0.5, -1, 1);
      add(...place3(u, pos - S.curve * cc * cc));
    }
    add(...place3(1.02, pos + 3));
    add(...place3(-0.02, pos + 3));
    return `polygon(${points.join(", ")})`;
  };
  const along2 = sideways ? W : H;
  const zone = ring ? 0 : Math.max(0, S.soft) * 0.5 * along2 / Math.sqrt(S.tight);
  const veil = zone > 0 ? veilOf({ zone, along: along2, lag: S.curve * along2, center, sideways, far }) : null;
  const gone = ((ring ? reach : 1 + S.curve + zone / along2) - travel.start) / (travel.end - travel.start);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.uniform2f(at.uRes, canvas.width, canvas.height);
  gl.uniform1f(at.uTight, S.tight);
  gl.uniform2f(at.uTravel, travel.start, travel.end);
  gl.uniform1f(at.uHue, b.hue);
  gl.uniform1f(at.uBrightness, root.getAttribute("data-theme") === "dark" ? S.dim : S.brightness);
  gl.uniform1f(at.uSwell, S.swell);
  gl.uniform1f(at.uCurve, S.curve);
  gl.uniform1f(at.uCenter, center);
  gl.uniform1f(at.uFrom, FROM.indexOf(from));
  gl.uniform2f(at.uOrigin, point.x * dpr, point.y * dpr);
  gl.uniform1f(at.uEdge, S.edge * dpr);
  gl.uniform1f(at.uTones, S.tones);
  gl.uniform1f(at.uWake, S.wake * dpr);
  gl.uniform1f(at.uLine, Math.max(0.5, S.line) * dpr);
  gl.uniform1f(at.uDots, S.dots);
  gl.uniform1f(at.uDpr, dpr);
  gl.uniform1f(at.uLinger, linger);
  const over = ring && under ? under.getBoundingClientRect() : null;
  const clear = () => {
    const box = under?.isConnected ? under.getBoundingClientRect() : null;
    if (!under || !box || box.width <= 0) return;
    const corner = Math.min(box.width / 2, box.height / 2, parseFloat(getComputedStyle(under).borderTopLeftRadius) || 0);
    gl.uniform4f(at.uUnder, (box.left + box.width / 2) * dpr, (box.top + box.height / 2) * dpr, box.width / 2 * dpr, box.height / 2 * dpr);
    gl.uniform1f(at.uUnderR, corner * dpr);
  };
  gl.uniform4f(at.uUnder, 0, 0, 0, 0);
  if (over) clear();
  const farthest = over ? Math.max(Math.hypot(over.left - point.x, over.top - point.y), Math.hypot(over.right - point.x, over.top - point.y), Math.hypot(over.left - point.x, over.bottom - point.y), Math.hypot(over.right - point.x, over.bottom - point.y)) : 0;
  const passed = [(farthest + 24) / (travel.end * H), (farthest + 24) / (travel.end * H) + 0.3 / travel.end].map((v) => clamp(v, 0, 0.98));
  const kept = (progress) => 1 - ease3(clamp((progress - passed[0]) / Math.max(1e-3, passed[1] - passed[0])));
  gl.uniform1f(at.uStops, colors ? 1 : 0);
  if (colors) for (let i = 0; i < 4; i++) gl.uniform3f(at[`uC${i}`], ...rgb(colors[i % colors.length]));
  const { a, b: pb, c, d } = S.palette;
  gl.uniform3f(at.uPalA, a[0], a[1], a[2]);
  gl.uniform3f(at.uPalB, pb[0], pb[1], pb[2]);
  gl.uniform3f(at.uPalC, c[0], c[1], c[2]);
  gl.uniform3f(at.uPalD, d[0], d[1], d[2]);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  document.body.appendChild(canvas);
  const whole = S.hold >= S.strike;
  let phase = "waiting";
  const began = performance.now();
  let readyAt = 0;
  let snapFrom = 0;
  let runAt = 0;
  let rampFrom = 1;
  let breakFrom = 1;
  let now2 = { gather: leanFrom, haze: hazeFrom, progress: 0, strength: 0 };
  let transition = null;
  let clips = [];
  const unnamed = /* @__PURE__ */ new Set();
  const leave4 = () => {
    transition?.skipTransition();
    lean?.end();
    lean = null;
  };
  const release = (event) => {
    leave4();
    if (event instanceof PointerEvent && event.isPrimary && event.button === 0) handOn(event);
  };
  const settle = () => {
    transition = null;
    for (const clip of clips) clip.cancel();
    clips = [];
    for (const type of INPUT2) removeEventListener(type, release, true);
    root.removeAttribute("data-sweep");
    rename(unnamed);
    keep?.removeAttribute("data-sweep-kept");
    if (phase === "run") leave4();
  };
  const run = () => {
    runAt = performance.now();
    rampFrom = now2.strength;
    breakFrom = now2.gather;
    phase = "run";
  };
  const turn2 = () => {
    phase = "turn";
    lean?.still();
    unname(unnamed);
    root.setAttribute("data-sweep", "");
    if (over) keep?.setAttribute("data-sweep-kept", "");
    let changed = Promise.resolve();
    let late = false;
    const vt = document.startViewTransition(async () => {
      changed = Promise.resolve().then(change);
      late = !await Promise.race([changed.then(() => true, () => true), wait(FREEZE).then(() => false)]);
      if (!late) unname(unnamed);
    });
    transition = vt;
    vt.finished.catch(() => {
    }).then(settle);
    vt.ready.then(
      () => {
        if (late) {
          vt.skipTransition();
          changed.catch(() => {
          }).then(() => {
            leave4();
            requestAnimationFrame(run);
          });
          return;
        }
        const clip = (pseudoElement, dx = 0, dy = 0) => {
          try {
            const animation = root.animate({ clipPath: [ahead(0, dx, dy), ahead(1, dx, dy)] }, { duration: 1e3, fill: "both", easing: "linear", pseudoElement });
            animation.pause();
            clips.push(animation);
          } catch {
          }
        };
        const fade3 = (pseudoElement, dx = 0, dy = 0) => {
          if (!veil) return false;
          try {
            const corner = (k) => {
              const a0 = (travel.start + (travel.end - travel.start) * k) * along2 - veil.crest;
              const from0 = far ? along2 - a0 - veil.length : a0;
              return sideways ? `${(from0 - dx).toFixed(1)}px ${-dy}px` : `${-dx}px ${(from0 - dy).toFixed(1)}px`;
            };
            const size2 = sideways ? `${veil.length}px ${H}px` : `${W}px ${veil.length}px`;
            const image = `url("${veil.url}")`;
            const animation = root.animate(
              { maskImage: [image, image], maskSize: [size2, size2], maskRepeat: ["no-repeat", "no-repeat"], maskPosition: [corner(0), corner(1)] },
              { duration: 1e3, fill: "both", easing: "linear", pseudoElement }
            );
            animation.pause();
            clips.push(animation);
            return true;
          } catch {
            return false;
          }
        };
        const cut = (pseudoElement, dx = 0, dy = 0) => void (fade3(pseudoElement, dx, dy) || clip(pseudoElement, dx, dy));
        cut("::view-transition-old(root)");
        const box = lean?.canvas.getBoundingClientRect();
        if (box) cut("::view-transition-new(sweep-lean)", box.left, box.top);
        if (over) {
          try {
            const fade4 = root.animate({ opacity: [1, 1, 0, 0], offset: [0, passed[0], passed[1], 1] }, { duration: 1e3, fill: "both", easing: "linear", pseudoElement: "::view-transition-old(sweep-keep)" });
            fade4.pause();
            clips.push(fade4);
          } catch {
          }
        }
        for (const type of INPUT2) addEventListener(type, release, { capture: true, passive: true });
        run();
      },
      // No transition after all (the browser skipped it): the band still runs, over the new page.
      () => changed.catch(() => {
      }).then(() => {
        leave4();
        run();
      })
    );
  };
  const finish = () => {
    lean?.end();
    lean = null;
    sunk.end();
    transition?.skipTransition();
    canvas.remove();
    playing = false;
    if (pressed) {
      pressed.inert = false;
      if (focused?.isConnected && document.activeElement === document.body) focused.focus({ preventScroll: true });
    }
  };
  Promise.all([work, wait(S.gather)]).then(after).then(
    () => {
      readyAt = performance.now();
      snapFrom = now2.gather;
      phase = "snap";
    },
    // The work failed: the page is let go and nothing turns.
    finish
  );
  engine2.drive(() => {
    if (!playing) return false;
    const time = performance.now();
    let { gather, haze: haze2, progress, strength } = now2;
    let crest = { along: 0, ring: 0 };
    if (phase === "waiting" || phase === "snap") {
      const pull = clamp((time - began) / (S.gather + S.beat));
      gather = leanFrom + Math.max(0, S.hold - leanFrom) * ease3(pull) * pull;
      haze2 = whole ? Math.max(hazeFrom, Math.min(1, gather)) : hazeFrom;
      strength = (whole ? 1 : 0.55) * ease3(pull);
      progress = S.peek * ease3(pull);
      if (phase === "snap") {
        const top = Math.max(S.strike, snapFrom);
        const length = top > 0 ? S.snap * (1 - snapFrom / top) : 0;
        const k = length > 0 ? clamp((time - readyAt) / length) : 1;
        gather = snapFrom + (top - snapFrom) * land(k);
        haze2 = hazeFrom + (1 - hazeFrom) * ease3(k);
        strength = Math.max(strength, ease3(k));
        if (k >= 1) turn2();
      }
    } else if (phase === "run") {
      const since = time - runAt;
      const k = clamp(since / S.run);
      const go = Math.max(0, 1 - since / S.release) ** 2;
      gather = breakFrom * go;
      haze2 = Math.min(1, breakFrom) * go;
      const r = S.rippleRun > 0 ? clamp(since / S.rippleRun) : 1;
      crest = { along: GATHER.peek + (1 - GATHER.peek) * (1 - (1 - r) ** 2.4), ring: S.ripple * (1 - r) ** 1.2 * ease3(clamp(since / S.ramp)) };
      progress = S.peek + (1 - S.peek) * (1 - (1 - k) ** 2.4);
      strength = (waked ? 1 - ease3(clamp((k - 0.7) / 0.3)) : (1 - k) ** 1.2) * (rampFrom + (1 - rampFrom) * ease3(clamp(since / S.ramp)));
      for (const clip of clips) clip.currentTime = clamp(progress) * 1e3;
      if (transition && progress >= gone) leave4();
      if (k >= 1) {
        finish();
        return false;
      }
    }
    now2 = { gather, haze: haze2, progress, strength };
    lean?.lean(gather, haze2);
    sunk.to(gather);
    lean?.ripple(crest.along, crest.ring);
    gl.uniform1f(at.uTime, (time - b.born) / 1e3);
    gl.uniform1f(at.uProgress, progress);
    gl.uniform1f(at.uAlpha, clamp(strength * S.alpha, 0, 1.5));
    gl.uniform1f(at.uUnderA, phase === "run" ? kept(progress) : 1);
    gl.uniform1f(at.uDusk, clamp(S.dusk) * clamp(gather));
    if (over) clear();
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return true;
  });
  return true;
}
function sweepFrom(control, from = SWEEP.from) {
  const box = control.getBoundingClientRect();
  const ended = from === "center" && control.matches('[role="slider"]');
  const middle = { x: ended ? box.right - box.height / 2 : box.left + box.width / 2, y: box.top + box.height / 2 };
  let above = 0;
  for (const marked of document.querySelectorAll("[data-sweep-above]")) above = Math.max(above, marked.getBoundingClientRect().bottom);
  const over = above < middle.y ? above : 0;
  const at = from === "top" ? { x: middle.x, y: over } : from === "bottom" ? { x: middle.x, y: innerHeight } : from === "left" ? { x: 0, y: middle.y } : from === "right" ? { x: innerWidth, y: middle.y } : middle;
  const reach = from === "center" && above < middle.y ? (middle.y - above) / GATHER.reach : Infinity;
  const under = ended && control.querySelector('[data-glass-slide="disc"]') || control;
  return { at, keep: control.closest("[data-sweep-keep]") ?? control, under, span: Math.min(innerWidth, innerHeight, reach), above: over, from };
}
function warmSweep(control, from = SWEEP.from) {
  if (typeof window === "undefined") return () => {
  };
  let timer = 0;
  let idle = 0;
  let stopped = false;
  const steps = [
    () => {
      if (!control?.isConnected) return;
      const { at, keep, span, above } = sweepFrom(control, from);
      warmLean(at, { span: span ?? Math.min(innerWidth, innerHeight), keep, soft: roomOf(keep), above, skip: keep && ((element) => element === keep) });
    },
    () => void (SWEEP.look === "wave" && waveOf() ? null : bandOf())
  ];
  const next2 = () => {
    if (stopped) return;
    const step3 = !playing && !pulled && canSweep() && getGlassEngine() ? steps.shift() : void 0;
    if (!step3) return;
    try {
      step3();
    } catch {
    }
    if (steps.length) later();
  };
  const later = () => {
    if (typeof requestIdleCallback === "function") idle = requestIdleCallback(next2, { timeout: 2e3 });
    else timer = window.setTimeout(next2, 120);
  };
  later();
  return () => {
    stopped = true;
    window.clearTimeout(timer);
    if (idle && typeof cancelIdleCallback === "function") cancelIdleCallback(idle);
  };
}
function pullPage(slider, from = SWEEP.from) {
  let down = false;
  let watching = false;
  let mine = null;
  let rest2 = () => {
  };
  let unwarm = () => {
  };
  const warming = typeof window !== "undefined" && SWEEP.warm > 0 ? window.setTimeout(() => void (unwarm = warmSweep(slider, from)), SWEEP.warm) : 0;
  const cool = () => {
    window.clearTimeout(warming);
    unwarm();
  };
  const drop = () => {
    if (mine && pulled === mine) {
      pulled = null;
      mine.lean.end();
    }
    mine = null;
  };
  const step3 = () => {
    if (mine && pulled !== mine) mine = null;
    else {
      const along2 = clamp(Number(slider.getAttribute("aria-valuenow")) / 100 || 0);
      if (!mine && along2 > 0 && SWEEP.drag > 0) {
        const { at, keep, span, above } = sweepFrom(slider, from);
        const lean = leanAround(at, span, keep, above);
        if (lean) mine = pulled = { lean, gather: 0, haze: 0 };
        else down = false;
      }
      if (mine && (along2 <= 0 && !down || !mine.lean.canvas.isConnected)) {
        drop();
        down = false;
      }
      if (mine) {
        const k = along2 ** Math.max(0.05, SWEEP.dragCurve);
        mine.gather = SWEEP.drag * k;
        mine.haze = SWEEP.dragHaze * k;
        mine.lean.lean(mine.gather, mine.haze);
        return true;
      }
      if (down) return true;
    }
    return watching = false;
  };
  const press = () => {
    down = true;
    cool();
    if (watching || !canSweep() || playing) return;
    const engine2 = getGlassEngine();
    if (!engine2) return;
    watching = true;
    rest2 = engine2.drive(step3);
  };
  const lift = () => void (down = false);
  const on = ["pointerdown", "keydown"];
  const off = ["pointerup", "pointercancel", "keyup", "blur"];
  for (const type of on) slider.addEventListener(type, press);
  for (const type of off) slider.addEventListener(type, lift);
  return () => {
    for (const type of on) slider.removeEventListener(type, press);
    for (const type of off) slider.removeEventListener(type, lift);
    cool();
    rest2();
    drop();
  };
}

// js/sweep.ts
var turns = /* @__PURE__ */ new Map();
var SAFETY = 12e3;
var FROM2 = ["top", "bottom", "left", "right", "center"];
var fromOf = (word2) => FROM2.includes(word2) ? word2 : void 0;
function beginSweep(name, selector, from, colors, tune) {
  letGoSweep(name);
  let done = () => {
  };
  let fail = () => {
  };
  const work = new Promise((resolve, reject) => {
    done = resolve;
    fail = reject;
  });
  work.catch(() => {
  });
  const t = { played: false, done, fail, turn: null, turned: false, late: 0 };
  turns.set(name, t);
  const control = selector ? document.querySelector(selector) : null;
  if (!control) return;
  let numbers;
  try {
    numbers = tune ? JSON.parse(tune) : void 0;
  } catch {
    numbers = void 0;
  }
  const options = sweepFrom(control, fromOf(from));
  const layer = control.matches("[data-glass-host]") ? control.querySelector(":scope > canvas[data-glass-layer]") : null;
  if (layer && layer.getAttribute("data-layer-material") !== "tinted") options.under = null;
  t.played = sweepPage({
    ...options,
    ...colors !== void 0 ? { colors } : null,
    tune: numbers,
    work,
    change: () => {
      if (turns.get(name) === t) turns.delete(name);
      return turnNow(t);
    }
  });
}
function turnNow(t) {
  window.clearTimeout(t.late);
  if (t.turned || !t.turn) return;
  t.turned = true;
  t.turn();
  return new Promise((done) => requestAnimationFrame(() => done()));
}
function landSweep(name, turn2) {
  const t = turns.get(name);
  if (!t || !t.played) {
    if (t) turns.delete(name);
    t?.done();
    turn2();
    return;
  }
  t.turn = turn2;
  t.done();
  t.late = window.setTimeout(() => {
    if (turns.get(name) === t) turns.delete(name);
    void turnNow(t);
  }, SAFETY);
}
function letGoSweep(name) {
  const t = turns.get(name);
  if (!t) return;
  turns.delete(name);
  window.clearTimeout(t.late);
  t.fail(new Error("let go"));
}
function warmSweepAt(selector, from) {
  const control = selector ? document.querySelector(selector) : null;
  if (control) warmSweep(control, fromOf(from));
}
var PULL2 = "[data-glass-sweep-pull]";
var pulls = /* @__PURE__ */ new Map();
var PULL_ATTRIBUTES = ["data-glass-sweep-pull"];
function pullsIn(node, into) {
  if (node instanceof HTMLElement) {
    if (node.matches(PULL2)) into.add(node);
    for (const el of node.querySelectorAll(PULL2)) into.add(el);
  }
  for (const el of pulls.keys()) if (!el.isConnected) into.add(el);
}
function pullAround(node, into) {
  if (node instanceof HTMLElement && (node.matches(PULL2) || pulls.has(node))) into.add(node);
}
function syncPull(el) {
  const was = pulls.get(el);
  const from = el.isConnected && el.matches(PULL2) ? el.getAttribute("data-glass-sweep-pull") ?? "" : null;
  if (was && was.from === from) return;
  if (was) {
    was.stop();
    pulls.delete(el);
  }
  if (from === null) return;
  pulls.set(el, { from, stop: pullPage(el, fromOf(from)) });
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
function swapMutations(records) {
  const fresh = /* @__PURE__ */ new Set();
  for (const r of records) for (const n of r.addedNodes) slotsIn(n, fresh);
  still(fresh);
}

// js/toast.ts
init_engine();

// js/toast-effect.ts
var GAP2 = 10;
var ROW2 = 44;
var HEAD = ROW2 + 10;
var HAZE = { x: 40, top: 50, bottom: 40, rampX: 143, rampTop: 120, rampBottom: 0, layers: 4, peak: 2 };
function hazeLayers(blur, cut) {
  const n = Math.max(1, Math.round(HAZE.layers));
  const squares = n * (n + 1) * (2 * n + 1) / 6;
  const most = Math.max(0, blur * HAZE.peak);
  return Array.from({ length: n }, (_, i) => {
    const at = (length, step3, less = 0) => `${(Math.max(0, length) * step3 / n - less).toFixed(1)}px`;
    const across = `linear-gradient(to right, transparent ${at(HAZE.rampX, i, cut.left)}, #000 ${at(HAZE.rampX, i + 1, cut.left)}, #000 calc(100% - ${at(HAZE.rampX, i + 1, cut.right)}), transparent calc(100% - ${at(HAZE.rampX, i, cut.right)}))`;
    const down = `linear-gradient(to bottom, transparent ${at(HAZE.rampTop, i)}, #000 ${at(HAZE.rampTop, i + 1)}, #000 calc(100% - ${at(HAZE.rampBottom, i + 1)}), transparent calc(100% - ${at(HAZE.rampBottom, i)}))`;
    return { blur: `blur(${(most * (i + 1) / Math.sqrt(squares)).toFixed(2)}px)`, mask: `${across}, ${down}` };
  });
}
var ARRIVE = { wait: 0.5, from: 0.8, mass: 1, stiffness: 256, damping: 19.2, haze: 40 };
var LEAVE = { time: 0.15, blur: 10, scale: 1.03 };
var LEAD = 48;
function springEasing({ mass, stiffness, damping }) {
  const omega = Math.sqrt(Math.max(1, stiffness) / Math.max(0.05, mass));
  const zeta = Math.max(0.05, damping / (2 * Math.sqrt(Math.max(1, stiffness) * Math.max(0.05, mass))));
  const time = Math.min(3, Math.max(0.15, Math.log(500) / (Math.min(zeta, 1) * omega)));
  const at = (t) => {
    if (zeta < 1) {
      const wd = omega * Math.sqrt(1 - zeta * zeta);
      return 1 - Math.exp(-zeta * omega * t) * (Math.cos(wd * t) + zeta * omega / wd * Math.sin(wd * t));
    }
    return 1 - Math.exp(-omega * t) * (1 + omega * t);
  };
  const steps = 24;
  const points = Array.from({ length: steps + 1 }, (_, i) => i === steps ? 1 : Number(at(time * i / steps).toFixed(3)));
  return { time, easing: `linear(${points.join(",")})` };
}
function arrive2(host, { side, gather, moved, seen }, setArriving) {
  moved(host);
  const follow2 = () => moved(host);
  const drag = (event) => event.buttons && moved(host);
  host.addEventListener("transitionrun", follow2);
  host.addEventListener("pointerdown", follow2);
  host.addEventListener("pointermove", drag);
  const region = host.closest('[data-slot="toast-region"]');
  let stood = { index: "", offset: "", count: "", stack: "" };
  let frame = 0;
  const remember = () => {
    frame = 0;
    if (host.hasAttribute("data-ending-style")) return;
    stood = { index: host.style.getPropertyValue("--toast-index"), offset: host.style.getPropertyValue("--toast-offset"), count: region?.style.getPropertyValue("--toast-count") ?? "", stack: region?.style.getPropertyValue("--toast-stack-height") ?? "" };
  };
  const watch2 = new MutationObserver(() => {
    if (!host.hasAttribute("data-ending-style")) return void (frame ||= requestAnimationFrame(remember));
    if (!stood.index || host.style.getPropertyValue("--glass-toast-index")) return;
    host.style.setProperty("--glass-toast-index", stood.index);
    host.style.setProperty("--glass-toast-offset", stood.offset || "0px");
    if (stood.count) host.style.setProperty("--glass-toast-count", stood.count);
    if (stood.stack) host.style.setProperty("--glass-toast-stack", stood.stack);
  });
  watch2.observe(host, { attributes: true, attributeFilter: ["style", "data-ending-style"] });
  if (region) watch2.observe(region, { attributes: true, attributeFilter: ["style"] });
  remember();
  if (region) seen(region);
  const met = gather && !!region && host.hasAttribute("data-front") && !host.hasAttribute("data-ending-style") && canGather();
  const begin = window.setTimeout(() => {
    if (!met || !region || !host.isConnected || host.hasAttribute("data-ending-style")) return;
    const box = region.getBoundingClientRect();
    const height2 = host.offsetHeight;
    const behind = Math.max(0, (Number(region.style.getPropertyValue("--toast-count")) || 1) - 1);
    const y = side === "top" ? box.top + height2 / 2 : region.hasAttribute("data-listed") ? box.top + HEAD + height2 / 2 : box.bottom - behind * 10 - height2 / 2;
    gatherPage({ x: box.left + box.width / 2, y }, { skip: (el) => el === region, haze: ARRIVE.haze });
  }, LEAD);
  const wait2 = met ? LEAD + Math.round(GATHER.in * ARRIVE.wait) : 0;
  const spring2 = springEasing(ARRIVE);
  host.style.setProperty("--glass-toast-wait", `${wait2}ms`);
  host.style.setProperty("--glass-toast-from", String(ARRIVE.from));
  host.style.setProperty("--glass-toast-time", `${spring2.time.toFixed(3)}s`);
  host.style.setProperty("--glass-toast-spring", spring2.easing);
  host.style.setProperty("--glass-toast-leave", `${LEAVE.time}s`);
  host.style.setProperty("--glass-toast-leave-blur", `${LEAVE.blur}px`);
  host.style.setProperty("--glass-toast-leave-scale", String(LEAVE.scale));
  const timer = window.setTimeout(() => setArriving(false), wait2 + spring2.time * 1e3 + 50);
  return () => {
    clearTimeout(timer);
    clearTimeout(begin);
    cancelAnimationFrame(frame);
    watch2.disconnect();
    host.removeEventListener("transitionrun", follow2);
    host.removeEventListener("pointerdown", follow2);
    host.removeEventListener("pointermove", drag);
  };
}

// js/toast.ts
var REGION = "ui-toast-region[data-glass-toaster]";
var TOAST = "[data-glass-toast]";
var pageToaster = null;
function useToaster(toaster) {
  pageToaster = toaster;
}
var regions = /* @__PURE__ */ new Map();
var stands = /* @__PURE__ */ new Set();
var toasterOf = (el) => el.toaster ?? pageToaster;
var sideOf = (el) => el.getAttribute("side") === "bottom" ? "bottom" : "top";
var alignOf = (el) => el.getAttribute("align") ?? "end";
var always = (el) => el.hasAttribute("data-glass-toast-expanded");
var number3 = (el, name, fallback) => {
  const value = Number(el.getAttribute(name));
  return el.hasAttribute(name) && Number.isFinite(value) ? value : fallback;
};
function follower() {
  const hosts = /* @__PURE__ */ new Set();
  const placed = /* @__PURE__ */ new WeakMap();
  const s = { running: false, still: 0, release: null };
  const moved = (host) => {
    if (host) hosts.add(host);
    s.still = 0;
    if (s.running) return;
    const engine2 = getGlassEngine();
    if (!engine2) return;
    s.running = true;
    s.release = engine2.drive((dt) => {
      let moved2 = false;
      for (const el of hosts) {
        if (!el.isConnected) {
          hosts.delete(el);
          continue;
        }
        const box = el.getBoundingClientRect();
        const at = `${box.left.toFixed(2)}|${box.top.toFixed(2)}|${box.width.toFixed(2)}|${box.height.toFixed(2)}`;
        if (at === placed.get(el)) continue;
        placed.set(el, at);
        el.dispatchEvent(new Event("glass-measure"));
        moved2 = true;
      }
      s.still = moved2 ? 0 : s.still + dt;
      s.running = s.still < 0.25;
      return s.running;
    });
  };
  return { moved, stop: () => s.release?.() };
}
function renderToast(item, el) {
  const own = item.data?.glass;
  if (own?.title) el.querySelector("ui-toast-title")?.replaceChildren(markup(own.title));
  if (own?.description) el.querySelector("ui-toast-description")?.replaceChildren(markup(own.description));
  const icon = own?.icon ?? "kind";
  if (icon === "kind") el.removeAttribute("data-glass-toast-icon");
  else el.setAttribute("data-glass-toast-icon", icon === "" ? "none" : "own");
  const slot = el.querySelector("[data-glass-toast-own-icon]");
  if (slot && icon !== "kind" && icon !== "") slot.replaceChildren(markup(icon));
  const action = el.querySelector("ui-toast-action");
  if (!action) return;
  const { href, label } = item.action ?? {};
  const tag = href ? "a" : "button";
  let target = action.querySelector(":scope > :is(a, button)");
  if (!target || target.localName !== tag) {
    const next2 = document.createElement(tag);
    next2.className = target?.className ?? "";
    next2.setAttribute("data-glass-pick", "");
    if (!href) next2.setAttribute("type", "button");
    action.replaceChildren(next2);
    target = next2;
  }
  action.toggleAttribute("hidden", label == null);
  if (href) target.setAttribute("href", href);
  if (target.textContent !== (label ?? "")) target.textContent = label ?? "";
}
function markup(html) {
  const template = document.createElement("template");
  template.innerHTML = html;
  return template.content;
}
function bind4(el) {
  const follow2 = follower();
  const region = {
    el,
    listed: false,
    count: 0,
    staying: 0,
    held: { stack: 0, count: 1 },
    kept: false,
    keepTimer: 0,
    head: null,
    headKey: null,
    clearing: false,
    cut: { left: 0, right: 0 },
    down: { x: 0, y: 0 },
    list: null,
    watch: new MutationObserver(() => read2(region)),
    glass: { side: sideOf(el), gather: el.getAttribute("data-glass-toast-gather") !== "false", moved: follow2.moved, seen: () => {
    } },
    toasts: /* @__PURE__ */ new Map(),
    stand: null,
    undo: () => {
    }
  };
  regions.set(el, region);
  el.renderToast = renderToast;
  const down = (event) => region.down = { x: event.clientX, y: event.clientY };
  const press = (event) => {
    if (open(region) || region.count < 2) return;
    if (!(event.target instanceof Element) || event.target.closest("button, a, input, textarea, select")) return;
    if (Math.hypot(event.clientX - region.down.x, event.clientY - region.down.y) > 6) return;
    region.listed = true;
    render(region);
  };
  const focus = (event) => {
    if (!open(region) && region.count > 1 && event.target instanceof Element && event.target.matches(":focus-visible")) {
      region.listed = true;
      render(region);
    }
  };
  const resize = () => measureCut(region);
  el.addEventListener("pointerdown", down);
  el.addEventListener("click", press);
  el.addEventListener("focusin", focus);
  window.addEventListener("resize", resize);
  region.watch.observe(el, { attributes: true, attributeFilter: ["style"] });
  region.undo = () => {
    el.removeEventListener("pointerdown", down);
    el.removeEventListener("click", press);
    el.removeEventListener("focusin", focus);
    window.removeEventListener("resize", resize);
    region.watch.disconnect();
    clearTimeout(region.keepTimer);
    follow2.stop();
    region.stand?.stop();
    for (const stop of region.toasts.values()) stop();
    region.head?.remove();
  };
  sync3(region);
}
function unbind5(el) {
  regions.get(el)?.undo();
  regions.delete(el);
}
function standFor(region) {
  const toaster = toasterOf(region.el);
  const place3 = `${sideOf(region.el)} ${alignOf(region.el)}`;
  if (region.stand && region.stand.toaster === toaster && region.stand.place === place3) return;
  region.stand?.stop();
  region.stand = null;
  if (!toaster) return;
  const stand = { toaster, place: place3 };
  stands.add(stand);
  let seen = new Set(toaster.toasts().map((item) => item.id));
  const stop = toaster.subscribe(() => {
    const ids = toaster.toasts().map((item) => item.id);
    const arrived2 = ids.some((id) => !seen.has(id));
    seen = new Set(ids);
    if (!arrived2) return;
    for (const other of stands) {
      if (other.place !== place3 && other.toaster !== toaster && other.toaster.toasts().length) other.toaster.dismiss();
    }
  });
  region.stand = {
    ...stand,
    stop: () => {
      stop();
      stands.delete(stand);
    }
  };
}
var open = (region) => always(region.el) || region.listed && region.count > 1;
function read2(region) {
  const { el, list } = region;
  if (!list) return;
  const count2 = list.children.length;
  const stay = list.querySelectorAll(":scope > :not([data-ending-style])").length;
  const stack = parseFloat(el.style.getPropertyValue("--toast-stack-height"));
  if (stay > 1 && stack > 0 && Number(el.style.getPropertyValue("--toast-count")) === stay) region.held = { stack, count: stay };
  const changed = count2 !== region.count || stay !== region.staying;
  region.count = count2;
  region.staying = stay;
  if (!changed) return;
  if (count2 < 2) region.listed = false;
  clearTimeout(region.keepTimer);
  if (count2 > 1) region.kept = true;
  else
    region.keepTimer = window.setTimeout(() => {
      region.kept = false;
      render(region);
    }, 320);
  render(region);
}
function measureCut(region) {
  const row = region.head;
  if (!row) return;
  const reach = Math.max(0, HAZE.x);
  const box = row.getBoundingClientRect();
  const left2 = Math.max(0, Math.ceil(reach - box.left));
  const right = Math.max(0, Math.ceil(reach - (document.documentElement.clientWidth - box.right)));
  if (left2 === region.cut.left && right === region.cut.right) return;
  region.cut = { left: left2, right };
  haze(region);
}
function haze(region) {
  const frost = region.head?.querySelector("[data-glass-toast-haze]");
  if (!frost) return;
  const reach = Math.max(0, HAZE.x);
  const { cut } = region;
  frost.style.top = `${-HAZE.top}px`;
  frost.style.bottom = `${-HAZE.bottom}px`;
  frost.style.left = `${cut.left - reach}px`;
  frost.style.right = `${cut.right - reach}px`;
  const blur = number3(region.el, "data-glass-toast-blur", 10.25);
  const layers = hazeLayers(blur, cut);
  const spans = [...frost.children];
  while (spans.length < layers.length) {
    const span = document.createElement("span");
    span.className = spans[0]?.className ?? "";
    frost.append(span);
    spans.push(span);
  }
  spans.forEach((span, i) => {
    const layer = layers[i];
    span.hidden = !layer;
    if (!layer) return;
    span.style.setProperty("backdrop-filter", layer.blur);
    span.style.setProperty("-webkit-backdrop-filter", layer.blur);
    span.style.setProperty("mask-image", layer.mask);
    span.style.setProperty("-webkit-mask-image", layer.mask);
    span.style.setProperty("mask-composite", "intersect");
    span.style.setProperty("-webkit-mask-composite", "source-in");
  });
}
function headOf(region) {
  if (region.head) return region.head;
  const template = region.el.querySelector(":scope > template[data-glass-toast-head]");
  const row = template?.content.firstElementChild?.cloneNode(true);
  if (!(row instanceof HTMLElement)) return null;
  region.head = row;
  region.headKey = template?.getAttribute("data-glass-toast-head") ?? null;
  const toaster = () => toasterOf(region.el);
  const less = row.querySelector("[data-glass-toast-less]");
  const clear = row.querySelector("[data-glass-toast-clear]");
  less?.addEventListener("click", () => {
    region.listed = false;
    render(region);
  });
  clear?.addEventListener("click", () => toaster()?.dismiss());
  const reach = (clearing) => () => {
    region.clearing = clearing;
    render(region);
  };
  clear?.addEventListener("pointerenter", reach(true));
  clear?.addEventListener("pointerleave", reach(false));
  clear?.addEventListener("focus", (event) => event.target instanceof Element && event.target.matches(":focus-visible") && reach(true)());
  clear?.addEventListener("blur", reach(false));
  const follow2 = () => row.querySelectorAll("[data-glass-host]").forEach(region.glass.moved);
  row.addEventListener("transitionrun", follow2);
  return row;
}
function render(region) {
  const { el } = region;
  const side = sideOf(el);
  const align = alignOf(el);
  const listed = open(region);
  const head2 = listed && region.count > 1;
  const headed = head2 && region.staying > 1;
  el.toggleAttribute("data-listed", listed);
  if (el.hasAttribute("expanded") !== listed) el.toggleAttribute("expanded", listed);
  const edge = `${Math.max(0, number3(el, "data-glass-toast-offset", 16))}px`;
  const style = el.style;
  style.setProperty("inset", "auto");
  style.setProperty(side, side === "top" ? `calc(env(safe-area-inset-top, 0px) + ${edge})` : `calc(var(--keyboard-inset, 0px) + env(safe-area-inset-bottom, 0px) + ${edge})`);
  for (const key of ["translate", "inset-inline-start", "inset-inline-end"]) style.removeProperty(key);
  if (align === "center") {
    style.setProperty("left", "50%");
    style.setProperty("translate", "-50% 0");
  } else style.setProperty(align === "start" ? "inset-inline-start" : "inset-inline-end", `calc(env(safe-area-inset-${align === "start" ? "left" : "right"}, 0px) + ${edge})`);
  style.setProperty("--glass-toast-gap", `${GAP2}px`);
  style.setProperty("--glass-toast-open", listed ? "1" : "0");
  style.setProperty("--glass-toast-head", head2 ? `${HEAD}px` : "0px");
  style.setProperty("--glass-toast-behind", listed ? "visible" : "hidden");
  style.setProperty("--glass-toast-tint", `${Math.min(1, Math.max(0, number3(el, "data-glass-toast-tint", 0.6))) * 100}%`);
  style.setProperty("--glass-toast-blur", `${Math.max(0, number3(el, "data-glass-toast-blur", 10.25))}px`);
  if (!(region.count > 1 || region.kept)) {
    region.head?.remove();
    return;
  }
  const row = headOf(region);
  if (!row) return;
  if (!row.isConnected) {
    el.append(row);
    measureCut(region);
    haze(region);
  }
  if (!headed) region.clearing = false;
  row.toggleAttribute("data-shown", headed);
  row.inert = !headed;
  row.toggleAttribute("data-clearing", region.clearing);
  if (side === "bottom") {
    const lift = headed ? `calc(-1 * (var(--toast-stack-height, 0px) + (var(--toast-count, 1) - 1) * ${GAP2}px + ${HEAD - ROW2}px))` : `${-(region.held.stack + (region.held.count - 1) * GAP2 + HEAD - ROW2)}px`;
    row.style.translate = `0 calc(${lift} + ${headed ? 0 : 8}px)`;
  } else row.style.translate = "";
  const less = row.querySelector("[data-glass-toast-less]");
  less?.closest("ui-button")?.toggleAttribute("hidden", always(el));
  const word2 = (button, shown) => {
    const reveal = button?.querySelector("[data-glass-reveal]");
    if (reveal && reveal.getAttribute("data-glass-shown") !== String(shown)) reveal.setAttribute("data-glass-shown", String(shown));
  };
  word2(less, !region.clearing);
  word2(row.querySelector("[data-glass-toast-clear]"), region.clearing);
}
function sync3(region) {
  const { el } = region;
  region.glass.side = sideOf(el);
  region.glass.gather = el.getAttribute("data-glass-toast-gather") !== "false";
  standFor(region);
  const key = el.querySelector(":scope > template[data-glass-toast-head]")?.getAttribute("data-glass-toast-head") ?? null;
  if (region.head && key !== region.headKey) {
    region.head.remove();
    region.head = null;
  }
  const list = el.querySelector(':scope > [data-slot="toast-list"]');
  if (list && list !== region.list) {
    region.list = list;
    region.watch.observe(list, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-ending-style"] });
  }
  const hosts = new Set(list ? list.querySelectorAll(`:scope > ${TOAST}`) : []);
  for (const [host, stop] of region.toasts)
    if (!hosts.has(host)) {
      stop();
      region.toasts.delete(host);
    }
  for (const host of hosts) {
    if (region.toasts.has(host)) continue;
    host.setAttribute("data-arriving", "");
    let stop = null;
    const frame = requestAnimationFrame(() => {
      if (host.isConnected) stop = arrive2(host, region.glass, (arriving) => host.toggleAttribute("data-arriving", arriving));
    });
    region.toasts.set(host, () => {
      cancelAnimationFrame(frame);
      stop?.();
    });
  }
  read2(region);
  render(region);
}
function toastersIn(node, into) {
  if (node instanceof HTMLElement) {
    if (node.matches(REGION)) into.add(node);
    for (const region of node.querySelectorAll(REGION)) into.add(region);
  }
  for (const region of regions.keys()) if (!region.isConnected) into.add(region);
}
function toasterAround(node, into) {
  const around = (node instanceof Element ? node : node.parentElement)?.closest(REGION);
  if (around) into.add(around);
}
function syncToaster(el) {
  if (!el.isConnected || !el.matches(REGION)) return unbind5(el);
  const region = regions.get(el);
  if (!region) return bind4(el);
  sync3(region);
}
var TOASTER_ATTRIBUTES = ["side", "align", "data-glass-toast-head", "data-glass-toast-expanded", "data-glass-toast-offset", "data-glass-toast-gather", "data-glass-toast-tint", "data-glass-toast-blur"];

// js/badge.ts
init_dom_snapshot();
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
  const leave4 = () => {
    hovered = false;
  };
  parent?.addEventListener("pointerenter", enter);
  parent?.addEventListener("pointerleave", leave4);
  engine2.add(view);
  return () => {
    engine2.remove(view);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    io.disconnect();
    ro2.disconnect();
    parent?.removeEventListener("pointerenter", enter);
    parent?.removeEventListener("pointerleave", leave4);
    delete host.dataset.glassReady;
  };
}

// js/lens.ts
init_dom_snapshot();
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
  const walk2 = (el) => {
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
      if (n instanceof Element) walk2(n);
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
  walk2(root);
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
  let byKey2 = false;
  let dragX = null;
  let dragY = null;
  let apart = false;
  let leaving = false;
  let holdTimer = 0;
  let graceTimer = 0;
  let fade3 = null;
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
    const a = luminance([0, 1, 2].map((i) => lerp(track[i], c[i], c[3])));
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
  const place3 = (b) => {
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
    fade3?.cancel();
    fade3 = null;
    if (target) place3(target);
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
    place3(target);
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
        const px2 = dragX ?? mx.x;
        const py = dragY ?? my.x;
        const near = nearest(px2, py, all);
        if (near && all.length) goal = clampGoal(px2, py, all, near, target.r);
      } else if (apart) goal = { x: mx.x, y: my.x, w: mw.x, h: mh.x, r: target.r };
      const spring2 = dragging ? SPRINGS.drag : SPRINGS.slide;
      const a = stepSpring(mx, goal.x, spring2, dt);
      const b = stepSpring(my, goal.y, spring2, dt);
      const c = stepSpring(mw, goal.w, spring2, dt);
      const d = stepSpring(mh, goal.h, spring2, dt);
      const f = goal.r !== null && stepSpring(mr, goal.r, spring2, dt);
      const traveling = !dragging && Math.hypot(mx.x - goal.x, my.x - goal.y) > (vertical ? target.h : target.w) * 0.06;
      if (wasTraveling && !traveling && !pressed && !apart && !leaving) engine2.light(view, { brief: true });
      wasTraveling = traveling;
      const open2 = pressed || traveling || apart;
      if (!open2 || leaving) delete root.dataset.glassTraveling;
      else if ("glassMoving" in root.dataset) root.dataset.glassTraveling = "";
      const e = stepSpring(press, open2 ? 1 : 0, SPRINGS.press, dt);
      const g = stepSpring(bud, leaving ? 0 : 1, SPRINGS.press, dt);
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
      const bevel = lerp(OPTION_UNITS3 * 0.42, 62 * OPTICS3, pc);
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
        shadow: 0.12 * lerp(0.55, 1, pc),
        shadowSoftness: 34 * OPTICS3 * lerp(0.6, 1, pc),
        shadowOffset: 22 * OPTICS3 * lerp(0.5, 1, pc),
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
          refract: lerp(6, 37, pc) * OPTICS3 * lerp(0.06, 1, pc),
          magnify: 0.12 * pc,
          dispersion: 0.12 * pc,
          blurCenter: lerp(0.35, 4, frost),
          blurEdge: lerp(2.2, 4, frost),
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
    track = [lerp(s[0], t[0], t[3]), lerp(s[1], t[1], t[3]), lerp(s[2], t[2], t[3])];
    const st = getComputedStyle(el);
    if (!active) selectedColor = st.color;
    let r = cornerOf(hl, b.width, b.height);
    if (st.overflowX !== "visible" || st.overflowY !== "visible") r = Math.max(r, cornerOf(el, b.width, b.height));
    const w = b.width;
    const h = b.height;
    return { x: b.left - a.left + w / 2, y: b.top - a.top + h / 2, w, h, r: r >= Math.min(w, h) / 2 - 0.5 ? null : r };
  };
  const sync4 = (slide) => {
    const keepColor = selectedColor;
    const old = target;
    const next2 = measure2();
    const same2 = !!next2 && !!old && Math.abs(next2.x - old.x) < 0.5 && Math.abs(next2.y - old.y) < 0.5 && Math.abs(next2.w - old.w) < 0.5 && Math.abs(next2.h - old.h) < 0.5 && next2.r === old.r;
    if (same2) return;
    if (apart) {
      apart = leaving = false;
      clearTimeout(graceTimer);
      fade3?.cancel();
      fade3 = null;
    }
    if (!slide || byKey2 || !next2 || !old || !view.visible || reduced2.matches) {
      target = next2;
      if (active && !pressed) stop();
      return;
    }
    selectedColor = keepColor;
    start();
    target = next2;
    engine2.wake();
  };
  handle.sync = sync4;
  sync4(false);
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
    place3(clampGoal(x, y, all, near, target.r));
    bud.x = bud.v = 0;
    press.x = 1;
    press.v = 0;
    apart = active = true;
    dragX = x;
    dragY = y;
    const hl = root.querySelector("[data-glass-highlight]");
    fade3 = hl?.animate([{ opacity: getComputedStyle(hl).opacity }, { opacity: 0 }], { duration: 140, easing: "ease-out", fill: "both" }) ?? null;
    engine2.wake();
  };
  const leave4 = () => {
    graceTimer = 0;
    if (!apart || pressed) return;
    leaving = true;
    fade3?.reverse();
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
      if (e.type === "pointercancel") leave4();
      else graceTimer = window.setTimeout(leave4, GRACE);
    }
    dragX = dragY = null;
    engine2.wake();
  };
  const onDown = (e) => {
    byKey2 = false;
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
    byKey2 = true;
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
    if (!active) sync4(false);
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
    fade3?.cancel();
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
var number4 = (c, name, fallback) => {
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
      speed: number4(c, "data-badge-speed", 0.4),
      tint: number4(c, "data-badge-tint", 0.82)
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
  sync2(c);
  syncView(c);
  syncControl(c);
  syncPopupCanvas(c);
}
var CARD_CSS = "[data-glass-card]{--glass-card-tint:85%;--glass-card-tint-dark:62%;--glass-card-blur:3px}[data-glass-card][data-glass-dialog]{--glass-card-tint:60%;--glass-card-tint-dark:60%;--glass-card-blur:10.25px}[data-glass-dim]{--glass-dialog-dim:30%}";
function cancelOnCommandPeriod(tree) {
  tree.addEventListener(
    "keydown",
    (event) => {
      if (!(event instanceof KeyboardEvent) || !event.metaKey || event.key !== ".") return;
      const pane = event.target instanceof Element ? event.target.closest("[data-glass-dialog]") : null;
      if (!pane) return;
      event.preventDefault();
      pane.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
    },
    { capture: true }
  );
}
var KIT_CSS = `${GLASS_CSS}
${LAYER_CSS}
${VIEW_CSS}
${CONTROL_CSS}
${FIT_CSS}
${INPUT_CSS}
${SLIDE_CSS}
${POPUP_CSS2}
${GROUP_CSS}
${ACCORDION_CSS}
${SEARCH_CSS}
${DATE_REEL_CSS}
${CAROUSEL_CSS2}
${COUNTER_CSS}
${SWAP_CSS}
${CARD_CSS}
`;
function injectGlassStyles() {
  if (typeof document === "undefined" || document.querySelector("style[data-gleass]")) return;
  const style = document.createElement("style");
  style.setAttribute("data-gleass", "");
  style.textContent = KIT_CSS;
  document.head.prepend(style);
}
function startGlass() {
  if (started || typeof document === "undefined") return;
  started = true;
  injectGlassStyles();
  watch(document);
}
var shadowScans = /* @__PURE__ */ new WeakMap();
var shadowStyles;
function observe(root) {
  if (typeof ShadowRoot === "undefined" || !(root instanceof ShadowRoot) || shadowScans.has(root.host)) return;
  startGlass();
  if (!shadowStyles) {
    shadowStyles = new CSSStyleSheet();
    shadowStyles.replaceSync(KIT_CSS);
  }
  if (!root.adoptedStyleSheets.includes(shadowStyles)) root.adoptedStyleSheets.unshift(shadowStyles);
  watch(root);
}
function watch(tree) {
  cancelOnCommandPeriod(tree);
  listenInputs(tree);
  listenDialogs(tree);
  listenFiles(tree);
  listenGroups(tree);
  listenAccordions(tree);
  const scan = () => {
    const children = [...tree.children];
    sync4([{ type: "childList", target: tree, addedNodes: tree.isConnected ? children : [], removedNodes: tree.isConnected ? [] : children }]);
  };
  if (tree instanceof ShadowRoot) {
    shadowScans.set(tree.host, scan);
    tree.host.setAttribute("data-gleass-root", "");
  }
  function sync4(records) {
    const nested = /* @__PURE__ */ new Set();
    swapMutations(records);
    const reveals = /* @__PURE__ */ new Set();
    const canvases = /* @__PURE__ */ new Set();
    const fits = /* @__PURE__ */ new Set();
    const hosts = /* @__PURE__ */ new Set();
    const errors = /* @__PURE__ */ new Set();
    const slides3 = /* @__PURE__ */ new Set();
    const accordions2 = /* @__PURE__ */ new Set();
    const searches2 = /* @__PURE__ */ new Set();
    const toasters = /* @__PURE__ */ new Set();
    const reels = /* @__PURE__ */ new Set();
    const carousels2 = /* @__PURE__ */ new Set();
    const counters = /* @__PURE__ */ new Set();
    const pulls2 = /* @__PURE__ */ new Set();
    const pickers2 = /* @__PURE__ */ new Set();
    const previews = /* @__PURE__ */ new Set();
    for (const r of records) {
      if (r.type === "attributes") {
        if (r.target instanceof HTMLCanvasElement) canvases.add(r.target);
        else if (r.target instanceof HTMLElement) {
          reveals.add(r.target);
          wakeControl(r.target);
          wakeInput(r.target, r.attributeName);
          wakeFiles(r.target, r.attributeName);
          wakeSlide(r.target);
          wakePopup(r.target);
          wakeAccordion(r.target);
          searchAround(r.target, searches2);
          toasterAround(r.target, toasters);
          dateReelAround(r.target, reels);
          carouselAround(r.target, carousels2);
          counterChanged(r.target, counters);
          pullAround(r.target, pulls2);
        }
        continue;
      }
      for (const n of [...r.addedNodes, ...r.removedNodes]) {
        if (shadowStyles && n instanceof Element) {
          const own = shadowScans.get(n);
          if (own) nested.add(own);
          for (const host of n.querySelectorAll("[data-gleass-root]")) {
            const scanChild = shadowScans.get(host);
            if (scanChild) nested.add(scanChild);
          }
        }
        if (r.target === tree) {
          slidesIn(n, slides3);
          fitsIn(n, fits);
        }
        revealsIn(n, reveals);
        layersIn(n, canvases);
        viewsIn(n, canvases);
        controlsIn(n, canvases);
        popupsIn(n, canvases);
        accordionsIn(n, accordions2);
        searchesIn(n, searches2);
        toastersIn(n, toasters);
        dateReelsIn(n, reels);
        carouselsIn(n, carousels2);
        countersIn(n, counters);
        pullsIn(n, pulls2);
        filesIn(n, pickers2, previews);
      }
      searchAround(r.target, searches2);
      toasterAround(r.target, toasters);
      dateReelAround(r.target, reels);
      counterShown(r.target, counters);
      for (const n of r.addedNodes) inputsIn(n, hosts, errors);
      slidesIn(r.target, slides3);
      if (r.addedNodes.length) fitsIn(r.target, fits);
    }
    for (const r of reveals) syncReveal(r);
    for (const f of fits) syncFit(f);
    for (const h of hosts) syncInput(h);
    for (const e of errors) syncError(e);
    for (const c of canvases) syncCanvas(c);
    for (const s of slides3) syncSlide(s);
    for (const a of accordions2) syncAccordion(a);
    for (const s of searches2) syncSearch(s);
    for (const t of toasters) syncToaster(t);
    for (const d of reels) syncDateReel(d);
    for (const c of carousels2) syncCarousel(c);
    for (const c of counters) syncCounter(c);
    for (const p of pulls2) syncPull(p);
    for (const p of pickers2) syncFiles(p);
    for (const i of previews) syncPreview(i);
    for (const scanChild of nested) scanChild();
  }
  scan();
  new MutationObserver(sync4).observe(tree === document ? document.documentElement : tree, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [...LAYER_ATTRIBUTES, ...VIEW_ATTRIBUTES, ...CONTROL_ATTRIBUTES, ...REVEAL_ATTRIBUTES, ...INPUT_ATTRIBUTES, ...SLIDE_ATTRIBUTES, ...POPUP_ATTRIBUTES, ...ACCORDION_ATTRIBUTES, ...SEARCH_ATTRIBUTES, ...TOASTER_ATTRIBUTES, ...DATE_REEL_ATTRIBUTES, ...CAROUSEL_ATTRIBUTES, ...COUNTER_ATTRIBUTES, ...PULL_ATTRIBUTES, ...FILES_ATTRIBUTES]
  });
}

// js/index.ts
init_engine();
export {
  GLASS_CSS,
  attachLayer,
  attachedLayers,
  beginSweep,
  fileKey,
  followGlass,
  getGlassEngine,
  glassTempo,
  injectGlassStyles,
  landSweep,
  letGoSweep,
  lightGlass,
  observe,
  setGlassTempo,
  startGlass,
  useToaster,
  warmSweepAt,
  whenSettled
};
/*! gleass bundles liquid-glass (https://github.com/bilalgursen/liquid-glass):

  MIT License

  Copyright (c) 2026 Bilal Abdullah Gürşen

  Permission is hereby granted, free of charge, to any person obtaining a copy
  of this software and associated documentation files (the "Software"), to deal
  in the Software without restriction, including without limitation the rights
  to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
  copies of the Software, and to permit persons to whom the Software is
  furnished to do so, subject to the following conditions:

  The above copyright notice and this permission notice shall be included in all
  copies or substantial portions of the Software.

  THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
  IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
  FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
  AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
  LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
  OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
  SOFTWARE.
*/
