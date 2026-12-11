# gleass

[![Package Version](https://img.shields.io/hexpm/v/gleass)](https://hex.pm/packages/gleass)
[![Hex Docs](https://img.shields.io/badge/hex-docs-ffaff3)](https://hexdocs.pm/gleass/)
[![Docs](https://img.shields.io/badge/docs-live_examples-0ea5e9)](https://cleissonbarbosa.github.io/gleass/)

Liquid glass for [Lustre](https://hexdocs.pm/lustre/). gleass is a port of
[bilalgursen/liquid-glass](https://github.com/bilalgursen/liquid-glass), a
React kit, to Gleam. It keeps that kit's WebGL2 engine and its components:
glass that bends and frosts the page behind it, swells under the pointer and
stretches like gel when you drag it. What the components do (focus, keys, ARIA,
popups) comes from the web components of [UI SDK](https://ui-sdk.dev), as
the original's comes from UI SDK's React components.

```gleam
button.new()
|> button.on_press(UserClickedStart)
|> button.view([], [html.text("Get started")])
```

gleass runs in the browser only (Gleam's JavaScript target), through a bundler
that resolves npm packages, such as [Vite](https://vite.dev) with
[vite-gleam](https://www.npmjs.com/package/vite-gleam).

## Installation

```sh
gleam add gleass
npm install @ui-sdk/web@0.1.0-beta.13 @ui-sdk/core@0.1.0-beta.13
```

UI SDK is in beta, so gleass pins the exact version that the original kit pins.

Call `gleass.register()` once, before you start your app. It puts the kit's
CSS on the page, registers the UI SDK elements, and starts watching the page
for glass:

```gleam
import gleass
import lustre

pub fn main() {
  gleass.register()
  let app = lustre.application(init, update, view)
  let assert Ok(_) = lustre.start(app, "#app", Nil)
}
```

### Styles

The components are styled with [Tailwind CSS](https://tailwindcss.com) v4
classes. Pick one of two setups.

**With Tailwind.** Point Tailwind at the package's source, relative to your CSS
file:

```css
@import "tailwindcss";
@source "../build/packages/gleass/src";

/* Optional: dark looks follow a `dark` class instead of the system's theme. */
@custom-variant dark (&:where(.dark, .dark *));
```

**Without Tailwind.** Load the prebuilt `build/packages/gleass/priv/static/gleass.css`.
You can copy it next to your page, or import it through your bundler:

```js
import "../build/packages/gleass/priv/static/gleass.css"
```

The prebuilt CSS holds the classes the kit uses and Tailwind's reset (preflight).
The reset is scoped to the kit's own elements, so the rest of your page is left
as it is. Two things to know:

- **Dark looks.** They follow a `dark` class on an ancestor, such as `<html class="dark">`.
- **Cascade layers.** The kit's CSS sits in cascade layers (`theme`, `base`,
  `utilities`), and CSS outside a layer always wins over CSS inside one. A rule
  of your own on a bare element, such as `button { padding: 1rem }`, would
  restyle the kit's buttons. Scope those rules with a class, or put them in a
  layer.

## Components

Each module's documentation shows its use.

| Module | What it is | In the original kit |
| --- | --- | --- |
| `gleass/glass` | The glass layer on any element; text that swaps letter by letter; a word revealed beside an icon; the kit's tempo; following and lighting the glass from `update` | GlassLayer, GlassSwap, GlassReveal, `followGlass`, `setGlassTempo`, `lightGlass` |
| `gleass/optics` | Fine-tuning of the glass: tint, rim, light, shadow, bend | GlassOptics |
| `gleass/button` | A button of glass | GlassButton |
| `gleass/card` | A card the page frosts behind | GlassCard |
| `gleass/badge` | A small tinted drop with text flowing through it | GlassBadge |
| `gleass/tabs` | A segmented control whose selection is a lens | GlassTabs, GlassLens |
| `gleass/tab_panels` | Tabs under the same lens, each showing its panel (WAI-ARIA tabs) | GlassTabs, GlassLens |
| `gleass/dialog` | A pane over the dimmed page, and the alert dialog | GlassDialog |
| `gleass/switch` | An on/off switch whose knob is a lens | Switch |
| `gleass/checkbox` | A checkbox under a cap of glass | Checkbox |
| `gleass/range_slider` | A slider whose thumb is a lens | RangeSlider |
| `gleass/input`, `gleass/field` | A text field whose clear button is a droplet, with its label, description and errors | GlassInput |
| `gleass/textarea` | A text area for more than one line, in the field's glass | GlassInput |
| `gleass/file_picker` | A glass button that opens the file chooser, a drop zone, and the chosen files | (UI SDK's File Input) |
| `gleass/action_button` | A button for one async action, its arrow a separate droplet | GlassActionButton |
| `gleass/slide_to_confirm` | A track to slide across to confirm | GlassSlideToConfirm |
| `gleass/popup` | The gooey popup the next four are made of; `solid(True)` makes any of them opaque | GlassPopup |
| `gleass/select` | A select whose list swells out of its button | GlassSelect |
| `gleass/dropdown_menu` | A menu of actions on its control | GlassDropdownMenu |
| `gleass/popover` | A surface its button unfolds into | GlassPopover |
| `gleass/menu` | A menu its button grows into, with submenus | GlassMenu |
| `gleass/button_group` | Related actions in one body of glass | GlassButtonGroup |
| `gleass/accordion` | Pills that grow into cards, or tiles that part to open | GlassAccordion |
| `gleass/search` | A search field that looks in several layers at once | GlassSearch |
| `gleass/toast` | Notifications in a stack that opens into a list | GlassToast |
| `gleass/date_reel` | A date and time picker of wheels | GlassDateReel |
| `gleass/carousel` | A row of slides under glass controls | GlassCarousel |
| `gleass/sweep` | The wave that turns the page when an action lands | `sweepPage` |

A few things work differently from React.

- **The model owns the state.** Components never keep state of their own. Your
  model holds it, and the view renders it: the open card, the chosen layer, an
  action button's `Pending` and `Success`.
- **Imperative calls are effects.** Showing a toast, following the glass and
  turning the page are `Effect`s you return from `update`.
- **Turning the page.** A turn is begun at an action button and landed with
  the message that changes the page, so the change happens behind the wave.
  `gleass/sweep` and `gleass/action_button` show how.

## Documentation

**[cleissonbarbosa.github.io/gleass](https://cleissonbarbosa.github.io/gleass/)**
has a page for each component. Each page has live examples, the Gleam code that
runs them, and the component's API, with guides on setup, styling, state and
effects, and accessibility. The API reference is also on
[HexDocs](https://hexdocs.pm/gleass/).

The site is a Lustre app in `docs/`, built from the package itself:

- **The API reference** comes from `gleam export package-interface`.
- **The examples** come from `docs/src/gleass_docs/demo/`. Each public function
  there is an example, and its doc comment gives the title and the
  description. The code shown is the code that runs.
- **The guides** come from `docs/guides/`.

`scripts/build-docs.mjs` writes all of it into one generated Gleam module, and
fails if a public module has no page. It also writes the same pages as
Markdown for AI agents (below).

```sh
npm run docs:dev     # http://localhost:5299/gleass/
npm run docs:build   # docs/dist
npm run e2e:docs     # Playwright, on the built site
```

`.github/workflows/pages.yml` deploys it to GitHub Pages on every push to
`main` that changes it.

## For AI agents

Coding agents write better gleass when they read its documentation instead of
guessing it. The site gives them every page as Markdown, made from the
package as the site is:

- **[llms.txt](https://cleissonbarbosa.github.io/gleass/llms.txt)**: an index
  of every page, after the rules an agent should keep.
- **[llms-full.txt](https://cleissonbarbosa.github.io/gleass/llms-full.txt)**:
  every page in one file, examples and API included.
- **Each page**, at `guides/<slug>.md` and `components/<slug>.md`, with
  "Copy page" and "Markdown" at the top of the page on the site.

The agent skill in `skills/gleass` teaches an agent which component fits which
need, how to set gleass up and the rules to keep. It installs into the coding
agents that read skills:

```sh
npx skills add cleissonbarbosa/gleass
```

Its `references/` are the same pages, generated by `npm run docs:gen` and
committed. The docs workflow fails when they are not what the script makes
now. `AGENTS.md` (and `CLAUDE.md`, which points to it) is for agents working
on gleass itself.

## The gallery

`examples/gallery` shows every component, with its model, in one Lustre app:

```sh
npm install
npm run dev
```

Then open http://localhost:5199.

## How it works

The engine has no React in it, so it is not ported. It is copied as it is into
`vendor/liquid-glass`, pinned to an upstream commit (see `UPSTREAM.md` there).
It is bundled with the bridges in `js/` into `src/gleass/glass_core.mjs`.
`scripts/patch-vendor.py` then patches a few things in the copy, each marked
`gleass:` where it is made. These patches take away places where the page
waited for the GPU: the shaders link in parallel, and nothing is read back.

- **Lustre renders, the bridges animate.** Lustre renders plain markup. A glass
  host has a `<canvas data-glass-layer data-layer-…>` as its first child, and
  components name their parts with `data-glass-…` attributes. One
  `MutationObserver` (`js/watch.ts`) attaches the engine and each component's
  bridge as those elements come and go.
- **The React effects are ported by script.** The scripts in `scripts/` copy
  each upstream effect and assert every replacement they make, so a change
  upstream shows up as a failed port rather than silent drift.
- **What JavaScript writes, Lustre never renders.** That covers the host's
  `style` and a few attributes. Otherwise Lustre's next render would undo the
  motion.

## Development

```sh
npm install
npm run check   # TypeScript, gleam format, unit tests
npm run e2e     # Playwright, on the built gallery
npm run e2e:docs  # Playwright, on the built documentation site
npm run build   # glass_core.mjs, priv/static/gleass.css, the gallery
```

`npm run e2e` runs in the Chrome installed on your machine. To run it in
Playwright's own Chromium instead, run `npx playwright install chromium`, then
set `E2E_CHANNEL=chromium`.

Which command rebuilds what:

- **`npm run build:core`** rebuilds `src/gleass/glass_core.mjs` from `js/` and
  `vendor/`.
- **`npm run build:css`** rebuilds the prebuilt CSS.
- **`npm run port:<name>`** regenerates one ported effect. The ported files say
  so in their first line: `GENERATED by scripts/…`.

To follow upstream:

1. Copy its `src/components/liquid-glass/` into `vendor/liquid-glass`.
2. Note the commit in `UPSTREAM.md`.
3. Run `npm run patch:vendor`, then the `port:*` scripts, then `npm run build`.

## Releasing

A GitHub Actions workflow (`.github/workflows/publish.yml`) publishes the
package to Hex, with its docs on hexdocs.pm, when a version tag is pushed.

1. Set `version` in `gleam.toml`, and commit.
2. Tag that commit with the same version, and push the tag:

   ```sh
   git tag v1.0.0
   git push origin v1.0.0
   ```

Before it publishes, the workflow checks that:

- the tag names `gleam.toml`'s version;
- `npm run check` and the end-to-end tests pass;
- the generated files are committed as their builds make them now. Hex gets
  the committed `glass_core.mjs` and `gleass.css`, so an unbuilt change would
  never reach it;
- `vendor/liquid-glass` has every patch of `scripts/patch-vendor.py`.

The workflow needs a repository secret, `HEXPM_API_KEY`: a Hex API key that can
publish, made on hex.pm under Dashboard, then Keys. The publish job runs in the
`hex` environment. In the repository's settings, you can give that environment
required reviewers, so that each release waits for your approval.

## Licence

gleass is licensed under the GNU GPL v3 (`LICENSE`). It includes:

- the liquid-glass engine and effects, © Bilal Abdullah Gürşen, MIT
  (`vendor/liquid-glass/LICENSE`), bundled into `src/gleass/glass_core.mjs`;
- Tailwind CSS's preflight, © Tailwind Labs, MIT, in `priv/static/gleass.css`.
