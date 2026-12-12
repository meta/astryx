---
'@astryxdesign/cli': patch
---

[feat] `astryx upgrade` runs the rewrite of `nativePicker` to `presentation` again in the release that removes `nativePicker`, so an app that upgrades from 0.6.4 or later gets it too.
@imdreamrunner

The rewrite (`migrate-native-picker-to-presentation`) is unchanged: it maps static `nativePicker` values on `DateInput`, `DateTimeInput` and `TimeInput` to `presentation`, and leaves dynamic values as written.
