// Compare the same compiled button app under both registration policies.
// Inspect the modules esbuild actually wrote, not the ones it resolved.
import assert from 'node:assert/strict'
import { gzipSync } from 'node:zlib'
import { build } from 'esbuild'

async function bundle(label, contents) {
  const result = await build({
    stdin: { contents, resolveDir: 'build/dev/javascript/gleass' },
    bundle: true, minify: true, format: 'esm', write: false, metafile: true,
  })
  const bytes = result.outputFiles[0].contents
  const inputs = Object.keys(Object.values(result.metafile.outputs)[0].inputs)
  const entries = inputs.filter(path => path.includes('@ui-sdk/web/dist/entries/')).map(path => path.split('/').pop())
  console.log(`${label}: ${entries.length} UI SDK entries, ${bytes.length} bytes minified, ${gzipSync(bytes).length} bytes gzip`)
  return { entries, size: bytes.length, inputs }
}

const button = `
  import * as button from './gleass/button.mjs'
  import { toList } from './gleam.mjs'
  register()
  console.log(button.view(button.new$(), toList([]), toList([])))
`
const one = await bundle('Button', "import { register } from './gleass/glass.mjs'\n" + button)
const all = await bundle('All elements', "import { register } from './gleass.mjs'\n" + button)
assert.deepEqual(one.entries, ['button.js'])
assert.equal(all.entries.length, 22)
assert.ok(one.size < all.size)

const slider = await bundle('Slider', `
  import { register } from './gleass/glass.mjs'
  import * as slider from './gleass/range_slider.mjs'
  import { toList } from './gleam.mjs'
  register()
  console.log(slider.view(slider.new$('Volume'), toList([])))
`)
assert.deepEqual(slider.entries.sort(), ['field.js', 'slider.js'])

const format = await bundle('Formatting', "export { format_number, fold } from './gleass/format.mjs'")
assert.deepEqual(format.entries, [])
assert.ok(!format.inputs.some(path => path.endsWith('/glass_core.mjs')))
