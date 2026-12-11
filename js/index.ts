// Entry of `src/gleass/glass_core.mjs` (built by `npm run build:core`): the vendored engine and
// the ports of the kit's React building blocks, with nothing of React left.
export { startGlass, injectGlassStyles } from './watch'
export { attachedLayers } from './layers'
export { attachLayer, followGlass, lightGlass, whenSettled, GLASS_CSS } from './glass-layer'
export { setGlassTempo, glassTempo, getGlassEngine } from '../vendor/liquid-glass/engine'
