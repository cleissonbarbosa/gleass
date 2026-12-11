# Upstream

Exact copy of `src/components/liquid-glass/` from
https://github.com/bilalgursen/liquid-glass (MIT, see `LICENSE` in this folder).

- Commit: `81a9f3aa223391c22fc56289734bfc2e73143d9c` (2026-12-11)
- Do not edit these files. The framework-free ones (`engine.ts`, `dom-snapshot.ts`,
  `glass-gather.ts`, `glass-sweep.ts`, `glass-wave-*.ts`, `controls/glass/*.ts` except
  `useGlassCanvas.ts`) are bundled as they are into `src/gleass/glass_core.mjs`.
  The React files (`*.tsx`, `controls/shared.ts`, `controls/glass/useGlassCanvas.ts`) are
  kept only as the reference that `js/elements/` is ported from.
