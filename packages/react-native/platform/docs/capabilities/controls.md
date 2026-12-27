# The `controls` capability

Lab code: not Astryx native support or device qualification.

The native button, text field and date pickers behind the library's presentation seam, and the swipe row, drag snap and zoom pager. Part of core in `@astryxdesign/react-native`: linked in every app.

## Use

- JavaScript: `import … from '@astryxdesign/react-native/controls'` (its types are also on the root entry). A native binary built before the package linked controls with core answers `not-linked` until the app's native code is rebuilt.
- Native code: linked with core in every app, with nothing to opt in — on iOS inside `AstryxPlatform/Core` (Swift Package Manager: the `AstryxPlatform` product), on Android in the platform module's always-built sources.
- Native sources: `ios/controls/`, `android/src/controls/`; specs: `src/specs/controls/`; host declarations: `declarations/controls.json`. Privacy manifest: its native code calls no required-reason API, so the capability ships no `PrivacyInfo.xcprivacy` and its declaration's `ios.privacy.accessedApiTypes` is `[]` (README "Privacy manifest"; `npm run platform:check:privacy` holds it to the sources).
- Motion on iOS: the swipe row's, drag snap's and zoom pager's settles run on a `CADisplayLink` under the platform's frame-rate policy (`ios/AstryxDisplayLinkPolicy.h`: up to 120 Hz on a ProMotion display, 60 under Low Power Mode; the core README's "Frame rate of platform-driven motion").

Host declarations and the footprint row: the package README's "Host declarations" and "One package, opt-in capabilities" tables (generated from `declarations/`).

Behaviour, options and evidence: the core README's "Native controls (presentation seam)", "Native date pickers (`AstryxDatePicker`, iOS and Android)" the three "Native interaction primitives" sections, "`PanZoomView`" (the pan and zoom surface with a programmatic camera: `animateTo` eased natively, one completion, Reduce Motion jumps) and "`PinchScaleView`" (a native pinch source around a scroll view: a pinch-to-resize grid with no JavaScript per move).

Android verification: no emulator or device run on record; JVM suites cover the native button and text field (ControlShape) and the swipe row (SwipeRowRules, SwipeRowSystemBack); the date-picker dialogs, drag snap and zoom pager are compile-only — the package README's "Android verification" table.
