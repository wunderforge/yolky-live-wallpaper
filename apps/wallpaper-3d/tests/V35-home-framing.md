# V35: a wider opening at home

Only the automatic home framing changes. In portrait, the lens opens at 0.38 rather than the old 0.59 close framing: the cottage is still centered, and there is room for the crest, river and planetary rim. The old optical stop, pinch curve, saved zoom scale, maximum close-up and story lenses do not move. Wide displays use a closer framing to preserve a clear line of sight to the bell. The next real wake recalculates that framing for the current screen shape. Cancelling unlock in the same wake cycle keeps the user's current view.

Visual comparison of seven in-world angles used the same portrait scene. The chosen lens showed both rims while still making the cottage identifiable. The sealed build's first-frame comparison measured 66 → 67 draw calls and 149,266 → 155,429 submitted triangles; the widened frame uses the existing distant scenery and actor batching and adds no models or effects. This is a renderer workload comparison, not a phone FPS result.

Run `node tests/v29-wake-home.mjs`, `node tests/v23-lens.mjs`, `node tests/orbit-handoff.mjs`, `node tests/wallpaper-lifecycle.mjs`, and `node tests/v33-applied-webgl.mjs` against the sealed web build. Before release verify first open and a true screen wake through the normal Android entry with the signed package.
