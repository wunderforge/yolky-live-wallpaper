# Release checks

1. Build only the intended app, using its README. Run its tests and confirm the application ID and version before sharing. Never use one app's APK or signing identity for the other.
2. Verify install and upgrade from the preceding build on a test device. Choose the wallpaper in Android's picker and test the launcher and lock screen. Check cold launch, screen-off/resume and the app-specific gestures.
3. For 3D, pan away from the cottage, start unlocking, then back out. Confirm the previous view resumes. Compare idle and touch performance on a real device before making performance claims.
4. Keep installable candidates and signing material outside Git. Verify the accepted artifact's SHA-256, the authorized distribution destination, and the intended testers before distribution. The monorepo build does not upload anything.
5. For public store release, review production signing, upgrade compatibility and listing separately. A private Firebase APK is not a public/store release.
