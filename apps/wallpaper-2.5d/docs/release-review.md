# Yolky 0.2 release review

The camera is registered to Yolky’s patch of ground. The table gives signed x/y displacement from neutral at full positive tilt, in logical pixels at a width of 675. Full negative tilt mirrors each value.

| Landmark or plane | 0.1 | 0.2 |
| --- | ---: | ---: |
| Upper distant forest | +0.4 / +0.3 | −18 / −10 |
| Tree canopy | +1.7 / +1.2 | −8 / −4.5 |
| Dog foot anchor | +7 / +4.5 | 0 / 0 |
| Foreground grass | +3.5 / +2.5 | 0 / 0 |
| Clearing painted in the distant plate | +0.4 / +0.3 | 0 / 0 below 73% of viewport height |

The dog keeps its neutral scale of 0.59. In 0.1, vertical tilt also changed that scale by ±0.4% and lateral tilt added up to ±0.5° of head rotation. Idle breathing and tap expressions retain their original timing.

## Contents and licenses

The Android application, build scripts, three authoring/test tools, written guides and six reusable prompts use the [MIT License](../LICENSE). The ten source images and artwork-only browser preview carry [CC BY 4.0 with Wunderforge attribution](../artwork/LICENSE.md). The official Gradle Wrapper retains its [license](../gradle/LICENSE) and [notice](../gradle/NOTICE).

## Verification

| Check | Evidence |
| --- | --- |
| Build and package | Clean official Gradle 8.14 wrapper build offline on Windows with JDK 21. Package `com.wunderforge.yolkywallpaper`, version code 2, version name 0.2, minimum API 26 and target API 35. |
| Host geometry | The production math passed at 1080 × 1920 and 1080 × 2400 for neutral, four corner tilts and four single-axis extremes. The foot anchor, shadow-to-grass offset and hit bounds stayed fixed. At full travel the distant layer retains at least 7.31 logical pixels of side coverage and 35 at the top. The canopy retains 13.93 at the sides and 11.5 at the top. |
| Rendered frames | Android Studio layoutlib ran the production Canvas renderer with the packaged PNGs and a fixed idle time. At both sizes the neutral PNG was byte-identical to the corresponding 0.1 render. At all four corner tilts, every pixel in the bottom 27% matched neutral. The upper forest moved in every frame. The published browser preview is the original approved capture. |
| Manifest and payload | The APK requests zero app permissions. The exported wallpaper service requires `android.permission.BIND_WALLPAPER`. APK Signature Scheme v2 verifies with the same debug signer as the preserved 0.1. All 11 packaged artwork and registration entries match 0.1 byte-for-byte. |
| Privacy | The staged source inventory contains 40 files. PNG checks cover the ten source images and the preview. The official wrapper JAR is the only other binary. Private backups, rendered QA frames, build artifacts and signing materials stay outside the public inventory. |

The original 0.1 prototype was reported usable on a phone. The 0.2 frame evidence comes from a desktop raster Canvas with fixed sensor inputs. Perceived motion on a phone, launcher-specific touch forwarding, lock-screen behavior and battery consumption await device review.
