// Entry of `src/gleass/glass_core.mjs` (built by `npm run build:core`): the vendored engine and
// the ports of the kit's React building blocks, with nothing of React left.
export { startGlassLayers, injectGlassStyles, attachedLayers } from './layers'
export { attachLayer, followGlass, lightGlass, whenSettled, GLASS_CSS } from './glass-layer'
export { setGlassTempo, glassTempo, getGlassEngine } from '../vendor/liquid-glass/engine'
