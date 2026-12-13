# From one character to a live wallpaper

The input is a single approved character in its final pose plus an environment. The deliverable is ten registered PNGs and a set of small motions. Yolky is the worked example. Large turns can reveal neck or tail geometry that was hidden in the reference. Test another character before assuming the same pivots or motion limits fit it. [Copy-ready prompts](prompts.md)

## 1. Approve the resting pose

Choose the character, lighting, camera and ground contact first. Leave room around the ears, feet and tail. Keep the reference and its permission record privately. A front-facing or slight three-quarter pose works with this rigid-layer renderer. Identify which part must move for each action before splitting the art.

## 2. Separate visible layers and depth

Use a layer mask, selection or object-extraction tool to isolate each visible part from the *same* master. Export each on the original transparent canvas. Compare a neutral stack to the reference at full size. Check eye corners, ear roots, neck, feet and tail root. An extraction can recenter a part even on a perfectly sized canvas. Repair or locally fill hidden overlaps only where a planned movement exposes them.

| Directory | Yolky files | Canvas and placement |
| --- | --- | --- |
| `artwork/source/` | `background.png` | 1152 × 2048, opaque, centered cover with 7.5% overscan |
| `artwork/source/` | `layer-1.png` | 1530 × 1677, transparent tree plane, top-aligned |
| `artwork/source/` | `layer-2.png` | 1530 × 1350, transparent grass plane, bottom-aligned |
| `artwork/rig/` | `tail.png`, `torso.png`, `ear-left.png`, `ear-right.png`, `head.png` | Each 2048 × 1152, origin at upper left |
| `artwork/rig/` | `blink.png`, `mouth.png` | Same rig canvas, transparent outside the edited feature |

Draw order is background → trees → contact shadow → tail → torso → ears → head → active face patches → grass. Keep the dog and its shadow out of the environment plates. Fill the distant plate behind nearer objects so small offsets reveal scenery.

## 3. Register and mask expressions

Make the closed-eye and slight-smile edits independently from the same neutral head. Overlay each edit at 50% opacity to check eye corners, nose and jaw. If a landmark drifts, realign the edit or redo the local edit before masking. Store the working edits outside the public assets.

The optional JDK tool takes the neutral head, one aligned edit, a **new** output path, a feather width and one or more rectangles. Coordinates are source pixels, with left/top inclusive and right/bottom exclusive. Run from the repository root with your private input files in the indicated locations. The output directory must exist.

```text
java tools/MaskExpression.java artwork/rig/head.png closed-eyes-edit.png blink-candidate.png 9 854 275 951 360 988 281 1080 368
java tools/MaskExpression.java artwork/rig/head.png smile-edit.png mouth-candidate.png 9 871 397 1057 500
```

These are Yolky’s eye and mouth boxes. For another character, measure its own boxes. Inside each box the tool copies edited RGB, limits alpha to the smaller of the base and edit alpha, and feathers inward from the edge. The strongest mask wins in an overlap. Outside the boxes the output stays transparent. Compare neutral, blink, mouth and both patches over the unchanged head. After review, use the two patches as `artwork/rig/blink.png` and `mouth.png`. The bundled PNGs already contain the approved patches.

## 4. Pack and bind

The normal build runs [PackArtwork.java](../tools/PackArtwork.java). It copies all three scene planes and trims the seven rig parts to their visible bounds with a one-pixel filter border where space permits. It verifies the decoded crop and records each original upper-left coordinate in `app/build/generated/wallpaperAssets/registration.txt`. Yolky’s packed blink starts at (854, 275) and its mouth at (871, 397). Draw both at their recorded coordinates under the head transform.

For a replacement using the same layout, keep the filenames, canvas sizes, landmark positions and alpha. For a different silhouette, update these places together:

| File | What to measure |
| --- | --- |
| [Renderer.java](../app/src/main/java/com/wunderforge/yolkywallpaper/Renderer.java) | Joint pivots in rig pixels. Yolky uses tail (1281, 910), torso (1050, 1085), ears (865, 307) and (1090, 312), head (980, 655), shadow center (1100, 1081). |
| [Scene.java](../app/src/main/java/com/wunderforge/yolkywallpaper/Scene.java) | Dog scale, foot anchor, depth and hit box. Yolky’s hit box spans (730, 110) to (1490, 1100). Feet sit at 87.5% of viewport height. |
| [SceneChecks.java](../tools/SceneChecks.java) | Set expected landmark and plane dimensions from the newly approved composition before running the checks. |
| [PackArtwork.java](../tools/PackArtwork.java), [Artwork.java](../app/src/main/java/com/wunderforge/yolkywallpaper/Artwork.java) | If changing the rig canvas or part list, update the size guard, packing list and loader to match. |

## 5. Bound motion and verify

Choose the ground at the character’s feet as the camera reference. Yolky, the contact shadow and the grass share a fixed transform. The opaque backdrop contains ground too. Its upper 45% of viewport height moves with the distant forest; from 45% to 73% the displacement falls linearly to zero, and below 73% the ground stays fixed. The tree layer moves in the same direction at a smaller distance. Keep sensor tilt out of character scale and head rotation; the rig supplies idle and tap motion.

At full positive input, the upper forest shifts (−18, −10) and the trees (−8, −4.5) in 675-wide logical coordinates. Negative tilt mirrors those offsets. Centered cover at 1.075× and the 1.065× tree width leave room at both extremes. For new art, locate the ground contact in **every** plane and adjust the transition around that artwork. Compare the feet, shadow and ground pixels at a fixed animation time across opposite tilts.

The engine calibrates the sensor baseline on resume and rotation, smooths relative tilt, and clips it at 24 degrees. The frame loop caps at 25 fps. Hiding the surface stops scheduled draws and sensor delivery.

Run the README build and `:app:checkScene`. Inspect a neutral frame, then all four tilt corners in 9:16 and 9:20. Look for exposed edges, floating feet, disconnected joints or a patch that slides with head rotation. Try tap, long press, swipe returning to the dog, hide/resume and screen rotation. Check launcher and lock-screen behavior on the intended phone. A battery claim needs a timed measurement on that device.
