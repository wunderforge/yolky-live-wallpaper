# V34: a lived-in Alpine planet

The design target is finding different things by looking at different places, not keeping every pixel busy. The cottage can be quiet, but its woodland edge, the village, shore, highlands and opposite hemisphere each have local activity. Habitat routes are fixed to the terrain, not to the opening screen; adults, juveniles and seasonal species have stable identities, individual rhythms and different social roles.

Encounters use physical proximity and suitable routes: a fox can track and briefly pursue a hare, which can reach refuge; approaching people and dogs can alarm the closest animals. Reactions stop when threat or contact is gone, rather than replaying on unlock. Yolky and the cottage resident can glance toward an actual animal without abandoning sleep, a recall, a greeting or chores. The warm-season porch also has small dusk moths, using one instanced draw near the cottage and no uploads when inactive.

## Acceptance

- Readable near, middle and distant ecology from the normal entry and an unforced rotate. The fixed portrait view sweep in `v34-planet-wildlife-webgl.mjs` compares V33 and V34 at cottage, village, meadow, mountain, lake, far river, backwoods, southern hillside and full globe. At the reported after-dark time, check the cottage and distant territory as well.
- Summer contains more active animals than winter. No ducks on frozen water. Confirm per-animal roles and non-synchronized recoveries, no path penetration, no repeated reaction to a person standing in one place, pursuit ends, and return to Auto, screen-off and direct touch do not reset the rest of the world.
- On fair matched lenses, record draw calls and submitted triangles, optimizations to the local/remote model, and fast pan/zoom. These workload samples are not a physical phone's FPS or power measurement.
- Validate the final signed APK, renderer startup and manual season change in the Android app, and preserve offline use with no internet or location permissions.

## Evidence

- `node tests/v34-populations.mjs`: 49 surveyed additions; 89 / 126 / 159 / 92 enabled ecology records for winter / spring / summer / autumn respectively. This includes existing shore, pasture and squirrels, but not every animal system on the planet. Validated route clearance, actions at 60 seconds, individual taps, culling across the limb, and the outer-lens instance budget.
- `node tests/v34-encounters.mjs`: both real summer foxes took part in 17 approaches and 14 chases over five minutes at 20 Hz. The remaining predator–prey gap after the body radii was at least 0.153 m. The test also covers a moving dog visiting multiple habitats, independently moving villagers, retreat, overlapping threats, a frozen lake and rejected stale cues after wake/camera cuts.
- `node tests/v34-wildlife-attention.mjs` and `node tests/v34-moths.mjs` check gaze and wake priorities at 20–120 Hz, the lack of repeated cues under a lingering target, and zero moth instance uploads when inactive.
- WebGL baseline vs batched V34 in matched summer lenses: cottage 37 → 49 draw calls (before batching the same V34 scene was 78); globe 95 → 98 draw calls and 232,059 → 234,563 submitted triangles. Close and far animals remain in the scene; rigid moving parts use shared geometries and instanced submissions. These are instrumented rendering counts, not a phone frame-rate claim.
