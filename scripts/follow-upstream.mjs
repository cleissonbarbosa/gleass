// Check the vendored barrel during npm run check. With two revisions from a
// liquid-glass clone, report the hand-written parts to review before a sync.
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import ts from 'typescript'

// Upstream module -> Gleam modules, bridges and public exports (including types).
// List names individually so a new export in an existing module is visible.
const ports = {
  'controls/Checkbox': ['checkbox', 'controls'],
  'controls/Icon': ['checkbox switch range_slider', 'controls'],
  'controls/RangeSlider': ['range_slider', 'controls counter'],
  'controls/Switch': ['switch', 'controls'],
  'engine': ['glass', 'layers', 'setGlassTempo glassTempo QUICK GlassTempo'],
  'glass-accordion': ['accordion', 'accordion'],
  'glass-action-button': ['action_button', 'layers sweep', 'GlassActionButton GlassActionButtonProps GlassActionState GlassActionSweep'],
  'glass-badge': ['badge', 'views badge', 'GlassBadge GlassBadgeProps'],
  'glass-button': ['button', 'layers swap', 'GlassButton GlassButtonProps GlassButtonSize'],
  'glass-button-group': ['button_group', 'group', 'GlassButtonGroup GlassButtonGroupItem GlassButtonGroupSeparator GlassButtonGroupText GlassButtonGroupProps GlassButtonGroupItemProps GlassButtonGroupSize GlassButtonGroupOrientation'],
  'glass-card': ['card', 'layers', 'GlassCard GlassCardProps'],
  'glass-carousel': ['carousel', 'carousel'],
  'glass-counter': ['counter range_slider', 'counter', 'GlassCounter REEL GlassCounterProps'],
  'glass-date-reel': ['date_reel', 'date-reel'],
  'glass-dialog': ['dialog', 'dialog'],
  'glass-dropdown-menu': ['dropdown_menu', 'popup'],
  'glass-input': ['input textarea field', 'input'],
  'glass-layer': ['glass optics', 'layers glass-layer swap reveal', 'GlassLayer GlassStyles GlassSwap GlassReveal GLASS_REVEAL followGlass GLASS_CSS useGlassTempo GlassLayerProps GlassMaterial GlassDroplet GlassOptics'],
  'glass-lens': ['lens tabs tab_panels', 'views lens', 'GlassLens GlassLensProps'],
  'glass-menu': ['menu', 'popup'],
  'glass-popover': ['popover', 'popup'],
  'glass-popup': ['popup', 'popup popup-morph', 'GlassPopupAnchor GlassPopupSurface GlassPopupText useGlassPopup GlassPopup GlassPopupFrom GlassPopupOpening'],
  'glass-search': ['search', 'search'],
  'glass-select': ['select', 'popup'],
  'glass-slide-to-confirm': ['slide_to_confirm', 'slide', 'GlassSlideToConfirm GlassSlideToConfirmProps GlassSlideState GlassSlideSize'],
  'glass-tabs': ['tabs tab_panels', 'views lens', 'GlassTabs GlassTabsProps GlassTabOption'],
  'glass-toast': ['toast', 'toast'],
}

function unmapped(name) {
  console.error(`Unmapped upstream item: ${name}. Update scripts/follow-upstream.mjs.`)
  process.exitCode = 1
}

const args = process.argv.slice(2)
if (args.length !== 0 && args.length !== 3) {
  console.error('Usage: node scripts/follow-upstream.mjs [path-to-liquid-glass old-commit new-commit]')
  process.exit(1)
}

const [cwd, old, next] = args
const git = (...argv) => execFileSync('git', argv, { cwd, encoding: 'utf8' }).trim()
const revision = (ref) => git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}')
const kit = 'src/components/liquid-glass/'
const vendor = new URL('../vendor/liquid-glass/', import.meta.url)
const to = cwd && revision(next)
const files = cwd
  ? git('diff', '--name-only', '--no-renames', revision(old), to, '--', kit).split('\n').map(file => file.slice(kit.length))
  // Git and the mapping always use forward slashes, including on Windows.
  : readdirSync(vendor, { recursive: true }).map(file => file.replaceAll('\\', '/'))
for (const file of files.filter(file => file.endsWith('.tsx'))) {
  const port = ports[file.slice(0, -4)]
  if (!port) {
    unmapped(file)
    continue
  }
  if (cwd) {
    const modules = port[0].split(' ').map(name => `src/gleass/${name}.gleam`)
    const bridges = port[1].split(' ').map(name => `js/${name}.ts`)
    console.log(`${file} → ${[...modules, ...bridges].join(', ')}`)
  }
}

const source = cwd
  ? git('show', `${to}:${kit}index.ts`)
  : readFileSync(new URL('index.ts', vendor), 'utf8')
const index = ts.createSourceFile('index.ts', source, ts.ScriptTarget.Latest, true)
for (const node of index.statements) {
  if (ts.isExportDeclaration(node) && node.exportClause && ts.isNamedExports(node.exportClause)) {
    const from = node.moduleSpecifier?.text?.replace(/^\.\//, '')
    const mapped = ports[from]?.[2]?.split(' ') ?? []
    for (const item of node.exportClause.elements) {
      if (!mapped.includes(item.name.text)) unmapped(`${from} → ${item.name.text}`)
    }
  } else if (ts.isExportDeclaration(node) || ts.isExportAssignment(node) ||
             node.modifiers?.some(mod => mod.kind === ts.SyntaxKind.ExportKeyword)) {
    // A wildcard or a new inline declaration also needs a deliberate review.
    unmapped(node.getText(index))
  }
}
