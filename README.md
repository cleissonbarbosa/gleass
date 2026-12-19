<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset=".github/assets/gleass-liquid-glass.webp" type="image/webp">
    <img src=".github/assets/gleass-liquid-glass.gif" width="960" alt="A clear glass capsule bends a ribbon of pink and violet light.">
  </picture>
</p>

<h1 align="center">gleass</h1>

<p align="center"><strong>Liquid Glass for Lustre</strong></p>

<p align="center">
  <a href="https://hex.pm/packages/gleass"><img src="https://img.shields.io/hexpm/v/gleass?color=774ab3" alt="Latest version on Hex"></a>
  <a href="https://github.com/cleissonbarbosa/gleass/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0-464c99" alt="GPL-3.0 license"></a>
</p>

<p align="center">
  <a href="https://cleissonbarbosa.github.io/gleass/"><strong>Explore the live demos</strong></a> ·
  <a href="https://cleissonbarbosa.github.io/gleass/#/guides/getting-started">Getting started</a> ·
  <a href="https://hexdocs.pm/gleass/">API reference</a>
</p>

Tab indicators glide like lenses, popups swell out of their buttons, and glass
surfaces bend and frost the page behind them. gleass brings the components and
WebGL2 engine of the [original liquid-glass React kit](https://github.com/bilalgursen/liquid-glass)
to Gleam and [Lustre](https://hexdocs.pm/lustre/). [UI SDK web components](https://ui-sdk.dev)
handle focus, keyboard interaction, ARIA, and popups.

## Quick start

gleass runs in the browser on Gleam’s JavaScript target. Use a bundler that
resolves npm dependencies, such as [Vite](https://vite.dev) with
[vite-gleam](https://www.npmjs.com/package/vite-gleam).

```sh
gleam add gleass
npm install @ui-sdk/web@0.1.0-beta.13 @ui-sdk/core@0.1.0-beta.13
```

UI SDK is in beta, so gleass pins the exact version that the original kit pins.

Call `gleass.register()` before starting Lustre. It injects the kit’s runtime
styles, registers the UI SDK elements, and attaches the engine as glass
components appear. This button uses your model to keep count of presses.

```gleam
import gleam/int
import gleass
import gleass/button
import lustre
import lustre/element.{type Element}
import lustre/element/html

type Msg {
  Pressed
}

pub fn main() -> Nil {
  gleass.register()
  let app = lustre.simple(fn(_) { 0 }, update, view)
  let assert Ok(_) = lustre.start(app, "#app", Nil)
  Nil
}

fn update(count: Int, msg: Msg) -> Int {
  case msg {
    Pressed -> count + 1
  }
}

fn view(count: Int) -> Element(Msg) {
  button.new()
  |> button.on_press(Pressed)
  |> button.view([], [html.text("Presses: " <> int.to_string(count))])
}
```

Mount the app in `<div id="app"></div>` and load the component styles with one
of the setups below. See the [Getting started guide](https://cleissonbarbosa.github.io/gleass/#/guides/getting-started)
for a stateful switch example and a backdrop that shows the refraction.

For `lustre.component`, also return `gleass.observe()` from each component’s
`init` to watch its shadow root. Use `component.adopt_styles(True)` to
bring the page’s Tailwind or prebuilt CSS into that root.

### Styling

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

The prebuilt CSS holds the classes the kit uses and scopes Tailwind’s reset
(preflight) to the kit’s own elements.

- **Dark looks.** They follow a `dark` class on an ancestor, such as `<html class="dark">`.
- **Cascade layers.** The kit's CSS sits in cascade layers (`theme`, `base`,
  `utilities`), and CSS outside a layer always wins over CSS inside one. A rule
  of your own on a bare element, such as `button { padding: 1rem }`, would
  restyle the kit's buttons. Scope those rules with a class, or put them in a
  layer.

Most components offer `glass.Clear`, which refracts the backdrop, and
`glass.Tinted`, which uses the element’s CSS background colour. You can tune
the frost, rim and refraction with `gleass/optics`.
[Styling guide](https://cleissonbarbosa.github.io/gleass/#/guides/styling)

## Components

Open a module to see its live examples, source code and API.

### Foundations

| Module | What it is | In the original kit |
| --- | --- | --- |
| [`gleass/glass`](https://cleissonbarbosa.github.io/gleass/#/components/glass) | A glass layer for any element, animated text and icon labels, plus effects for tempo, tracking and light | GlassLayer, GlassSwap, GlassReveal, `followGlass`, `setGlassTempo`, `lightGlass` |
| [`gleass/optics`](https://cleissonbarbosa.github.io/gleass/#/components/optics) | Controls for tint, rim, light, shadow and refraction | GlassOptics |

### Actions

| Module | What it is | In the original kit |
| --- | --- | --- |
| [`gleass/button`](https://cleissonbarbosa.github.io/gleass/#/components/button) | A button of glass | GlassButton |
| [`gleass/action_button`](https://cleissonbarbosa.github.io/gleass/#/components/action-button) | A button for one async action, its arrow a separate droplet | GlassActionButton |
| [`gleass/button_group`](https://cleissonbarbosa.github.io/gleass/#/components/button-group) | Related actions in one body of glass | GlassButtonGroup |
| [`gleass/slide_to_confirm`](https://cleissonbarbosa.github.io/gleass/#/components/slide-to-confirm) | A track to slide across to confirm | GlassSlideToConfirm |

### Inputs

| Module | What it is | In the original kit |
| --- | --- | --- |
| [`gleass/switch`](https://cleissonbarbosa.github.io/gleass/#/components/switch) | An on/off switch whose knob is a lens | Switch |
| [`gleass/checkbox`](https://cleissonbarbosa.github.io/gleass/#/components/checkbox) | A checkbox under a cap of glass | Checkbox |
| [`gleass/range_slider`](https://cleissonbarbosa.github.io/gleass/#/components/range-slider) | A slider whose thumb is a lens | RangeSlider |
| [`gleass/input`](https://cleissonbarbosa.github.io/gleass/#/components/input), [`gleass/field`](https://cleissonbarbosa.github.io/gleass/#/components/field) | A text field whose clear button is a droplet, with its label, description and errors | GlassInput |
| [`gleass/textarea`](https://cleissonbarbosa.github.io/gleass/#/components/textarea) | A text area for more than one line, in the field's glass | GlassInput |
| [`gleass/file_picker`](https://cleissonbarbosa.github.io/gleass/#/components/file-picker) | A glass button that opens the file chooser, a drop zone, and the chosen files | (UI SDK's File Input) |
| [`gleass/select`](https://cleissonbarbosa.github.io/gleass/#/components/select) | A select whose list swells out of its button | GlassSelect |
| [`gleass/date_reel`](https://cleissonbarbosa.github.io/gleass/#/components/date-reel) | A date and time picker of wheels | GlassDateReel |

### Surfaces

| Module | What it is | In the original kit |
| --- | --- | --- |
| [`gleass/card`](https://cleissonbarbosa.github.io/gleass/#/components/card) | A card the page frosts behind | GlassCard |
| [`gleass/badge`](https://cleissonbarbosa.github.io/gleass/#/components/badge) | A small tinted drop with text flowing through it | GlassBadge |
| [`gleass/counter`](https://cleissonbarbosa.github.io/gleass/#/components/counter) | A number whose digits roll to their new value on drums (not glass) | GlassCounter |
| [`gleass/lens`](https://cleissonbarbosa.github.io/gleass/#/components/lens) | The sliding lens of a segmented control, for options of your own | GlassLens |
| [`gleass/tabs`](https://cleissonbarbosa.github.io/gleass/#/components/tabs) | A segmented control whose selection is a lens | GlassTabs |
| [`gleass/tab_panels`](https://cleissonbarbosa.github.io/gleass/#/components/tab-panels) | Tabs under the same lens, each showing its panel (WAI-ARIA tabs) | GlassTabs, GlassLens |
| [`gleass/accordion`](https://cleissonbarbosa.github.io/gleass/#/components/accordion) | Pills that grow into cards, or tiles that part to open | GlassAccordion |
| [`gleass/carousel`](https://cleissonbarbosa.github.io/gleass/#/components/carousel) | A row of slides under glass controls | GlassCarousel |

### Overlays

| Module | What it is | In the original kit |
| --- | --- | --- |
| [`gleass/dialog`](https://cleissonbarbosa.github.io/gleass/#/components/dialog) | A pane over the dimmed page, and the alert dialog | GlassDialog |
| [`gleass/popover`](https://cleissonbarbosa.github.io/gleass/#/components/popover) | A surface its button unfolds into | GlassPopover |
| [`gleass/dropdown_menu`](https://cleissonbarbosa.github.io/gleass/#/components/dropdown-menu) | A menu of actions on its control | GlassDropdownMenu |
| [`gleass/menu`](https://cleissonbarbosa.github.io/gleass/#/components/menu) | A menu its button grows into, with submenus | GlassMenu |
| [`gleass/popup`](https://cleissonbarbosa.github.io/gleass/#/components/popup) | The glass surface shared by selects, menus and popovers. Set `solid(True)` for an opaque surface. | GlassPopup |
| [`gleass/toast`](https://cleissonbarbosa.github.io/gleass/#/components/toast) | Notifications in a stack that opens into a list | GlassToast |

### Page

| Module | What it is | In the original kit |
| --- | --- | --- |
| [`gleass/search`](https://cleissonbarbosa.github.io/gleass/#/components/search) | A search field that looks in several layers at once | GlassSearch |
| [`gleass/sweep`](https://cleissonbarbosa.github.io/gleass/#/components/sweep) | The wave that turns the page when an action lands | `sweepPage` |

### State and effects

- **The model owns application state.** Your view renders the open card, the
  chosen layer or the action button’s `Pending` and `Success` states from the
  model. Components report user interactions as Lustre messages.
- **Imperative calls are effects.** Showing a toast, following the glass and
  turning the page are `Effect`s you return from `update`.
- **Turning the page.** A turn is begun at an action button and landed with
  the message that changes the page, so the change happens behind the wave.
  `gleass/sweep` and `gleass/action_button` show how.

[State and effects guide](https://cleissonbarbosa.github.io/gleass/#/guides/state-and-effects)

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
  each upstream effect and check that the sections they replace still match.
  Changes to markup and handwritten bridges need a separate review.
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

To follow upstream, first compare two commits in a local clone of liquid-glass.
For example, to review the move to 3.4.8, run

```sh
node scripts/follow-upstream.mjs ../liquid-glass 81a9f3a 7780238
```

Review the listed Gleam modules and bridges for each changed TSX file. Both
the comparison and `npm run check` flag unmapped components and exports in
`index.ts`. Update the mapping in the script as you port them. Then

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

gleass is licensed under GPL-3.0-only (see `LICENSE`). The package includes two MIT-licensed works.

- The liquid-glass engine and effects, © Bilal Abdullah Gürşen. The MIT
  notice is at the end of `src/gleass/glass_core.mjs` in the Hex package.
- Tailwind CSS's preflight, © Tailwind Labs, MIT, in `priv/static/gleass.css`.
