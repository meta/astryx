# The `camera` capability

Lab code: not Astryx native support or device qualification.

CameraView (live preview, photos, video with sound, native pinch to zoom and tap to focus, QR and barcode detection) and AstryxBarcode (codes in a still image).

Video records sound only with the camera option `camera: {videoAudio: true}` (beside `capabilities`): the config plugin then writes `NSMicrophoneUsageDescription` (`permissions.microphone` sets its text) and `RECORD_AUDIO`; without it (the default) no microphone key is written, nothing prompts and every take is silent, so an app that only scans codes asks for no microphone. Android: video recording uses CameraX's `camera-video` artifact, the same CameraX release as the view's other artifacts. Part of `@astryxdesign/react-native` (native capabilities opted in per app).

## Use

- JavaScript: `import … from '@astryxdesign/react-native/camera'` (its types are also on the root entry). Every capability's JavaScript ships; without the native code its objects and views answer `not-linked`.
- Opt the native code in — Expo: list `"camera"` in the config plugin's `capabilities`; without Expo: `astryx_capabilities(%w[camera])` in the Podfile (subspec `AstryxPlatform/Camera`; with React Native's Swift Package Manager integration, product `AstryxPlatform-Camera` through `platform/plugin/swiftpm.js`) and `camera` in `astryxCapabilities` (android/gradle.properties).
- Native sources: `ios/camera/`, `android/src/camera/`; specs: `src/specs/camera/`; host declarations: `declarations/camera.json`. Privacy manifest: its native code calls no required-reason API, so the capability ships no `PrivacyInfo.xcprivacy` and its declaration's `ios.privacy.accessedApiTypes` is `[]` (README "Privacy manifest"; `npm run platform:check:privacy` holds it to the sources).

Host declarations and the footprint row: the package README's "Host declarations" and "One package, opt-in capabilities" tables (generated from `declarations/`).

Behaviour, options and evidence: the core README's "Camera view (`CameraView`, iOS and Android)".

Android verification: `AstryxCameraView` and `AstryxBarcode` ran on an emulator (virtual-scene camera); JVM tests of the pinch rule (`src/camera/test`); the device behaviour — the package README's "Android verification" table.
