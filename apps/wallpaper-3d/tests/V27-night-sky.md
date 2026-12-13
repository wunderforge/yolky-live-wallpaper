# V27 Night sky visibility

Regression input: 2026-12-13 18:35:43 Melbourne, live Alpine wall renderer (keepOrbit), automatic light snowfall. The comparison faces the same antisolar location; it is not the user's exact camera pose and does not use the July sky demo.

| View | V26 Draws | V27 Draws | V26 sky opacity | V27 sky opacity |
| --- | ---: | ---: | ---: | ---: |
| Sun-facing | 67 | 67 | 0 / 0 | 0 / 0 |
| Night-side snow | 60 | 60 | .254 / .061 | .550 / .395 |
| Night-side clear | 58 | 58 | .919 / .807 | .941 / .860 |
| Night-side whiteout | 58 | 58 | 0 / 0 | 0 / 0 |
| Clear July preview | 56 | 56 | .944 / .891 | .966 / .949 |

Opacity columns are star light / galactic band uniform values, not measured luminance or frame rates. Same sky geometry and draws in these samples. Fixed-time visual A/B confirms the galaxy is readable while flakes and clouds remain; no celestial position changes. No physical Android performance measurement.

Exact signed APK SHA-256: F9967B0B83F7842584ADA9781A876AD6CB0FED3F9BB9A2932619AD826F69E394. All 29 Web files byte-verified against the tested build, Android package version 0.27-preview (27), in-place emulator install passed. The browser A/B, npm test and 101 Android lifecycle cases passed.
