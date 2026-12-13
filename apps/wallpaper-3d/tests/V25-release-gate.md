# V25 — two genuine 3D companion studies

The same high-capability model worked on two separately run briefs. The open brief specified a real 3D Husky and no artistic restrictions. It produced Mistral, a deliberately stylized, seated juvenile with a strong visual identity, but no skeleton or animation. The other brief derived an adult Husky from the accepted Yolky geometry and retained the skin, bones and animation clips. Judge both actual assets under matched orthographic cameras and neutral light, not their most flattering individually selected render. Yolky is the control and must remain byte-for-byte unchanged.

The adult derivative belongs in this world. Its muzzle, stance and fur read as an animal in the same setting; the open version is a better standalone collectible than a moving adult companion. This one comparison does not establish a general rule about constrained prompts. The transferable methods are to communicate the outcome (a living companion that stands and moves beside Yolky), avoid dictating the art implementation, and compare actual usable assets in the same conditions.

Breed reference: FCI Siberian Husky standard 270, AKC Alaskan Malamute standard, and North Cascades National Park's gray wolf description. These set broad anatomical cues, not a requirement for photo-realism.

Checks:
1. Compare full-resolution and mobile versions at matching camera, pose and light. Reject eye and nose simplification if it changes the face. Initial 8K uniform reduction was rejected for this reason.
2. Package the chosen GLB, not a source image or static model. Preserve the native animator and an original Yolky that is independent and unchanged; use existing surface, path, contacts, and collision behavior.
3. Exercise actual feet, eye/head movement, tap greeting, dogs apart and together, shore outing, wolf and bear encounters, and visiting dog's play. Confirm the original Yolky continues acting normally.
4. Compare idle and busy scenes at the same viewport. Confirm both source GLBs are present in the exact signed APK and the Android emulator can update from V24 and reach a live frame.

## Result

- Shipped from source dcf635a as 0.25-preview (25). APK SHA-256 DDE49B0F53A987C77030FEDAFE5521F51477388784D5D5FFB9665A5C8AF51B76. Exact embedded Yolky and Husky hashes checked. Adult mesh husky-ash: 19,988 triangles, 1 skinned draw, 25 joints. No alteration to original Yolky.
- Final WebGL two-dog greeting/play, bear, traveler and 101 lifecycle scenarios passed. Emulator covered V24-to-V25 update and showed the live new model. Focus run: home 37 draws / 4.2 ms p95, traveler home 64 draws / 10.3 ms p95 (desktop software WebGL only, not phone FPS). Malamute and wolf are non-shipping studies; the wolf's alternate seated tail needs a pose-specific correction.
