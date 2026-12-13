# Yolky Snow Planet

The current Android preview is V35. The Alpine planet follows Melbourne's seasons offline. Wildlife lives in different habitats across the planet and responds to nearby animals, people and dogs. Drag to explore, twist with two fingers to rotate, and pinch to zoom. After screen-off the view returns to a wider shot of the cottage and the curve of the planet. Tap the cottage bell to call the two dogs home. The in-app season buttons do not change the applied wallpaper.

The Android package is `org.wunderforge.yolky.snowpreview`, version code `35` / `0.35-preview`. This is separate from the 2.5D app. Weather is simulated; no live forecast, location permission or network access is required.

## Build on Windows

Use Node 24 (original build), npm, JDK 17 or 21, Android SDK Platform 35 and Build Tools 35.0.0. Set `JAVA_HOME` and `ANDROID_HOME` for the Android build. The preview APK uses the machine's existing Android debug keystore; keeping the same signer is required for an in-place upgrade of the private test.

From this directory:

```powershell
npm ci
npm test
npm run test:v24
npm run build
.\android\Build-Preview.ps1 -VersionCode 35 -OutputName Yolky-3D-Snow-V35.apk
```

The standalone web assets are in `dist/web/` and the signed preview is in `dist/android/Yolky-3D-Snow-V35.apk`. Neither is tracked. Building does not release or upload the app. See the [V35 notes](../../docs/releases/v35-source.md), [wildlife validation](tests/V34-quality.md) and [home-framing validation](tests/V35-home-framing.md).

## Source and attribution

- `web/`: rendering, animation and input.
- `public/`: assets required by the build.
- `android/`: native wallpaper service, preview and build script.
- `tests/`: orbit persistence, input cancellation and overlapping renderer handoff.

See the [Papertrails MIT notice](LICENSE) and [third-party and artwork notices](THIRD-PARTY-NOTICES.md). The project artwork is not covered by the Papertrails MIT license.

## V18 porch experiment branch

The accepted V17 wallpaper remains on the baseline branch. This lab keeps the current Android wallpaper unchanged: the test APK has a distinct application ID, no installed wallpaper service, and no distribution step.

Run `npm test`, `npm run build`, then `.\tools\Build-Life-Lab.ps1`. Open **Yolky 3D Lab**; the automatic porch run begins in the existing world. The **Watch a moment** menu exposes paired owner walks (empty hand vs. sandwich) and an early turn, plus the automatic mode. Watch the first 15 seconds. This is a narrow behavior test, not a scripted scene or a new daily-life release.

The person follows a repeatable route independent of the dog; YK responds only to cues within reach and weighs them against staying put. The runtime contains no language model and does not need a network connection. The test can examine outcome differences; it does not prove the reactions feel natural to a new viewer.

`node tests/porch-webgl.mjs` is an optional screenshot/trace check using the isolated Chromium installed on the current development machine.


## V19: the hearth on a winter evening

The same wallpaper now tracks a small supply of fuel and wood over real elapsed time. No scenes are queued while hidden. When the hearth weakens, the resident may tend it, collect wood if needed, or stay inside according to the world state. YK can notice but is not required to rescue it. Keep the usual settled first view and the existing V17 controls.

**Watch a moment → When the fire gets low** starts the same rules in an accelerated, controlled setup. It does not use the applied wallpaper’s save data. Use **Back to live view** to restore the ordinary preview.

Acceptance: quiet first frame, low flame/embers before intervention, relight only after the resident reaches the hearth, calm again afterward, no false flame from tapping a cold pit, and no hidden rendering loop. On-device FPS and battery need physical testing separately; do not claim that submission counts prove a handset improvement.



## V20: a day in the village

The production candidate keeps the V19 hearth, adds an autonomous familiar dog visitor, and varies time-of-day wildlife and quiet outings without tying any encounter to unlock. Paws make short-lived tracks on snow. The on-device menu can replay controlled examples, but the wallpaper does not replay them when opened.

Use the normal Windows build above (V20 default, same package as V19). See [story and integration acceptance](tests/V20-release-gate.md) and [repeat-glance WebGL harness](tests/v20-release.mjs). Measured emulated draw workload is not real-device battery performance.


## V21: snow comes and goes

Weather is an offline, slowly changing part of the winter planet. Clear spells stop drawing snow; a shower starts after the high cloud patches gather, and the far hillside loses contrast while the lodge and dog stay legible. Cloud altitude and scale are distinct from the trees and the sun/moon.

Use the regular wallpaper or open **Watch a moment → Weather** to compare clear, light snow and a stronger shower without changing the camera or interrupting residents. The weather menu only overrides the preview. See [the visual and efficiency gate](tests/V21-weather-gate.md). The V21 build uses the same Android package as V20 and does not publish automatically.

## V22: Companions and Melbourne sky

Yolky and his resident husky share the trail without sharing every activity. A far-side wolf family has its own quiet routine; encounters are not queued on unlock. Yolky can rest briefly farther along the trail, but comes back for meals and long sleeps.

The sky is offline and tied to a fixed Melbourne observer, UTC date and local civil time. The in-app Melbourne sky menu compares today at noon, tonight at 22:30 and the same local time six months later. These previews do not modify the wallpaper clock. The Milky Way rendering and shooting stars are stylized; meteors are occasional ambience, not live observations or predictions. See the separately licensed [HYG star data and attribution](public/HYG-CATALOGUE-LICENSE.txt).

`node tests/v22-interactions-webgl.mjs --sky` exercises actual pointer events and seasonal demo framing on the built WebGL bundle. `node tests/v22-smoke-webgl.mjs` checks the chimney tap burst independently. Bench counters are software-render/workload measurements, not handset FPS or battery estimates.

## V23: an Alpine valley three times the diameter

The Android wallpaper runs the enlarged Alpine world. For standalone WebGL add `?world=alpine` to the URL. It uses the same production renderer and actors, a local baked terrain file generated during build, and the Melbourne sky model. See [design and integration gates](../../docs/V23-world-design.md).

**Watch a moment → The Alpine valley** demonstrates the overview and three real routes. These are controlled starts, not teleports during ordinary wallpaper use. The Melbourne sky submenu offers clock-date examples and a July Milky Way view.

`npm test` runs both the compact-world regression and the Alpine rules. Also run `node tests/v23-landscape-webgl.mjs`, `node tests/v23-alpine-life-webgl.mjs` and `node tests/v22-interactions-webgl.mjs --alpine --sky`. Set `YOLKY_WEB_OUT` to a distinct folder under this app's `dist` for a separate immutable build; reuse that folder via `YOLKY_WEB_ROOT` in WebGL tests and `-Web` in the Android packager.
## V26–V27: animal art and the live night sky

V26 replaces the husky companion with a distinct Finnish Lapphund, refreshes the wolf family, and gives the traveller a rigged matte-coated horse. V27 keeps the same world and stops light snow from nearly erasing the stars and the Milky Way on the night side. It does not change celestial positions or render stars through a whiteout. See [V27 evidence](tests/V27-night-sky.md).
