# Reusable authoring prompts

Replace the bracketed fields. Each prompt has a distinct output to review before starting the next. Use an image editor for selections and a coding tool for pixel-exact operations. These templates describe the workflow for making new artwork. The bundled example builds directly from its PNGs.

### 1. Neutral character reference

> Create one full-body reference of [original character] in [pose and style], facing [direction], lit from [direction]. Keep both feet on one ground line. Show the ear roots, neck and tail attachment where the pose allows. Leave transparent padding on all sides within [canvas dimensions]. Deliver one neutral pose at a fixed camera angle. Use only the references I have cleared for this project.

### 2. Extract moving parts

> Use the approved [master]. Isolate [one named visible part] with a selection or layer mask. Preserve its visible source pixels, silhouette and position. Export one transparent PNG on the master canvas with origin at top left. Show it over the unchanged reference so I can check registration. Repeat independently for each named part. Identify the exact hidden overlap needed at [joint] before filling it.

### 3. Separate environment depth

> Prepare three planes for [scene] with the same light direction, perspective and ground contact at [anchor]. Make an opaque distant plate that fills the view behind all nearer objects, a transparent upper tree or midground plane, and a transparent lower foreground plane. Preserve the approved portrait framing at [short aspect] and [tall aspect]. Omit the character and its contact shadow. Supply each plane separately and show a neutral composite.

### 4. Edit one expression

> Starting from the unchanged neutral head, change only [both eyes to gently closed / mouth to a subtle smile]. Keep the original canvas, nose tip, eye corners, jaw, lighting and outline registered. Return a full-canvas edit. I will mask only [feature region] and composite it over the neutral head. Start every expression from that same neutral head.

### 5. Mask and pack deterministically

> Overlay [aligned edit] on [neutral head] at original size. Report landmark drift before processing. Using [source-pixel rectangles] and [feather width], copy only edited feature pixels into a transparent full-size patch and constrain alpha to the head and edit. Verify zero visible pixels outside the rectangles. Pack the approved parts by trimming transparent margins with a filter border, retaining original offsets and checking decoded pixels. Report the offsets and the neutral, blink, mouth and combined checks.

### 6. Bind motion and review the result

> Bind [character] in the approved draw order with [measured pivots, foot anchor and shadow]. Keep face patches attached to the head. Start with tiny breathing, ear motion and tail wag. Use the feet, contact shadow and local ground as a single fixed camera reference, including ground painted into any background plate. Give [distant and midground layers] different travel in the same direction under calibrated, smoothed and clipped tilt. Ease travel to zero over the ground. Verify overscan at both extremes and compare the contact region at the same idle phase. Keep head rotation and character scale independent of the sensor. On a short character tap, trigger [reaction]. Keep swipes available to the launcher. Compare both aspect ratios at neutral and tilt extremes, and inspect joints, feet, patch edges and resume behavior. Report host-test results, observed phone behavior and any unmeasured performance separately.
