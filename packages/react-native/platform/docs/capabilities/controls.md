# The `controls` capability

Exploration-only, private, source-only. It is not a release, is never published, and is not Astryx native support.

The native button, text field and date pickers behind the library's presentation seam, and the swipe row, drag snap and zoom pager. Part of `@astryxdesign/react-native` (native capabilities opted in per app).

## Use

- JavaScript: `import … from '@astryxdesign/react-native/controls'` (its types are also on the root entry). Every capability's JavaScript ships; without the native code its objects and views answer `not-linked`.
- Opt the native code in — Expo: list `"controls"` in the config plugin's `capabilities`; without Expo: `astryx_capabilities(%w[controls])` in the Podfile (subspec `AstryxPlatform/Controls`; with React Native's Swift Package Manager integration, product `AstryxPlatform-Controls` through `platform/plugin/swiftpm.js`) and `controls` in `astryxCapabilities` (android/gradle.properties).
- Native sources: `ios/controls/`, `android/src/controls/`; specs: `src/specs/controls/`; host declarations: `declarations/controls.json`. Privacy manifest: its native code calls no required-reason API, so the capability ships no `PrivacyInfo.xcprivacy` and its declaration's `ios.privacy.accessedApiTypes` is `[]` (README "Privacy manifest"; `npm run platform:check:privacy` holds it to the sources).
- Motion on iOS: the swipe row's, drag snap's and zoom pager's settles run on a `CADisplayLink` under the platform's frame-rate policy (`ios/AstryxDisplayLinkPolicy.h`: up to 120 Hz on a ProMotion display, 60 under Low Power Mode; the core README's "Frame rate of platform-driven motion").

Host declarations and the footprint row: the package README's "Host declarations" and "One package, opt-in capabilities" tables (generated from `declarations/`).

Behaviour, options and evidence: the core README's "Native controls (presentation seam)", "Native date pickers (`AstryxDatePicker`, iOS and Android)" the three "Native interaction primitives" sections, "`PanZoomView`" (the pan and zoom surface with a programmatic camera: `animateTo` eased natively, one completion, Reduce Motion jumps) and "`PinchScaleView`" (a native pinch source around a scroll view: a pinch-to-resize grid with no JavaScript per move).

Android verification: no emulator or device run on record; JVM suites cover the native button and text field (ControlShape) and the swipe row (SwipeRowRules, SwipeRowSystemBack); the date-picker dialogs, drag snap and zoom pager are compile-only — the package README's "Android verification" table.
