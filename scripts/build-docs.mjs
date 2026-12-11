// Writes the documentation site's content, docs/src/gleass_docs/generated.gleam, from:
//
// - the package's public API (`gleam export package-interface`): every module's documentation,
//   and its types and functions with their own, each signature as the source writes it;
// - the demos in docs/src/gleass_docs/demo/<module>.gleam: every `pub fn` there is one demo, a
//   `fn(Model) -> Element(Msg)` the page runs, its `///` comment its title, description and
//   stage, and its own source the code the page shows, so the code shown is the code running;
// - the guides in docs/guides/NN-<slug>.md.
//
// Markdown is turned into HTML here, and Gleam code is highlighted here, so the site ships no
// parser. The subset: headings, paragraphs, lists (one level, with code inside items), fenced
// code, tables, quotes, and inline code, links, bold and italics.
//
// Run by the docs site's Vite config (on start, and again when a demo, a guide or the kit's
// source changes), or on its own: node scripts/build-docs.mjs

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const DEMOS = join(root, 'docs', 'src', 'gleass_docs', 'demo')
const GUIDES = join(root, 'docs', 'guides')
const OUT = join(root, 'docs', 'src', 'gleass_docs', 'generated.gleam')
const HEXDOCS = 'https://hexdocs.pm/gleass'

/** The sidebar: every public module once, in the order a reader meets them. */
const NAV = [
  ['Foundations', ['gleass', 'glass', 'optics']],
  ['Actions', ['button', 'action_button', 'button_group', 'slide_to_confirm']],
  ['Inputs', ['switch', 'checkbox', 'range_slider', 'input', 'field', 'select', 'date_reel']],
  ['Surfaces', ['card', 'badge', 'tabs', 'accordion', 'carousel']],
  ['Overlays', ['dialog', 'popover', 'dropdown_menu', 'menu', 'popup', 'toast']],
  ['Page', ['search', 'sweep']],
]

/** Titles that the module's name doesn't spell. */
const TITLES = { gleass: 'Setup', glass: 'Glass layer', date_reel: 'Date reel', range_slider: 'Range slider' }

const STAGES = { backdrop: 'Backdrop', plain: 'Plain', dark: 'Dark', bare: 'Bare' }

// ---------------------------------------------------------------------------------------------
// Highlighting

const GLEAM_KEYWORDS = new Set(['as', 'assert', 'case', 'const', 'echo', 'fn', 'if', 'import', 'let', 'opaque', 'panic', 'pub', 'todo', 'type', 'use'])

const escapeHtml = (text) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const span = (kind, text) => `<span class="t-${kind}">${escapeHtml(text)}</span>`

const GLEAM_TOKEN = new RegExp(
  [
    /(\/\/[^\n]*)/, // 1 comment
    /("(?:[^"\\]|\\.)*")/, // 2 string
    /(@[a-z_]+)/, // 3 attribute
    /\b(\d[\d_]*(?:\.[\d_]*)?(?:e-?\d+)?)\b/, // 4 number
    /(\|>|->|<-|\.\.|<>|[=!<>]=\.?|&&|\|\||[+\-*/]\.)/, // 5 operator
    /\b([A-Z][A-Za-z0-9_]*)\b/, // 6 type or constructor
    /\b([a-z_][a-z0-9_]*)(?=\.[a-z_A-Z])/, // 7 module (or a record's field access)
    /\b([a-z_][a-z0-9_]*)(?=\()/, // 8 call
    /\b([a-z_][a-z0-9_]*)(?=:(?!:))/, // 9 label
    /\b([a-z_][a-z0-9_]*)\b/, // 10 name
  ]
    .map((r) => r.source)
    .join('|'),
  'g',
)

function highlightGleam(code) {
  let out = ''
  let last = 0
  for (const m of code.matchAll(GLEAM_TOKEN)) {
    out += escapeHtml(code.slice(last, m.index))
    last = m.index + m[0].length
    const [, comment, string, attr, number, op, type, module, call, label, name] = m
    if (comment) out += span('comment', comment)
    else if (string) out += span('string', string)
    else if (attr) out += span('attr', attr)
    else if (number) out += span('number', number)
    else if (op) out += span('op', op)
    else if (type) out += span('type', type)
    else if (module) out += GLEAM_KEYWORDS.has(module) ? span('keyword', module) : span('module', module)
    else if (call) out += GLEAM_KEYWORDS.has(call) ? span('keyword', call) : span('call', call)
    else if (label) out += span('label', label)
    else out += GLEAM_KEYWORDS.has(name) ? span('keyword', name) : escapeHtml(name)
  }
  return out + escapeHtml(code.slice(last))
}

/** Shell, CSS and JavaScript: their comments and strings, enough to read them by. */
function highlightOther(code, lang) {
  const comment = lang === 'sh' || lang === 'bash' || lang === 'toml' ? /(#[^\n]*)/ : /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)/
  const token = new RegExp(`${comment.source}|("(?:[^"\\\\\\n]|\\\\.)*"|'(?:[^'\\\\\\n]|\\\\.)*')`, 'g')
  let out = ''
  let last = 0
  for (const m of code.matchAll(token)) {
    out += escapeHtml(code.slice(last, m.index))
    last = m.index + m[0].length
    out += m[1] ? span('comment', m[1]) : span('string', m[2])
  }
  return out + escapeHtml(code.slice(last))
}

/** A block of code, with the button that copies it (the site's script listens for `data-copy`). */
function codeBlock(code, lang) {
  const shown = lang === 'gleam' ? highlightGleam(code) : highlightOther(code, lang)
  return (
    `<div class="code-block" data-lang="${escapeHtml(lang || 'text')}">` +
    `<button type="button" class="code-copy" data-copy aria-label="Copy code">Copy</button>` +
    `<pre><code>${shown}</code></pre></div>`
  )
}

// ---------------------------------------------------------------------------------------------
// Markdown

function inline(text) {
  const kept = []
  const keep = (html) => `\u0000${kept.push(html) - 1}\u0000`
  let out = text.replace(/`([^`]+)`/g, (_, code) => keep(`<code>${escapeHtml(code)}</code>`))
  out = escapeHtml(out)
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
    const external = /^https?:/.test(href)
    return keep(`<a href="${href}"${external ? ' target="_blank" rel="noreferrer"' : ''}>${label}</a>`)
  })
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  out = out.replace(/(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>')
  out = out.replace(/(^|[\s(])_([^_\s][^_]*?)_(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>')
  // Restored last to first: a link's label may hold code.
  for (let i = kept.length - 1; i >= 0; i--) out = out.replace(`\u0000${i}\u0000`, () => kept[i])
  return out.replace(/\u0000(\d+)\u0000/g, (_, i) => kept[Number(i)])
}

const FENCE = /^(\s*)```\s*([\w-]*)\s*$/
const ITEM = /^(\s*)([-*]|\d+\.)\s+(.*)$/
const TABLE_RULE = /^\s*\|?\s*:?-{3,}/
const startsBlock = (line) => FENCE.test(line) || /^#{1,4}\s/.test(line) || ITEM.test(line) || /^>\s?/.test(line)

/** `defaultLang`: the language of a fence that names none (Gleam, in a doc comment). */
function markdown(text, defaultLang = 'text') {
  const lines = text.replace(/\r/g, '').split('\n')
  const out = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (/^\s*$/.test(line)) {
      i++
      continue
    }
    const fence = line.match(FENCE)
    if (fence) {
      const indent = fence[1].length
      const body = []
      i++
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) {
        const own = lines[i].match(/^\s*/)[0].length
        body.push(lines[i].slice(Math.min(indent, own)))
        i++
      }
      i++
      out.push(codeBlock(body.join('\n'), fence[2] || defaultLang))
      continue
    }
    const heading = line.match(/^(#{1,4})\s+(.*)$/)
    if (heading) {
      const level = heading[1].length + 1
      out.push(`<h${level}>${inline(heading[2])}</h${level}>`)
      i++
      continue
    }
    if (/^\s*\|/.test(line) && TABLE_RULE.test(lines[i + 1] ?? '')) {
      const cells = (row) =>
        row
          .trim()
          .replace(/^\||\|$/g, '')
          .split('|')
          .map((c) => inline(c.trim()))
      const head = cells(line)
      i += 2
      const rows = []
      while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(cells(lines[i++]))
      out.push(
        `<div class="table-wrap"><table><thead><tr>${head.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>` +
          rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('') +
          '</tbody></table></div>',
      )
      continue
    }
    const item = line.match(ITEM)
    if (item) {
      const ordered = /\d/.test(item[2])
      const indent = item[1].length
      const items = []
      while (i < lines.length) {
        const m = lines[i].match(ITEM)
        if (!m || m[1].length !== indent) break
        const body = [m[3]]
        i++
        // The item goes on while lines are indented past its marker (blank lines included, when
        // an indented line follows them).
        while (i < lines.length) {
          if (/^\s*$/.test(lines[i])) {
            const next = lines.slice(i).find((l) => !/^\s*$/.test(l))
            if (next && next.match(/^\s*/)[0].length > indent && !ITEM.test(next.slice(indent))) {
              body.push('')
              i++
              continue
            }
            break
          }
          if (lines[i].match(/^\s*/)[0].length <= indent) break
          body.push(lines[i].trim() === '' ? '' : lines[i].replace(/^\s+/, (s) => s.slice(Math.min(s.length, indent + 2))))
          i++
        }
        const inner = markdown(body.join('\n'), defaultLang)
        // A tight item is one paragraph: no <p> around it.
        items.push(/^<p>[\s\S]*<\/p>$/.test(inner) && inner.indexOf('<p>', 1) < 0 ? inner.slice(3, -4) : inner)
      }
      const tag = ordered ? 'ol' : 'ul'
      out.push(`<${tag}>${items.map((it) => `<li>${it}</li>`).join('')}</${tag}>`)
      continue
    }
    if (/^>\s?/.test(line)) {
      const body = []
      while (i < lines.length && /^>\s?/.test(lines[i])) body.push(lines[i++].replace(/^>\s?/, ''))
      out.push(`<blockquote>${markdown(body.join('\n'), defaultLang)}</blockquote>`)
      continue
    }
    const para = []
    while (i < lines.length && !/^\s*$/.test(lines[i]) && !(para.length && startsBlock(lines[i]))) {
      para.push(lines[i].trim())
      i++
    }
    out.push(`<p>${inline(para.join(' '))}</p>`)
  }
  return out.join('\n')
}

/** The first sentence of some markdown, as plain text. */
function summaryOf(text) {
  const para = text
    .trim()
    .split(/\n\s*\n/)[0]
    .replace(/\s+/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*?([^*]+)\*\*?/g, '$1')
  const end = para.search(/[.:](\s|$)/)
  return (end < 0 ? para : para.slice(0, end + 1)).replace(/:$/, '.')
}

// ---------------------------------------------------------------------------------------------
// The API, from the package interface and the source

const docText = (doc) => (doc ?? '').split('\n').map((l) => l.replace(/^ /, '')).join('\n').trim()

/** Where `start` is an opening bracket, the index of the bracket that closes it. */
function closing(source, start) {
  let depth = 0
  for (let i = start; i < source.length; i++) {
    const c = source[i]
    if (c === '"') {
      for (i++; i < source.length && source[i] !== '"'; i++) if (source[i] === '\\') i++
    } else if (c === '/' && source[i + 1] === '/') {
      while (i < source.length && source[i] !== '\n') i++
    } else if ('([{'.includes(c)) depth++
    else if (')]}'.includes(c) && --depth === 0) return i
  }
  throw new Error('unbalanced brackets')
}

/** Splits at the commas that are not inside brackets. */
function topLevel(text) {
  const parts = []
  let depth = 0
  let from = 0
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if ('([{'.includes(c)) depth++
    else if (')]}'.includes(c)) depth--
    else if (c === ',' && depth === 0) {
      parts.push(text.slice(from, i))
      from = i + 1
    }
  }
  parts.push(text.slice(from))
  return parts.map((p) => p.replace(/\/\/[^\n]*/g, '').replace(/\s+/g, ' ').trim()).filter(Boolean)
}

/** A function's signature as its source writes it, laid out as `gleam format` would. */
function signatureOf(source, name, file) {
  const at = source.search(new RegExp(`^pub fn ${name}\\(`, 'm'))
  if (at < 0) throw new Error(`${file}: no pub fn ${name}`)
  const open = source.indexOf('(', at)
  const close = closing(source, open)
  const params = topLevel(source.slice(open + 1, close))
  let ret = ''
  const after = source.slice(close + 1)
  const arrow = after.match(/^\s*->\s*/)
  if (arrow) {
    let i = arrow[0].length
    let depth = 0
    for (; i < after.length; i++) {
      const c = after[i]
      if ('(['.includes(c)) depth++
      else if (')]'.includes(c)) depth--
      else if (depth === 0 && (c === '{' || c === '\n')) break
    }
    ret = ' -> ' + after.slice(arrow[0].length, i).replace(/\s+/g, ' ').trim()
  }
  const flat = `pub fn ${name}(${params.join(', ')})${ret}`
  return flat.length <= 80 ? flat : `pub fn ${name}(\n${params.map((p) => `  ${p},`).join('\n')}\n)${ret}`
}

/** A type as its source writes it: the whole definition, or the head of an opaque one. */
function typeSourceOf(source, name, file) {
  const lines = source.split('\n')
  const at = lines.findIndex((l) => new RegExp(`^pub (opaque )?type ${name}\\b`).test(l))
  if (at < 0) throw new Error(`${file}: no pub type ${name}`)
  const head = lines[at]
  if (head.startsWith('pub opaque')) return head.replace(/\s*\{\s*$/, '')
  if (!head.trimEnd().endsWith('{')) return head
  let end = at + 1
  while (end < lines.length && lines[end] !== '}') end++
  return lines.slice(at, end + 1).join('\n')
}

// ---------------------------------------------------------------------------------------------
// Demos and guides

function demosOf(module) {
  const file = join(DEMOS, `${module}.gleam`)
  if (!existsSync(file)) return []
  const lines = readFileSync(file, 'utf8').split('\n')
  const demos = []
  lines.forEach((line, i) => {
    if (!line.startsWith('pub fn ')) return
    const m = line.match(/^pub fn ([a-z][a-z0-9_]*)\(_?model: Model\) -> Element\(Msg\) \{$/)
    if (!m) throw new Error(`${file}:${i + 1}: a demo is \`pub fn name(model: Model) -> Element(Msg) {\``)
    const doc = []
    for (let d = i - 1; d >= 0 && lines[d].startsWith('///'); d--) doc.unshift(lines[d].replace(/^\/\/\/ ?/, ''))
    if (!doc.length) throw new Error(`${file}:${i + 1}: a demo needs a /// title`)
    let stage = 'backdrop'
    const description = doc.slice(1).filter((l) => {
      const s = l.match(/^stage:\s*(\w+)\s*$/)
      if (s) stage = s[1]
      return !s
    })
    if (!STAGES[stage]) throw new Error(`${file}:${i + 1}: no stage ${stage} (${Object.keys(STAGES).join(', ')})`)
    let end = i + 1
    while (end < lines.length && lines[end] !== '}') end++
    demos.push({
      fn: m[1],
      title: doc[0].trim(),
      description: markdown(description.join('\n'), 'gleam'),
      code: codeBlock(lines.slice(i, end + 1).join('\n').replace(/^pub fn/, 'fn'), 'gleam'),
      stage: STAGES[stage],
    })
  })
  return demos
}

function guides() {
  if (!existsSync(GUIDES)) return []
  return readdirSync(GUIDES)
    .filter((f) => /^\d+-[a-z0-9-]+\.md$/.test(f))
    .sort()
    .map((f) => {
      const text = readFileSync(join(GUIDES, f), 'utf8')
      const title = text.match(/^# (.+)$/m)
      if (!title) throw new Error(`docs/guides/${f}: no "# Title" line`)
      const body = text.replace(/^# .+\n/m, '')
      return { slug: f.replace(/^\d+-|\.md$/g, ''), title: title[1].trim(), summary: summaryOf(body), body: markdown(body) }
    })
}

// ---------------------------------------------------------------------------------------------
// Gleam out

const gleamString = (s) =>
  '"' +
  s.replace(
    /[\\"\n\r\t\u0000-\u001f]/g,
    (c) => ({ '\\': '\\\\', '"': '\\"', '\n': '\\n', '\r': '\\r', '\t': '\\t' })[c] ?? `\\u{${c.charCodeAt(0).toString(16)}}`,
  ) +
  '"'

const list = (items, indent = '    ') => (items.length ? `[\n${items.map((x) => `${indent}${x},`).join('\n')}\n${indent.slice(2)}]` : '[]')

const slugOf = (module) => (module === 'gleass' ? 'setup' : module.replace(/_/g, '-'))
const titleOf = (module) => TITLES[module] ?? module.charAt(0).toUpperCase() + module.slice(1).replace(/_/g, ' ')

function main() {
  mkdirSync(join(root, 'build'), { recursive: true })
  const interfaceFile = join(root, 'build', 'docs-interface.json')
  execFileSync('gleam', ['export', 'package-interface', '--out', interfaceFile], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] })
  const modules = JSON.parse(readFileSync(interfaceFile, 'utf8')).modules

  const named = NAV.flatMap(([, ms]) => ms)
  for (const full of Object.keys(modules)) {
    const short = full === 'gleass' ? 'gleass' : full.replace(/^gleass\//, '')
    if (!named.includes(short)) throw new Error(`build-docs: ${full} is public but not in NAV`)
  }
  for (const short of named) {
    const full = short === 'gleass' ? 'gleass' : `gleass/${short}`
    if (!modules[full]) throw new Error(`build-docs: NAV names ${short}, which is not a public module`)
  }
  for (const f of existsSync(DEMOS) ? readdirSync(DEMOS) : []) {
    if (f.endsWith('.gleam') && !named.includes(f.slice(0, -6))) throw new Error(`build-docs: demo/${f} is for no module`)
  }

  const imports = new Set()
  const pages = named.map((short) => {
    const full = short === 'gleass' ? 'gleass' : `gleass/${short}`
    const file = `src/${full}.gleam`
    const source = readFileSync(join(root, file), 'utf8')
    const m = modules[full]
    const intro = docText(m.documentation.join('\n'))
    const at = (name, kind) => source.search(new RegExp(`^pub (opaque )?${kind} ${name}\\b`, 'm'))
    const url = `${HEXDOCS}/${full}.html`
    const types = Object.entries(m.types)
      .sort(([a], [b]) => at(a, 'type') - at(b, 'type'))
      .map(
        ([name, t]) =>
          `content.Item(name: ${gleamString(name)}, signature: ${gleamString(codeBlock(typeSourceOf(source, name, file), 'gleam'))}, documentation: ${gleamString(markdown(docText(t.documentation), 'gleam'))}, url: ${gleamString(`${url}#${name}`)})`,
      )
    const functions = Object.entries(m.functions)
      .sort(([a], [b]) => at(a, 'fn') - at(b, 'fn'))
      .map(
        ([name, f]) =>
          `content.Item(name: ${gleamString(name)}, signature: ${gleamString(codeBlock(signatureOf(source, name, file), 'gleam'))}, documentation: ${gleamString(markdown(docText(f.documentation), 'gleam'))}, url: ${gleamString(`${url}#${name}`)})`,
      )
    const demos = demosOf(short).map((d) => {
      imports.add(short)
      return `content.Demo(title: ${gleamString(d.title)}, description: ${gleamString(d.description)}, code: ${gleamString(d.code)}, stage: content.${d.stage}, view: ${short}_demo.${d.fn})`
    })
    const fn = `page_${short}`
    const body = `fn ${fn}() -> content.Page {
  content.Page(
    slug: ${gleamString(slugOf(short))},
    module: ${gleamString(full)},
    title: ${gleamString(titleOf(short))},
    summary: ${gleamString(summaryOf(intro))},
    intro: ${gleamString(markdown(intro, 'gleam'))},
    url: ${gleamString(url)},
    demos: ${list(demos, '      ')},
    types: ${list(types, '      ')},
    functions: ${list(functions, '      ')},
  )
}`
    return { fn, body }
  })

  const guideList = guides().map(
    (g) =>
      `content.Guide(slug: ${gleamString(g.slug)}, title: ${gleamString(g.title)}, summary: ${gleamString(g.summary)}, body: ${gleamString(g.body)})`,
  )
  const sections = NAV.map(
    ([title, ms]) =>
      `content.Section(title: ${gleamString(title)}, pages: ${list(
        ms.map((s) => `#(${gleamString(slugOf(s))}, ${gleamString(titleOf(s))})`),
        '      ',
      )})`,
  )

  const out = `//// GENERATED by scripts/build-docs.mjs from the package's public API, the demos in
//// docs/src/gleass_docs/demo and the guides in docs/guides: do not edit.

import gleass_docs/content
${[...imports].sort().map((s) => `import gleass_docs/demo/${s} as ${s}_demo`).join('\n')}

/// The component pages, in the sidebar's order.
pub fn pages() -> List(content.Page) {
  ${list(pages.map((p) => `${p.fn}()`), '    ')}
}

/// The guides, in their files' order.
pub fn guides() -> List(content.Guide) {
  ${list(guideList, '    ')}
}

/// The sidebar's sections of component pages: each page's slug and title.
pub fn sections() -> List(content.Section) {
  ${list(sections, '    ')}
}

${pages.map((p) => p.body).join('\n\n')}
`
  writeFileSync(OUT, out)
  // Formatted like the rest of docs/src, so `gleam format --check docs/src` holds.
  execFileSync('gleam', ['format', OUT], { stdio: ['ignore', 'ignore', 'inherit'] })
}

main()
