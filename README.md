# Yolky live wallpaper for Android

Yolky sits in a woodland clearing, breathing and blinking, with small ear and tail movements. Tap the dog for a blink, smile and wag. Tilt the phone to look past the trees into the forest. The distant woodland shifts farther than the canopy while Yolky’s paws and shadow stay planted in the clearing. The wallpaper displays artwork only.

Yolky is the bundled example of a layered 2D character rig. A Java `WallpaperService.Engine` draws the scene on Android Canvas. Opening the launcher activity takes you to Android’s wallpaper preview, where you choose whether to apply it. All art ships with the app. It requests zero app permissions and uses no network or third-party runtime libraries.

<img src="docs/yolky-preview.png" alt="Yolky in a warm illustrated woodland, portrait browser prototype" width="260">

*Approved browser reference for the Android wallpaper.*

## Build and test

Use a JDK 17 or 21 (tested with 21), Android SDK Platform 35 and Android SDK Build Tools 35.0.0. Install the SDK packages through Android Studio’s SDK Manager. Set `JAVA_HOME` to your JDK and `ANDROID_HOME` to the SDK. For the optional art-authoring command, put the JDK’s `bin` directory on `PATH`. The project targets API 35 and runs on API 26 or later on devices that support live wallpapers.

From the repository root:

| Shell | Build the debug APK and run the host tests |
| --- | --- |
| Windows PowerShell | `.\gradlew.bat clean :app:assembleDebug :app:checkScene` |
| macOS / Linux | `./gradlew clean :app:assembleDebug :app:checkScene` |

The wrapper pins Gradle 8.14 and verifies the downloaded distribution’s checksum. The build uses Android Gradle Plugin 8.11.1. A first build needs access to Gradle and the build repositories. With the wrapper distribution, SDK and build dependencies already cached, add `--offline` after the wrapper command. [Gradle checksums](https://gradle.org/release-checksums/)

The result is a locally debug-signed APK at `app/build/outputs/apk/debug/app-debug.apk`. The build and host tests run without a phone. The original prototype was tried on a physical phone and reported usable. Launcher-specific gestures, lock-screen availability and battery life have no cross-device or measured result here.

## Use your own art

1. Prepare three scene planes and seven registered character parts. Keep the neutral reference and full-size edits in your own authoring workspace.
2. Replace the ten named PNGs in `artwork/`. Align the face patches to the head and set joint pivots, the contact shadow and touch bounds for the new character.
3. Rebuild, run the geometry checks, then compare the neutral pose and motion on your intended screen. The included coordinates and tests describe Yolky’s silhouette.

The [art workflow](docs/art-workflow.md) gives filenames, dimensions, mask commands and the exact code locations to adapt. The [reusable prompts](docs/prompts.md) cover reference creation through motion review.

## Licensing and release review

Wunderforge licenses the project code, documentation and prompts under MIT. The bundled Yolky artwork and browser preview use CC BY 4.0 with Wunderforge credit, to the extent of licensable rights. Gradle retains its upstream terms. [MIT text](LICENSE) ([standard source](https://opensource.org/license/mit)) · [Artwork license and provenance](artwork/LICENSE.md) · [Release checks](docs/release-review.md)
