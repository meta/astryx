# @astryxdesign/react-native: the native platform layer

The native half of `@astryxdesign/react-native` (`platform/` in the package): every line of the package's native code,
with an API that makes sense on its own. Apps use the library's components _and_ may call native capabilities directly
through the platform layer — storage, files, the web view, haptics. The platform layer imports nothing from the
library layer; the library layer depends on it (types, objects and views) and keeps the Astryx-specific composition
(icon names, themes, sheets). React Native codegen only (native components on Fabric and Turbo native modules), New Architecture only, and no Expo
app-framework dependency: any app shell (the generated one, a hand-made native project, one a framework such as Expo
generates) runs the platform through its neutral app-lifecycle entry ("App lifecycle"); an Expo app adds the Expo
package's config plugin, which writes those calls at prebuild. Pre-1.0: names can change between 0.x releases, with the renames `CHANGELOG.md` lists; nothing here
is Astryx native support or device qualification.

Records: `spec:AST-140` (the platform code).

**The engine is the contract.** Every section below states the behaviour to build against as what an engine — a host
that emulates the native side for fast checks (this package ships none) — does, and notes where iOS and Android differ
from it or from each other. Device evidence (simulator, emulator) is kept at the end of each section; it is not device
qualification.

Contents: [One package](#one-package-opt-in-capabilities) · [Install](#install) · [Wiring](#wiring-the-app-root) ·
[Public surface](#public-surface) · [Conventions](#conventions) ([theme tokens that reach the native
views](#theme-tokens-that-reach-the-native-components)) · [Hosts](#hosts) · [Objects](#objects) ·
[Native components](#native-components) · [Testing](#testing-testing) · [Simulation](#simulation-simulation) ·
[Build, link, prebuild](#build-link-prebuild) · [Third-party notices](#third-party-notices) ·
[Boundaries](docs/boundaries.md) (what Fast Refresh covers, what needs a rebuild)

## One package, opt-in capabilities

`@astryxdesign/react-native` is one package. **Core** is always on: the result vocabulary,
`AstryxPlatform`, storage, files, permissions, haptics,
clipboard, symbols, material and glass, the gesture views, appearance, platform info, `/testing`, `/host`. Six **capabilities** carry native code an app opts in: `camera` (CameraView, AstryxBarcode), `controls`
(native button, text field, date pickers, swipe row, drag snap, zoom pager), `media` (AstryxAudio, NativeVideoView), `microphone` (AstryxAudioRecorder), `pdf`
(PdfView, AstryxPdfModule), `photos` (AstryxPhotoLibrary, PhotoThumbnail), `web` (NativeWebView, AstryxWebSessions, AstryxWebData) and `preview` (the project host; the host app only).
A ninth capability, `navigation` (`declarations/navigation.json`), holds the native components of the library's
navigators, in the `AstryxPlatform/Navigation` subspec on iOS and `android/src/navigation/` on Android, linked where the
app lists it like any capability: the stack host (`AstryxStackHost`, `AstryxStackScreen`, `AstryxHeaderSlot`; on
Android Fragment transactions and a Material app bar) and the tab host (`AstryxTabsHost`, `AstryxTabScreen`,
`AstryxTabAccessory`). Its entry is internal — the library's navigators reach it through `/host`, and
`capability('navigation')` is null. The stack and tab components are `ui` in a hosted project on both platforms (on iOS
behind the project host's view-controller boundary, § project boundary; the tab icons load through the navigation icon loader
with the project's namespace). Apps get navigation and insets from the library only.

**Every capability's JavaScript ships; native code is what you opt in.** Each capability is a subpath —
`@astryxdesign/react-native/camera`, `/controls`, `/media`, `/microphone`, `/pdf`, `/web`, `/preview` — and the root entry
holds core and every capability's types. A capability whose native code the app did not opt in answers the common
reason **`not-linked`** (its `isAvailable()` / `is<View>Available()` are false, and `AstryxPlatform.linkState(name)`
says `not-linked`; a new state needs an API decision), and the library draws its fallback as for a missing module. Its views say so themselves:
a leaf view (`NativeWebView`, `NativeVideoView`, `PdfView`, `NativeButton`, `NativeTextField`) draws its
`fallback` and reports `onError({reason: 'not-linked'})` once per mount, the message naming the opt-in; `CameraView` keeps
its simulated camera and reports the same. The library reaches capabilities through `AstryxPlatform.capability(name)`.

**Opting in:**

- **The `astryx` block in `package.json`** (the usual way): `"astryx": {"capabilities": ["camera", "pdf"],
"permissions": {"camera": "…"}, "shell": {…}}`. `npx astryx-react-native shell` generates the app's `ios/` and
  `android/` from it — the Podfile helper call, the Gradle property and the host declarations each listed capability
  needs (below) — with the same options the config plugin takes ("Generated app shells", [shell/README.md](shell/README.md)).
- **As a config plugin** (an app that keeps a prebuild pipeline): `["@astryxdesign/react-native", {"capabilities": ["camera",
"pdf"], "permissions": {"camera": "…"}}]`. It writes the Podfile helper call, the Gradle property and the host
  declarations each listed capability needs (below), merging into the app's own values. Options: `capabilities`;
  `permissions` (`camera`, `localNetwork`); `web` — `privateHardening`; `android` —
  `fontScaleInPlace` (MainActivity relayouts on a font-scale change), `cleartextPolicy` and `previewImagePipeline` (the
  two install hooks' meta-data opt-outs below: `false` writes `disabled`, `true` writes `on`, unset leaves the app's
  entry); `ios` — `prebuiltCore` (`true` links React Native's prebuilt core instead of building it from source: the next bullet but one), `hermes` (`"stock"` keeps React Native's Release Hermes instead of the tuned engine: "Release builds on iOS get a faster Hermes" below). The options' shape is
  `plugin/options.schema.json`: an unknown key or a wrong type fails the prebuild, naming the allowed keys; an
  `app.config.ts` types them with `import type {AstryxPluginOptions} from '@astryxdesign/react-native/app.plugin.js'`
  (`satisfies AstryxPluginOptions` refuses a typo before the prebuild does). `extensions` lists platform extensions
  (`["@acme/astryx-ext-barometer", "./extensions/thermo"]`): packages whose `package.json` names an `astryxExtension`
  declaration; the plugin validates each declaration and writes its permissions the same way, links nothing for it
  (React Native autolinking does) and names the keys it declares ([docs/extensions.md](docs/extensions.md)).
- **By hand (no generator, no plugin):** iOS — at the top of the Podfile, the helper (resolved through Node, so a hoisted install works):
  ``require File.join(File.dirname(`node --print "require.resolve('@astryxdesign/react-native/package.json')"`), 'platform', 'scripts', 'podfile', 'astryx_platform')``,
  then, after `use_native_modules!`, `astryx_capabilities(%w[camera pdf])` (the plugin writes the same two lines);
  Android — `astryxCapabilities=camera,pdf` in `android/gradle.properties`. Then declare what the table's
  "plugin" columns list by hand (declarations/<capability>.json has each key, its default and who owns it): the
  property links a capability's code and libraries, never its permissions — `camera` alone links CameraX, not `CAMERA`.
- **React Native's core on iOS builds from source by default; the prebuilt core is an opt-in.** The helper sets
  `RCT_USE_PREBUILT_RNCORE=0` when `astryx_capabilities` runs, so React Native 0.88's core pods (React-Core …
  React-RCTFabric) build from source. Why: the prebuilt Release core is compiled with assertions on, so
  RCTViewComponentView's mount/unmount checks walk `-[UIView subviews]` for every child (O(n²) on the main thread), and
  the watchdog kills a Release app unmounting a long list (0x8BADF00D) — any app's chat thread or long feed, not one
  app's quirk; built from source, Release compiles the core with Xcode's `ENABLE_NS_ASSERTIONS=NO` and those checks are
  gone. Cost: a clean build compiles React's ~690 sources (about two minutes on a 16-core Mac; incremental builds
  recompile only what changed), React becomes static pods (no `React.framework`), and Expo's precompiled modules build
  from source too. `astryx_capabilities(%w[…], prebuilt_core: true)` — the plugin writes it from `ios: {prebuiltCore:
true}`; the app shell reads the same key from `astryx.ios` — links the prebuilt core instead, for build speed, and
  keeps those checks in a Release build. The call must come before `use_react_native!`, which reads the variable (the
  plugin and the shell place it there); a value the developer sets for one `pod install` (`RCT_USE_PREBUILT_RNCORE=1 pod
install`, or `0`) wins over the option either way, and an Expo app's `ios.buildReactNativeFromSource`
  (expo-build-properties) keeps working as Expo's own switch. The prebuilt third-party dependencies (`RCT_USE_RN_DEP`)
  are never touched.

Under the hood: one pod, `AstryxPlatform`, with `Core` as the default subspec (what autolinking links) and a subspec per
capability (`AstryxPlatform/Camera`, …) owning `ios/<capability>/`; one Gradle module whose `android/src/<capability>/`
source sets, manifest fragments and libraries build only when listed. Two things are in every build whatever is listed:
each capability's JavaScript (the subpaths ship in the package) and the codegen output of every spec under `src/specs/`
— React Native's codegen reads the package's one `codegenConfig`, so a core-only app still generates every capability's
component descriptors and module specs (iOS: the `ReactCodegen` pod; Android: `AstryxPlatformSpec`'s generated Java and
JNI). Opting a capability in adds only its own Objective-C, Swift and Kotlin sources, frameworks, Android libraries,
resource bundles and manifest components (and, through the plugin, its host declarations): a symbol listing of a
core-only binary shows a capability's descriptor names but none of its view or module classes, and a core-only merged
manifest shows none of its components. **The package declares no permission**: the camera's
`CAMERA` and the media capability's foreground-service permissions are the app's (the
plugin writes them). A capability's
native code registers itself with core's `AstryxPlatformRegistry` when it loads (iOS `+load`: its name and its views,
which register with React Native before the first surface mounts; Android: the generated
`AstryxCapabilityRegistrations` core's `AstryxPlatformPackage` composes), and `AstryxPlatformInfo` reports the linked
list. Cross-capability needs go through the registry (namespace clearers, the client certificate provider, the external
link handler, the capability policy). The Android module's Kotlin API is explicit: what is `public` is the host
contract — `AstryxPlatform`, the registry and its types, the install hooks, `AstryxPlatformPackage`, the manifest
components, the modules and view managers — listed with its reasons in `platform/android/api/public-api.txt` (a JVM
test keeps it equal to the sources); everything else is `internal`, the Kotlin contract (Java can still reach a
JVM-public `internal` class; that is unsupported). The platform capability check verifies the layout and prints this
table:

| Capability    | iOS subspec               | Native components                                                                                                                                                                                                                                                                                                                                                                                                                      | Native modules                                                                                                                                                                                                                                                                                                       | iOS host keys (plugin)                                                                        | Android permissions (plugin)                                                                                                                    | Android components                                                | Android libraries                                                                                                                                  | iOS frameworks                                                                   | Required-reason APIs     |
| ------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------------------------ |
| core (always) | AstryxPlatform/Core       | AstryxDragItem, AstryxDropZone, AstryxGestureOwnerView, AstryxGestureRootView, AstryxGlassContainerView, AstryxGlassView, AstryxIconView, AstryxImageView, AstryxKeyboardDock, AstryxMaterialView, AstryxModalHost, AstryxPresentationHost, AstryxSafeAreaProvider, AstryxSafeAreaView, AstryxScrollEdgeView, AstryxSelectableText, AstryxSymbolView, AstryxSystemMenu, AstryxTouchShieldView, AstryxVectorView, AstryxWindowStatusBar | AstryxAccessibilitySettings, AstryxActionSheet, AstryxAppearance, AstryxBack, AstryxClipboard, AstryxFilePicker, AstryxFiles, AstryxFrameRecorder, AstryxHaptics, AstryxIcons, AstryxImageMarkup, AstryxImages, AstryxLaunch, AstryxPermissions, AstryxPlatformInfo, AstryxSafeArea, AstryxStorage, AstryxVectorInfo | —                                                                                             | —                                                                                                                                               | AstryxPlatformInitializer, AstryxFileProvider, ModuleDependencies | androidx.activity:activity, androidx.core:core, androidx.customview:customview, androidx.webkit:webkit                                             | AVFoundation, ImageIO, PhotosUI, UniformTypeIdentifiers, Security, Accessibility | FileTimestamp, DiskSpace |
| `camera`      | AstryxPlatform/Camera     | AstryxCameraView                                                                                                                                                                                                                                                                                                                                                                                                                       | AstryxBarcode                                                                                                                                                                                                                                                                                                        | NSCameraUsageDescription, NSMicrophoneUsageDescription (with camera.videoAudio)               | CAMERA, RECORD_AUDIO (with camera.videoAudio)                                                                                                   | —                                                                 | androidx.camera:camera-camera2, androidx.camera:camera-lifecycle, androidx.camera:camera-view, androidx.camera:camera-video, com.google.zxing:core | AVFoundation, ImageIO, Vision                                                    | —                        |
| `controls`    | AstryxPlatform/Controls   | AstryxDatePicker, AstryxDragSnap, AstryxNativeButton, AstryxNativeSlider, AstryxNativeTextField, AstryxPanZoomView, AstryxPasteControl, AstryxPinchScaleView, AstryxSegmentedControl, AstryxSwipeRow, AstryxZoomPager                                                                                                                                                                                                                  | AstryxDatePicker                                                                                                                                                                                                                                                                                                     | —                                                                                             | —                                                                                                                                               | —                                                                 | com.google.android.material:material                                                                                                               | —                                                                                | —                        |
| `media`       | AstryxPlatform/Media      | AstryxVideoView                                                                                                                                                                                                                                                                                                                                                                                                                        | AstryxAudio                                                                                                                                                                                                                                                                                                          | UIBackgroundModes audio                                                                       | FOREGROUND_SERVICE, FOREGROUND_SERVICE_MEDIA_PLAYBACK                                                                                           | AstryxPictureInPictureActivity, AstryxAudioService                | androidx.media3:media3-exoplayer, androidx.media3:media3-session, androidx.media3:media3-ui, androidx.media3:media3-exoplayer-hls                  | AVFoundation, AVKit, ImageIO, MediaPlayer                                        | —                        |
| `microphone`  | AstryxPlatform/Microphone | —                                                                                                                                                                                                                                                                                                                                                                                                                                      | AstryxAudioRecorder                                                                                                                                                                                                                                                                                                  | NSMicrophoneUsageDescription                                                                  | RECORD_AUDIO                                                                                                                                    | —                                                                 | —                                                                                                                                                  | AVFoundation                                                                     | —                        |
| `navigation`  | AstryxPlatform/Navigation | AstryxHeaderSlot, AstryxStackHost, AstryxStackScreen, AstryxTabAccessory, AstryxTabScreen, AstryxTabsHost                                                                                                                                                                                                                                                                                                                              | —                                                                                                                                                                                                                                                                                                                    | —                                                                                             | —                                                                                                                                               | —                                                                 | com.google.android.material:material, androidx.fragment:fragment-ktx, androidx.transition:transition                                               | —                                                                                | —                        |
| `pdf`         | AstryxPlatform/Pdf        | AstryxPdfView                                                                                                                                                                                                                                                                                                                                                                                                                          | AstryxPdfModule                                                                                                                                                                                                                                                                                                      | —                                                                                             | —                                                                                                                                               | —                                                                 | —                                                                                                                                                  | PDFKit                                                                           | FileTimestamp            |
| `photos`      | AstryxPlatform/Photos     | AstryxPhotoThumbnailView                                                                                                                                                                                                                                                                                                                                                                                                               | AstryxPhotoLibrary                                                                                                                                                                                                                                                                                                   | NSPhotoLibraryUsageDescription, NSPhotoLibraryAddUsageDescription (with photos.saveToLibrary) | READ_MEDIA_IMAGES, READ_MEDIA_VIDEO, READ_MEDIA_VISUAL_USER_SELECTED, READ_EXTERNAL_STORAGE, WRITE_EXTERNAL_STORAGE (with photos.saveToLibrary) | —                                                                 | —                                                                                                                                                  | AVFoundation, ImageIO, Photos, PhotosUI, UniformTypeIdentifiers                  | —                        |
| `web`         | AstryxPlatform/Web        | AstryxWebView                                                                                                                                                                                                                                                                                                                                                                                                                          | AstryxWebBundles, AstryxWebData, AstryxWebSessions, AstryxWebViewInfo                                                                                                                                                                                                                                                | —                                                                                             | —                                                                                                                                               | AstryxWebStartup                                                  | —                                                                                                                                                  | WebKit                                                                           | —                        |

### Core or opt-in: the rule

Core is linked into every app that installs the package; a capability is linked only where the app lists it. So core
holds the native pieces the library's own components need and that an app gets without asking for anything, and a
capability holds everything an app asks for on purpose. A native piece is **opt-in** — it lives in a capability: its
declaration `declarations/<capability>.json`, its iOS sources `ios/<capability>/` (the `AstryxPlatform/<Capability>`
subspec) and its Android sources `android/src/<capability>/` (a source set the `astryxCapabilities` property enables)
— when it needs any of these:

1. a usage string (an `NS…UsageDescription` Info.plist key) or any other permission prompt;
2. an Android permission beyond an install-time normal one, a foreground-service type, or a `uses-feature` entry;
3. a background mode (`UIBackgroundModes`, background task identifiers) or an entitlement;
4. a privacy-manifest line: a required-reason API family or reason code, a collected data type, tracking;
5. a system framework or library an app reaches only that way (Core Location, Photos, Contacts, Local Authentication,
   CameraX, AndroidX Biometric, …), or a call into such an API;
6. a config plugin key that writes one of the above: `permissions.<option>` belongs to the capability whose
   `ios.usageStrings[].option` names it, `privacy.<option>` to the capability whose `appReasons` name it.

Across the surfaces that means: core's declaration lists no usage string, background mode, Android feature or
unlisted permission or privacy family; core's `ios/PrivacyInfo.xcprivacy` declares only the listed families and never
tracking or a collected data type; core's `AndroidManifest.xml` declares no permission, feature or foreground-service
type; the podspec links only `Core` by default and makes every other subspec from a declaration; the Gradle module's
always-on dependencies hold no gated library; and core's native sources call no gated API.

Exceptions are few and each is listed with its one-line reason under `core` in `platform/scripts/capability-policy.json`:
the file-timestamp (C617.1, the app container only) and disk-space (E174.1) families with the app's own 85F4.1 under
`privacy.displaysAvailableBytes`, AVFoundation, and the **declared-key pattern**: core may read or request a
permission a capability declares only behind a check that the app declares it, answering `not-declared` otherwise and
never prompting (`AstryxPermissions`' camera and microphone, the file picker's camera source). An entry marked `debt`
holds today and moves in its own change. A component's native piece that needs none of the six (`controls`,
`navigation`) may sit in either place: that is a link-size call, not this rule. A platform extension (`extensions`) is
opt-in by construction.

`npm run platform:check:capability-policy` (`platform/scripts/check-capability-policy.mjs`) holds the rule over the
declarations, the plugin's capability list, the podspec and Gradle module, core's manifests and core's sources, in
every flavour of the package; each finding names this section, and a new exception is a reviewed change to the
policy file.

### What each capability adds

`node scripts/report-capability-size.mjs` (repository root) reads built artifacts and reports what each capability's
native code costs, as Markdown (the default) or JSON (`--json <file>`). iOS: the pod's compiled objects under the app's
Build directory (`--ios-build <…/Build>`, or `--ios-objects <…/AstryxPlatform.build/Objects-normal>`) — each object's
`__TEXT` and `__DATA` sections, debug info left out, attributed to a capability by its source under `ios/<capability>/`
(the rest of `ios/` and `common/` is core). That is the size before the linker's dead-stripping, an upper bound; build
the app with `LD_GENERATE_MAP_FILE=YES` and pass the map (`--ios-linkmap <file>`, or it is found under the Build
directory) for the bytes the executable kept. The iOS column is the pod's own objects: the generated spec code (the
ReactCodegen target's `AstryxPlatformSpec`) ships in every app that installs the package whatever it opts in — the
package's fixed cost, not a capability's, and not in the table — and the system frameworks a capability links are
shared with the OS and weigh nothing. Android: `apkanalyzer dex packages` over a release APK (`--android-apk
<file>`, with `ANDROID_HOME` and `JAVA_HOME` set; or `--android-dex-packages <saved listing>`) — each capability's own
package, and the libraries its declaration lists matched by their Maven group, marked shared when several capabilities
or core declare them (a library another dependency of the app also pulls in costs the capability nothing). The exact
cost of a capability is the difference between a build with it and one without: `--compare before.json after.json`.
Unit tests: `npm run platform:test:size-report`.

Measured once on a Release build of the doc app (iOS Simulator, arm64, before dead-stripping; the Android release
APK) — regenerate rather than trust these after a change:

| Capability    | iOS code + data |                         Android dex, own code (methods) | Android dex, libraries only it declares                                                                               |
| ------------- | --------------: | ------------------------------------------------------: | --------------------------------------------------------------------------------------------------------------------- |
| core (always) |         967 KiB |                                          270 KiB (2566) | 716 KiB: `androidx.activity`, `androidx.core`, `androidx.customview`, `androidx.webkit` (React Native links them too) |
| `camera`      |          73 KiB |                                            25 KiB (201) | 1308 KiB: `androidx.camera`, `com.google.zxing`                                                                       |
| `controls`    |         240 KiB |                                            31 KiB (395) | `com.google.android.material` (1110 KiB), shared with `preview`                                                       |
| `media`       |          86 KiB |                                            23 KiB (258) | 2333 KiB: `androidx.media3`                                                                                           |
| `navigation`  |         238 KiB | 0.4 KiB (7; Android registers an empty package for now) | —                                                                                                                     |
| `pdf`         |          30 KiB |                                            14 KiB (149) | —                                                                                                                     |
| `web`         |         149 KiB |                                            70 KiB (625) | 64 KiB: `androidx.browser`                                                                                            |

### Host declarations

What an app's native shell declares for each capability it opts in, from `declarations/<capability>.json`. **Owner**
`plugin`: the config plugin writes it when the capability is listed (an app's own scalar value wins over the default;
arrays merge; an option overrides both); `app`: the app's own. Without Expo, these are hand edits. Localized purpose
strings (`InfoPlist.strings`, an Expo app's `locales/*.json`) override `Info.plist` on device: the plugin sets the
`Info.plist` fallback only. A platform extension declares its own permissions in the same two blocks of its declaration
file (format 2 of `declarations/schema.json`: usage-description keys only, `uses-permission` entries), written by the
plugin when the app lists the extension; a hosted project cannot use them, since its calls stop at the module boundary
([docs/extensions.md](docs/extensions.md)).

| Capability   | Platform | Declaration                                                                        | Default                                                                    | Plugin option                                                       | Owner  |
| ------------ | -------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------- | ------ |
| core         | iOS      | Info.plist `AstryxBackup`                                                          | "system"                                                                   | `shell.ios.backup`                                                  | shell  |
| core         | iOS      | Info.plist `AstryxHTTPCache`                                                       | "disk"                                                                     | `shell.ios.httpCache`                                               | shell  |
| core         | iOS      | Info.plist `AstryxAppearanceLaunchLinkParameter`                                   | "off"                                                                      | `appearance.launchLinkParameter`                                    | plugin |
| core         | Android  | `<application>` `<meta-data>` `org.astryx.platform.cleartextPolicy`                | on                                                                         | `android.cleartextPolicy`                                           | plugin |
| core         | Android  | MainActivity `configChanges` `fontScale`                                           | not added                                                                  | `android.fontScaleInPlace`                                          | plugin |
| core         | Android  | `<application>` `<meta-data>` `org.astryx.platform.imagePipeline`                  | on                                                                         | `android.imagePipeline`                                             | plugin |
| core         | Android  | `<application>` `<meta-data>` `org.astryx.platform.httpCache`                      | disk                                                                       | `shell.android.httpCache`                                           | shell  |
| core         | Android  | `<application>` `<meta-data>` `org.astryx.platform.appearance.launchLinkParameter` | off                                                                        | `appearance.launchLinkParameter`                                    | plugin |
| `camera`     | iOS      | Info.plist `NSCameraUsageDescription`                                              | "Allow $(PRODUCT_NAME) to use the camera to take photos and scan codes."   | `permissions.camera`                                                | plugin |
| `camera`     | iOS      | Info.plist `NSMicrophoneUsageDescription`                                          | "Allow $(PRODUCT_NAME) to use the microphone to record sound with videos." | `permissions.microphone` (written with `camera.videoAudio`)         | plugin |
| `camera`     | iOS      | Info.plist `AstryxCameraVideoAudio`                                                | true                                                                       | `camera.videoAudio`                                                 | plugin |
| `camera`     | Android  | `uses-permission` `android.permission.CAMERA`                                      | added                                                                      | —                                                                   | plugin |
| `camera`     | Android  | `uses-permission` `android.permission.RECORD_AUDIO`                                | added with the option                                                      | `camera.videoAudio`                                                 | plugin |
| `camera`     | Android  | `<application>` `<meta-data>` `org.astryx.platform.camera.videoAudio`              | on                                                                         | `camera.videoAudio`                                                 | plugin |
| `media`      | iOS      | Info.plist `UIBackgroundModes` `audio`                                             | added (merged)                                                             | —                                                                   | plugin |
| `media`      | Android  | `uses-permission` `android.permission.FOREGROUND_SERVICE`                          | added                                                                      | —                                                                   | plugin |
| `media`      | Android  | `uses-permission` `android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK`           | added                                                                      | —                                                                   | plugin |
| `microphone` | iOS      | Info.plist `NSMicrophoneUsageDescription`                                          | "Allow $(PRODUCT_NAME) to use the microphone to record audio."             | `permissions.microphone`                                            | plugin |
| `microphone` | Android  | `uses-permission` `android.permission.RECORD_AUDIO`                                | added                                                                      | —                                                                   | plugin |
| `photos`     | iOS      | Info.plist `NSPhotoLibraryUsageDescription`                                        | "Allow $(PRODUCT_NAME) to show your photos so you can choose ones to use." | `permissions.photoLibrary`                                          | plugin |
| `photos`     | iOS      | Info.plist `NSPhotoLibraryAddUsageDescription`                                     | "Allow $(PRODUCT_NAME) to save photos and videos to your photo library."   | `permissions.photoLibraryAdd` (written with `photos.saveToLibrary`) | plugin |
| `photos`     | Android  | `uses-permission` `android.permission.READ_MEDIA_IMAGES`                           | added                                                                      | —                                                                   | plugin |
| `photos`     | Android  | `uses-permission` `android.permission.READ_MEDIA_VIDEO`                            | added                                                                      | —                                                                   | plugin |
| `photos`     | Android  | `uses-permission` `android.permission.READ_MEDIA_VISUAL_USER_SELECTED`             | added                                                                      | —                                                                   | plugin |
| `photos`     | Android  | `uses-permission` `android.permission.READ_EXTERNAL_STORAGE` (maxSdkVersion 32)    | added                                                                      | —                                                                   | plugin |
| `photos`     | Android  | `uses-permission` `android.permission.WRITE_EXTERNAL_STORAGE` (maxSdkVersion 28)   | added with the option                                                      | `photos.saveToLibrary`                                              | plugin |
| `photos`     | Android  | `<application>` `<meta-data>` `org.astryx.platform.photos.saveToLibrary`           | on                                                                         | `photos.saveToLibrary`                                              | plugin |
| `web`        | iOS      | Info.plist `AstryxWebViewPrivateHardening`                                         | false                                                                      | `web.privateHardening`                                              | plugin |

Two more the app declares itself (they are in no capability's declarations file):

| Capability | Platform | App's own declaration                                                                                                                 | Default |
| ---------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| core       | iOS      | Info.plist `NSCameraUsageDescription` for `AstryxFilePicker`'s `camera` source (the `camera` capability's plugin entry writes it too) | —       |

**Without a declaration:** the file picker's `camera` source without `NSCameraUsageDescription` is left out of
`sources()` and `pick({source: 'camera'})` answers `unsupported-source` (Android has no camera source); `CameraView`
needs it, or iOS terminates the app when the camera opens. Without `UIBackgroundModes` `audio`, playback stops when the
app leaves the foreground and `supports('background')` is false. The app's own runtime presents no client certificate.

### Hermes in iOS Release builds

- **Release builds on iOS get a faster Hermes by default; Debug keeps React Native's.** `astryx_capabilities` gives
  Release builds the same Hermes tag React Native ships, compiled at `-O3` + ThinLTO instead of React Native's `-Os`
  (the same JSI ABI and bytecode version, so React Native and the app's bytecode are unchanged; one patch,
  `platform/scripts/hermes/patches/0001-export-compilejs.patch`, adds the `hermes::compileJS` export a project host's
  compile cache uses, +185 KB on the iOS device slice, and the build script checks that the exports are otherwise the stock
  engine's). Measured on the iOS Simulator with only the engine swapped: about 18% less render JavaScript per
  keystroke or tab switch; +0.8 MB per arm64 slice. `platform/scripts/hermes/build-hermes-engine.sh` builds the tarball
  (one command, flags in the script; rerun it on every React Native or Hermes bump) into `platform/vendor/hermes-engine/`
  with a `.json` record of its recipe and sha256. The helper puts it in place of React Native's downloaded Release
  tarball in `Pods/hermes-engine-artifacts/`, and React Native's own build phase swaps it in when a build switches to
  Release; Debug builds keep the stock debug engine, which carries the debugger. Opt out with
  `astryx_capabilities(%w[…], hermes: :stock)` or `ASTRYX_HERMES=stock pod install` (the variable wins either way); a
  developer's own `HERMES_ENGINE_TARBALL_PATH` wins over both; `ASTRYX_HERMES_ENGINE_TARBALL=<path>` names a tuned
  tarball elsewhere. **Apps installed from a registry get it from the engine package `@astryxdesign/hermes-engine-ios`**
  (the tarball and its recipe record, versioned `<Hermes version>-o3-thinlto.<n>`; the platform package does not carry
  the 27.5 MB tarball): `astryx-react-native create` lists it as an optional dependency in the same form as this package
  (a registry alias's scope, or its tarball beside this package's), and any other app adds it beside this package. The
  helper looks for the tuned tarball in this order: `ASTRYX_HERMES_ENGINE_TARBALL`, the source repository's
  `platform/vendor/hermes-engine/`, the installed engine package (through Node, from the app's `ios/` folder, under that
  name or a registry's own name for it, `<scope>/astryx-hermes-engine-ios`, that the app's package.json lists; used only
  when its `astryxHermes.hermesVersion` is React Native's and the tarball matches its `sha256`; `pod install` names the
  package it used). Without a tuned tarball
  for the app's Hermes version, Release keeps the stock engine and `pod install` says why. Opting out from the app's
  package.json: `"astryx": {"ios": {"hermes": "stock"}}` (the plugin writes `hermes: :stock`). The source repository
  packs the engine package with `node scripts/release/pack-hermes-engine.mjs [--registry-name]`. Android is unchanged
  (React Native's `hermes-android`, built `MinSizeRel` + LTO).
- **Release builds on iOS run React and its renderer as native code (Static Hermes); everything else stays Hermes
  bytecode.** At build time the app's bundle phase splits the Release Metro bundle in two
  (`platform/scripts/hermes/static-hermes/`): the framework part — Metro's prelude and polyfills, React, React Native's
  renderer/reconciler and the scheduler (`s1.json`) — is compiled by `shermes` (Static Hermes, from the same Hermes tag
  as the engine) to C and by the SDK's clang to one object per architecture, which the app links into its binary; the
  app part (every other module) is `main.jsbundle`, Hermes bytecode as usual. At launch the app's runtime runs the
  linked framework part before React Native loads `main.jsbundle` (`ios/app/AstryxStaticHermes.mm`). The unit is
  compiled per app build (module ids depend on the app's graph), cached by content. Measured on the iOS Simulator
  (the doc app, tuned Hermes both sides, n=30 per step): render JavaScript per interaction 0.87-0.90x of bytecode (sum of
  nine tab-switch and search-typing steps, two runs with A/A arms); cold start within noise; +1.47 MB executable per
  arm64 slice (424 KB of framework JavaScript), net +1.45 MB app; +~14 s per Release build (shermes, clang, hermesc). It
  needs no Hermes of our own: React Native's engine, stock or tuned, exports the Static Hermes runtime ABI of its tag.
  Fallbacks, all automatic: the app runs the framework part as bytecode (`astryx-sh-framework.jsbundle`, shipped beside
  it) when no unit is linked or its key does not match the bundle, or with the launch arguments `-AstryxStaticHermes NO`
  (the kill switch: one signed build times both paths; the device log says which ran); an app whose `main.jsbundle` is
  not the app part `AstryxStaticHermes.json` names (a swapped whole bundle) loads it alone; any failure in the build
  step keeps React Native's whole bytecode bundle (a warning; `ASTRYX_STATIC_HERMES_STRICT=1` fails the build instead).
  A split `main.jsbundle` cannot start alone: anything that repackages a Release app (an export, a re-signed copy) must
  carry `AstryxStaticHermes.json` and `astryx-sh-framework.jsbundle` beside it, and the unit's objects into the link.
  An app that lost them stops at launch with a JavaScript error naming what is missing (React Native's fatal-error path,
  logged as a fault under `org.astryx.platform` / `static-hermes`), never as an app without React;
  `node platform/scripts/hermes/static-hermes/check-app.mjs <App.app> [--binary <executable>]` checks a built or
  repackaged app before it ships (exit 1 naming each missing piece; a whole bundle with no record passes).
  Opt out with `astryx_capabilities(%w[…], static_hermes: false)` or `ASTRYX_STATIC_HERMES=0 pod install` (the variable
  wins either way): Release builds then bundle exactly as React Native does; `ASTRYX_STATIC_HERMES=0` in one build's
  environment does the same for that build. `pod install` only turns it on when a READY compiler for the app's Hermes
  version is at hand, and never starts a source build by default. It looks in the tuned engine's order:
  `ASTRYX_SHERMES_DIR`, this repository's vendored macOS `shermes`
  (`platform/vendor/hermes-engine/shermes-macos-<version>.tar.gz`, from
  `platform/scripts/hermes/build-shermes.sh --package`, rerun on every React Native or Hermes bump; not in the npm
  package), **the shermes package `@astryxdesign/shermes-macos` installed in the app** (the tarball and its build record,
  versioned `<Hermes version>`; through Node from the app's `ios/` folder, under that name or a registry's own name for
  it, `<scope>/astryx-shermes-macos`, that the app's package.json lists; used only when its
  `astryxShermes.hermesVersion` is React Native's and the tarball matches its `sha256`; unpacked into the cache
  offline), then a per-user cache entry an earlier install unpacked or built. Without one it says "off: no prebuilt
  shermes for Hermes <version>" and Release keeps plain bytecode (so an app on the npm package alone gets plain bytecode;
  add `"optionalDependencies": {"@astryxdesign/shermes-macos": "<Hermes version>"}` beside this package for native code).
  The source repository packs the shermes package with `node scripts/release/pack-shermes.mjs [--registry-name]
[--previous <dir>]`; `static_hermes: :build` or `ASTRYX_STATIC_HERMES=build pod install` builds it from
  the Hermes source tag into the cache once (git, cmake, ninja; ~3-6 min). When on, it copies the compiler with the
  tag's headers into `Pods/AstryxStaticHermes/`. The generated shell runs the bundle phase before compiling (so the
  objects exist when the app links) and lists them through one file per architecture
  (`$(DERIVED_FILE_DIR)/AstryxStaticHermes-<arch>.LinkFileList`, empty when the build compiles no unit). Debug builds,
  Hosted projects (downloaded bundles; their own host) and Android are unchanged. A build that sets `SOURCEMAP_FILE`
  keeps plain bytecode (React Native composes that map from the whole bundle). Native frames replace bytecode frames for
  the framework part in JavaScript stack traces.

### Privacy manifest (iOS)

Apple rejects an upload (ITMS-91053) when an app calls one of the required-reason API families — file timestamps,
system boot time, disk space, active keyboards, user defaults — without a `PrivacyInfo.xcprivacy` naming the family and
an approved reason code. The platform declares its own use in three places that are held to each other and to the
sources by `npm run platform:check:privacy` (`platform/scripts/check-privacy-manifest.mjs`, part of `platform:verify`:
a family a source calls and no manifest declares fails, so does a family declared and not called, a reason code Apple
does not list for the family, a declaration block disagreeing with its manifest, or a manifest the package would not
ship; nothing is skipped silently):

- **The package's manifests**, one per subspec that calls a family: core's `ios/PrivacyInfo.xcprivacy` and a
  capability's `ios/<capability>/PrivacyInfo.xcprivacy` (today `pdf` and `preview`). The podspec ships each as its own
  resource bundle (`AstryxPlatform_privacy`, `AstryxPlatform_<capability>_privacy`) and the Swift package as its
  target's resource (`resources: [.copy(...)]` in `Package.swift`'s generated block), the way React Native's pods ship
  theirs. Every manifest states `NSPrivacyTracking` false and `NSPrivacyCollectedDataTypes` empty: the platform tracks
  nothing and collects no data type.
- **The declarations**: `ios.privacy.accessedApiTypes` of `declarations/<capability>.json` (every declaration carries
  the block; `[]` for a capability calling none) lists the same families and codes as the manifest, with a `note` saying
  which source calls the family and why the reason applies.
- **The generated app's manifest**: App Store tooling does not read every manifest inside a static pod, so the shell
  generator ([Generated app shells](#generated-app-shells-shell)) writes the app's `PrivacyInfo.xcprivacy` as the
  app's own (`shell/ios/PrivacyInfo.xcprivacy`) or React Native's template manifest, with core's lines and those of
  every capability the app links merged in (the plugin's `applyPrivacyManifest`: an entry the app has keeps its reasons
  and gains the capability's, a missing family is added, entries are ordered by family, two entries for one family
  become one; the app's own `NSPrivacyTracking` and `NSPrivacyCollectedDataTypes` stay). Generating over the output
  changes nothing. `shell --check` compares it as data, not bytes: React Native's `pod install` aggregates the pods'
  manifests into the app's file (the entries come back in React Native's order, sometimes with a reason one of its pods
  declares), so a manifest that still carries every family and reason the generator wrote, with the same tracking and
  collected-data statements, is neither reported nor rewritten — like the build settings `pod install` writes into the
  project; a dropped family or reason, or a changed statement, is. By the same rule a reason the app did not ask for is
  invisible to `--check` (the pods' manifests are its source; the platform's own bundles stay audited by
  `platform:check:privacy`). A hand-kept shell or an Expo app
  copies the table below into its own manifest (an Expo app's `ios.privacyManifests`). Android has no equivalent: no
  privacy manifest exists there, and the Play data safety form is the app's own.

| Subspec | Family (`NSPrivacyAccessedAPIType`)         | Reason                                         | Where and why                                                                                                                                                                                                                                                         |
| ------- | ------------------------------------------- | ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| core    | `NSPrivacyAccessedAPICategoryFileTimestamp` | `C617.1` (files inside the app's container)    | `AstryxFilePicker` reads a picked file's size with `attributesOfItem` on the copy it made inside the container; `AstryxFiles` marks a cache file used by setting `NSFileModificationDate` and reads `NSURLContentModificationDateKey` to list and evict its own cache |
| core    | `NSPrivacyAccessedAPICategoryDiskSpace`     | `E174.1` (check for sufficient space to write) | `AstryxStorage.getInfo` reads the volume's capacity for important usage so an app can tell whether a value will fit before it writes it                                                                                                                               |
| `pdf`   | `NSPrivacyAccessedAPICategoryFileTimestamp` | `C617.1` (files inside the app's container)    | `AstryxPdfModule.renderPage` reads the document's size and modification date with `attributesOfItem` to name its picture (a changed document gets a new one), on the app's own files; only their hash leaves the call, as a cache file name                           |

**An app's own reasons for a platform value.** A code the platform's use does not need, but an app's use of the value
does, is an entry's `appReasons` in the declaration (`{reason, option, note}`), never a line in the subspec's manifest:
the app sets the plugin option `privacy.<option>: true` and the generator merges the code. Today one: an app that shows
`AstryxStorage.info().availableBytes` to the person sets `privacy.displaysAvailableBytes` (disk space `85F4.1`; the
doc app's storage lab does). E174.1 and 85F4.1 both forbid sending the value off the device: an app that puts it in a
report has no code to declare and must not.

No subspec calls the user-defaults or active-keyboards families. The template manifest's `UserDefaults` `CA92.1` and
`SystemBootTime` `35F9.1` lines are React Native's own declarations for the app (its template ships them), not the
platform's; the generator keeps them. A new call in native code is a line in the subspec's manifest, the same entry in
its declaration and a CHANGELOG entry; the check names the call site otherwise.

## Install

```sh
npm i @astryxdesign/react-native@canary   # in this repository: "file:../../packages/react-native"
cd ios && pod install                    # autolinking finds AstryxPlatform.podspec (its Core subspec) and its codegenConfig
# capabilities: the `astryx` block in package.json (read by `shell` and the config plugin), or the Podfile helper and the Gradle property ("One package, opt-in capabilities")
```

A project from zero is in the package README and the getting-started guide (`docs/getting-started.md` in the package).

Peers: `react >= 19.0.0` and `react-native >= 0.88.0 < 0.89.0` (New Architecture: Fabric and Turbo native modules; there is no
old-architecture path). No third-party navigation. No
liquid-glass: `NativeGlassView` and `GlassContainerView` replace it. iOS: the app's `min_ios_version_supported` (React
Native 0.88's floor); Android: `minSdk 24`, Kotlin, Gradle through autolinking. Source-only: Metro compiles `src/` and
`platform/src/` (no build step, no `lib/`); releases are `canary` versions on npm.

The `paths` entries for `@astryxdesign/react-native/*` in this repository's `tsconfig.json` files are an in-repository
need: the package is a `file:` link resolved outside `node_modules`, where TypeScript's `*` fallback cannot find a
subpath. A tarball consumer on `@react-native/typescript-config` (`moduleResolution: bundler`, `customConditions:
['react-native']`) resolves every entry through the `exports` map and adds no `paths`; `npm run
platform:check:consumer-types` proves it from a throwaway consumer with no `paths`.

Tested in this repository with React Native 0.88.0 and React 19.3.0 (the doc app, iOS 26 Simulator and an Android 16
emulator), Jest 29 with the `react-native` preset, TypeScript 6.0. Each section says what was verified where; a build
that runs on a simulator says nothing about a device.

### Swift Package Manager (React Native 0.88; additive)

The package ships `Package.swift` beside the podspec: the same native sources for React Native's Swift Package Manager
integration (`npx react-native spm`, React Native 0.88, prebuilt React Native). The podspec stays the primary path for
0.1.x; the Swift package is additive and tested on a bare React Native 0.88 app ("Swift package" under "Build, link,
prebuild" says what was verified).

```sh
npm i @astryxdesign/react-native@canary   # in this repository: "file:../../packages/react-native"
cd ios && npx react-native spm            # React Native: codegen, autolinking (it finds Package.swift), prebuilt frameworks, the Xcode project
node ../node_modules/@astryxdesign/react-native/platform/plugin/swiftpm.js --project . camera pdf   # the capabilities, as the Podfile helper would
```

- Autolinking links the `AstryxPlatform` product (Core; the name comes from `swiftpmConfig.name` in package.json). Each
  capability is a product beside it, `AstryxPlatform-<Capability>` (`AstryxPlatform-Camera`, …, the pod's
  `AstryxPlatform/<Capability>`), which the app's Xcode project links: `platform/plugin/swiftpm.js` writes exactly the
  listed set on the app target (a package reference to React Native's `build/generated/autolinking/libs/AstryxPlatform`
  and one product dependency per capability; idempotent, replacing). The config plugin runs it at `expo prebuild` when
  the iOS project carries React Native's SwiftPM marker (`.spm-injected.json` inside the .xcodeproj) instead of writing
  the Podfile helper call. Host declarations are written the same way in both modes.
- Codegen runs the same (`codegenConfig`); the generated specs come from React Native's per-app `React-GeneratedCode`
  package (its `ReactAppHeaders` product), which the manifest depends on through the autolinker's link, so
  `Package.swift` resolves only from an app React Native set up (`swift build` in the package folder does not).
- The Swift sources are targets of their own (`AstryxPlatform-Swift`, `AstryxPlatform-Controls-Swift`, in the same
  products); the Objective-C++ reaches those classes by name (`AstryxFilePickerPresenting.h`,
  `AstryxDatePickerContent.h`), under CocoaPods too.

### App lifecycle (any app shell)

The generated shell's classes (`AstryxAppDelegate` / `AstryxSceneDelegate`, `AstryxReactActivity` /
`AstryxReactApplication`) run the platform's launch and lifecycle steps themselves. Any other shell — a hand-made native
project, or one a framework generates — gets the same steps from the app-lifecycle entry:

| Platform | What the shell does                                                                                                                                                                                                                                                                                                                                                                                                                             | What runs                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| iOS      | `import AstryxPlatform`, then three calls in its `AppDelegate`: `AstryxAppLifecycle.applicationWillLaunch()` first in `application(_:didFinishLaunchingWithOptions:)`; `AstryxAppLifecycle.launchModule(orDefault: "<module>")` for the module name it starts React Native with; `AstryxAppLifecycle.rootViewController() ?? <its own>` where its React Native factory delegate creates the root view controller (`createRootViewController()`) | the font warm-up, the saved appearance on every app window before its first frame (after the shell's own set-up, so a host library that sets a window's style at launch does not win), the status bar settle, the navigation warm-up; a test build's launch-argument module selection (`-AstryxLaunchModule <name>`, Info.plist `AstryxLaunchModules`); `AstryxRootViewController` (status bar, home indicator and vertical bar forwarding) when Info.plist `UIViewControllerBasedStatusBarAppearance` is YES, else nil                                                                          |
| Android  | nothing: core attaches itself. Its process-start initializer registers `AstryxAppLifecycle` (one `Application.ActivityLifecycleCallbacks`) before `Application.onCreate`; a project that removes core's initializer from its merged manifest calls `AstryxAppLifecycle.attach(this)` in `Application.onCreate`                                                                                                                                  | for every `ReactActivity` the platform did not write: the saved appearance again after the activity's own `onCreate` (a host library may set the default night mode there), both bars' glyphs from the first frame and at every configuration change, the launch hold, the launch URL, the root back gate over React Native's back callback and the keyboard's back press on the activity's `OnBackPressedDispatcher` (re-applied at every resume), a test build's launch-module selection from an intent extra (API 29+, before React Native loads); once per process, the app's image pipeline |

Header: `platform/ios/app/AstryxAppLifecycle.h` (a public header of the `AstryxPlatform` pod, Objective-C, Swift-importable).
Android: `org.astryx.platform.app.AstryxAppLifecycle`; meta-data `org.astryx.platform.appLifecycle` = `disabled` turns the
callbacks off. The steps never run twice: iOS's decline under `AstryxSceneDelegate`, Android's skip the generated shell's
activity and application. The Expo package's config plugin writes the iOS calls into Expo's `AppDelegate` at prebuild
("Expo prebuild and EAS Build").

### Opened URLs (the registered claim)

A capability can claim a URL the app is opened with: a callback for a flow it started. The app's own delegates hand
each opened URL to that claim first, before Expo's subscribers or React Native's Linking see it
(`platform/ios/AstryxOpenURLClaim.h`, a public header of the `AstryxPlatform` pod); core changes no method of any class at
run time, so these calls are the only place the claim happens:

| Delegate                                                                                    | Call                                                                                                               |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Scene delegate, `scene(_:openURLContexts:)`                                                 | hand on only `AstryxOpenURLUnclaimedContexts(URLContexts)` (nothing when it is empty)                              |
| App delegate, `application(_:open:options:)` (an app UIKit calls itself: no scene manifest) | `return true` when `AstryxOpenURLClaimURL(url, options[.sourceApplication] as? String)` does, before anything else |

| Shell             | Who makes the calls                                                                                                                                                                                                                                 |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Generated shell   | `AstryxSceneDelegate` and `AstryxAppDelegate`, the classes the generated `SceneDelegate` and `AppDelegate` subclass                                                                                                                                 |
| Expo (prebuild)   | the Expo package's config plugin, with the web capability: it writes both into Expo's `SceneDelegate.swift` and `AppDelegate.swift` (an override the app already has gets the call first in its body), each line marked `// @astryx open URL claim` |
| A hand-made shell | the two lines above, in Swift or Objective-C                                                                                                                                                                                                        |

The claim is the registry's (`AstryxPlatformRegistry.openURLClaimer`, which the claiming capability sets; nothing
registered means nothing claimed), and it never logs the URL. Universal links and the cold-launch URLs
(`connectionOptions`) need no call: a claimed URL answers a flow the running app started, so it is never a universal
link or a cold-launch URL.

### Install hooks (app shells the platform did not write)

What an app shell with no native code of the app's own cannot hold, the platform provides itself:

| Hook                                                                                                                                                               | Platform       | Default        | Turn it on / off                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The plain-http rule (`AstryxCleartextPolicy`) for every React Native OkHttp client, before `Application.onCreate` (`AstryxPlatformInitializer`, a ContentProvider) | Android (core) | on when linked | `<meta-data android:name="org.astryx.platform.cleartextPolicy" android:value="disabled"/>` in the app's `<application>` opts out; with the config plugin, `android.cleartextPolicy: false` writes it, with a prebuild warning (it widens every client to plain http). The rule is all-or-nothing: there is no per-host exception (unlike ATS's exception domains) |
| The app's image pipeline with the project guard (`AstryxImagePipeline.setUp`, core): from the generated shell's `AstryxReactApplication.onCreate`                  | Android (core) | on when linked | meta-data `org.astryx.platform.imagePipeline` = `disabled` opts out (the app then configures Fresco itself); with the config plugin, `android.imagePipeline: false` writes it                                                                                                                                                                                     |

The doc app uses both (no policy or Fresco configuration in its MainApplication).

- The URL claim runs once per dispatch, even when a subclass's method calls a wrapped superclass method. A delegate class
  without `application:openURL:options:` gains one that, for an unclaimed URL, calls what iOS would have called: the
  legacy `application:openURL:sourceApplication:annotation:` or `application:handleOpenURL:`, else a forwarding target
  answering the modern method. An inherited method is looked up when the URL arrives, so a later swizzle of it is kept.
- **The platform owns Fresco's configuration** once `AstryxImagePipeline.setUp` has run (the generated shell's base
  class, or the project host's initializer): React Native's FrescoModule is told Fresco is set up, so an app's own
  `MainPackageConfig` Fresco configuration is ignored (logcat says so once, tag `AstryxPlatform`). An app that configures
  Fresco itself sets the meta-data opt-out and passes `AstryxImagePipeline.config(context)` (the project guard) into its
  own configuration. The former home, `preview.AstryxAppImagePipeline`, forwards for one minor (CHANGELOG).
- Android Studio, first sync of a fresh checkout: the module's manifest is generated
  (`build/generated/astryx/AndroidManifest.xml`, by `generateAstryxCapabilities` before `preBuild`, beside React
  Native's codegen output), so the sync configures without it and the IDE's source generation after the sync
  (`generateDebugSources`, which runs `preBuild`) writes it — verified on a bare React Native 0.88 app from a clean
  state. An IDE set not to generate sources after a sync shows the module without its manifest until any Gradle build,
  or `./gradlew :astryxdesign_react-native:generateAstryxCapabilities`, writes it.

### Machine and app check (`doctor`)

```sh
npx @astryxdesign/react-native doctor                     # one line per item: ok, FAIL (with the fix), warn or skip; exit 1 on a FAIL
npx @astryxdesign/react-native doctor --json              # the same items as data, for a script or an agent
npx @astryxdesign/react-native doctor --platform ios      # the one platform you build: the other's toolchain items are skipped
npx @astryxdesign/react-native doctor --app <dir> --port 8090
```

| Item                                              | ok when                                                                                                                                                                                                                     | FAIL says                                                                      |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Node                                              | the running Node is in this package's `engines.node`                                                                                                                                                                        | the Node to install                                                            |
| npm or yarn                                       | one is on PATH                                                                                                                                                                                                              | install Node with npm, or yarn                                                 |
| Peer dependencies                                 | every required peer (`react`, `react-native`) is installed in the app at its declared range; an optional one installed is checked too                                                                                       | the `npm install …` line with the ranges                                       |
| React Native CLI, `metro.config.js`, Babel preset | what `create` writes: `@react-native-community/cli` and `@react-native/babel-preset` installed (at the create verb's pinned versions when it ships), `metro.config.js` at the app root, `babel.config.js` naming the preset | the `npm install -D …` line or the file to add                                 |
| astryx.shell manifest                             | the app's `package.json` reads with the generator's own validation                                                                                                                                                          | the generator's message (the key, the accepted shape)                          |
| Generated ios/ and android/                       | the folders equal the manifest (`shell --check`); one platform generated alone is ok with a pointer to the other                                                                                                            | `shell` to regenerate, or `shell --save-lock` for a lock `pod install` changed |
| Declarations applied to `ios/` and `android/`     | for an app that keeps its own native projects (no `astryx.shell`): the apply verb's check passes (present once that verb ships; skipped for a generated-shell app)                                                          | `apply`                                                                        |
| Committed Podfile lock                            | `shell/ios/Podfile.lock` exists (a fresh clone resolves the recorded pods); before the first `pod install` its absence is a warning                                                                                         | `shell --save-lock` once `ios/Podfile.lock` exists                             |
| iOS: Xcode and CocoaPods                          | `xcodebuild` and `pod` answer (macOS; skip elsewhere)                                                                                                                                                                       | the one missing and its install                                                |
| Android: JDK 17                                   | `JAVA_HOME/bin/java` (or the macOS JDK selector, or `java` on PATH) is 17 or newer                                                                                                                                          | install JDK 17 and set `JAVA_HOME`                                             |
| Android: SDK                                      | `ANDROID_HOME` (or `ANDROID_SDK_ROOT`) holds the SDK folders                                                                                                                                                                | install the SDK and export `ANDROID_HOME`                                      |
| Metro port                                        | nothing listens on `--port`, `RCT_METRO_PORT`, else 8081                                                                                                                                                                    | stop it or pick another port                                                   |

A toolchain item outside `--platform` is skipped. Without `--platform`, a toolchain that is wholly absent (no Xcode and
no CocoaPods; no JDK and no SDK) is a warning — a Mac set up for one platform passes — while a toolchain partly there
fails. An item's fix names the command to run; nothing is installed or changed by `doctor` itself.

### As an Astryx CLI integration (`astryx.integration.mjs`)

A project that installs this package is also an `astryx` (`@astryxdesign/cli`) project: the manifest at the package
root is what that CLI loads for every declared dependency that has one. It contributes the `react-native` docs topic
(`astryx docs react-native`), the lines the CLI appends to the agent block it manages, the command its follow-ups
print (`astryx-react-native`) and a `discover` source — and no commands: the Astryx CLI has no command extension
point, so the React Native commands are this package's own bin. `astryx integration check` in this package passes;
`astryx.integration.d.ts` holds the contract shapes the manifest and the topic are written against (no dependency on
the CLI).

## UIScene apps

The platform's hosts resolve their window, scene and presenting controller from the surface they serve (the view
hierarchy; a surface's root tag), and fall back to the foreground scene's key window (React Native's `RCTKeyWindow`),
never to `UIApplication.keyWindow` or the application's window list (`AstryxSceneResolutionTests`). React Native 0.88's
app template and the doc app are UIScene apps; this is what they set.

Info.plist:

```xml
<key>UIApplicationSceneManifest</key>
<dict>
  <key>UIApplicationSupportsMultipleScenes</key>
  <false/>
  <key>UISceneConfigurations</key>
  <dict>
    <key>UIWindowSceneSessionRoleApplication</key>
    <array>
      <dict>
        <key>UISceneConfigurationName</key>
        <string>Default Configuration</string>
        <key>UISceneDelegateClassName</key>
        <string>$(PRODUCT_MODULE_NAME).SceneDelegate</string>
      </dict>
    </array>
  </dict>
</dict>
```

The scene delegate (`RCTDefaultReactNativeFactoryDelegate, UIWindowSceneDelegate`; the app delegate keeps no `window`):

| Method                            | Call                                                                                                                                                   |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `scene(_:willConnectTo:options:)` | `window = UIWindow(windowScene: windowScene)`; `RCTReactNativeFactory(delegate: self).startReactNative(withModuleName:in: window, connectionOptions:)` |
| `scene(_:openURLContexts:)`       | `RCTLinkingManager.scene(_:openURLContexts:)` with `AstryxOpenURLUnclaimedContexts(URLContexts)` ("Opened URLs")                                       |
| `scene(_:continue:)`              | `RCTLinkingManager.scene(_:continue:)`                                                                                                                 |
| `bundleURL()`                     | the JavaScript bundle (Metro in Debug, `main.jsbundle` in Release)                                                                                     |

`UIApplicationSupportsMultipleScenes` stays `false` in 0.1.x: the fallbacks resolve one foreground scene.

## Command line (`astryx-react-native`)

The package's bin, `astryx-react-native <verb> [flags]` (`npx @astryxdesign/react-native <verb> …` in an app), is one
dispatcher (`platform/cli/index.js`) with one module per verb under `platform/cli/verbs/`. `astryx-react-native --help`
lists the verbs, `<verb> --help` its flags, `--version` the package version. Exit codes: 0 done, 1 the verb failed (a
check found differences, a generator error), 2 usage (an unknown verb or flag; the message lists the verbs or the verb's
flags), 3 the machine lacks what the verb needs (the message says what to install). Each verb has its section below.

### Extension packages

Another package adds verbs to `astryx-react-native` by declaring, in its own `package.json`:

```json
"astryxCli": {"apiVersion": 1, "verbs": "./cli"}
```

`verbs` is a folder of verb modules shaped like this package's own (`platform/cli/verbs/<verb>.js`: `{name, summary,
usage, run(argv, io)}`; `name` is the file name, `usage` starts with `Usage: <verb>`, `run` returns the exit code and
reads the machine through `io` only — `platform/cli/io.js`). The dispatcher finds
extensions among the packages the app declares in `dependencies`, `devDependencies` or `optionalDependencies`
(resolved from `node_modules` at or above the app, never by walking `node_modules`), lists their verbs after the
built-ins under the package's name, and never lets one shadow a built-in: a clash, a malformed field, a different
`apiVersion` or a broken module is one line on stderr naming the package, and the rest still loads. Between two
extensions the first by package name provides a disputed verb. `apiVersion` is the verb contract's version; a change to
the contract bumps it and this package's minor.

### A new app (`create`)

```sh
npx --package @astryxdesign/react-native@canary astryx-react-native create my-app [--template starter|artifacts-lite|tabs] [--package-manager npm|pnpm|yarn]
```

Writes `my-app/` from a template (`platform/shell/templates/create/`: `common/` plus the template's folder; the core
templates and the showcase templates (`create --help` lists them; their names are
`platform/shell/templates/create-showcase.json`) all ship in this package, so `create` needs no other package and no
network for the template; `starter`, the default, is a two-screen stack on the Astryx router with `ScreenScroll` and a `Button`
(the stack's native host is iOS-only today); `artifacts-lite` is tabs inside a stack opening Markdown artifacts; `tabs`
is two drawn tabs and no stack, which runs on Android today), installs its dependencies and runs `shell` in it, so
`ios/` and `android/` exist when it returns. The app's `package.json` carries the `astryx` block (`capabilities:
["navigation"]` and the shell manifest: `name` is the PascalCase of the folder name, also the AppRegistry name
`index.js` registers through `AstryxAppRoot`; `displayName` its words; both ids `com.example.<name>`), the scripts
`start`, `ios`, `android`, `shell`, `check`, `react` and `react-native` at the versions this package tests with, React
Native 0.88's toolchain as devDependencies (`platform/shell/templates/create/versions.json`), a plain Metro config,
`tsconfig.json` on `@react-native/typescript-config`, `.gitignore` (`node_modules/`, `ios/`, `android/`, `.astryx/`),
a placeholder app icon (`assets/icon.png`, one opaque 1024×1024 PNG named by `astryx.shell.icon`; `shell` derives the
iOS icon set and the Android launcher icons from it, so a store or device install has an icon from the first build), Jest
(`jest.config.js` on `@react-native/jest-preset` with the package transformed and `./testing/jest-setup` installed,
`__tests__/App.test.tsx` rendering the app under `AstryxAppRoot`, `npm test`) and a README with the commands. The
screens' content sits on the theme's gutter (`createStyles`, `a.tokens.space.s4` as `contentContainerStyle` on
`ScreenScroll`); a stack renders the native bar (`render="system"` with `useNavigationOptions().stack`), tabs the
library's drawn tab bar. The package dependency is a tarball of this package beside the new folder when there is
one, else this version; `--package <spec>` sets it.
`--display-name <words>` names the app on the home screen, `--dir <parent>` the folder to create in, `--no-install`
writes the files only (so no `shell` either), `--no-shell` installs without writing the shells. A non-empty folder is
refused. Exit codes: 2 a wrong flag or name, 1 a failed install or `shell`. Template files are plain text with
`{{placeholder}}` substitutions; `_package.json`, `_gitignore` and `_watchmanconfig` are their stored names (`npm pack`
drops `.gitignore`, a nested `package.json` would be a package; `.watchmanconfig` is the empty Watchman root marker Metro
needs on machines with a Watchman root policy). Each template's `App.tsx` is type-checked against the package by
`platform:check:consumer-types`.

### Generated app shells (`shell`)

An app on the platform is JavaScript only: its `ios/` and `android/` folders are generated, never committed
(`docs/architecture/app-shell.md` in this repository).

```sh
npx astryx-react-native shell                      # write ios/ and android/ from package.json (astryx.shell)
                                                          # (the package's bin; `npx @astryxdesign/react-native shell` would ask the registry for the alias name)
npx astryx-react-native shell --profile testing    # a profile's overrides (entry, launch modules, name, icon)
npx astryx-react-native shell --check              # regenerate to memory and diff: no hand edit survives a build
npx astryx-react-native shell --ensure             # write a platform with nothing generated, check one that has (verify steps, runners)
npx astryx-react-native shell --save-lock          # ios/Podfile.lock → shell/ios/Podfile.lock after a pod update or podspec change
```

`pod install` and Xcode write their own settings into the generated project (`REACT_NATIVE_PATH`, `USE_HERMES`,
`PODFILE_DIR`, flags and search paths): `--check` compares the project as data without them, a write leaves a project
that differs only in them alone, and a write that does rewrite the project (a profile switch, a new version) carries
them over from the project on disk — so a regenerate never needs a fresh `pod install`, and a hand edit of an identity
setting (the bundle id, the deployment target) is still a difference.

The manifest is an `astryx.shell` block beside this package's plugin options (`astryx.capabilities`, `permissions`, `web`,
`android`) in the app's `package.json`; `platform/shell/manifest.d.ts` is its typed description and
`platform/shell/manifest.schema.json` the JSON Schema generated from it (for an editor's completion; the generator itself
checks a manifest with its own rules, which also refuse what a schema cannot name):

| Key                                                                                                         | Writes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`                                                                                                      | the Xcode project, scheme and target; the Gradle root project; the default AppRegistry module                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `displayName`, `version`, `build`                                                                           | `CFBundleDisplayName` / `app_name`; `MARKETING_VERSION` / `versionName`; `CURRENT_PROJECT_VERSION` / `versionCode` (a build overrides them: `xcodebuild CURRENT_PROJECT_VERSION=N`, `-PastryxVersionCode=N`, `-PastryxApplicationId=…`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `entry`                                                                                                     | the app's own entry module (`index`, `index.app`), imported last by the generated pre-entry (`.astryx/entry.js`, below), which is the bundle root: Info.plist `AstryxBundleRoot` (`.astryx/entry`), the bundle phase's `ENTRY_FILE`, Gradle `entryFile`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `launchModule`, `launchModules`, `launchArgumentAliases`                                                    | Info.plist `AstryxLaunchModule` / `AstryxLaunchModules` / `AstryxLaunchModuleArguments`, manifest meta-data `org.astryx.platform.launchModule(s)` / `launchModuleExtras`: the module the app runs, the ones the `-AstryxLaunchModule <name>` launch argument / `AstryxLaunchModule` intent extra may pick (a testing profile's; a shipped shell has no list), and other names that argument goes by                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `links`                                                                                                     | `[{scheme, hosts?}]`: `CFBundleURLTypes` and the main activity's VIEW intent filters (no hosts: every host)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `icon`                                                                                                      | one app-relative 1024×1024 opaque PNG (`"assets/icon.png"`): the iOS icon set (`ios.icon`'s name, a single-size universal image) and the Android launcher bitmaps at every density are derived from it; left out, the app's own `shell/ios/<set>.appiconset` and `shell/android/res/mipmap-*` (or the template's) are used — never both                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `fonts`                                                                                                     | app-relative globs (`"!…"` removes matches): `UIAppFonts` and project resources; Android `assets/fonts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `resources`                                                                                                 | folders of the app bundled whole, `[{path, ios?: 'folderReference', android?: {assets?, noCompress?}}]` (a bundled web app, a model): iOS a folder reference in the project (copied into the bundle under its own name, so `Bundle.main` finds it as a directory); Android copied to `assets/<basename>/` (hidden entries skipped; iOS copies the folder whole, dotfiles included) with the folder's files stored uncompressed, derived by extension (`androidResources.noCompress` — APK-wide and matched as a path suffix, so `js` also stores every `.mjs`). The default is uncompressed because the platform reads a bundled folder by offset (`AstryxWebBundles` serves ranges for media and seeks into chunks: `openFd`, not a compressed stream) at the cost of APK size; a folder nothing range-reads passes an explicit `noCompress` list — the few extensions it needs, or `[]` to keep everything compressed — which replaces the default; `assets: false` skips Android. Two folders never share a basename and none is named `fonts`; a path stays under the app (no `..`, hidden or `node_modules`/`ios`/`android` segments; a link out of the folder fails). The app finds a folder by that basename — `AstryxWebBundles.register({folder: {resource: '<basename>'}})` for a bundled web folder |
| `localizations`, `orientation`                                                                              | `CFBundleLocalizations`; `{phone, tablet}` of `portrait`, `portrait-upside-down`, `landscape-left`, `landscape-right`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `ios.bundleIdentifier`, `minimumOsVersion`, `devices`, `icon`, `infoPlist`, `entitlements`, `backup`        | the bundle id; `IPHONEOS_DEPLOYMENT_TARGET`; `TARGETED_DEVICE_FAMILY`; the icon set under `shell/ios/<icon>.appiconset`; Apple keys and the declared app-owned keys only — the generator's keys and the keys the plugin writes for a capability the app links are refused. A purpose string for a source core's file picker offers is the app's own statement about its use and goes here: an app with the media capability's picker and no camera capability sets `"NSCameraUsageDescription": "Take a photo or video for a private artifact."` in `ios.infoPlist` (with the camera capability linked, `permissions.camera` sets it instead). A key a declaration marks `profileOnly` (a test build's) may be set in a profile only. The template's defaults `CADisableMinimumFrameDurationOnPhone` = true (120 Hz displays) and `CFBundleName` = `$(PRODUCT_NAME)` may be overridden here; an entitlements file when set; `backup`: `system` (the default, nothing written) or `none` (Info.plist `AstryxBackup` = `none`: the platform's start pass excludes Documents and Library from backup) — React Native's core choice is not a shell key: `astryx.ios.prebuiltCore` (the plugin's option) reaches the generated Podfile as `prebuilt_core:`                                                          |
| `android.applicationId`, `namespace`, `minSdkVersion`, `properties`, `metaData`, `backup`, `predictiveBack` | the application id (and the Kotlin package); `gradle.properties` entries; the declared `<application>` meta-data names (the hooks' opt-outs); `backup`: `none` (the default — `allowBackup="false"` plus data-extraction rules excluding every domain from cloud backup and Android 12+ device-to-device transfer: backup parity with iPhone) or `system` (`allowBackup="true"`); `predictiveBack`: `false` (the default: the system's predictive back animations off on Android 13–15) or `true` (`android:enableOnBackInvokedCallback="true"`: on there); on Android 16 at target SDK 36 the OS turns them on whatever this says. The theme: `AppTheme` (the template's, or the app's own `res/values/styles.xml`) must descend from `Theme.AppCompat` (Material Components and Material 3 do; the shell activity is an `AppCompatActivity`): another parent fails `shell` and `shell --check`, naming the line                                                                                                                                                                                                                                                                                                                                                                                              |
| `profiles.<name>`                                                                                           | overrides a build picks with `--profile` (several compose in order): `displayName`, `entry`, `launchModule(s)`, `launchArgumentAliases`, `version`, `build`, `orientation`, `ios.icon` / `infoPlist` / `entitlements`, `android.properties` / `metaData`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

A generated Android shell never carries `android:defaultLocale` (a `locales_config` attribute): on API 36 it empties
`getLocales()` when the user's locales and the app's do not intersect, so strings fall back and plural calls fail; the
generator refuses one in the app's `shell/android/res/` too, and a future `android.locales` option writes the config
without it.

The app owns `shell/ios/` (`<icon>.appiconset` folders, `LaunchScreen.storyboard`, `PrivacyInfo.xcprivacy`,
`InfoPlist.xcstrings`, the committed `Podfile.lock` the generator writes into an `ios/` that has none yet — a lock
`pod install` changed is kept as it left it, since generating over it would desynchronise the Pods sandbox, and
`shell --check` reports it until `shell --save-lock` copies `ios/Podfile.lock` back: the one way a lock change becomes
durable, after an intentional `pod update` or a podspec change), `shell/android/res/`
(launcher icons) and its fonts; everything else under `ios/` and `android/` is the template (React Native's, `platform/shell/templates`;
`UPSTREAM.json` records each file's digest and `node templates/record.mjs` holds the files to it) with the manifest's values and this package's declarations (the plugin's `applyInfoPlist`,
`applyAndroidManifest`, `applyPodfile`, `applyGradleProperties`). Generation is pure: no environment, time or machine
in the output (Xcode object ids are hashed from paths), so two machines generate byte-identical folders and `--check`
compares them; the build settings `pod install` writes into the project (`USE_HERMES`, `REACT_NATIVE_PATH`, flags and
search paths) are left out of the comparison and never rewritten. Secrets and per-build values are build-time settings:
the team id (`DEVELOPMENT_TEAM=`), the build number, the Metro port (`RCT_METRO_PORT`), release signing
(`-PastryxReleaseStoreFile=…` and its three companions) and other settings the manifest writes as `$(NAME)`
build-setting references (Info.plist substitutes them; the generated `build.gradle` reads a Gradle property, the
environment or the app's ignored `.env`).

**The pre-entry (`.astryx/entry.js`).** The one JavaScript file the generator writes, beside `ios/` and `android/` and
like them never committed (the app's `.gitignore` lists `/.astryx/`; the repository guard fails a tracked copy). It is
the bundle root on both platforms (Debug: Info.plist `AstryxBundleRoot` and Android meta-data
`org.astryx.platform.bundleRoot` = `.astryx/entry`; Release: `ENTRY_FILE` and Gradle `entryFile` =
`.astryx/entry.js`), so it runs before the app's code: when the app lists `@formatjs/intl-pluralrules` (an
`Intl.PluralRules` polyfill the app installs for plural rules), its polyfill and its locale data for `en`, then for each language in `localizations`
(the same declaration `CFBundleLocalizations` comes from; a region or script tag uses its language's data unless CLDR
gives it rules of its own, such as `pt-PT`); then the library's shell entry, `import '../<entry>'` (a profile's entry
too), and — when the manifest names `fonts` — the registration of the font registry derived from them (below). Every
import in it is data, the library's own registration or the app's entry, with no conditionals. It is
the one mechanism for code that must run before the app's entry: a host prelude later comes through the same file.
`shell --check` compares it (missing, differs, any other file in `.astryx/`), `--ensure` writes it when absent and never
overwrites it, and it is written with either platform. A changed `localizations`, `entry` or font file therefore fails
`platform:check:shell` until `shell` writes the pre-entry again, as any manifest change does for `ios/` and `android/`.

Every bare import in it names a package the app lists: this package, and the plural-rules package only when the app
lists it (without it the pre-entry imports no plural data; the engine's `Intl.PluralRules` or the library's one/other
fallback serves). `shell` checks before it generates anything that a listed plural-rules package is installed and that
every declared language has rules in it; it fails with the remedy in the app's own package manager's words otherwise.
`check:app-imports` fails on any package the pre-entry, the shells, the templates or `preview bundle`'s files resolve
from an app without the app declaring it. A build that sets `ENTRY_FILE` itself
(the doc app's `scripts/ios-probe.sh`) bundles that entry instead: the bundle phase writes
`ENTRY_FILE="${ENTRY_FILE:-.astryx/entry.js}"`, and such a build loads no plural data of its own. The release-graph and
Metro-resolution checks and the bundle composition report bundle the pre-entry too (writing the folder's files first
when absent); one that cannot be generated, or differs from the manifest, fails them.

**The app icon (`icon`).** One 1024×1024 PNG, read by the generator (`platform/shell/png.js`: a small PNG reader,
writer and area-average resampler — no third-party code), gives both platforms their icons: iOS gets the asset
catalog's single-size app icon (`<set>.appiconset/Contents.json` with one universal 1024×1024 image, which Xcode
renders at every size; written as RGB, since App Store Connect refuses an icon with an alpha channel — a source with a
transparent pixel fails here, an opaque RGBA one is flattened), Android the legacy launcher bitmaps
`mipmap-<density>/ic_launcher.png` (scaled: mdpi 48, hdpi 72, xhdpi 96, xxhdpi 144, xxxhdpi 192) and
`ic_launcher_round.png` (the inscribed circle, anti-aliased), what `android:icon` / `android:roundIcon` name — Android 8+
wraps them in the launcher's shape. The same PNG gives the same bytes on any machine, so `shell --check` reports a
changed picture as drift like any other change. A profile may name its own `icon` (a testing build's badge); the derived
set follows the profile's `ios.icon` name. Not derived (yet): adaptive icons (a foreground + background pair,
`mipmap-anydpi-v26`) and iOS 18's dark and tinted appearances — an app that wants them keeps its own
`shell/ios/<set>.appiconset` / `shell/android/res/mipmap-*` as usual, and the two are exclusive: `icon` beside a
hand-kept set fails naming both. The doc app keeps its hand-kept set for that reason (its dark and tinted variants).

**The font registry (`.astryx/fonts.json`).** The faces the manifest's `fonts` globs match are read by the generator
(`platform/shell/fonts.js`: the OpenType `name` table for the family — the typographic family when the vendor set one
— the subfamily and the PostScript name, `OS/2` for the weight class and the italic bit, `head` for the italic style
bit, `fvar` for a variable font's axes and named instances; no third-party parser) and written beside the pre-entry as
`{version: 1, faces: [{file, family, style, weight, postScriptName, variable}]}`, sorted by family, style and weight: one
face per static file, one per named instance of a variable font that carries a PostScript name (an instance without
one has nothing iOS could register it as and is reported; a variable font whose instances carry none registers its
default instance). A generated `.astryx/fonts.js` imports it and calls `registerShellFonts`
(`@astryxdesign/react-native/shell`); the pre-entry imports that module before the app's entry (imports only, so the
ES module order holds under any import transform), and
`AstryxProvider` resolves the themes' faces against the registered registry when no `fonts` prop is given — so the
native registration (`UIAppFonts`, the Android assets) and the JavaScript registry come from one list, and a face added
to the app's fonts folder reaches both with no table to edit. The
registry names a face the way the running platform loads it: iOS by PostScript name (CoreText exposes a variable font's
named instances as faces), Android by the file's stem (React Native loads `fonts/<name>.ttf` from the assets and, on
API 28 and later, applies a variable font's weight itself). Italic faces travel in the file and `shellFontFaces()`; the
registry's shape (family → weight → name) has no style axis yet, so they stay out of it until the resolver gains one.
Two files for one face — the same family, style and weight; or one PostScript name in two files, the duplicate
`UIAppFonts` entry iOS refuses — fail the run naming both files (the doc app's manifest excludes its `Figtree-?00`
copies for that reason). A hosted project cannot register fonts; the host table it imports (`ASTRYX_HOST_FONTS`,
`@astryxdesign/react-native/preview`) is derived from the doc app's files by the same reader (`npm run generate`),
so it never drifts from what the app registers.

The generated `AppDelegate.swift`, `SceneDelegate.swift`, `MainActivity.kt` and `MainApplication.kt` are one-line
subclasses of this package's shell classes, which carry the behaviour:

| Class                              | Platform                                                    | Does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ---------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AstryxAppDelegate`                | iOS (core; UIKit-only public header, Swift and Objective-C) | answers launch; the home for app-level hooks                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `AstryxSceneDelegate` (revision 1) | iOS (core)                                                  | The launch font warm-up first (`AstryxFontWarmup`: the system font and Info.plist `AstryxLaunchFonts`' faces on a background queue, nothing waits for it; `-AstryxFontWarmup 0` leaves it out); React Native's factory and dependency provider, the window (system background), the Debug dev menu; the launch module from the Info.plist keys and the `-AstryxLaunchModule` process argument; opened URLs through the platform's registered claim then `RCTLinkingManager`, universal links to `RCTLinkingManager`; `AstryxRootViewController` as the root (status bar and home indicator forwarded to the navigation host); the bundle URL (Debug: Metro for `AstryxBundleRoot`, on the simulator at `localhost:<AstryxMetroPort>`; Release: `main.jsbundle`). Each step is an override point                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `AstryxReactApplication`           | Android (core)                                              | the React host over `packages()` and the native-code load in `onCreate` through `loadReactNative()` — the generated subclass answers both from the classes React Native's Gradle plugin generates into the app module (`PackageList(this).packages`, `ReactNativeApplicationEntryPoint.loadReactNative(this)`), which a library cannot see; a Debug build's Metro module path from the shell's `org.astryx.platform.bundleRoot` meta-data (the app's `entry`, or a profile's; `index` without it) — Info.plist `AstryxBundleRoot`'s twin; the image pipeline's set-up                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `AstryxReactActivity` (revision 1) | Android (core)                                              | an `AppCompatActivity` doing `ReactActivity`'s job (React Native's `ReactActivityDelegate`, every lifecycle, key, intent, permission, focus and configuration call forwarded; a JVM test compares it with `ReactActivity` on every React Native upgrade) with one back callback, enabled only while JavaScript can consume back (`AstryxBack`: a consumer, a `BackHandler` listener, a navigator that can go back), so the system's back-to-home animation plays at the root on Android 16; on until JavaScript first says. The launch module from the meta-data and the intent extra; react-native-screens' fragment factory when that library is linked. The launch hold: on a cold launch the system's launch window (the splash screen on API 31+, the window background below) stays until the first content (once the router root said it will report, `holdUntilFirstContent`: the first frame in which a router host's screen content container, nativeID `astryx-launch-content`, is mounted and laid out, checked natively, or JavaScript's `AstryxLaunch.firstContent`, the router's first focused screen layout or `AstryxPerformance.markFirstFrame`, whichever is first; without that word the hold goes 100 ms after the React root's first content, as an app with another router or none needs) or 2.5 s pass, instead of dropping at the empty React root's first frame; never for a restored or re-created activity, or once content has shown in the process (warm start, recreate, rotation); the Expo host does the same once Expo's activity has its content view. The launch URL is captured in `onCreate` for `AstryxLaunch.initialURL`. Revision 1: a `ReactActivity` subclass (`is ReactActivity` no longer holds) |
| `AstryxFontScale`                  | Android (core, process-start hook)                          | finishes a font-size change an activity handles in place (`fontScale` in `configChanges`): tells JavaScript (`Dimensions`) and rescales the native tab bar's labels after React Native's own handling; any `ReactActivity`; meta-data `org.astryx.platform.fontScale` = `disabled` opts out                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

The two shell classes register their revision in `AstryxPlatformInfo.components` (`AstryxSceneDelegate`,
`AstryxReactActivity`), so a status screen and a parity check can see a binary runs on the platform's shell; a hosted
project reads the same table (the revision of the host app's shell, nothing about the host's data). The generated
`AstryxSceneDelegate` and `AstryxAppDelegate` make the registered URL claim themselves ("Opened URLs"). A
requested launch module the shell does not list is logged once (iOS `os_log` category `shell`, Android tag
`AstryxPlatform`) and the default runs. `launchArgumentAliases` (manifest) adds other names the launch argument / intent
extra may go by — an app's earlier name, kept for a release (Info.plist `AstryxLaunchModuleArguments`, meta-data
`org.astryx.platform.launchModuleExtras`); the platform's own name is always read and wins when both are
given. `platform/scripts/ios-unit-tests.sh` and the doc app's build scripts run `shell` before they build.

#### Locale and number formatting

- **No `android:defaultLocale` for now**, in a generated shell or a hand-written one, until it is qualified on more
  system images. Android emulator runs showed it making formatted results depend on the order screens ran in, and
  emptying the app's locale list, after which plural lookups threw a `NullPointerException`. The generator never
  writes it, the config plugin's `applyAndroidManifest` never adds it, and the manifest has no key for it
  (`android.defaultLocale` fails as an unknown key; `shell.test.cjs` holds all three).
- **Counts are formatted in JavaScript**, through the library's `formatNumber` (`./i18n`: `Intl.NumberFormat` with the
  provider's locale, grouped by default), never through Android string resources with `%d` (Android's `Formatter`
  groups only with the `,` flag, so `%d` draws `1000`) or iOS format strings. Native components that show a count (the stack's
  bar item badges, the tab bar's badges) receive it as text already formatted. `npm run check:source` fails a `%d` in
  the platform's Android string resources and in the shell templates'.
- No product default locale or fallback is chosen here: the app's locale is the one its `InternationalizationProvider`
  is given.

### Build and run (`run`)

```sh
npx astryx-react-native run ios                                   # shell, doctor, the gems and pods, Metro, build, then the app on the booted simulator (else the newest iPhone)
npx astryx-react-native run ios --simulator "iPhone 18 Pro"       # that simulator, by name or UDID; booted when it is not
npx astryx-react-native run ios --device "My iPhone"              # a connected device, by name or UDID (the CLI installs through devicectl)
npx astryx-react-native run ios --configuration Release           # the JavaScript bundled into the app: no Metro unless --metro
npx astryx-react-native run android                               # shell, doctor (JDK 17, the SDK, adb), Metro, then run-android
npx astryx-react-native run android --emulator Pixel_9            # that AVD, started and waited for when it is not running
npx astryx-react-native run android --device R5CT1234 --variant release
npx astryx-react-native run ios --no-launch                       # build only (build-ios / build-android); no simulator, no Metro
npx astryx-react-native run ios --dry-run                         # the plan, every step with its command; nothing runs
```

One command from a checkout to the app on screen, as a wrapper over the tools a native build needs, in this order and
with one line per step (a step that stops says what to fix):

1. **shell** — `shell --ensure --platform <p>`: `ios/` or `android/` written from `package.json`'s `astryx.shell` when
   absent, checked when present (drift is a refusal naming `shell --platform <p>`). An app that keeps its own native
   project (an `astryx` block without `shell`) has `apply --check` here instead. No `astryx` block and no folder is a
   refusal with the two ways out.
2. **doctor** — the items the platform's build needs: Node, npm or yarn, the peer dependencies, the React Native CLI,
   `metro.config.js`, the Babel preset; for iOS Xcode, then Ruby and Bundler when the app has a Gemfile (the pods come
   from the bundle; a system CocoaPods is not needed) or CocoaPods on PATH without one; for Android JDK 17, the SDK and
   `adb`. The first failing item is printed with its fix and stops the run; the Metro port and the other platform's
   toolchain are not this build's concern.
3. **the gems and the pods** (iOS) — with a Gemfile: `bundle check`, then `bundle install` only when a gem is missing,
   both with `BUNDLE_PATH=vendor/bundle` and the app's Gemfile (the gems live under the app, never in the system Ruby;
   a `BUNDLE_PATH` or `BUNDLE_GEMFILE` of your own is kept; `create`'s template carries `.bundle/config` saying the
   same and ignores `vendor/bundle/`); then `bundle exec pod install` in `ios/` — or `pod install` without a Gemfile — when `ios/Pods`
   is missing, `ios/Podfile.lock` is missing or was resolved from another Podfile (its `PODFILE CHECKSUM` is the SHA-1
   of the Podfile; file times mean nothing after a clone), or `ios/Pods/Manifest.lock` differs from
   `ios/Podfile.lock`. Current pods are left alone.
4. **the target** — Android with `--emulator`: the AVD found running (`adb devices`, `adb emu avd name`), else started
   detached and waited for until `sys.boot_completed`; iOS on a simulator: `--simulator` by name or UDID, else the
   booted simulator, else the first iPhone of the newest iOS runtime (`xcrun simctl list devices available`), booted with `simctl boot` and
   `simctl bootstatus -b` when it is shut down. The Simulator window is opened as a courtesy (Simulator.app, or Xcode
   27's Device Hub URL); when that fails the simulator still runs and the line says where to open it.
5. **Metro** — for a Debug/debug launch (or `--metro`): a dev server already answering on the port (`--port`,
   `RCT_METRO_PORT`, else 8081) is used — whichever project it serves, so stop another app's Metro first or pick a
   port; something else listening there is a refusal; otherwise `react-native start --port <n>` is started in the app
   and waited for, and it stays in the foreground after the launch (Ctrl-C stops it; the exit code is 0 then).
6. **the build** — through the React Native CLI, its output streamed: iOS on a simulator `build-ios --mode <c>
--destination id=<udid>`, an iOS device `run-ios --mode <c> --device|--udid <d> --no-packager --port <n>` (the CLI
   installs and launches), Android `run-android --mode <v> [--deviceId <serial>] --no-packager --port <n>`; under
   `--no-launch` `build-ios` / `build-android` alone. Everything after `--` goes to that command as given (`--scheme`,
   `--buildFolder`, `--verbose`, `--active-arch-only`). The iOS build and the pod install run with `RCT_METRO_PORT`
   set to the Metro port: React-Core compiles the dev-server port in (8081 when unset), so a Debug app built for
   `--port 8090` looks for Metro on 8090 — with `prebuiltCore` the constant is the prebuilt framework's (8081), as with
   the React Native CLI.
7. **the launch** (iOS simulator) — the built app from xcodebuild's settings of the scheme's app target
   (`TARGET_BUILD_DIR` + `EXECUTABLE_FOLDER_PATH`, `PRODUCT_BUNDLE_IDENTIFIER`; a `--scheme` or `--buildFolder` passed
   after `--` is read the same way the CLI read it, so the product is found where it was built), installed and launched with `xcrun
simctl install` and `simctl launch`. The CLI's own `run-ios` launch opens the Simulator through an `open devices://`
   URL that fails on some Xcode 27 setups (two Xcode installs; a Device Hub that does not answer), so the verb does the
   launch itself from the CLI's build.

Exit codes: 0 the app runs (with Metro, when Metro ends); 1 refused — a check failed and the hint says what to fix
(no native project, the shell differs, a doctor item, no react-native in `node_modules`, a simulator or AVD that is
not there, something else on the Metro port); 2 the wrapped tool failed (`bundle`, `pod`, the React Native CLI, the
emulator, `simctl`), with its last 20 lines repeated after the failure line, or a wrong flag (the usage follows).
`npm run ios` / `npm run android` in a created app still run the React Native CLI alone, as usual. Known redundancy:
on the first run of an app the React Native CLI runs its own pods check once more after this verb's `pod install`
(its cache is empty until then; `react-native.config.js`'s `automaticPodsInstallation`), and caches it.

The verb is `platform/cli/verbs/run.js`; its tests (`platform/cli/verbs/run.test.cjs`) run every step against fakes
through a captured `io` — no Xcode, CocoaPods, Gradle or emulator in a test.

**Hermetic export (internal helper).** For distribution tooling whose build machines have no Node, CocoaPods, NDK or
network, `platform/shell/hermetic.js` exports an app with a generated shell as a self-contained project:
`exportIos` (runs `hermetic-ios.sh`: a Release device build, then one `.xcodeproj` that links the prebuilt static pods
and the generated `AppDelegate`/`SceneDelegate` objects and embeds the frameworks and the Hermes bundle; `--verify`
builds it with plain `xcodebuild -project` and compares it with the reference app) and `exportAndroid` (a Release Gradle
build, then `hermetic-android.sh`: a Gradle project with the prebuilt classes, AARs, native libraries and bundle; not
yet run end to end on a machine through this helper). The
reference build must use the same Xcode as the remote builder (the static library holds Swift objects). It is not a
public API: tools pin the package version they call it from.

### Declarations into an app's own native projects (`apply`)

`astryx-react-native apply [--check] [--platform ios|android]
[--app <dir>]` (`npx @astryxdesign/react-native apply …` in an app) applies the config plugin's declarations — package.json `astryx` without a `shell` block: `capabilities`,
`permissions`, `web`, `android`, `extensions` — to the app's existing files in place, with the same pure, idempotent
functions the plugin and the generator use: `ios/<Target>/Info.plist` (usage strings, background modes, the callback
scheme's URL type), `ios/<Target>/PrivacyInfo.xcprivacy` (created when absent — add it to the target's Copy Bundle
Resources once; the command says so), `ios/Podfile` (the capabilities' pods after `use_native_modules!`),
`android/gradle.properties` (`astryxCapabilities`) and `android/app/src/main/AndroidManifest.xml` (permissions and
features). Every test bundle's Info.plist and the Pods are skipped; the app's
own entries stay (its usage strings, permissions and activities are kept; a plugin-owned entry is set exactly). A
Podfile integrated by hand before `apply` — the helper's `require`/`require_relative` and a bare `astryx_capabilities(…)`
call without the plugin's marker comment — is recognised: those lines are replaced by the plugin's marked ones, never
duplicated. The manifest and plists are rewritten in the generator's formatting (the manifest keeps having, or not
having, an XML declaration as the app's did), so `--check` compares them as data: a reformatted but equal file is not a
difference. It is for the JavaScript-only app that has its own `AppDelegate` and `MainApplication`
and no Expo prebuild; an app with `astryx.shell` runs `shell`, which applies the same declarations to the shell it
writes. Exit codes: 0 done or clean, 1 `--check` found differences, 2 a usage error; a missing `astryx` block, a shell
app or a folder without a native project is the verb's failure (exit 1 under the dispatcher) naming the reason. `doctor`
runs the same check for an app without `astryx.shell` that has its own `ios/`/`android/`.

## Wiring: the app root

```tsx
import {AstryxAppRoot} from '@astryxdesign/react-native';

<AstryxAppRoot theme={theme} insets={insets}>
  <App />
</AstryxAppRoot>;
```

The layering is one-way: **the library layer depends on the platform layer**, never the reverse. The library's
hooks and components call this package's objects and views **directly** — `AstryxHaptics`, `AstryxClipboard`,
`SymbolView`, `MaterialView`, `AstryxFilePicker`, and `AstryxPlatform.capability('controls' | 'media' | 'web')` for
the native controls, pickers, gesture views, audio, video and the web view — each behind the object's own
`isAvailable()` / `is<View>Available()`, with the library's JavaScript fallback where it answers no; there is no
engine set or adapter object to hand in. `AstryxAppRoot` renders the library's `NativeHostsProvider`
(internal; on `@astryxdesign/react-native/host`) by default — the gesture owner and root, the presentation host, the
system menu host (with the Astryx icon table) and the action sheet host — with `nativeHosts={{…}}` for the
preferences the components read (`isPlatformEnabled`, `isHapticsEnabled`, `iconSource`, `surfaceMaterial`,
`nativePresentation`, `onHaptic`) and a host or `null` per seam (`presentationHost`, `systemMenuHost`,
`actionSheetHost`); `nativeHosts={null}` leaves every host on its
JavaScript default with the platform on, `nativeHosts={{isPlatformEnabled: false}}` sends every component to its
fallback. A tree on `AstryxProvider` alone adds `<NativeHostsProvider>` itself. `AstryxProvider` also feeds this
package's `PlatformAppearanceProvider` from the theme, so native containers draw in the app's look. The library's
`usePlatformStatus()` reports each object's and view's probe and version for an app's status page.

**Apps import from the library's components first.** The objects and views below are what those components are built
on, and an app may call them directly for a capability no component covers: `AstryxHaptics` from `.`, `AstryxFiles`
from `/storage`, `CameraView` from `/camera`, `NativeWebView` from `/web`, and so on ("Public surface"). No provider is
needed for those; each reports `isAvailable()` / `is<View>Available()` and resolves the result vocabulary below.

## Public surface

**Apps: import from the library's components first; these entries are what the components are built on, and what an app
or an extension author uses for a capability no component covers.** The package's entries (its `exports` map):

| Entry                                                                               | Holds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Status                                                                                                                                                                                                                               |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `.`                                                                                 | the library's components, themes and hooks, and the platform core: the result vocabulary (`AstryxResult`, `ok`, `fail`, `isCancelled`), `AstryxPlatform`, `AstryxPlatformInfo`, `AstryxPermissions`, `AstryxHaptics`, `AstryxClipboard`, `AstryxFilePicker`, the core views (`GestureOwnerView`, `SymbolView`, `MaterialView`, `GlassContainerView`, `NativeGlassView`, `NativeScrollEdgeView`, `NativeIconView`, `NativeSelectableTextView`, `NativeDragItemView` / `NativeDropZoneView`, `NativeVectorView`) and hosts, `usePlatformStatus`, the token-reach map (`TOKEN_REACH`, `tokenReach`, `reachableTokens`, `tokenReaches`, `unreachableTokens`, `tokenUnreachable`) | public                                                                                                                                                                                                                               |
| `./storage`                                                                         | `AstryxStorage`, `AstryxFiles`, `readBundledAsset`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | public                                                                                                                                                                                                                               |
| `./camera`                                                                          | `CameraView`, `AstryxBarcode`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | public; native code opted in                                                                                                                                                                                                         |
| `./media`                                                                           | `AstryxAudio`, `NativeVideoView`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | public; native code opted in                                                                                                                                                                                                         |
| `./web`                                                                             | `NativeWebView`, `AstryxWebSessions`, `AstryxWebData`, `AstryxWebViewInfo`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | public; native code opted in                                                                                                                                                                                                         |
| `./microphone`                                                                      | `AstryxAudioRecorder`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | public; native code opted in                                                                                                                                                                                                         |
| `./pdf`                                                                             | `PdfView`, `AstryxPdfModule`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | public; native code opted in                                                                                                                                                                                                         |
| `./photos`                                                                          | `AstryxPhotoLibrary`, `PhotoThumbnail`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | public; native code opted in                                                                                                                                                                                                         |
| `./controls`                                                                        | `NativeButton`, `NativeTextField`, `NativeSlider` (iOS), `NativeSegmentedControl` (iOS), `NativePasteControl` (iOS 16+), the date pickers, `SwipeRowView`, `DragSnapView`, `ZoomPagerView`, `PanZoomView`, `PinchScaleView`                                                                                                                                                                                                                                                                                                                                                                                                                                                  | public; native code opted in                                                                                                                                                                                                         |
| `./theme`, `./styles`, `./i18n`                                                     | the library's theme, style and locale helpers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | public                                                                                                                                                                                                                               |
| `./markdown`                                                                        | the `Markdown` component's parser under RN names (`parseMarkdownDocument` → `MarkdownBlock[]`, `parseMarkdownInline`, `markdownInlineText`) and its link/image checks (`isAcceptedHref`, `isAcceptedImageSource`); not core's `BlockNode` tree                                                                                                                                                                                                                                                                                                                                                                                                                               | public                                                                                                                                                                                                                               |
| `./testing`, `./testing/jest-setup`                                                 | what a Jest suite needs to script the native side: `mockPlatform`, the typed doubles (`mock<Noun>`, `mock<Entry>Capability`) and the contract suites (`describe<Entry>Contract`) ([Testing](#testing-testing))                                                                                                                                                                                                                                                                                                                                                                                                                                                               | public, for tests                                                                                                                                                                                                                    |
| `./app.plugin.js`, `./declarations`, `./declarations/*`, `./internal/config-plugin` | tooling (internal use, not an app API): the config plugin (its types, `AstryxPluginOptions`, for an `app.config.ts`), its internals, the declarations index (core, the capabilities, the reserved names) and each capability's host declarations                                                                                                                                                                                                                                                                                                                                                                                                                             | public                                                                                                                                                                                                                               |
| `./host`                                                                            | host implementers only (internal use, not an app API): the plumbing the library's components and the capabilities share with core                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | internal: Astryx packages only, in lockstep with the library, not semver; its changes are recorded in the CHANGELOG; `scripts/check-platform-capabilities.mjs` fails when anything outside the package imports it in this repository |
| `./internal`, `./contract`                                                          | the doc site's internals                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | internal: no compatibility promise                                                                                                                                                                                                   |

Nothing named `*ForTesting`, `reset*`, `SIMULATED_*` or `*_NAME` is exported from `.` (the spec rules check it).

| Name                                                                                                           | Kind                       | Platforms                              | Entry         | Engine                                                                                                   | Device spec                      |
| -------------------------------------------------------------------------------------------------------------- | -------------------------- | -------------------------------------- | ------------- | -------------------------------------------------------------------------------------------------------- | -------------------------------- |
| [`AstryxHaptics`](#astryxhaptics)                                                                              | object                     | iOS, Android                           | `.`           | implemented (trace entries)                                                                              | 1                                |
| [`AstryxClipboard`](#astryxclipboard)                                                                          | object                     | iOS, Android                           | `.`           | implemented (in-memory)                                                                                  | 1                                |
| [`AstryxStorage`](#astryxstorage)                                                                              | object                     | iOS, Android                           | `/storage`    | version 1; `clearProjectData` synchronous                                                                | 3                                |
| [`AstryxFiles`](#astryxfiles)                                                                                  | object                     | iOS, Android                           | `/storage`    | version 4 (one progress event at the end)                                                                | 4                                |
| [`readBundledAsset`](#readbundledasset)                                                                        | function                   | iOS, Android                           | `/storage`    | AstryxFiles 4: the preview bundle's own assets                                                           | 4                                |
| [`AstryxPlatformInfo`](#what-this-binary-has-astryxplatforminfo)                                               | object                     | iOS, Android                           | `.`           | version 1 (the iOS table)                                                                                | 4                                |
| [`AstryxFilePicker`](#astryxfilepicker)                                                                        | object                     | iOS, Android                           | `.`           | implemented (photos, files; no camera)                                                                   | 2                                |
| [`AstryxImageMarkup`](#astryximagemarkup)                                                                      | object                     | iOS                                    | `.`           | absent                                                                                                   | 1                                |
| [`AstryxDatePicker`](#astryxdatepicker)                                                                        | object + native components | iOS (view), Android (dialogs)          | `/controls`   | iOS view implemented; Android dialogs not modelled                                                       | 2                                |
| [`AstryxWebViewInfo`](#astryxwebviewinfo)                                                                      | object                     | iOS, Android                           | `/web`        | absent (every feature false)                                                                             | 3                                |
| [`AstryxAudio`](#astryxaudio)                                                                                  | object                     | iOS, Android                           | `/media`      | implemented (version 2, host clock)                                                                      | 3                                |
| [`AstryxAudioRecorder`](#astryxaudiorecorder)                                                                  | object                     | iOS, Android                           | `/microphone` | simulated (permission `undetermined` until asked; states, synthetic levels, a short file on stop)        | 1                                |
| [`AstryxBarcode`](#astryxbarcode)                                                                              | object                     | iOS, Android                           | `/camera`     | version 2, QR only                                                                                       | 2                                |
| [`AstryxPermissions`](#astryxpermissions)                                                                      | object                     | iOS, Android                           | `.`           | `undetermined` until `request` (drawn prompt)                                                            | 1                                |
| [`AstryxAccessibilitySettings`](#astryxaccessibilitysettings)                                                  | object + hook              | iOS (Android: React Native's fallback) | `.`           | not simulated yet (a toggle per setting is planned); until then the AccessibilityInfo fallback           | 1                                |
| [`CameraView`](#cameraview)                                                                                    | native component           | iOS, Android                           | `/camera`     | absent by design (no camera, as on the Simulator)                                                        | native component                 |
| [`PdfView`](#pdfview)                                                                                          | native component           | iOS, Android                           | `/pdf`        | implemented (CoreGraphics pages; no zoom)                                                                | native component                 |
| [`AstryxPdfModule`](#astryxpdfmodule)                                                                          | object                     | iOS, Android                           | `/pdf`        | absent (`canRenderPage()` false)                                                                         | 1                                |
| [`AstryxPhotoLibrary`](#astryxphotolibrary)                                                                    | object                     | iOS, Android                           | `/photos`     | `undetermined` → `full` on request, a small fixed placeholder library, export to the cache with progress | 1                                |
| [`PhotoThumbnail`](#photothumbnail)                                                                            | native component           | iOS, Android                           | `/photos`     | flat placeholder tiles                                                                                   | native component                 |
| [`SymbolView`](#symbolview)                                                                                    | native component           | iOS                                    | `.`           | absent (the library draws its vector glyphs)                                                             | native component                 |
| [`MaterialView`](#materialview)                                                                                | native component           | iOS                                    | `.`           | implemented                                                                                              | native component                 |
| [`GlassContainerView`](#glasscontainerview)                                                                    | native component           | iOS                                    | `.`           | glass surfaces inside blend as one group; plain `View` elsewhere                                         | native component                 |
| [`NativeGlassView`](#glass-view-nativeglassview)                                                               | native component           | iOS (plain view on Android)            | `.`           | see its section                                                                                          | native component                 |
| [`NativeScrollEdgeView`](#scroll-edge-for-drawn-bars-nativescrolledgeview)                                     | native component           | iOS 26+                                | `.`           | see its section                                                                                          | native component                 |
| [`NativeButton`, `NativeTextField`](#nativebutton-and-nativetextfield)                                         | native components          | iOS, Android                           | `/controls`   | absent (Astryx-drawn controls)                                                                           | native components                |
| [`SwipeRowView`, `DragSnapView`, `ZoomPagerView`](#gesture-primitives-swiperowview-dragsnapview-zoompagerview) | native components          | iOS, Android                           | `/controls`   | implemented                                                                                              | native components                |
| [`PanZoomView`](#panzoomview)                                                                                  | native component           | iOS, Android (no two-finger tap)       | `/controls`   | implemented                                                                                              | native component + camera handle |
| [`PinchScaleView`](#pinchscaleview)                                                                            | native component           | iOS, Android                           | `/controls`   | implemented                                                                                              | native component                 |
| [`NativeVideoView`](#nativevideoview)                                                                          | native component           | iOS, Android                           | `/media`      | implemented (no picture in picture)                                                                      | native component                 |
| [`NativeWebView`](#nativewebview)                                                                              | native component           | iOS, Android                           | `/web`        | macOS WKWebView plugin at revision 4 (catching up to 7)                                                  | revision 7                       |
| [`AstryxWebSessions`](#nativewebview)                                                                          | object                     | iOS, Android                           | `/web`        | absent (`useWebViewSupports` reads false)                                                                | 2                                |
| [`AstryxWebData`](#astryxwebdata)                                                                              | object                     | iOS, Android                           | `/web`        | absent (nothing to clear: the engine keeps a page's data in memory)                                      | 1                                |
| [System menu](#system-menu-systemmenuview)                                                                     | host                       | iOS                                    | `.`           | implemented                                                                                              | native component                 |
| [Presentation host](#presentation-host-presentationhostview)                                                   | host                       | iOS                                    | `.`           | absent (the library's drawn sheet)                                                                       | native component                 |
| [Action sheet](#action-sheet-nativeactionsheet)                                                                | host                       | iOS                                    | `.`           | version 2 (`show`, `present`)                                                                            | 2                                |
| [Gesture owner](#gesture-owner-gestureownerview)                                                               | host                       | iOS, Android                           | `.`           | implemented                                                                                              | native component                 |
| [Gesture root, touch shield](#gesture-root-and-touch-shield)                                                   | hosts                      | iOS                                    | `.`           | absent (JS passthrough)                                                                                  | native components                |
| [`NativeIconView`, `AstryxIcons`](#icon-masks-nativeiconview)                                                  | native component + object  | iOS, Android                           | `.`           | implemented                                                                                              | native component                 |
| [`NativeSelectableTextView`](#selectable-text-nativeselectabletextview)                                        | native component           | iOS, Android                           | `.`           | implemented (word selection, Copy, Select All; no handle drags)                                          | native component                 |
| [`NativeDragItemView`, `NativeDropZoneView`](#drag-and-drop-nativedragitemview-nativedropzoneview)             | native components          | iOS, Android                           | `.`           | ported                                                                                                   | native components                |
| [`NativeVectorView`, `AstryxVectorInfo`](#vector-view-nativevectorview)                                        | native component + object  | iOS, Android                           | `.`           | implemented (wire versions 1 and 2)                                                                      | native component                 |

## Conventions

### Results

<!-- api:results -->

```ts
type AstryxResult<
  T extends object = Record<never, never>,
  R extends string = never,
> = ({readonly ok: true} & T) | AstryxFailure<R>;

interface AstryxFailure<R extends string = never> {
  readonly ok: false;
  readonly reason: R | AstryxCommonReason;
  readonly message?: string;
}

type AstryxCommonReason =
  | 'no-module'
  | 'not-linked'
  | 'unsupported'
  | 'cancelled'
  | 'not-allowed'
  | 'error';
```

<!-- /api -->

Every asynchronous call resolves an `AstryxResult<T, R>` and never rejects: `{ok: true, …}` with the call's data, or
`{ok: false, reason, message?}`. `reason` is the only error field — a kebab-case token from the API's own closed set
plus the six common reasons: `no-module` (the platform layer is not in this binary: react-native-web, Jest, an older
binary), `not-linked` (the platform layer is there but the app did not opt this capability in; see "One package, opt-in
capabilities"), `unsupported` (the binary predates the method or option), `cancelled` (the person backed out: the one failure that is
not an error, never logged or shown as one), `not-allowed` (the project policy refused this capability for the calling
project: blocked by the app or declined by the person; the app's own runtime never sees it) and `error` (anything else;
an unknown native token maps here). A module may add documented optional fields to its failure; `reason` stays the only field an app branches on. `message`
is the platform's own text for logs, never shown as is, and never carries a URL's query, a cookie, a key or a token.
Views report failures the same way: `onError(failure)`. Helpers: `ok(value)`, `fail(reason, message?)`,
`isCancelled(result)`, `isFailure(result)`.

`unavailable`, where a module lists it (web data, the barcode decoder, the date picker, the PDF module), means one thing
everywhere: the module is linked and current, but this device or build cannot do it right now (a device with no
WebView, a decoder that cannot run on this device, a module torn down during a reload). It never stands for a missing module (`no-module`) or an older binary (`unsupported`).

```ts
const r = await AstryxStorage.get('draft');
if (!r.ok) return r.reason === 'cancelled' ? undefined : report(r);
use(r.value);
```

### Capabilities

<!-- api:AstryxCapability -->

```ts
interface AstryxCapability<F extends string = never> {
  /** Linked in this binary, and every method of this object runs here. */
  isAvailable(): boolean;
  /** Only on capabilities with optional features (`supports('background')`), over a closed union of feature names. */
  supports?(feature: F): boolean;
}
```

<!-- /api -->

<!-- api:AstryxPlatform -->

```ts
const AstryxPlatform: {
  /** Whether the native view `name` is registered in this binary (false on the web, in Jest and in an app without it). */
  isRegistered(name: string): boolean;
  /** Whether a capability's native code is in this binary (opted in per app): `linked`, `not-linked` (the package is installed, the app did not opt it in) or `no-module` (no native platform code: the web, Jest). */
  linkState(name: LinkStateName): CapabilityLinkState;
  /** A capability's exports (`camera`, …; src/capabilities.ts). */
  capability<N extends AstryxCapabilityName>(
    name: N,
  ): AstryxCapabilityModules[N] | null;
};
```

<!-- /api -->

Every object answers `isAvailable()` (linked here and usable now; synchronous and cached) and, where a capability has
optional features, `supports(feature)`; a behaviour added later is a named contract feature in
`AstryxPlatformInfo.contractFeatures`, typed `ContractFeature`. Views answer through
`is<View>Available()`, all read from `AstryxPlatform.isRegistered(name)`, the package's one registration probe.
Absence is normal: react-native-web, Jest and an older binary answer `isAvailable() === false`, and the library draws
its fallback.

**Opted-in capabilities.** `AstryxPlatform.linkState(name)` says whether a capability's native code is in this binary:
`linked`, `not-linked` (the platform layer is there, the app did not opt the capability in) or `no-module` (no platform
layer: react-native-web, Jest). `AstryxPlatform.capability(name)` answers the capability's exports whenever its
JavaScript loads (`null` only when it cannot load), so an app that did not opt `camera` in still imports `/camera`: its
`isCameraViewAvailable()` is false and its calls answer `not-linked`. A view whose capability is linked but whose view
class is missing (a broken install) answers `no-native-view`. There is no version check between capabilities: they are
one package at one version. The library's `usePlatformStatus().<name>.linkState` reports the same for a status page.

### Absent native components

**An absent native component is never a silent no-op.** Where a view's native side is not registered (the web, Jest, an app
without the package), a view that wraps content (`MaterialView`, `SwipeRowView`, `DragSnapView`, `ZoomPagerView`,
`GestureOwnerView`, `TouchShieldView`, `KeyboardDockView`) renders its children in a plain `View` with the same layout props, never
dropping them; a leaf view (`SymbolView`, `NativeWebView`, `NativeVideoView`, `PdfView`, `NativeButton`, `NativeTextField`)
renders its `fallback` prop (nothing by default) and calls `onError({ok: false, reason:
'no-native-view'})` once per mount. `is<View>Available()` is the probe to ask first; `no-native-view` is the one reason
every view shares (`AstryxViewReason`, beside the common reasons in `result.ts`).

### Engine behaviour is the contract

An engine runs an app's real JavaScript with a host standing in for the native side. Every module it simulates
matches the bundled spec exactly (`getConstants().version`, 1 for this package's contracts, and the methods the spec
has; it picks the behaviour by the contract's hashes) and answers errors as `{reason, message}` data. What the engine does is what a builder
builds against; each section's **Engine** paragraph states it, and its **iOS / Android** notes say where a device
differs. Where the engine has no implementation the section says so; a public API that
silently differs between the engine and a device is a bug.

Engine-wide facts: data lives in the engine's data folder per runtime namespace (the device's namespace rule, below);
headless runs start from a fresh folder; haptics and the share sheet are trace entries; there is no camera; native
chrome (bars, menus, alerts, sheets, keyboard, date picker) is drawn as look-alikes from measurements. Profiles:
`ios-26` (default), `ios-18`, `android-16` (`--platform`, `--os-version`). Under `--platform android` the engine's
modules answer as the Android device: no `AstryxActionSheet` module, `shared` once the share chooser would
open; `AstryxPlatformInfo.getInfo()` answers `platform: 'android'` with the Android feature rows. A method a module's
version predates is `undefined` in the engine as on a device, so `hasMethod()` and the `unsupported` reason are honest
there. A capability the engine does not simulate answers `not-linked`, as an app that did not opt it in.

### Namespaces

Storage, the files cache, the cookie jar and the platform's client certificate (when the host provides one) work in the
calling runtime's namespace. A
namespace is a registration, decided natively and never from a JavaScript argument or a URL guess:

- **`app`**: the app's own runtime. On iOS every runtime the project host did not register is the app's, including an
  over-the-air bundle and a Debug dev-server bundle. On Android it is the app's `ReactHost` context, or a context a
  brownfield host registers with `AstryxPlatform.registerAppRuntime(reactContext)`.
- **`preview-<hash>`**: a hosted project's runtime, registered by the project host when it starts the runtime (before
  any of its modules exists and before its bundle runs); 16 hex digits of SHA-256 over the bundle URL's scheme, host,
  port and path (the query, which the host rewrites, is left out). Two projects served from the same address and path
  count as one.
- **Unbound** (Android: any other runtime): storage and files answer `no-namespace`, and reads and
  allow-list checks find nothing. A runtime never falls into a throwaway namespace.

A project reads and writes only its own data and exports only files in its own cache (`not-allowed`). The engine follows
the same rule.

### Names

Durations `…Ms`, timestamps `<verb>At`; types
`<Verb>Result`, `<Module>Reason`, `AstryxFailure<R>`; objects `Astryx<Noun>`, components `<Noun>View`, hooks
`use<Noun>`. Booleans: `is*` / `has*` / `allows*` / `prefers*` for **result fields, hook state and module methods**
(`isAvailable()`, `isHardwareBacked`, `hasHardware`); boolean **view props** follow React Native's verb-phrase
convention (`scrollEnabled`, `mirrored`, `panRequiresTwoFingers`, `doubleTapCenters`), and a view stays internally
consistent — the controls shipped with `isLoading` / `isDisabled` / `hasClear` and keep them. Views: **`Native<Noun>View`** for a platform view the library composes (`NativeGlassView`, `NativeScrollEdgeView`,
`NativeIconView`, `NativeVectorView`, `NativeSelectableTextView`, `NativeDragItemView` / `NativeDropZoneView`,
`NativeVideoView`, `NativeWebView`), probed with `isNative<Noun>ViewAvailable()`; **`<Noun>View`** for a view only the
platform offers (`SymbolView`, `MaterialView`, `SwipeRowView`, …), probed with `is<Noun>ViewAvailable()`. Events are
`on<Event>(event)` with one object (`onSnap({index, isChosen})`), their fields named as results are. Probes are
`is<View>Available()`; the hosts and wrappers whose component name ends in a role rather than `View` drop the suffix
(`isGestureOwnerAvailable`, `isTouchShieldAvailable`, `isSystemMenuAvailable`, `isPresentationHostAvailable`), the
views keep it (`isSymbolViewAvailable`, `isSwipeRowViewAvailable`).

Interfaces: every public object `Astryx<Noun>` is declared as its exported interface **`Astryx<Noun>Api`**
(`AstryxStorageApi`, `AstryxAudioApi`), exported beside it from the same entry — the shape an app programs against and
types its own wrapper or stand-in with (an app never needs `typeof AstryxStorage`). An entry's objects, views and probes
together are its **`<Entry>CapabilityModule`** (`CameraCapabilityModule`, `StorageCapabilityModule`,
`CoreCapabilityModule`; the navigation hosts' entry is `NavigationHostsApi`). The test doubles follow the names:
`mock<Noun>()` for an object, `mock<Entry>Capability()` for an entry, `describe<Entry>Contract()` for an entry's contract
suite, all on `/testing` ([Testing](#testing-testing); spec rule 16 checks the three stay in step).

### Spec evolution rules

A JavaScript bundle can be newer than the native binary it runs on (an over-the-air update, the project host's
second runtime, a host app that ships native less often). Every module and component in this package is written for
that case (proposal `docs/architecture/proposals/platform-lessons-from-production-app.md`). This package's
`npm run check:spec-rules` (`scripts/check-spec-rules.mjs`, part of `npm run verify`; the library's `npm run check:source`
runs rules 1–6 too) checks the rules marked _(checked)_ over `src/specs/*.ts`, this package's sources, its public
entry and its declarations.

1. **Registry reads are nullable** _(checked)_: `TurboModuleRegistry.get`, never `getEnforcing`. A missing module is
   `null`, and every caller copes.
2. **One wrapper per module** _(checked)_: a spec's module handle (its default export) is read only by its wrapper —
   `src/native.{ios,android}.ts` or `src/<area>/module.{ios,android}.ts` — and engines call the wrapper's handle with
   the module and the method guarded. An answer that cannot be known is `null`, not `false`.
3. **New behaviour is a new optional method** _(checked)_: never change a shipped method's arguments or result, or a
   shipped prop's type. A method that is not in a module's first release (`FIRST_RELEASE` in
   `packages/react-native/scripts/check-source-rules.mjs`, frozen) is declared `name?(…)`, and JavaScript calls it only
   after checking it exists.
4. **Payloads are objects** _(checked for new methods)_: a new method takes one request object and resolves one
   result object. A newer native may add result keys an older JavaScript ignores; a newer JavaScript may send request
   keys an older native ignores (new request keys are optional, `rootTag?`). Read result keys defensively.
5. **Errors are data** _(checked for new methods)_: a result carries `reason` (a short token from a closed set) and
   `message` (free text) instead of rejecting; the file picker's `{status: 'unavailable', reason, message}` is the
   model.
6. **Every module has a version** _(checked)_: `getConstants(): {version: number}`, the module's behaviour revision,
   with its history in the spec's header. JavaScript reads it with `moduleVersion()` (`src/modules.ts`: `null` for an
   absent or unversioned module, never a throw), and each engine exposes it as `version()` so the library can gate a
   behaviour on it when a probe is not enough. The version is the contract revision, and it stays 1 (see "Contract
   revisions" below).
7. **Platform scope is in the spec** _(checked)_: an iOS- or Android-only method, prop or key says so in its name
   (`…Android`) and carries the `@platform ios` / `@platform android` JSDoc tag on its doc comment (the spec rules check it: a comment
   that says "iOS only" without the tag fails), and the tables below keep the per-platform column.
8. **Every spec has a header** _(checked, R7)_: `Owner`, `Platforms`, `Since` and `Stability` in the file's leading
   comment, and every component spec a `Version history` line (as the proposal asks).
9. **The public entry is deliberate** _(checked, R9)_: `src/index.ts` exports nothing named `*ForTesting`, `reset*`,
   `SIMULATED_*`, `simulated*` or `*_NAME`; those live in `./testing`.
10. **The platform layer imports nothing from the library layer** _(checked, R10)_: no import from the library's `src/`
    anywhere under `src/`, tests included; the library depends on the platform, never the reverse.
11. **New methods answer one status vocabulary** _(checked, R11)_: a Turbo native module method not in
    `SHIPPED_BEFORE_STATUS_RULE` (the frozen list of every module method shipped before the rule) resolves an object
    with `status` (`ok`, `cancelled` or `error`), `reason` and `message`. A domain outcome ("not found") is a field of an
    `ok` result, never a status. Shipped methods keep their shapes.

<!-- Each rule keeps its number, so the list may skip one. -->

13. **The first release's method lists agree with the specs** _(checked, R13)_: `src/specs/first-release.json` agrees
    with each spec both ways: an entry names only methods the spec has, and every spec method outside the entry is
    declared optional (`name?(…)`).
14. **Results are `AstryxResult`** _(checked, R14)_: no type exported from the public entry is a
    `status`-discriminated result; every result is an object with `ok`, `reason` and `message`.
15. **A shipped union is frozen** _(checked, R15)_: an enum prop's values (`WithDefault<'light' | 'dark', 'light'>`, or
    a plain string-literal union) never grow or shrink once shipped: React Native codegen's enum parser aborts on a
    value it does not know, so a new value sent to an older binary crashes it. New behaviour is a new prop
    (`MaterialView`'s `colorScheme` beside the frozen `appearance`). Each package records its unions in
    `src/specs/shipped-unions.json`; `check-spec-rules --record-unions` adds a new union (never changes a recorded one).
16. **Every capability entry has a typed interface, a test double and a contract suite** _(checked, R16)_: each
    declaration's `testing` field (`declarations/<capability>.json`: `interface`, `double` and `contract`, each
    `{entry, name}`; an array for core's two entries `.` and `./storage`) names an entry interface the entry
    exports (`CameraCapabilityModule`), a `mock<Entry>Capability()` on `/testing` that returns it and a
    `describe<Entry>Contract()` on `/testing` (listed in `src/contracts/index.ts` for the runners). Every
    `Astryx<Noun>` object an entry exports is declared as an exported `Astryx<Noun>Api` interface and has a `mock<Noun>()`
    double typed as it, and every `is<View>Available` probe an opt-in entry exports is scriptable by its view's name
    (`mockPlatform({views})`). An internal or reserved capability is exempt; `AstryxPlatform`, the registry, is the one
    object outside the rule.

**Contract revisions.** Every contract in `contracts.json` (views, modules, protocols, runtime) is at revision 1, and
the file says so with `"revisionEpoch": 1`; the generator refuses a spec `REVISION`, a native revision table row or a
module version above 1. There are no revision bumps: a contract change changes its spec (the entry's `specHash` /
`typesHash` move), and a behaviour gained after the baseline is a named contract feature (below). A binary built from this package reports 1 for every
module and component and is recognised as epoch 1 by `AstryxPlatformInfo` answering version 1 with its components in
its constants; an epoch-0 binary (one that reports other revisions) reports the numbers its specs count, and the
library's revision gates (`hasModuleVersion`, `hasComponentRevision`, `src/revisionEpoch.ts`) keep those numbers only
for such binaries, so a project host of epoch 0 runs projects made with this package.

**Named contract features.** A behaviour a contract gains after that revision-1 baseline (`platform/contracts/
baseline.json`, frozen) is a named feature in `platform/contracts/features.json` (`AstryxStackHost.pop-start`,
`AstryxAppearance.persist-false`, `.run-override`, `.launch-link`): a binary lists the ones it has in
`AstryxPlatformInfo`'s `contractFeatures` constant (core's in its own table, a capability's through the registry), and
the library asks `hasContractFeature(contract, feature)`
(`src/revisionEpoch.ts`; an epoch-0 binary answers by the frozen epoch-0 rule). A missing feature never makes
the library do the wrong thing silently: it falls back or refuses (`unsupported`), and says so once in development and
Release. The generator fails when a contract's hashes moved off the baseline without a `features.json` entry at its
current hashes — the feature it adds, or `noBehaviourChange` with the reason — and when a declared feature is missing
from a platform's native table. The table below lists what each module carries at revision 1.

Testing convention: a module mocked as `null` is the absent case, `{}` (or a module without the new method) is an
older binary, and a full object is the current one (`src/modules.test.ts`); `./testing`'s `mockPlatform({storage:
'absent' | 'old' | 'current' | Partial<Spec>})` installs exactly those three shapes (see "Testing" below). The doc app's
native-module count is generated from `src/specs` (its `scripts/generate-native-inventory.mjs`), not kept
by hand.

| Module                        | Revision | What it carries                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Platforms                                                                               |
| ----------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `AstryxAccessibilitySettings` | 1        | `initialSettings`, `getSettings`, `onSettingsChange`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | iOS                                                                                     |
| `AstryxActionSheet`           | 1        | `present?`: the calling surface                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | iOS                                                                                     |
| `AstryxAudioRecorder`         | 1        | `permission`, `start`, `pause`, `resume`, `stop`, `cancel`; the `onLevel` and `onState` events; every method optional, one request object each                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | iOS, Android                                                                            |
| `AstryxAudio`                 | 1        | every method optional, one request object each; `onState` event; `video` request key: a player AstryxVideoView renders; volume, mute and loop: `setVolume`, `setMuted`, `setLooping`, the open request's `volume`/`isMuted`/`isLooping` keys, the state event's three keys; peak levels: `levels`, `cancelLevels`, the `onLevels` chunk event; levels of in-memory bytes: `appendLevelsBytes`, the levels request's `bytes`/`contentType` keys; `cancelLevels` also frees staged bytes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | iOS, Android                                                                            |
| `AstryxClipboard`             | 1        | `setString`, `getString`; `write`; `detectPatterns`: pattern presence without reading                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | iOS, Android                                                                            |
| `AstryxWebViewInfo`           | 1        | embedded sessions and hardening; user agent, external links, first-render errors; sessions, `grantsOrigin`, `invalid-config`; ephemeral deletion, `preventsCapture`; `allowedExternalSchemes: []`; the `channelIsolation` constant: whether the page channel tells frames apart — Android only with document-start scripts and WebMessageListener; `allowsPageStorage`: no web storage for the page, both platforms; the shared-store view count behind `AstryxWebData`'s policy; bundled origin: `bundleName`, `bundlePath`, feature `bundledOrigin` — claimed on iOS by the revision, on Android also by `AstryxWebBundles` at version 2 or later, the binary that serves bundles; page profile: the app's shared-store page views keep their data apart from its network cookie jar; feature `pageProfile` and the `pageProfile` constant; a storage-less shared-store view drops its HTTP cache when it goes; link menu: `linkMenu`, `onLinkMenuAction`, feature `linkMenu` — claimed on iOS; Android reports 10, accepts the prop and ignores it; message origin: `onMessage` events carry the sender's `origin` and `isMainFrame` from the engine, feature `messageOrigin`, both platforms; warm pages: `warm` adopts a loaded page of `AstryxWebBundles.prewarm`'s pool, feature `warmBundle` — iOS; Android reports 11 and ignores the prop; content process end: `onContentProcessEnded` (`reason` `terminated`, `crashed`, `killed-for-memory`; `willReload`; `url`) and `reloadsOnContentProcessEnd` (default true: the page loads again by itself; false: the view stays empty until `ref.reload()` or a remount), feature `contentProcessEnd`, both platforms — Android answers `onRenderProcessGone` (API 26+) so a renderer's end never ends the app, and loads the page in a fresh WebView | iOS, Android                                                                            |
| `AstryxWebSessions`           | 1        | `create`, `remove`; the `create` request's `allowsPageStorage`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | iOS, Android                                                                            |
| `AstryxWebBundles`            | 1        | `register`, `remove`, `respond`, `write`, `end`, `onRequest`: bundled web folders from a private origin and the byte route; docs/architecture/web-bundled-origin.md; Android: `register` and `remove` over the app's assets, the folder served from `https://<name>.astryx-bundle.invalid/`, the byte route answered on the request's I/O thread; iOS: `prewarm`, `releaseWarm` — warm pages of a registered bundle; Android reports 2 and has neither, so `prewarm` keeps nothing there                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | iOS, Android                                                                            |
| `AstryxWebData`               | 1        | `clear`, `setPolicy`: the runtime's shared web data and how long it lives; docs/architecture/web-storage-policy.md; `clear` and the policy reach the runtime's page store and never its network cookie jar; web view revision 9; `clear` in the app's runtime also empties its network HTTP cache and image caches, bounded at 5 s, and answers `isHttpCacheCleared` / `isImageCacheCleared`; docs/architecture/http-cache-policy.md                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | iOS, Android                                                                            |
| `AstryxDatePicker` (module)   | 1        | `rootTag` request key                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Android (iOS: the picker view)                                                          |
| `AstryxFilePicker`            | 1        | `rootTag` request key                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | iOS, Android                                                                            |
| `AstryxFiles`                 | 1        | the cache as a directory; `readBundledAsset`: a file the running bundle ships, streamed, `utf8` or `base64`; a hosted project only what it brought itself                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | iOS, Android                                                                            |
| `AstryxFrameRecorder`         | 1        | test-only, Debug builds: `start`, `stop`; `./testing`'s `recordFrames`; never served to a hosted project                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | iOS                                                                                     |
| `AstryxHaptics`               | 1        | —                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | iOS, Android                                                                            |
| `AstryxBarcode`               | 1        | every method optional: it postdates the first-release lists                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | iOS, Android                                                                            |
| `AstryxBack`                  | 1        | `setRootBackEnabled`, every method optional: the root back gate of the shell activity; a no-op in a hosted project                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Android                                                                                 |
| `AstryxLaunch`                | 1        | `holdUntilFirstContent`, `firstContent`, `initialURL`, every method optional: the shell activity keeps the system's launch window until the first content is laid out — the router's report once its root said it will, else the React root's first content plus 100 ms — at most 2.5 s; the launch URL handed to the router synchronously; a no-op in a hosted project                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Android                                                                                 |
| `AstryxStorage`               | 1        | `clearProjectData`, the app's runtime only; `clearProjectData` also removes the project's client certificate                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | iOS, Android                                                                            |
| `AstryxPlatformInfo`          | 1        | `app`, `packageVersion`, the capability policy's revision for the host handshake; `app.installedAt`: when this binary was installed, ISO 8601 — iOS the bundle container's creation date, Android `lastUpdateTime`; '' to a hosted project; a revision-3 binary reports no installedAt; `launch`: when the kernel started this process, epoch ms, and whether iOS prewarmed it; none of it to a hosted project                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | iOS, Android                                                                            |
| `AstryxIcons`                 | 1        | `prefetch`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | iOS, Android                                                                            |
| `AstryxVectorInfo`            | 1        | the highest scene wire version the binary reads: groups                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | iOS, Android                                                                            |
| `AstryxAppearance`            | 1        | `getRunOverride()` (synchronous: this run's own override) and the opt-in launch link's run-only appearance; `setOverride`'s `persist: false`: applied for this run only, nothing saved; `initialOverride`, `setOverride`: the app's light / dark choice, kept natively and applied by the shell before the first frame; `not-allowed` to a hosted project; every method optional                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | iOS, Android                                                                            |
| `AstryxImageMarkup`           | 1        | `isSupported`, `markup`: the presented markup flow — PencilKit over a PNG or JPEG, Save writes a new file in the source's format at its pixel size into the runtime's AstryxFiles cache; a hosted project only on files it may read                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | iOS (Android: no module; `supports('markup')` false, `markupImage` answers `no-module`) |

### `AstryxImageMarkup`

Draw on a PNG or JPEG and get the marked-up picture back as a new file — a presented flow, like the file picker: one
call presents it full screen over the calling surface and settles once.

```ts
if (AstryxImageMarkup.supports('markup')) {
  const result = await markupImage({uri: file.uri, rootTag}); // a file:// URL of a PNG or JPEG
  if (result.ok)
    await saveNextVersion(
      result.uri,
      result.contentType,
      result.width,
      result.height,
    );
  // isCancelled(result): closed without saving — not an error
}
```

<!-- api:AstryxImageMarkup -->

```ts
interface AstryxImageMarkupApi extends AstryxCapability<ImageMarkupFeature> {
  /** Whether this binary presents the markup flow: iOS with the module; false on Android, web, Jest and older binaries. */
  supports(feature: ImageMarkupFeature): boolean;
  /** Presents the markup flow and settles once: the new picture, `cancelled`, or why not. */
  markupImage(request: ImageMarkupRequest): Promise<ImageMarkupResult>;
}

interface ImageMarkupRequest {
  /** The image: a `file://` URL of a PNG or JPEG (a picked file, a download in the cache). */
  readonly uri: string;
  /** The calling surface's root tag (useSurfaceRootTag): the flow presents over that surface. */
  readonly rootTag?: number;
}

interface MarkedUpImage {
  /** The new file's `file://` URL, in the runtime's AstryxFiles cache: the caller's to keep (copy or move it where it belongs) or to delete; it goes with the cache (`AstryxFiles.clearCache`, a hosted project's data clear). */
  readonly uri: string;
  /** Pixels (the source image's own, orientation applied). */
  readonly width: number;
  readonly height: number;
  /** `image/png` or `image/jpeg`: the source's format. */
  readonly contentType: 'image/png' | 'image/jpeg';
}

type ImageMarkupReason =
  'invalid-option' | 'unreadable' | 'unsupported-format' | 'no-window' | 'busy';
```

<!-- /api -->

- **The flow (iOS).** A navigation bar titled "Mark up" with × and Save over the image, fitted inside the safe area with
  its aspect kept and centred; a PencilKit canvas covers exactly the image's frame (finger and Apple Pencil both draw; no
  zoom). The system tool picker shows with it — pen, marker, eraser, ruler, colours, undo and redo — and the default tool
  is a red pen, 6 points wide. Save is off until something is drawn and shows a spinner while it works. The flow is full
  screen with no swipe to dismiss.
- **Save** flattens the strokes onto the image at the image's own pixel size (orientation applied) and writes a new file
  in the source's format — a PNG stays a PNG (alpha kept), a JPEG stays a JPEG (quality 0.9) — into the calling
  runtime's AstryxFiles cache as `markup-<id>.png|jpg` (cleared with the cache; a clear while the flow is up drops the
  file). It resolves `{uri, width, height, contentType}`; the source file is never changed, and the new file is the caller's
  to keep or delete. It carries no metadata (no EXIF, GPS or orientation tag: the orientation is drawn into the pixels);
  a JPEG is re-encoded, so repeated markups of one JPEG lose a little each time. A file that cannot be
  written keeps the flow open with a one-line notice. No size limits of ours: the image is drawn at whatever size it has.
- **×** with strokes on the canvas asks first with the system's confirmation ("Discard your markup?": Discard /
  Keep marking up); with none it closes at once. Either way the result is `cancelled`.
- **Reasons** besides the common ones: `invalid-option` (not a `file://` URL), `unreadable`, `unsupported-format` (not a
  PNG or JPEG), `no-window`, `busy` (one flow at a time). A hosted project marks up only files it may read (its own
  cache, temporary files and picker results) and gets `not-allowed` otherwise (also under the app's `block` for `files`).
- **Android, older binaries.** No module: `supports('markup')` is false and `markupImage` answers `no-module` at once
  (no canvas fallback). Design the entry point on `supports`.
- **Testing.** `mockPlatform({imageMarkup: 'current'})` (or `mockImageMarkup()`) saves at once without UI;
  `scriptImageMarkup(next)` sets the next answer (a size, `{status: 'cancelled'}`, `{status: 'error', reason}`) and
  `imageMarkupRequests()` lists the URLs asked.

### Appearance across the bridge

<!-- api:PlatformAppearanceProvider -->

```ts
interface PlatformAppearance {
  /** `light` or `dark`; `system` lets the container follow the OS; omitted, the container is told nothing and keeps its legacy per-prop colours. */
  readonly colorScheme?: ColorScheme | '';
  /** The theme's name, for native sides that carry per-theme values ('' for none). */
  readonly themeName: string;
  readonly accent?: ColorValue;
  /** The element corner radius in points (0: the container's own default). */
  readonly radius: number;
}

interface PlatformAppearanceProviderProps {
  readonly value: PlatformAppearance;
  readonly children?: React.ReactNode;
}
```

<!-- /api -->

Native containers — the presentation host, the native Button and TextInput, the iOS date picker — take one
`appearance` prop: `{colorScheme, themeName, accent, radius}`, the Astryx mode, the theme's name, the
accent (the one token colour that crosses, processed for the bridge) and the theme's element radius, built by
`useNativeAppearance()` (`./host`, `src/appearance.ts`). Each platform resolves its own chrome from them; the mode sets
`overrideUserInterfaceStyle` (iOS) or the light and dark surfaces (Android). When `appearance` carries a mode, native
prefers it; the legacy props (`tint`, `dark`, `cornerRadius`, `colorScheme`, `pickerTint`) are still sent for an older
binary and serve an older JavaScript. The iOS filled field (a theme with `native.textField: 'filled'`) draws at the
theme's radius with the theme's `neutral`, which still crosses as the `fill` colour; a theme with
`native.textFieldFill: 'system'` (iOS Default) sends no fill, and the field draws UIKit's own `tertiarySystemFillColor`
(dynamic across mode and Increase Contrast). Android keeps Material's outlined field for every theme, so it takes no
fill. Status colours (`statusTint`) and the Button's `tintForeground`/`destructiveTint` still cross as colours; they are
state colours rather than appearance, and moving them to names is a later step. Which of these values each native component
reads — and which theme tokens cannot reach it at all — is the table below.

### Theme tokens that reach the native components

A system control draws its own chrome: the theme reaches it through a few named values, never through the component
overrides, fonts, spacing or motion the library's drawn controls take. Each native component's reach is one row per platform
of `src/theme/tokenReach.data.json`, the one source of truth: this table is generated from it (`npm run
platform:generate:readme-api`), each control's JavaScript seam forwards exactly the tokens it lists (`tokenReaches(control,
token)` from `.`: the Button's `destructiveTint` crosses on Android only, the TextField's filled box on iOS only), and
the library's theme adapters warn once per control and token, in development, when an app's override cannot reach the
system control (below). `mode` is the Astryx colour mode the appearance carries (light / dark), not a token; a token
path is spelt as `useAstryx().tokens` spells it (`color.accent`, `radius.element`, `space.s2`); `font.*` is a group;
`components.<Target>` are the theme's component override rules, which never reach a system control. An entry marked
**declared, not read by the native side yet** is in the spec and sent by the library but not applied by this binary's
native side — a gap, not a reach. Reading the map: `TOKEN_REACH`, `tokenReach(control, platform?)`,
`reachableTokens(control, platform?)`, `tokenReaches(control, token, platform?)`, `unreachableTokens(control,
platform?)`, `tokenUnreachable(control, token, platform?)`.

<!-- table:tokenReach -->

| View                                        | Entry · native · drawn for                                                                                                         | Platform | Reaches (token → what it drives, via)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Cannot reach (why)                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NativeButton`                              | /controls · AstryxNativeButton · Button                                                                                            | iOS      | `mode` → overrideUserInterfaceStyle (UIKit's light or dark chrome) (appearance.colorScheme); `color.accent` → UIButton tintColor: the filled background, the tinted and plain foreground (appearance.accent (tint)); `color.onAccent` → baseForegroundColor of a primary button's label (tintForeground); `radius.element` → a fixed corner style at that radius on standard buttons (glass keeps UIKit's capsule; 0 keeps UIKit's dynamic corners) (appearance.radius (cornerStyle `theme`; a theme with `native.buttonShape: 'system'` — iOS Default — sends 0))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `color.error`: the destructive variant is UIKit's systemRed with UIButtonRoleDestructive; `font.*`: UIButton.Configuration's small / medium / large text styles under Dynamic Type; `space.*, size.*`: UIButton.Configuration's content insets and heights per buttonSize; `shadow.*, motion.*, focus.*`: UIKit's highlight, glass and focus chrome; `components.Button`: theme component overrides are not carried to a system control                               |
|                                             |                                                                                                                                    | Android  | `mode` → the light or dark surface and on-surface colours the tonal containers and disabled states blend over (appearance.colorScheme); `color.accent` → the filled container; the tonal container's blend and label; the text button's label (appearance.accent (tint)); `color.onAccent` → the filled (primary) button's label (tintForeground); `color.error` → the destructive variant's container (Material has no destructive role) (destructiveTint); `radius.element` → MaterialButton cornerRadius on standard buttons, capped at half the height (0 keeps Material's shape; elevated keeps it too) (appearance.radius (cornerStyle `theme`; a theme with `native.buttonShape: 'system'` sends 0))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `font.*`: Material's label sizes 12 / 14 / 16 sp per size; `space.*, size.*`: Material's 32 / 40 / 48 dp heights and paddings; `shadow.*, motion.*, focus.*`: Material's elevation, ripple and focus chrome; `components.Button`: theme component overrides are not carried to a system control                                                                                                                                                                       |
| `NativeTextField`                           | /controls · AstryxNativeTextField · TextInput                                                                                      | iOS      | `mode` → overrideUserInterfaceStyle (appearance.colorScheme); `color.accent` → the caret and selection; the filled box's border while editing (appearance.accent (tint)); `color.error, color.warning, color.success` → the 1 pt status border; the error caret (statusTint); `color.neutral` → the filled box's background (UIKit's tertiarySystemFill when none is sent) (fill (a theme's `native.textField: 'filled'`; none sent under `textFieldFill: 'system'`)); `radius.element` → the filled box's continuous corner radius (appearance.radius (cornerRadius for an older binary)); `space.s2` → the filled box's text, icon and clear-button insets (insetX)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `font.*`: UIKit's subheadline / body / title3 text styles per size, under Dynamic Type; `size.*`: the line height plus 7 pt above and below; `shadow.*, motion.*, focus.*`: UIKit's own chrome; `components.TextInput`: theme component overrides are not carried to a system control                                                                                                                                                                                 |
|                                             |                                                                                                                                    | Android  | `mode` → the light or dark surface and on-surface colours of the outline, hint and icons (appearance.colorScheme); `color.accent` → the focused outline, the cursor and the loading indicator (appearance.accent (tint)); `color.error, color.warning, color.success` → the outline in every state while a status is set (statusTint)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `color.neutral, radius.element, space.s2`: Material's outlined field draws its own box: the filled style is iOS-only and its props are not sent here; `font.*`: Material's 14 / 16 / 18 sp text per size; `size.*`: Material's 40 / 48 / 56 dp boxes; `shadow.*, motion.*, focus.*`: Material's own chrome; `components.TextInput`: theme component overrides are not carried to a system control                                                                     |
| `DatePickerView`                            | /controls · AstryxDatePicker · DateInput, TimeInput, DateTimeInput, DateRangeInput                                                 | iOS      | `mode` → overrideUserInterfaceStyle of the picker and its popover (appearance.colorScheme (colorScheme for an older binary)); `color.accent` → UIDatePicker tintColor: the selected day, the pills' text, the wheels' highlight (appearance.accent (pickerTint for an older binary))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `radius.*`: the compact pill and the popover are UIKit's own shapes; `font.*`: UIKit's body text style under Dynamic Type (the pill, the calendar, the wheels); `space.*, size.*`: UIDatePicker's own metrics (the view reports its fitting size); `shadow.*, motion.*, focus.*`: UIKit's own chrome; `components.DateInput, components.TimeInput`: theme component overrides are not carried to a system control                                                     |
|                                             |                                                                                                                                    | Android  | — (not built: the date family opens the Material dialogs (`AstryxDatePicker`) on Android)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `AstryxDatePicker`                          | /controls · AstryxDatePicker (module: Material date, range and time dialogs) · DateInput, TimeInput, DateTimeInput, DateRangeInput | iOS      | — (not built: iOS draws the picker view)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
|                                             |                                                                                                                                    | Android  | — (nothing of the theme)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `mode`: day / night follows the app configuration (resource qualifiers), not the Astryx mode; `color.*`: the dialogs' colour roles are the package's resources (the default theme's accent, light and night); a theme switched at run time does not reach them; `radius.*, font.*, space.*, size.*, shadow.*, motion.*, focus.*`: Material's dialog theme; `components.DateInput, components.TimeInput`: theme component overrides are not carried to a system dialog |
| `SwipeRowView, DragSnapView, ZoomPagerView` | /controls · AstryxSwipeRow, AstryxDragSnap, AstryxZoomPager · Item swipe actions, BottomSheet (drawn), Toast, the gallery pager    | iOS      | — (nothing of the theme)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `*`: gesture hosts draw nothing of their own: the children are React-drawn with the theme, and `metrics` are the library's gesture numbers, not tokens                                                                                                                                                                                                                                                                                                                |
|                                             |                                                                                                                                    | Android  | — (nothing of the theme)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `*`: as iOS                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `SymbolView`                                | . · AstryxSymbolView · Icon (iconSource `platform`)                                                                                | iOS      | `color.icon*` → the glyph's tint (color); `size.element* (the icon side the caller passes)` → the symbol configuration's point size (size)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `font.*`: SF Symbols draw in the system symbol font at `weight` (a symbol weight, stepped up under Bold Text); `radius.*, space.*, shadow.*, motion.*, focus.*`: a glyph has none; `effect` is the symbol's own animation                                                                                                                                                                                                                                             |
|                                             |                                                                                                                                    | Android  | — (not built: the library draws its vector glyphs (`NativeVectorView`))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `NativeIconView`                            | . · AstryxIconView · Icon (app-registered image icons)                                                                             | iOS      | `color.icon*` → the template image's tint (tint)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `*`: a mask has one colour; its size is the view's layout                                                                                                                                                                                                                                                                                                                                                                                                             |
|                                             |                                                                                                                                    | Android  | `color.icon*` → the image view's SRC_IN tint (tint)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | `*`: as iOS                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `MaterialView`                              | . · AstryxMaterialView · MaterialBackdrop, MaterialSurface                                                                         | iOS      | `mode` → the effect view's user-interface style (`system` follows the trait collection) (colorScheme); `color.* (a tint)` → UIGlassEffect tintColor (iOS 26+) (tint); `radius.*` → the clipped continuous corners (at most a capsule) (cornerRadius)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `font.*, space.*, size.*, shadow.*, motion.*, focus.*`: a material has none; `variant` and `intensity` pick the system material                                                                                                                                                                                                                                                                                                                                       |
|                                             |                                                                                                                                    | Android  | — (not built: the library draws its translucent token fill)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `GlassContainerView`                        | . · AstryxGlassContainerView · MaterialGroup                                                                                       | iOS      | `space.*` → UIGlassContainerEffect spacing (how close two glass shapes come before they blend) (spacing)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `*`: the container draws nothing itself                                                                                                                                                                                                                                                                                                                                                                                                                               |
|                                             |                                                                                                                                    | Android  | — (a plain view: the children render in a plain View)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `NativeGlassView`                           | . · AstryxGlassView · FloatingHeader, TabBar, Header (floating), bar buttons                                                       | iOS      | `mode` → overrideUserInterfaceStyle of the glass (default: the appearance provider's scheme, else the trait collection) (colorScheme); `color.* (a tint)` → UIGlassEffect tintColor (tint); `radius.*` → the glass's corner configuration; `morphFrom`/`morphTo` carry a radius per end of a morph (cornerRadius (or `capsule`))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `font.*, space.*, size.*, shadow.*, motion.*, focus.*`: the glass has none of its own; `animatesLayout` springs with UIKit's timing (Reduce Motion: no spring)                                                                                                                                                                                                                                                                                                        |
|                                             |                                                                                                                                    | Android  | — (a plain view: a plain view around the children (the library's tonal fill); every glass prop is ignored)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `NativeScrollEdgeView`                      | . · AstryxScrollEdgeView · drawn bars over a scroll view                                                                           | iOS      | — (nothing of the theme)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `*`: the edge effect is UIKit's own; `effect` picks its style                                                                                                                                                                                                                                                                                                                                                                                                         |
|                                             |                                                                                                                                    | Android  | — (a plain view: Android has no scroll-edge effect)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `NativeSelectableTextView`                  | . · AstryxSelectableText · Markdown (isSelectable)                                                                                 | iOS      | `mode` → the interface style of the edit menu and the selection handles (colorScheme); `color.accent` → the text view's tint (selection and handles) (selectionColor); `color.text*` → each run's foreground colour (blocks[].runs[].color); `font.*` → each run's UIFont, scaled by the block's dynamicTypeRamp (blocks[].runs[] font family, size and weight (through RCTFont)); `space.* (block spacing, indent)` → paragraph spacing and head indent (blocks[] spacing and indent)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `radius.*, size.*, shadow.*, motion.*, focus.*`: a text view has none; the edit menu is the system's                                                                                                                                                                                                                                                                                                                                                                  |
|                                             |                                                                                                                                    | Android  | `color.accent` → the highlight colour (selectionColor); `color.text*` → each run's span colour (blocks[].runs[].color); `font.*` → each run's typeface and size in sp (blocks[].runs[] font family, size and weight (through ReactFontManager)); `space.* (block spacing, indent)` → paragraph spacing and leading margin (blocks[] spacing and indent)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `mode`: the action mode follows the activity's theme (`colorScheme` has no effect); `radius.*, size.*, shadow.*, motion.*, focus.*`: a text view has none; the action mode is the system's                                                                                                                                                                                                                                                                            |
| `NativeVectorView`                          | . · AstryxVectorView · Vector, LineChart, AreaChart, BarChart, Sparkline, DonutChart                                               | iOS      | `color.* (fills, strokes, gradient stops)` → CoreGraphics fills, strokes and gradients (scene shapes' fill and stroke); `size.borderWidth (stroke widths)` → the stroke width, scaled by the viewBox mapping unless nonScalingStroke (scene shapes' strokeWidth)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `font.*, radius.*, space.*, shadow.*, motion.*, focus.*`: the scene has no text, shadows or animation (not built)                                                                                                                                                                                                                                                                                                                                                     |
|                                             |                                                                                                                                    | Android  | `color.* (fills, strokes, gradient stops)` → Canvas paints and shaders (scene shapes' fill and stroke); `size.borderWidth (stroke widths)` → the stroke width, as iOS (scene shapes' strokeWidth)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `font.*, radius.*, space.*, shadow.*, motion.*, focus.*`: as iOS                                                                                                                                                                                                                                                                                                                                                                                                      |
| `NativeDragItemView, NativeDropZoneView`    | . · AstryxDragItem, AstryxDropZone · Draggable, DropZone, ReorderableList                                                          | iOS      | `radius.*` → the lift preview's clipping radius (previewCornerRadius)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `*`: the lift animation, haptics and the copy badge are the system's; the item itself is React-drawn                                                                                                                                                                                                                                                                                                                                                                  |
|                                             |                                                                                                                                    | Android  | `radius.*` → the drag shadow's clipping radius (previewCornerRadius)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `*`: as iOS                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `PresentationHostView`                      | . · AstryxPresentationHost · BottomSheet (native), Dialog, Popover, modal routes                                                   | iOS      | `mode` → the presented controller's overrideUserInterfaceStyle (the system material follows it) (appearance.colorScheme (colorScheme for an older binary)); `radius.* (a route's `sheetCornerRadius`)` → UISheetPresentationController preferredCornerRadius (omitted: the system radius) (sheet.cornerRadius)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `color.*`: the sheet's container material, grabber and dimming are the system's (the presented content is React-drawn with the theme); `font.*, space.*, size.*, shadow.*, motion.*, focus.*`: UIKit's sheet spring, detents and chrome                                                                                                                                                                                                                               |
|                                             |                                                                                                                                    | Android  | — (not built: the library's drawn sheet)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `SystemMenuView`                            | . · AstryxSystemMenu · DropdownMenu (native), ContextMenu                                                                          | iOS      | — (nothing of the theme)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `color.*, font.*, radius.*, space.*, size.*, shadow.*, motion.*, focus.*`: UIMenu is system chrome: labelColor words in the system font, the system material and timing; the icons are the theme's masks or SF Symbols as images (the icon source, not a token)                                                                                                                                                                                                       |
|                                             |                                                                                                                                    | Android  | — (not built: the library draws its menus)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `nativeActionSheet`                         | . · AstryxActionSheet (module) · ActionSheet (native)                                                                              | iOS      | — (nothing of the theme)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `*`: UIAlertController's own chrome                                                                                                                                                                                                                                                                                                                                                                                                                                   |
|                                             |                                                                                                                                    | Android  | — (not built: the library draws its action sheet)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `Stack host bars`                           | navigation (internal) · AstryxStackHost, AstryxStackScreen · the Astryx router's stack (system render)                             | iOS      | `color.accent` → the bar items' tintColor and the shared UINavigationBar tintColor while the screen is on top, restored after (ios/navigation/AstryxStackScreenChrome.mm) (headerTintColor (the library's stack options)); `color.textPrimary` → the title and large-title text colour in the item's standard, compact, scroll-edge and compact-scroll-edge appearances (AstryxStackScreenChrome.mm) (headerTitleStyle.color, headerLargeTitleStyle.color); `font.label, font.heading* (the large title's type)` → the title attributes' UIFont through RCTFont, the large title scaled by UIFontMetrics (AstryxStackScreenChrome.mm) (headerTitleStyle, headerLargeTitleStyle (fontFamily, fontSize, fontWeight)); `color.backgroundBody (status bar)` → the controller's preferred status bar style (statusBarStyle (derived from the page fill and the mode)); `mode (a screen's own)` → while that screen is on top: its controller's overrideUserInterfaceStyle (content, status bar), the navigation controller's and its bar's (screens without one pinned to the host's style), and a tabs host's tab bar controller's, switched inside the push/pop's own animation, an interactive back's bars only once it commits, its status bar as UIKit hands it over (ios/navigation/AstryxScreenAppearance.mm) (appearance)                                                                                                                                                                                                                                                                                                                                                       | `color.backgroundBody (content)`: `contentStyle` is the library's own screen view, not the bar; `radius.*, space.*, size.*, shadow.*, motion.*, focus.*`: UINavigationBar's own metrics, material and push timing                                                                                                                                                                                                                                                     |
|                                             |                                                                                                                                    | Android  | `mode` → the Material context the app bar is built in: its light or dark on-surface colours and menus (AstryxScreenContainer); a screen's own appearance: that screen's app bar context and background, and while it is on top the status and navigation bar glyphs (StatusBarOwner) and a tabs host's bar, taken on the transition's first drawn frame, a predictive back only when it commits (ScreenAppearance) (colorScheme (the chrome appearance the page fill and the mode imply); appearance (a screen's own)); `color.accent` → the navigation icon, the overflow and menu icons and the text buttons (AstryxScreenAppBar applyTint) (headerTintColor (the library's stack options)); `color.textPrimary` → the small bar's title and the medium bar's expanded and collapsed titles (AstryxScreenAppBar) (headerTitleStyle.color, headerLargeTitleStyle.color); `font.label, font.heading* (the large title's type)` → the titles' typeface and size in sp (AstryxScreenAppBar) (headerTitleStyle, headerLargeTitleStyle (fontFamily, fontSize, fontWeight)); `color.backgroundBody` → the app bar at rest, the status-bar band included; the status bar's light or dark glyphs (StatusBarOwner) (headerStyle.backgroundColor; statusBarStyle (derived from the page fill and the mode)); `color.backgroundSurface` → the bar once content scrolls under it: the small bar lifted, the medium bar collapsed (headerStyle.scrolledBackgroundColor (StackScreen revision 18)); `color.border` → a one-pixel hairline at the bar's bottom edge while content is under it (headerStyle.scrolledBorderColor (revision 18; sent only when the surface equals the page colour)) | `radius.*, space.*, size.*, shadow.*, motion.*, focus.*`: Material 3's top app bar metrics, lift elevation and push transitions                                                                                                                                                                                                                                                                                                                                       |
| `Tabs host bar`                             | navigation (internal) · AstryxTabsHost · the Astryx router's tabs (system render)                                                  | iOS      | `color.accent` → UITabBar tintColor (tabBarActiveTintColor (the library's tab options)); `color.textSecondary` → UITabBar unselectedItemTintColor below iOS 26; iOS 26's glass bar draws unselected items in the label colour whatever it says (a stock UITabBar does the same) (tabBarInactiveTintColor)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `font.*, radius.*, space.*, size.*, shadow.*, motion.*, focus.*`: UITabBar's own metrics, material, labels and minimize behaviour                                                                                                                                                                                                                                                                                                                                     |
|                                             |                                                                                                                                    | Android  | `mode` → the Material context the bar, the rail and the More list are built in: light or dark surfaces (colorScheme (the chrome appearance the page fill and the mode imply)); `color.accent` → the selected destination's icon and label (tabBarActiveTintColor (the library's tab options)); `color.textSecondary` → the other destinations' icons and labels (tabBarInactiveTintColor); `color.backgroundSurface` → the bar's or rail's surface, a tint over Material's own background (tabBarBackgroundColor (TabsHost revision 5)); `color.overlayPressed` → the selected destination's indicator pill (tabBarActiveIndicatorColor (TabsHost revision 5)); `color.error, color.onError` → a badge's fill and words (tabBarBadgeColor, tabBarBadgeTextColor (when the tab sets none))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | `font.*, radius.*, space.*, size.*, shadow.*, motion.*, focus.*`: Material 3's navigation bar and rail metrics, label type, ripple and motion                                                                                                                                                                                                                                                                                                                         |

- No native host — `Switch`, `Slider`, `SegmentedControl`, `Stepper`: In the library's presentation seam but with no platform view: the library draws them (Switch is React Native's own system switch, tinted from tokens by the library), so every token reaches as the library draws it and `native` falls back to the default with one development warning.
- Content views — `CameraView`, `PdfView`, `NativeVideoView`, `NativeWebView`: Content views carry no theme chrome of their own (a camera feed, pages, a player, a page, a project): not in this table.

<!-- /table -->

**The development warning.** When a component draws the OS control for `presentation: 'native'` (or a provider's
`nativePresentation`), its theme adapter checks what the app laid over the theme at the provider — `AstryxProvider
tokens={{light: {font: {family: {body: […]}}}}}` and `components={{Button: [{when: {}, text: {fontFamily: […]}}]}}` —
against the control's row, and says once per control and token, in development only, what the control cannot take.
Only an override the row lists as unreachable warns (`tokenUnreachable(control, token)`: what the control's drawn twin
would have drawn — its fonts, spacing, shadows, component overrides, a colour role it has no surface for); an override
the control has nothing to do with (a page background, another control's ink) says nothing, so the real case is not
buried:

```
Astryx: DateInput (DatePickerView, native on iOS): the theme override "font.family.body" cannot reach the system
control, which keeps its own value; what reaches it there: mode, color.accent. Use presentation 'default' for this
control to draw the override, or leave the override out.
```

A theme's own `components` rules (iOS Default's continuous corners and filled field boxes) are its drawn-path styling
and warn nothing; the drawn (default) control checks nothing; a release build says nothing. The warning goes through the
platform's one warning seam (`warnOnce` on `./host`), which `/testing` reads: `tokenReachWarnings()` lists each
warning's control, token, platform and reachable set, `recordedWarnings()` every warning the platform said,
`resetWarnings()` / `resetTokenReachWarnings()` let them say themselves again (`restore()` does too).

### Presenting from the calling surface

A module that presents (the action sheet, the file picker, Android's date and time dialogs) presents from the surface
that called it, not from whatever is top-most: the library sends the surface's root tag (React Native's
`RootTagContext`, read by `useSurfaceRootTag()`), and the module resolves it to that surface's root view — on iOS
through the bridgeless view registry, then the root view's page and the top of what it presents
(`ios/presentation/AstryxSurfacePresenter`); on Android through Fabric's `resolveView`, then the view's activity
(`SurfaceActivity.kt`). This is what lets the project host's second runtime, or a second window or activity, present
over itself. Views that present (the presentation host, the system menu, the iOS date picker) use their own window:
the presentation host presents from the page holding it in its own window and reads that window's safe area; the
system menu and the date picker present from their own view through UIKit. Without a root tag (an older JavaScript,
Jest) or with one the registry does not know, modules fall back to the top-most controller or the current activity,
as in version 1; an older binary ignores the `rootTag` key and has no `present`, so the action sheet keeps calling
`show`. On iOS, which way a root tag resolved is logged at debug level (subsystem `org.astryx.platform`,
category `presentation`): the surface and the presenting controller's class, or why it fell back.

### What the native code logs

Debug and error logs (iOS `os_log`, subsystem `org.astryx.platform`; Android logcat) never carry a URL's
path, query, fragment or user info, a token, a cookie, a header or a certificate: a media or bundle URL can be signed,
and a message can quote one. A URL is logged as its scheme and host only (`https://media.example.com`), through
`AstryxLogURL` / `AstryxLogText` (`ios/AstryxLogRedaction.h`) and `LogRedaction.url` / `.text` (Android); messages that
may quote a URL (a project's JS error, a bundle or player error) go through the text form. `scripts/check-repository.py`
flags a native log call that names a URL or a secret outside those helpers.

### Frame rate of platform-driven motion (iOS)

Every `CADisplayLink` the platform drives (the spring driver behind the settles, a drag's auto-scroll) takes its
frame-rate range from one policy, `AstryxDisplayLinkApplyPolicy(link, phase)` (`ios/AstryxDisplayLinkPolicy.h`), called right after the link
is made: the `interacting` phase (a finger drives the motion) and the `animating` phase (a settle or spring runs on its
own) prefer 120 Hz within 80–120 on a ProMotion display; the `idle` phase (a link kept alive while nothing moves) is 60. Low Power Mode caps every phase at 60: the policy observes `NSProcessInfo`'s power state and re-applies itself to
every live link, so an owner sets its phase once. Below iOS 15 the call does nothing. A display link with no range is
held to 60 Hz on iPhone, so platform motion would run at half the rate of the system transitions beside it; the app
opts in with `CADisableMinimumFrameDurationOnPhone` in its Info.plist (the generated shells carry it). A source guard
(`platform/src/__tests__/displayLinkPolicy.test.ts`) fails any display link under `ios/` that is made without the
policy or sets `preferredFrameRateRange` itself.

## Hosts

The hosts are the library's native seams: `AstryxAppRoot` (or `NativeHostsProvider`) installs them; apps rarely touch
them directly. Each has a JavaScript fallback in the library.

### Gesture owner (`GestureOwnerView`)

Entry: `.` · iOS, Android · engine: implemented (`gesture.rs` plays the arbitration with enclosing scroll views).
Absent: renders its children in a plain `View` ([Absent native components](#absent-native-components)).

<!-- api:GestureOwnerView -->

```ts
interface GestureOwns {
  readonly left?: boolean;
  readonly right?: boolean;
  readonly up?: boolean;
  readonly down?: boolean;
}

type OwnerViewProps = ViewProps & {
  owns: GestureOwns;
  /** The frame wraps a horizontal scroller; `owns` are the directions it can still scroll (the file comment). */
  releasesScroll?: boolean;
  /** How many owner frames enclose this one (0: the outermost); set by the library. */
  depth?: number;
  /** The screen-edge back swipe yields to this frame too (platform/dragOwner); a bridge may ignore it. */
  ownsEdge?: boolean;
  /** When the back gesture may begin on a drag starting in the frame (`BackGesture`). */
  backGesture?: BackGesture;
  ref?: React.Ref<React.ComponentRef<typeof View>>;
  children?: React.ReactNode;
};
```

<!-- /api -->

**Engine.** Laid out and drawn as a View; the host plays its arbitration with enclosing scroll views, so owned drags
keep their touches as on iOS. Not modelled: UIKit's back-swipe recognizers themselves (the engine's stack pops through
its own gesture), Android's system-gesture exclusion.

This module is a small native marker. It lets the drags of the library's components (every component that declares a drag through the library's `useDragOwner`: the Resizable handle, Slider, Item swipe rows, Carousel, Pager, ChipGroup, Calendar's month swipe, Toast, InlineSheet) keep their touches against iOS 26+'s content-wide back swipe in a native stack (React Navigation 8 native stack / react-native-screens), and against what encloses them on both platforms: scroll views, sheets and the native interaction primitives (a vertical Slider in a sheet's list, a horizontal one in a swipe row; see "Inner owners" below).

#### Why it exists

On a pushed native-stack screen, UIKit's `interactiveContentPopGestureRecognizer` takes a left-to-right drag away from a JS-responder pan that already holds the grant: an Item's leading swipe, closing an open row, a Slider moved toward its end. Turning `gestureEnabled` off from JS when the touch starts arrives too late. That decision has to happen natively, before the pop recognizer begins.

#### API

`AstryxAppRoot` (or the library's `NativeHostsProvider`) hands the library this frame; apps do not mount it.

- Without the platform's frame (Jest, the web, an older binary) the library's frames are plain `View`s.
- **`GestureOwnerView`** (`owns: {left?, right?, up?, down?}`, `releasesScroll?`, `ownsEdge?`, `style`, `children`, plus any `View` prop) is the frame itself. It renders the native `AstryxGestureOwnerView` on iOS and Android when the platform layer is linked. Everywhere else it renders a plain `View`: web, Jest, or an app without the package.
- **`isGestureOwnerAvailable()`** reports whether the native component is registered.
- **`GestureRootView`** (`isGestureRootAvailable()`): the app root also wraps the app in it. On iOS with the pod it renders the native `AstryxGestureRootView` (below); elsewhere it renders the children as they are.

Each library component declares its drag once (`useDragOwner`), with `owns` from its live state; the same answer feeds the library's JavaScript gesture-ownership protocol. Directions are physical. Back gestures follow UIKit's rule: iOS 26's content-wide back swipe always waits for an owner of the drag's direction; the screen-edge back swipe waits only for an `ownsEdge` owner (a control that can be dragged right at the screen edge), otherwise it wins, as over Mail's rows. Every adopting component takes `isBackSwipeAllowed` (default false) to give its horizontal directions back to the back gestures.

| Component                                              | `owns`                                                                                                                            | `ownsEdge` |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| ResizeHandle                                           | both directions along its axis; nothing while disabled                                                                            | yes        |
| Slider                                                 | both directions along its axis; nothing while disabled                                                                            | yes        |
| Item with swipe actions, closed                        | the side(s) with entries: leading = `right` in LTR, `left` in RTL; trailing is the opposite                                       | no         |
| Item open, dragging, settling or held                  | `left` and `right`                                                                                                                | no         |
| Carousel, Pager, ChipGroup (scroll) (`releasesScroll`) | the directions it can still scroll. At the leading edge it owns no drag toward that edge, so the back swipe takes it, as in UIKit | no         |
| Calendar (`hasSwipeNavigation`)                        | `left` and `right` on the day grid                                                                                                | no         |
| Toast                                                  | `left`, `right` and toward its region's edge, while shown                                                                         | no         |
| InlineSheet                                            | `up` and `down` on the panel                                                                                                      | no         |
| SegmentedControl                                       | none: the library's SegmentedControl has no drag (a tap selects), so it renders no owner frame                                    |            |

The library's horizontal scroll views (TabList, TopNav, Table, CodeBlock, ScrollableArea, PowerSearch, the Stack frame: `OwnedScrollView`) declare through `useDragOwner` for the JavaScript side only and draw no frame: a horizontal `UIScrollView`'s pan already precedes the content-wide back swipe (react-native-screens makes the pop wait for it), and the edge swipe wins over it.

On Android an `ownsEdge` frame owning a horizontal direction excludes its own bounds from the system back gesture (`View.setSystemGestureExclusionRects`, API 29+). The system applies exclusion only inside its gesture insets and honours at most 200 dp of it per edge (bottom-most first); the rest still goes back. Other owners leave the back gesture alone.

#### How the iOS view works

`ios/AstryxGestureOwnerView.mm` is 407 lines (about 300 of code without comments), plus a 21-line header. It is a Fabric `RCTViewComponentView` with one owner recognizer that never moves anything. The recognizer has `cancelsTouchesInView`, `delaysTouchesBegan` and `delaysTouchesEnded` all set to `NO`, and recognizes simultaneously with everything, so React still receives every touch.

1. When the view moves to a window, it walks the responder chain to its view controller. Then it walks the parent view controllers and collects the `interactivePopGestureRecognizer` of every `UINavigationController` it finds, plus `interactiveContentPopGestureRecognizer` on iOS 26+ (behind `@available` and `respondsToSelector:`). react-native-screens' `RNSNavigationController` is a `UINavigationController`.
2. The recognizer decides after 4 pt of travel: it begins if the direction is owned and fails otherwise. Its delegate answers `gestureRecognizer:shouldBeRequiredToFailByGestureRecognizer:` with YES for the collected content-wide pop recognizers, and for the screen-edge `interactivePopGestureRecognizer` only when the view has `ownsEdge` (`popWaits:`), so they wait for it.
3. When it begins, it also disables and re-enables those pop recognizers (the waiting ones). This fails them for the current touch only; they take part again from the next touch. The failure requirement alone did not work on the iOS 27 simulator. The pop still reached its own begin point, and react-native-screens' delegate cancels React's touches at that point (`gestureRecognizerShouldBegin:` → `cancelTouchesInParent`), so the JS drag was cut off after about 25 pt even though no pop ran.
4. Inner owners (owner mode, owning something). The same delegate method answers YES for every enclosing pan — a scroll view's, UIKit's own sheet drag (`UISheetPresentationController`'s pan on its drop shadow view), the native drag-and-snap view's, swipe row's and zoomable pager's — between the view and its window (the window's own recognizers and screen-edge pans excluded). Asked per touch, nothing is stored. An owned drag begins the recognizer at 4 pt, and it then fails the waiting pans still in Possible for that touch (disable + re-enable), as UIKit keeps a tracking control's touch from a scroll view; a drag it does not own (a vertical drag on a horizontal Slider) fails it within those 4 pt and the pans go on. Both halves are needed: without the wait, UIKit's sheet pan begins at the first movement, before the owner decides; without failing them, a waiting pan still tries to begin in the same touch event, UIKit asks React Native's touch handler whether it recognizes alongside, and `RCTSurfaceTouchHandler` cancels React's touches for any outside recognizer that cancels touches in view, so a Slider in UIKit's sheet lost its drag after about 10 pt although the sheet never moved. The primitives also ask `AstryxInnerGestureOwnerClaims` in `gestureRecognizerShouldBegin:` (the owner's state for this touch, or its rule while it is still deciding). Measured on the iOS simulator with a vertical and a horizontal Slider above a sheet's list (short and long lists): the drawn sheet on the native drag-and-snap view and UIKit's sheet, before and after sheet drags, at either stop.
5. `releasesScroll` (Carousel) works the other way round. The descendant `UIScrollView`'s pan waits for the recognizer, which never begins in this mode. After 4 pt, a horizontal drag the frame does _not_ own (at the leading edge, a drag toward it) fails the scroller's pan for that touch, again by disabling and re-enabling it; then the recognizer fails as well. react-native-screens makes the pop wait for any horizontal scroller's pan, so with that pan failed the back swipe takes the drag, as UIKit does at a scroller's edge. Without this, the scroller just bounces. An owned direction only fails the recognizer, and the scroller scrolls. When the recognizer itself began instead, the scroller's pan failed but the pop still did not start (measured).

`releasesScroll` stands aside inside the platform's iOS native stack: there the stack screen's back-swipe gate alone decides, per touch, whether a drag on a horizontal scroll view scrolls or goes back (next section).

### Back gesture contract (`backGesture`, `BackGestureView`)

A view says when the back gesture may begin on a drag that starts in it: `backGesture: 'always' | 'atLeadingEdge' | 'never'`.

| Value                                              | A drag toward the back direction (right; left under right-to-left)                                                                          | Other drags     |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| `always`                                           | goes back, also while a scroll view inside is away from its leading edge                                                                    | stay the view's |
| `atLeadingEdge` (default for horizontal scrollers) | goes back only while the scroll view under the finger shows its leading edge; content that does not scroll horizontally behaves as `always` | stay the view's |
| `never`                                            | stays the view's: the content-wide back swipe never starts on it                                                                            | stay the view's |

- Under every value the leading screen-edge strip stays the back swipe's on iOS (UIKit's rule). A screen that must own the edge sets the route's `gestureEnabled: false`. Drag controls that own the edge by their own rule (Slider, ResizeHandle) keep it unless their `backGesture` hands the back direction over (`always`, or `atLeadingEdge`, which acts as `always` for them).
- Declare it with `BackGestureView` (library root) around any content, or with the `backGesture` prop of the library's scrollers and drag controls. Both render a gesture-owner frame that carries the value to native code (`AstryxGestureOwnerView`'s `backGesture` prop; `auto` = not declared).
- iOS: each stack screen's `AstryxBackSwipeGate` reads the nearest declaration between the touched view and the screen (`AstryxDeclaredBackGesture`) once, at touch begin, and decides within 4 pt: it fails the scroll view's pan (the back swipe takes the drag) or the pops (the view keeps it) for that touch only. Nothing is installed on the pop recognizers; the pops wait for the gate through its delegate, asked per touch. Pop-ability itself (`canPop`, `swipeEnabled`) is published by the router before any gesture; `usePreventRemove` is the only veto.
- Android: not read yet. `never` is to become a system-gesture exclusion rect over the view (`View.setSystemGestureExclusionRects`), which unlike iOS does take the edge, within the system's 200 dp per edge.
- Evidence: the pure-C decision is compiled and run by `src/__tests__/stackDecisions.test.ts`; device behaviour is simulator evidence only.

### Gesture root and touch shield

Entry: `.` · iOS · engine: absent (the JavaScript passthrough: children render as they are; not built yet — the menu
tap-through cancel and the inspector's shield are not modelled).

<!-- api:TouchShieldView -->

```ts
interface TouchShieldViewProps extends AccessibilityProps {
  readonly isShielding: boolean;
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
  readonly nativeID?: string;
  /** The rendered view (the native shield, or the plain `View` where it is absent). */
  readonly ref?: React.Ref<React.ComponentRef<typeof View>>;
  readonly children?: React.ReactNode;
}
```

<!-- /api -->

`ios/AstryxGestureRootView.mm` is a Fabric view around the app with one recognizer that never begins. With a UIMenu on screen (react-native-screens' header menu items), iOS 26 lets the touch that dismisses it through to the content below (so a drag still scrolls). UIKit's own views get that touch late and then cancelled; React Native's touch handler is a gesture recognizer, sees the whole touch and fired the press under the menu (a category menu pushed the row below under the finger). When a touch starts while a context-menu container is on screen in its window scene, the root cancels React's touch handler for that touch on the next main-queue turn (disable and re-enable, as React Native does when a native recognizer takes over), so JS gets `touchCancel` and no `onPress`. The container is recognised by UIKit's private class name (`_UIContextMenuContainerView`); if UIKit renames it the root does nothing (the tap-through returns) and never blocks a touch.

### System menu (`SystemMenuView`)

Entry: `.` · iOS · engine: implemented (`sysmenu.rs`, the UIMenu look-alike) · Android: the library draws its menu.

<!-- api:SystemMenuView -->

```ts
interface SystemMenuHost extends AstryxCapability {
  readonly component: React.ComponentType<SystemMenuProps>;
}

interface SystemMenuProps {
  readonly menu: SystemMenuDescription;
  /** `tap`: a pull-down button (the menu is the trigger's primary action). */
  readonly trigger: 'tap' | 'longPress';
  /** No menu opens while disabled (a disabled or loading trigger). */
  readonly isDisabled?: boolean;
  /** The person chose an action (one object per event, principle 9). */
  readonly onSelect: (event: SystemMenuSelectEvent) => void;
  /** The system menu appeared (`isOpen` true) or went away (false), whoever opened it. */
  readonly onOpenChange?: (event: SystemMenuOpenChangeEvent) => void;
  /** `present()` could not open the system menu (`reason` says why): the caller opens its drawn menu instead. */
  readonly onUnavailable?: (event: SystemMenuUnavailableEvent) => void;
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string | undefined;
  readonly ref?: React.Ref<SystemMenuHandle>;
  readonly children?: React.ReactNode;
  /** iOS, `trigger: 'longPress'`, AstryxSystemMenu revision 2 (`systemMenu.preview`): the context menu shows this as its preview card instead of lifting the area (as SwiftUI's `.contextMenu { } preview: { }`). */
  readonly preview?: React.ReactNode;
  /** The preview card's appearance (the theme's mode); omitted: the system's. */
  readonly previewColorScheme?: 'light' | 'dark';
}
```

<!-- /api -->

**Engine.** DropdownMenu, MoreMenu, ContextMenu and the Selector show the UIMenu look-alike, as the native app does: a
pull-down opens on the press; a ContextMenu area held still for 0.5 s opens with the finger down, the area lifted as the
preview over a blurred, dimmed backdrop; rows send `onMenuSelect`, opening and closing `onMenuOpenChange`. A
DropdownMenuGroup `layout="row"` draws its first four as image cells. Not played: the lift animation, sliding the held
finger onto a row, `medium` elements; on Linux rows show glyphs but no SF Symbols. Android keeps the drawn menu, as on a
device.

The library's menus (DropdownMenu, MoreMenu, ContextMenu and the iOS Selector's `menuStyle`) describe their rows as
data and look for a host through the library's system menu seam; `AstryxAppRoot` installs this package's
(`nativeSystemMenu`).

- **`nativeSystemMenu`** (`isAvailable()`, `component`) is the host. `isAvailable()` is true on iOS when the
  `AstryxSystemMenu` view is linked; everywhere else (Android, web, Jest, an app without the pod) it is false, and the
  library draws its own menus. **`createNativeSystemMenu({symbols})`** adds SF Symbol names for app icons such as
  `app:trash`; 28 of the 29 built-in Astryx icons map to SF Symbols through the library's one table (`SYMBOL_NAMES`,
  read by `src/menu/symbols.ts`), and a name with no symbol gets no row image. A test pins the two places it differs
  from upstream `@astryxdesign/native`'s `SF_SYMBOLS`, where upstream disagrees with the theme masks: `stop` is the
  outlined `stop` (upstream `stop.fill` drew a solid black square on "Archive project", M2) and `checkDouble` has no
  symbol (upstream `checkmark.message` is a speech bubble).
- **`useAnySystemMenuOpen()`** / **`isAnySystemMenuOpen()`**: whether any native system menu from this package is
  open, across every host it makes. A host control that floats above an app (the doc app's Showcase toolbar button)
  steps aside while one is up — UIKit draws the menu's dimmed backdrop under a full-screen route's own views — without
  the app reporting anything, whichever host the app installed. One JavaScript runtime only (a hosted
  project's menus run in its own runtime).
- **`useSystemMenuHost()`** (root): the app root's system menu component, for a custom trigger the library's menus
  cannot carry (an IconButton with its own pressed state, say). It returns the `component` of the host
  `AstryxAppRoot` installed (`nativeHosts.systemMenuHost`; a test's host under a test root) when that host's
  `isAvailable()` is true, and `null` otherwise: on Android, web and Jest, without the `AstryxSystemMenu` view, and
  under `nativeHosts={{systemMenuHost: null}}`. Render the trigger as its children with `SystemMenuProps`: `menu` (a
  `SystemMenuDescription`), `trigger: 'tap'` (a pull-down button; `'longPress'` for a context menu), `onSelect`,
  `onUnavailable` (the host could not present: switch to the drawn fallback) and a `ref` for the `SystemMenuHandle`
  (`present()` for a screen-reader opening). On `null` or after `onUnavailable`, open the same choices in a drawn
  surface instead (a `BottomSheet` of `Item`s on a phone), as the library's own menus do.
- **`ios/menu/AstryxSystemMenu.{h,mm}`** is a Fabric view (Objective-C++, no Swift, no extra pod) that mounts the React
  trigger inside a custom `UIButton` and attaches a `UIMenu` built from the `menu` JSON prop (`src/menu/toNative.ts`):
  - `trigger: 'tap'`: `showsMenuAsPrimaryAction` (a pull-down button). The view's hit test gives touches inside it to the
    button, so UIKit opens the menu on touch-down and supports press-drag-release; the JS trigger never opens its own
    menu as well. The trigger's content dims while pressed.
  - `trigger: 'longPress'`: a `UIContextMenuInteraction` on the view: the area lifts as the preview, the backdrop dims and
    the system plays its haptic. `presentMenu` cannot open a context interaction (UIKit has no public API for it), so a
    JS opening (the screen-reader button) lends the menu to the button as its primary action for that one opening:
    anchored at the area, without the lifted preview. Whether the hold cancels a React Pressable inside the area is not
    measured.
  - Rows: `UIAction` (title, subtitle, SF Symbol, checkmark state, destructive, disabled, `keepsMenuPresented` on
    iOS 16+), inline `UIMenu` sections (separators; `singleSelection` for radio groups and the Selector), one level of
    nested `UIMenu` (a disabled submenu becomes a disabled row), and an uncached `UIDeferredMenuElement` that shows the
    system's loading row while a DropdownMenuSubMenu has `hasSpinner`. A new `menu` while the menu is shown updates the
    visible menu (a checkbox row that keeps the menu open shows its new state). A row group (`size: 'small' | 'medium'`
    on an inline section, from DropdownMenuGroup `layout="row"`) sets `preferredElementSize` on iOS 16+: UIKit's
    horizontal row of icon elements, named by their titles; earlier systems list the rows. A row with no SF Symbol but a
    `glyph` (an emoji or short text) gets an image drawn from those characters at Title 2, in light and dark variants,
    in its own colours (not tinted). Compiled in a simulator Release build; not captured.
  - Events: `onMenuSelect {id}`, `onMenuOpenChange {isOpen}` (UIControl's willDisplay/willEnd), and
    `onMenuUnavailable {reason}` when the `presentMenu` command cannot open it (before iOS 17.4, which added
    `performPrimaryAction`; or no menu shown 0.6 s after the request). The library then opens its drawn menu for that
    opening. `dismissMenu` closes it (a controlled `isMenuOpen`).
    The wrapper (`SystemMenuView`): `onSelect({id})`, `onOpenChange({isOpen})`, `onUnavailable({reason})` with the
    reason (`os`, `disabled`, `not-shown`, `no-native-view`, `error`).
- The `UIButton` is not an accessibility element; the React trigger stays the accessible element. A VoiceOver double tap
  either reaches JS, which sends `presentMenu`, or is synthesized as a tap that the hit test gives to the button.
- Not built: a custom context-menu preview (a React subtree in the preview), Android (the Gradle module has no menu code;
  the library draws a Material 3-style menu), Mac Catalyst. Simulator evidence only (iOS 27.1 simulator, 2026-11-06:
  DropdownMenu, MoreMenu, ContextMenu with the lifted preview, and the Selector all open as the system menu, and a pick
  reaches JS); see the library's DropdownMenu, ContextMenu and Selector gaps for what stays drawn.

### Presentation host (`PresentationHostView`)

Entry: `.` · iOS · revision 2 (the page, form and full-screen kinds; the VoiceOver escape) · engine: **absent** — the
library's drawn sheet stands in (not modelled yet: detents, glass, stacking and dismissal behaviour differ from UIKit's
sheet).

<!-- api:PresentationHostView -->

```ts
interface PresentationHost extends AstryxCapability<PresentationKind> {
  /** Whether the host can present this kind here now (the native component is linked and builds it). */
  supports(kind: PresentationKind): boolean;
  readonly component: React.ComponentType<PresentationHostProps>;
}

interface PresentationHostProps {
  readonly kind: PresentationKind;
  /** Present (true) or dismiss (false). */
  readonly isPresented: boolean;
  /** Dims what is behind and blocks it (false: the page stays interactive, no dimming; kind `sheet` only — the other kinds always block). */
  readonly isModal: boolean;
  /** The user may dismiss it with the system gesture (a sheet's swipe) or the VoiceOver escape; otherwise the host resists and reports `onDismissAttempt`. */
  readonly canDismiss: boolean;
  /** Kind `sheet` only; the other kinds keep the platform's configuration. */
  readonly sheet?: SheetOptions;
  /** How it comes and goes (the stack's `animation`): `default` (the platform's), `fade` (a cross-dissolve), `none` (no animation: content that draws its own entrance). */
  readonly animation?: PresentationAnimation;
  /** The presented route's status bar (iOS, native host revision 3): hidden while a full-screen presentation shows, and its style (`auto` = the platform's default). */
  readonly statusBarHidden?: boolean;
  readonly statusBarStyle?: 'auto' | 'light' | 'dark';
  /** The colour mode of the platform's own container material: `light` or `dark` pins it, `system` lets it follow the OS. */
  readonly colorScheme?: ColorScheme;
  /** The content's layout size until the platform reports the presented size. */
  readonly estimatedSize: {readonly width: number; readonly height: number};
  readonly testID?: string;
  /** The presentation finished. */
  readonly onPresented?: (event: PresentationPresentedEvent) => void;
  /** A blocked system dismissal (`canDismiss` false): the host resisted it (a sheet rubber-banded, an escape refused). */
  readonly onDismissAttempt?: (event: PresentationDismissAttemptEvent) => void;
  /** The user dismissed it through the host (`reason`); it is already gone, and `onDismissed` follows. */
  readonly onUserDismiss: (event: PresentationUserDismissEvent) => void;
  /** It left the screen, by any route: once per presentation (every `onPresented`, a user dismissal included), in the order the presentations were dismissed. */
  readonly onDismissed: (event: PresentationDismissedEvent) => void;
  /** The user moved a sheet to another stop (`index`). */
  readonly onStopChange?: (event: PresentationStopChangeEvent) => void;
  /** A `kind` this build does not present (`popover`, `dialog`, `alert`, `overlay` are reserved; the page, form and full-screen kinds need the native host at revision 2): reported once per mount as `{ok: false, reason: 'unsupported'}` and nothing is presented — never a silent no-op (principle 11). */
  readonly onError?: (failure: AstryxFailure<never>) => void;
  /** The content: laid out at the size of the presented container. */
  readonly children: React.ReactNode;
}
```

<!-- /api -->

`AstryxAppRoot` installs `nativePresentationHost` as the library's presentation host.

- With the host installed, a `BottomSheet` with `presentation` `auto` (the default) or `native` presents in UIKit's sheet. Without it, and wherever `supports(kind)` is false (Android, web, Jest, an app without the pod, kinds not built yet), the library draws its own sheet.
- **`nativePresentationHost`**: `{supports(kind), component: NativePresentationHost}`. `sheet` is built at every revision; `pageSheet`, `formSheet`, `fullScreen` and `overFullScreen` from the view's revision 2 (`supports(kind)` reads `AstryxPlatformInfo.hasComponentRevision('AstryxPresentationHost', 2)`); `popover`, `dialog`, `alert` and `overlay` are reserved values of the native `kind` prop and present nothing. `PresentationKind` is an input union that may grow: a consumer's `switch` over it keeps a `default` branch.
- **`NativePresentationHost`** maps the library's `PresentationHostProps` onto the Fabric native component `AstryxPresentationHost` (codegen spec `src/specs/AstryxPresentationHostNativeComponent.ts`, `interfaceOnly`). Every built kind goes out as the native `kind` `sheet` with `presentationStyle` naming it (the shipped `kind` union is frozen, rule 15); a revision-1 binary ignores `presentationStyle` and presents the detent sheet, and `supports(kind)` already said no.

**Kinds.**

| Kind                                    | iOS                                                                                                          | Dismissal                                                        | Android                                                      | Engine                     |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------- | ------------------------------------------------------------ | -------------------------- |
| `sheet`                                 | UISheetPresentationController with the `sheet*` detents (below)                                              | swipe down to the lowest stop and off                            | `unavailable`: the library's drawn sheet                     | `unavailable`: drawn sheet |
| `pageSheet`                             | `UIModalPresentationPageSheet` as UIKit configures it (one full stop; no detents, grabber or radius of ours) | swipe down                                                       | `unavailable`: the library's drawn sheet (its dialog window) | `unavailable`: drawn sheet |
| `formSheet`                             | `UIModalPresentationFormSheet` (UIKit shows it as a page sheet in a compact width: every iPhone in portrait) | swipe down                                                       | `unavailable`: drawn sheet                                   | `unavailable`: drawn sheet |
| `fullScreen`                            | `UIModalPresentationFullScreen`, system background                                                           | none (the content offers the way out; the VoiceOver escape asks) | `unavailable`: drawn sheet                                   | `unavailable`: drawn sheet |
| `overFullScreen`                        | `UIModalPresentationOverFullScreen`, clear container: the presenter stays drawn behind                       | none, as `fullScreen`                                            | `unavailable`: drawn sheet                                   | `unavailable`: drawn sheet |
| `popover`, `dialog`, `alert`, `overlay` | reserved: `onError({reason: 'unsupported'})`, nothing presented                                              | —                                                                | reserved                                                     | reserved                   |

**Animation (revision 2).** `animation` (`default` · `fade` · `none`, the stack screen's prop and values) is how a presentation comes and goes: `default` is UIKit's slide up, `fade` is `UIModalTransitionStyleCrossDissolve`, `none` presents and dismisses without animation (content that draws its own entrance, such as a viewer growing from a grid cell). The dismissal mirrors the presentation; a swipe stays interactive. A revision-1 binary always slides. The router passes a modal route's `animation` through (`slide_from_bottom` → `default`).

The style is read when the presentation starts (UIKit fixes it): a changed kind applies to the next presentation. The `sheet*` props apply to `sheet` only, so `onStopChange` never fires for the other kinds, and so does `isModal` false (an undimmed, interactive page): the other kinds always block what is behind. A form sheet as a router presentation is a different thing: the router's `presentation: 'formSheet'` is the detent sheet (React Navigation's meaning), and the host kind `formSheet` is UIKit's form sheet, reached only through `NativePresentationHost` directly — no route presents it. A route with `gestureEnabled: false` gets `canDismiss` false; its resisted swipe (`onDismissAttempt` `swipe`) is ignored unless the route prevents removal, and its VoiceOver escape (`escape`) still goes back through the router. The router maps its presentations (`src/navigation/stack/modals.tsx`, `MODAL_KINDS`):

| Router `presentation` | Host kind                          | On a host without the kind (revision 1)                                |
| --------------------- | ---------------------------------- | ---------------------------------------------------------------------- |
| `modal`               | `pageSheet`                        | `sheet` at the large detent, one development warning naming revision 2 |
| `fullScreenModal`     | `fullScreen`                       | the same                                                               |
| `transparentModal`    | `overFullScreen`                   | the same                                                               |
| `formSheet`           | `sheet` with `sheetAllowedDetents` | —                                                                      |

`ios/presentation/AstryxPresentationHostView.mm` is a Fabric `RCTViewComponentView`. The view sits in the page with no size and returns nil from `hitTest`. Its React children mount into a plain container view with React's surface touch handler. To present, it creates an `AstryxPresentationViewController` (page sheet) that adopts the container as its view; after dismissal it releases it, so a closed host holds no controller. UIKit then draws the whole container: spring, grabber, corner radius, material (iOS 26 glass on partial heights; `systemBackground` before 26), dimming, interactive dismissal with the rubber band, scroll-to-expand (the content's first `UIScrollView` is set as the controller's content scroll view), keyboard avoidance, and the card effect behind a full-height page sheet. The container takes no Astryx surface colour or radius, by design; Astryx themes the content.

- **Size.** A hand-written shadow node (`AstryxPresentationHostShadowNode.h`, root-kind, uncullable) takes the presented view's bounds as state, as React Native's `ModalHostView` does. The first layout uses `estimatedWidth`/`estimatedHeight`, and the real bounds are applied with `EventQueue::UpdateMode::unstable_Immediate`, so the first presented frame is laid out at the sheet's size.
- **Queue.** Every host shares one presentation queue. A presentation waits while any host is in a transition, and for the presenter's own `transitionCoordinator`. It is made from the topmost presented controller, so sibling, nested and deep-linked sheets stack in request order. React Native's `Modal` (option (a) in the write-up) presents from the controller that holds it in the page, so UIKit refuses a second sibling sheet.
- **Detents.** `sheetTallest` is `large` (the system detent), `fit` (`sheetFitHeight`, the content height measured in JavaScript) or `height` (`sheetHeights[0]`). The remaining `sheetHeights` (visible points from the bottom edge, tallest first) are iOS 16 custom detents whose resolver subtracts the bottom safe area. iOS 15 gets `large` plus one `medium`. `isModal` false sets `largestUndimmedDetentIdentifier` to the tallest stop, so nothing is dimmed and the page stays interactive.
- **Colour mode.** `colorScheme` sets the presented controller's `overrideUserInterfaceStyle` and the presentation controller's trait overrides (iOS 17+; `overrideTraitCollection` before), because the sheet's own surface (the opaque large-detent background, the glass) belongs to the presentation controller: with the controller's override alone a large sheet stayed white under dark content (iOS 27 simulator). **Live switch.** React Native learns of a light/dark switch only from its root view, and UIKit takes a full-screen presenter's view out of the window, so under a full-screen presentation (and a sheet over one) `Appearance` and `useColorScheme` never fired: a route's mode was never sent again and its content kept the old theme (the doc app's Showcase apps after a live switch to dark). While it is on screen the presented controller follows its window's style (`ios/presentation/AstryxAppearanceRelay.h`; trait-change registration on the window from iOS 17; before it a zero-size, empty probe view added to the window itself, out of touches and accessibility) and posts React Native's `RCTUserInterfaceStyleDidChangeNotification` with the window's traits when it changes, whatever style the route pins on the controller; nothing while the app is in the background, as React Native's root view. XCTest: `ios/HostedTests/AstryxPresentationAppearanceTests.mm` (a real window; a test seam runs the probe path too).
- **Stacking.** A modal sheet opened over another is presented from it, so UIKit stacks them. From the large detent the covered sheet steps back behind the new one (scaled, dimmed, its top edge showing above); from a smaller detent UIKit tucks it down out of view (iOS 27 simulator), even under a shorter sheet (the BottomSheet nested-menu example's Share sheet under Add to collection). `sheetCovered` (`SheetOptions.covered`) rests a covered sheet at the large detent, added for the time when its stops lack it, and returns it to its stop when it is uncovered; a stop report is never sent for that borrowed detent. The library does not set it (a covered sheet keeps its own detent); the host keeps it for an app that wants the stepped-back look from a partial detent.
- **Dismissal.** `canDismiss` false sets `isModalInPresentation`: UIKit rubber-bands the swipe and `onDismissAttempt` fires. A swipe that dismisses fires `onUserDismiss` (`swipe`) and `onDismissed`; the presentation controller's delegate is set for every kind, so a page or form sheet's swipe reports the same way. The element that had VoiceOver focus before the sheet opened is focused again after it leaves.
- **VoiceOver (revision 2).** The presented content view is the last stop of the VoiceOver escape (two-finger scrub): an escape no element inside handles (a component's own Close comes first) dismisses the presentation when `canDismiss` and reports `onUserDismiss({reason: 'escape'})` once it is gone; otherwise it fires `onDismissAttempt({reason: 'escape'})` (a resisted swipe reports `swipe`), so the caller's veto decides as for a resisted swipe (the router's `usePreventRemove`, as for a stack pop). `fullScreen` and `overFullScreen` mark the presented view `accessibilityViewIsModal` while `isModal`; sheets leave it to UIKit's own confinement, so their grabber stays reachable. Every kind lowers and hides the containers under it as described next.
- **Accessibility over a full-screen route (M3).** A sheet presented over react-native-screens' `fullScreenModal` (a Showcase app) was missing from the accessibility tree, grabber and all: the full-screen presentation's container, a sibling of the sheet's container in the window, reports `accessibilityViewIsModal`. While a sheet is up its controller turns off that flag on any container under it and, for a modal sheet (a scrim), hides those containers from accessibility, then restores both when the sheet leaves by any route (even when its host has unmounted). VoiceOver focus moves into the sheet. Checked with the simulator's accessibility tree (idb describe-all) and the flags in the debugger, not heard on a device.
- **Events.** `onPresent`, `onDismissAttempt`, `onUserDismiss`, `onDismissed`, `onDetentChange`; the wrapper
  (`PresentationHostView`): `onPresented({})`, `onDismissAttempt({})`, `onUserDismiss({reason})`, `onDismissed({})`,
  `onStopChange({index})`; a reserved `kind` reports `onError({reason: 'unsupported'})` and presents nothing.

- **Replace.** When the library's stack pairs a close and an open in one update as core's replace handoff, the replaced sheet is not dismissed first: the replacer is presented from it (UIKit's present motion with the dimming held; a partial-height sheet tucks down, a large one steps back), and once the replacer is up the replaced sheet gets `sheetRetained` and fades out (0.3 s, out of the accessibility tree), still presented. Back clears `sheetRetained` and dismisses the replacer, so the sheet beneath comes forward with UIKit's own motion. When the flow closes, dismissals wait for the end of the mount transaction and the sheet beneath dismisses from its own presenter, taking both down in one motion. Simulator, 2026-11-07: Settings → Notifications → Back → Appearance → Close on the BottomSheet page.

Simulator (iOS 27, Release, synthetic touches), 2026-11-07: a covered sheet keeps its detent (a covered capped Share sheet sits behind the taller hug sheet above it, out of view, as in a SwiftUI reference); 2026-11-06, with `sheetCovered`: a covered capped sheet stepped up to the large detent and stayed visible behind a hug sheet; three-level stacks and stacked multi-step flows show each covered sheet behind the next (see `docs/research/sheet-stack-switch-2026-11-06.md`). Earlier: glass on partial heights, grabber, detent drags, swipe dismissal and the resisted swipe, scroll-to-expand, keyboard, undimmed sheets, three-level stacks, replacement and deep-linked stacks were observed; the card effect behind a full-height sheet was not (see the write-up `docs/research/native-sheet-2026-11-05.md`). Not device qualification. Closing a covered sheet dismisses the sheets above it (UIKit); those still open present again. Presentations in one update run one after another, not together.

### Action sheet (`nativeActionSheet`)

Entry: `.` · iOS · engine: version 2 (`show` and `present` with the calling surface; drawn as UIAlertController's
action sheet).
<!-- api:ActionSheet -->

```ts
interface ActionSheetHost extends AstryxCapability {
  /** Shows the sheet and resolves `{ok: true, index}`, or `{ok: false, reason}` (`cancelled` for Cancel). */
  show(sheet: ActionSheetDescription): Promise<ShowActionSheetResult>;
}

interface ActionSheetDescription {
  readonly title?: string;
  readonly message?: string;
  readonly actions: ReadonlyArray<{
    readonly label: string;
    readonly isDestructive?: boolean;
  }>;
  readonly cancelLabel: string;
  /** The calling surface's root tag (useSurfaceRootTag): a native host presents over that surface. */
  readonly rootTag?: number;
}
```

<!-- /api -->

The library's `ActionSheet` (a library addition) asks `useActionSheetHost()` for a host; `nativeActionSheet` is this
package's (`AstryxAppRoot` installs it). It is a Turbo native module
(`ios/actionSheet/AstryxActionSheet.mm`) that presents `UIAlertController` in the `.actionSheet` style from the
top-most presented view controller, so it appears above a native sheet whose dismissal it guards: one row per action
(`UIAlertActionStyleDestructive` for the destructive ones), then a Cancel row UIKit draws apart. Words in, the chosen
index out (-1, a failure or no presenter → cancelled). On iPad the popover anchors at the bottom centre of the
presenting view. There is no Android module (Android has no action sheet: the library draws Material's dialog or sheet).
The sheet cannot be closed from code once shown. Compiled in a simulator Release build; not captured.

## Objects

### `AstryxHaptics`

Entry: `.` · iOS, Android · device spec 1 · engine: implemented.

<!-- api:AstryxHaptics -->

```ts
interface AstryxHapticsApi extends AstryxCapability {
  /** Plays `kind` now (a no-op where unavailable). */
  play(kind: HapticKind, options?: PlayHapticOptions): void;
  /** Warms the generator for `kind` so the next `play` lands without latency (iOS; a no-op elsewhere). */
  prepare(kind: HapticKind): void;
}

type HapticKind =
  | 'selection'
  | 'impactLight'
  | 'impactMedium'
  | 'impactHeavy'
  | 'impactSoft'
  | 'impactRigid'
  | 'notificationSuccess'
  | 'notificationWarning'
  | 'notificationError';
```

<!-- /api -->

**Engine.** Every `play` and `prepare` is a trace entry (`haptic`, `haptic.prepare` with the kind); nothing is felt.
**iOS** `UIImpactFeedbackGenerator` (light, medium, heavy, soft, rigid), `UISelectionFeedbackGenerator`,
`UINotificationFeedbackGenerator`, one generator per kind, bound to the key window on iOS 17.5+. **Android** the chain
of `HapticFeedbackConstants` (`ANDROID_HAPTIC_CHAIN` on `./host`) with a vibrator fallback. Feel, latency and intensity are device
questions.

### `AstryxClipboard`

Entry: `.` · iOS, Android · device spec 1 · engine: implemented.

<!-- api:AstryxClipboard -->

```ts
interface AstryxClipboardApi extends AstryxCapability {
  /** Replaces the pasteboard's contents with `text`. */
  write(request: WriteTextRequest): Promise<WriteTextResult>;
  /** The pasteboard's text (`value: null` when empty or not text); `not-allowed` when a hosted project's read was refused. */
  getString(): Promise<GetStringResult>;
  /** Which of `patterns` the pasteboard probably holds, without reading its content or showing a paste notice (iOS 14+ pattern detection; Android 12+ the clip's URL confidence). */
  detectPatterns(
    patterns: readonly ClipboardPattern[],
  ): Promise<DetectPatternsResult>;
}
```

<!-- /api -->

**Engine.** An in-memory string per run (scripts read it with `preview.clipboard()`); `setString` and `getString` are
trace entries. **iOS** `UIPasteboard.generalPasteboard.string` (the system's paste prompt applies to reads).
**Android** the `ClipboardManager` primary clip, plain text.

**`detectPatterns(patterns)`** (Clipboard 3) answers `{ok: true, webURL?, webSearch?, number?}` for the requested
patterns without reading the pasteboard, so no paste notice: `true` probably there, `false` not, the key **left out**
when the platform cannot tell. `[]` answers `{ok: true}`; an unknown name is `error`; a Clipboard 2 binary is
`unsupported`. In a hosted project it asks `clipboard-read` like `getString` (refused: `not-allowed`).

| Pattern     | iOS (14+)                                       | Android 12+                                                                                             | Android ≤ 11 |
| ----------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------ |
| `webURL`    | `UIPasteboard.detectPatterns`, probable web URL | the clip description's `TextClassifier.TYPE_URL` confidence ≥ 0.5 once classified (left out until then) | left out     |
| `webSearch` | probable web search                             | left out (no classifier type)                                                                           | left out     |
| `number`    | number                                          | left out (no classifier type)                                                                           | left out     |

An empty or non-text pasteboard answers `false` for every requested key on both platforms.

### `AstryxStorage`

Entry: `/storage` · iOS, Android · device spec 3 · engine: version 1.

<!-- api:AstryxStorage -->

```ts
interface AstryxStorageApi extends AstryxCapability {
  /** The string under `key`, or `value: null` when there is none (`invalid-key`, `io`, `no-namespace`). */
  get(key: string): Promise<StorageGetResult>;
  /** Stores `value` under `key` (`invalid-key`, `invalid-value`, `no-space`, `io`, `no-namespace`). */
  set(key: string, value: string): Promise<StorageDoneResult>;
  /** Removes `key`; `ok` whether or not it was there (`invalid-key`, `io`, `no-namespace`). */
  remove(key: string): Promise<StorageDoneResult>;
  /** The keys stored, or only those starting with `prefix`. */
  keys(options?: StoragePrefixOptions): Promise<StorageKeysResult>;
  /** Removes every key, or only those starting with `prefix`. */
  clear(options?: StoragePrefixOptions): Promise<StorageDoneResult>;
  /** `get`, then `JSON.parse` (`invalid-json` when the stored string does not parse); `value: null` when there is none. */
  getJSON<T = unknown>(key: string): Promise<StorageJSONResult<T>>;
  /** `JSON.stringify`, then `set` (`invalid-json` for a value that does not serialize: a cycle, `undefined`). */
  setJSON(key: string, value: unknown): Promise<StorageDoneResult>;
  /** This runtime's namespace, its key count, the bytes on disk its store takes and the free space (`io`, `no-namespace`). */
  info(): Promise<StorageInfoResult>;
}

type StorageReason =
  | 'invalid-key'
  | 'invalid-value'
  | 'invalid-json'
  | 'no-space'
  | 'io'
  | 'no-namespace';
```

<!-- /api -->

**Engine.** One file per key under `AstryxStorage/<namespace>/` in the engine's data folder (`<sha256(key)>.value` and
`.key`, the iOS layout), atomic writes; `info()` counts keys and bytes and reports the volume's free space. `clearProjectData`
answers `isWebDataCleared: true` (synchronous). **iOS** `Application
Support/AstryxStorage/<namespace>/`, the same layout, one serial queue for every runtime, kept across launches and in
the device backup — unless the app's Info.plist says `AstryxBackup` = `none` (the shell generator's `ios.backup:
'none'`; `ios/storage/AstryxBackup.mm`): then nothing the app persists outside Caches reaches an iCloud backup or a
device transfer (`Documents` and `Library` are marked `NSURLIsExcludedFromBackupKey` at launch, and this folder as it is
made; Keychain items are this-device-only either way), as the generator's `android.backup: 'none'` does with
`allowBackup` and `dataExtractionRules`; design: `docs/architecture/web-storage-policy.md`. **Android** `storage/AstryxStorageModule.kt`: the same layout in the internal files directory with `AtomicFile`; one background thread. Plain files rather than DataStore (no added dependency).

```ts
await AstryxStorage.setJSON('favorites', ids); // {ok: true}
const saved = await AstryxStorage.getJSON<string[]>('favorites'); // {ok: true, value: [...]} (null when absent)
```

Device details (spec method names):

|                                                                                   | iOS                                                                                                                                                                                                                                                                                                                                         | Android                                                                                                                                                                                                         |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AstryxStorage` (`getItem`/`setItem`/`removeItem`/`getAllKeys`/`clear`/`getInfo`) | `ios/storage/AstryxStorage.mm`: one file per key in `Application Support/AstryxStorage/<namespace>/` (`<sha256(key)>.value` with the value's UTF-8 bytes, `.key` with the key), atomic writes, one serial queue for every runtime; kept across launches and in the device backup                                                            | `storage/AstryxStorageModule.kt`: the same layout in the internal files directory with `AtomicFile`; one background thread. Plain files rather than DataStore (no added dependency)                             |
| `getInfo()`                                                                       | `keyCount` = the `.key` files; `usedBytes` = the bytes on disk of every file in the namespace's directory (values and keys, hidden files left out) — what `clear()` frees, not the AstryxFiles cache, cookies or web data; `availableBytes` the volume's capacity for important usage                                                       | the same two counts over the same files (`listFiles`, hidden files left out); `availableBytes` from `StorageManager`                                                                                            |
| Limits                                                                            | none of the module's own: free space (`getInfo().availableBytes`, the volume's capacity for important usage; declared in the pod's privacy manifest as disk space, E174.1; an app that shows the number sets `privacy.displaysAvailableBytes` for 85F4.1; neither code lets it leave the device) and memory (a value crosses as one string) | none of the module's own: free space (`StorageManager.getAllocatableBytes`, API 26+; else the directory's usable space) and memory                                                                              |
| `AstryxFiles` cache (`write`/`read`/`remove`)                                     | `Caches/AstryxFiles/<namespace>/<name>`, UTF-8 or base64; a name is one path component                                                                                                                                                                                                                                                      | `cacheDir/AstryxFiles/<namespace>/<name>`                                                                                                                                                                       |
| `AstryxFiles.saveAs`                                                              | `UIDocumentPickerViewController` exporting a copy (the person picks a folder in Files): `saved` with the copy's URL, or `cancelled`                                                                                                                                                                                                         | the Storage Access Framework's create-document picker, then a byte copy into the new document: `saved` with its `content://` URI, or `cancelled`; a recreated activity resolves `cancelled`                     |
| `AstryxFiles.share`                                                               | `UIActivityViewController` with the file (AirDrop, Messages, Save to Files…): `{ok: true, isCompleted}` once the sheet ran — `isCompleted` is `true` when iOS saw an activity complete; confirm a share on `isCompleted === true`, never on `ok` alone; on iPad anchored at the bottom centre                                               | the share chooser with the file through the package's own FileProvider (`${applicationId}.astryxfiles`, cache and files directories only): `shared` means the sheet opened (Android does not report completion) |
| Presenting                                                                        | from the calling surface (`rootTag`, `AstryxPresenterForSurface`)                                                                                                                                                                                                                                                                           | over the calling surface's activity (`SurfaceActivity`)                                                                                                                                                         |

Evidence: Jest over mocked modules (`src/storage/storage.test.ts`, `src/storage/files.test.ts`,
`src/pdf/PdfView.test.tsx`); the doc app's Labs → Capabilities page runs every call on
a device (Storage, Files and PDF: a generated five-page PDF written to the cache, shown, saved and
shared; Cache). Release builds,
2026-11-07: on the iOS Simulator, storage survived a relaunch, the PDF
opened at page 1 and the page commands moved it, Save to Files returned the saved copy's URL and the share sheet opened
and reported `cancelled` when dismissed; on an Android emulator (arm64), storage and the PDF
(page 1 of 5) passed, a drag inside the PDF view (in the scrolling page) moved to page 2, the create-document picker
saved a copy and returned its `content://` URI, and the share sheet showed the requested name. VoiceOver and TalkBack
read the PDF view as its label and page ("Sample PDF, page 1 of 5"). Zoom gestures and `onScaleChange` were not
exercised on either; neither were hosted projects' isolated namespaces (no project was run through the host). Not
device qualification.

**Platform 0.1 native changes.**

- **Namespaces are a registration.** A hosted project's namespace is given when the project host starts its
  runtime (`preview-<hash>`, unchanged values); every other runtime on iOS is the app's (`app`), an over-the-air bundle
  and a Debug dev-server bundle included. On Android the app's ReactHost context is `app`, a brownfield host registers
  its own runtime with `AstryxPlatform.registerAppRuntime(reactContext)`, and any other runtime answers `no-namespace`
  from storage and files (never a throwaway namespace).
- **Storage:** an empty key is `invalid-key` on both platforms.
  **Engine (the contract):** version 3, the same (`clearProjectData` from the app's runtime removes a project's storage, files cache and cookie jar).

- **Public suffix rules.** The package carries no Public Suffix List, so nothing is registrable: every
  name is its own public suffix. Cookies are host-only (a parent `domain` is refused), and a wildcard
  trusted origin or link-menu host matches nothing. Exact host names work everywhere. This is the list's fail-safe
  reading, never its implicit `*` rule (which would make `co.uk` look registrable); it is logged once.
  **Engine (the contract):** version 3, the same no-table rule.
- **Result messages** name no URL path or query and no absolute file path (an origin, `…/<file name>`).

### `AstryxFiles`

Entry: `/storage` · iOS, Android · device spec 4 · engine: version 4.

<!-- api:AstryxFiles -->

```ts
interface AstryxFilesApi extends AstryxCapability {
  /** Writes `data` (`utf8` by default, or `base64`) to the cache file `name`; resolves its `file://` URI and size. */
  write(
    name: string,
    data: string,
    options?: {encoding?: 'utf8' | 'base64'},
  ): Promise<WriteResult>;
  /** The cache file's contents (`data: null` when there is none), in the encoding asked for. */
  read(
    name: string,
    options?: {encoding?: 'utf8' | 'base64'},
  ): Promise<ReadResult>;
  /** Removes the cache file `name`; `ok` whether or not it was there (`invalid-name`, `io`). */
  remove(name: string): Promise<RemoveResult>;
  /** The cache's files, most recently used first, or only those whose name starts with `prefix`. */
  list(options?: StoragePrefixOptions): Promise<ListResult>;
  /** Evicts least recently used files first until the cache fits `maxBytes` and nothing is older than `maxAgeMs`. */
  trim(options: TrimOptions): Promise<TrimResult>;
  /** Removes every cached file, or only those whose name starts with `prefix`. */
  clear(options?: StoragePrefixOptions): Promise<TrimResult>;
  /** The system share sheet for the file at `uri`. */
  share(uri: string, options?: ShareOptions): Promise<ShareResult>;
  /** The system's save-to picker for the file at `uri`; `ok` with the copy's URI. */
  saveAs(uri: string, options?: SaveAsOptions): Promise<SaveAsResult>;
}

type FilesReason =
  | 'invalid-name'
  | 'invalid-data'
  | 'invalid-mode'
  | 'missing-file'
  | 'no-space'
  | 'no-window'
  | 'busy'
  | 'invalid-url'
  | 'invalid-option'
  | 'http'
  | 'redirect'
  | 'timeout'
  | 'network'
  | 'io'
  /** Android: a runtime that is neither the app's nor a registered hosted project's (AstryxPlatform.registerAppRuntime). */
  | 'no-namespace';
```

<!-- /api -->

**Engine.** The cache is `Caches/AstryxFiles/<namespace>/<name>` in the data folder (UTF-8 or base64); `download`
goes through curl into a dot file renamed when complete, the default name 16 hex digits of the URL's SHA-256 plus its
extension; `list` most recently used first, `trim` least recently used out first, `clear`; last use is
the file's modification time on the JS clock, so `maxAgeMs` agrees with `Date.now()`. `saveAs`: the
window's save panel (headless: `--save-dir`, else `unavailable`); `share`: reveals the file (headless: a trace entry);
both answer the outcome. Differs from a device: the system never purges the folder, and plain-http downloads work (no
transport security rules). **iOS / Android**: below.

```ts
const file = await AstryxFiles.write('report.pdf', base64, {
  encoding: 'base64',
}); // {ok: true, uri, size}
if (file.ok) await AstryxFiles.saveAs(file.uri); // {ok: true, outcome: 'saved', uri}
```

**The cache as a directory (`AstryxFiles` version 2).** Writes and reads set a file's modification time, its last
use: `list()` lists most recently used first with the total, `trim({maxBytes?, maxAgeMs?})` removes the least
recently used until the app's own budget and age limit hold, `clear({prefix?})` empties it. The system's own purge (iOS when space runs low, Android past the app's cache quota) still applies. Names
starting with a dot are refused. Android shares a renamed copy when `share`'s
`name` differs from the file's, as iOS does.

### `readBundledAsset`

Entry: `/storage` · iOS, Android · AstryxFiles 4 · engine: serves the asset from the preview bundle.

`readBundledAsset(asset: number | {uri: string}, options?: {encoding?: 'utf8' | 'base64'}): Promise<string>` — the
contents of a file the running bundle ships (a `require()`d asset, or an asset source), as text (`utf8`, the default) or
`base64`. Read-only and only the running bundle's own assets: no other path, no new permission, no size limit (the
native side streams the file). Unlike the rest of this package it resolves the value and rejects with a
`BundledAssetError` (`code` below), since a missing bundled asset is a build problem, not a state to branch on.

`fetch(Image.resolveAssetSource(asset).uri)` is not a portable way to read one: an Android Release build hands back a
bare resource name (`res/raw`), not a URL. The routes after `Image.resolveAssetSource`:

| The asset's URI                                                                                                     | Read by                                           |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| iOS `file://…` inside the app package, or in `assets/` beside a bundle loaded from a file                           | AstryxFiles 4 (native, streamed)                  |
| Android bare resource name (Release)                                                                                | AstryxFiles 4: `res/raw` by name, else `drawable` |
| Android `file:///android_asset/…`, `asset://…`; `raw/` or `drawable-*/` beside a bundle loaded from a file          | AstryxFiles 4                                     |
| `http(s)://…` from the server that served this runtime's JavaScript (Metro in Debug; a hosted project's own server) | `fetch`                                           |
| any other `file://` path, another server, any other scheme                                                          | refused: `not-allowed`                            |

**Project boundary.** In a hosted project's runtime the native side decides the namespace (never JavaScript), as for
storage and identity, and reads only what the project itself brought: files it may read (its own AstryxFiles cache —
the same rule as its `file://` requests) and, on iOS, an encrypted project's in-memory files (`astryx-sealed://`).
The host app's package, `res/raw`, packaged assets and files are refused (`not-allowed`, decided before any existence
check, so a project cannot probe for an app file); `http(s)` is fetched only from the project's own server. Android
serves an encrypted project no asset files at all (its sealed load carries the single-file bundle only), so there is
nothing to read there. A binary before AstryxFiles 4 rejects with `unsupported`.

<!-- api:readBundledAsset -->

```ts
interface ReadBundledAssetOptions {
  /** `utf8` (default) or `base64` (binary data). */
  encoding?: 'utf8' | 'base64';
}

type BundledAssetErrorCode =
  /** Not the running bundle's own asset (a path outside it; the host app's asset from a hosted project; another server). */
  | 'not-allowed'
  /** The bundle has no such asset. */
  | 'missing'
  /** Not an asset: not a module number or `{uri}`, or a URI the read cannot parse. */
  | 'invalid-asset'
  /** An encoding other than `utf8` or `base64`. */
  | 'invalid-option'
  /** Not valid UTF-8 (read it as `base64`). */
  | 'invalid-data'
  /** The file could not be read. */
  | 'io'
  /** The asset's server did not answer, or answered outside 2xx (the `fetch` route). */
  | 'network'
  /** No native module here (the web, Jest). */
  | 'no-module'
  /** The binary predates the read (AstryxFiles before revision 4). */
  | 'unsupported'
  /** Anything else. */
  | 'error';
```

<!-- /api -->

### `AstryxFilePicker`

Entry: `.` · iOS, Android · device spec 2 · engine: implemented.

<!-- api:AstryxFilePicker -->

```ts
interface AstryxFilePickerApi extends AstryxCapability {
  /** The sources this device offers now, in menu order (empty without the native module). */
  sources(): FilePickerSource[];
  /** Presents one system picker and resolves once; `events.onLoading` reports a download in progress. */
  pick(
    request: FilePickerRequest,
    events?: FilePickerEvents,
  ): Promise<PickFilesResult>;
}

interface FilePickerRequest {
  readonly source: FilePickerSource;
  /** Several files at once. */
  readonly isMultiple?: boolean;
  /** Most files the photo picker may return; 0 (the default) is the platform's own limit. */
  readonly limit?: number;
  /** `photos`: which media to offer (the camera takes photos). */
  readonly media?: FilePickerMedia;
  /** The HTML `accept` attribute's rules — `.pdf`, `image/*`, `application/pdf` — as a comma-separated string or a list: `files` filters by them; `photos` offers the media they allow. */
  readonly accept?: string | readonly string[];
  /** The calling surface's root tag (useSurfaceRootTag): the picker presents over that surface. */
  readonly rootTag?: number;
}

type PickFilesResult = AstryxResult<
  {files: readonly PickedFile[]},
  FilePickerReason
>;

type FilePickerReason =
  | 'unsupported-source'
  | 'no-window'
  | 'busy'
  | 'permission-denied'
  | 'restricted';
```

<!-- /api -->

**Engine.** Photos and files, no camera (as on the Simulator). The window opens a native open panel filtered as the
request says (several files when `isMultiple`, at most `limit`); headless, a pick takes the next `--pick-image <file>`
or a script's `{"do": "pickImage", "path": …}` (`"cancel": true` closes it). The file is passed as a `file://` URI,
not copied. Traced as `filePicker.open` / `filePicker.result`.

The library's FileInput (and any app code through `useFilePicker()`) calls `AstryxFilePicker`.
`AstryxFilePicker.pick(request, {onLoading})` resolves once with `{files}` (each
`{uri, name, size, type?}`, never an empty list), `{cancelled: true}` or `{unavailable: true, reason, message?}` and
never rejects; `AstryxFilePicker.sources()` lists what the device offers (iOS reads the camera's availability once, on the
main queue, when the module is created). One picker at a time (`busy`). `onLoading` reports the phase after the picker closed while its items still load.

| Source             | iOS (`ios/filePicker/`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Android (`AstryxFilePickerModule.kt`)                                                                                                                                                                                                                                                                                                                       |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `photos`           | `PHPickerViewController` (out of process: no photo library permission); images, videos or both from `accept`; `selectionLimit` 1, the room left under `maxFiles`, or 0; ordered selection (iOS 15+); assets in their most compatible form (`.compatible`: HEIC arrives as JPEG)                                                                                                                                                                                                                                                                                      | The Photo Picker (`PickVisualMedia` / `PickMultipleVisualMedia`); on API 30–32 without it, Play services' back-port (the manifest asks for it), else AndroidX opens the document picker                                                                                                                                                                     |
| `camera`           | `UIImagePickerController` (`.camera`), photos only (recording video would also need a microphone purpose string), offered only where a camera exists (never on the simulator), where the app declares `NSCameraUsageDescription` (the one shared camera purpose string; without it a core-only app never sees the source and `pick({source: 'camera'})` answers `unsupported-source` naming the key, instead of iOS killing the app when the camera opens) and where `accept` allows images; camera access asked first; saved as JPEG (`Photo <date> at <time>.jpg`) | Not offered: a system camera result needs a FileProvider and, when the app declares `CAMERA`, the runtime permission; `pick({source: 'camera'})` answers `unsupported-source` saying so                                                                                                                                                                     |
| `files`            | `UIDocumentPickerViewController(forOpeningContentTypes:asCopy: true)`; UTTypes from `accept` (`image/*` → `.image`, `video/*` → `.movie`, `audio/*` → `.audio`, `text/*` → `.text`, exact types by MIME, `.ext` by extension; none → `.item`); multiple selection when asked                                                                                                                                                                                                                                                                                         | Storage Access Framework (`OpenDocument` / `OpenMultipleDocuments`) with the MIME types of `accept` (extensions through `MimeTypeMap`; none → `*/*`); takes a persistable read grant when the provider offers one                                                                                                                                           |
| Result             | each file copied to `tmp/AstryxFilePicker/<uuid>/<name>`, returned as a `file://` URL; size from the file, type from its UTType                                                                                                                                                                                                                                                                                                                                                                                                                                      | the granted `content://` URI as it is; name and size from `OpenableColumns`, type from the ContentResolver                                                                                                                                                                                                                                                  |
| Loading            | the photo picker closes as soon as the person chooses (Apple's pattern), then the items load and copy; `onLoading` fires once and FileInput shows a spinner until the pick settles (a long video never leaves a frozen picker)                                                                                                                                                                                                                                                                                                                                       | not used: a granted URI's metadata is read at once                                                                                                                                                                                                                                                                                                          |
| Dismissal          | Cancel, or a swipe down (the presentation delegate) → `cancelled`; resolves after the picker has gone                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Back → `cancelled`                                                                                                                                                                                                                                                                                                                                          |
| Activity recreated | —                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | the launching activity is held weakly. When a recreated activity resumes ("Don't keep activities", a font or locale change), the pick is registered again under its saved key and the new registry delivers its result; with none it resolves `cancelled`. A new pick while the old pick's activity is gone resolves that one `cancelled` instead of `busy` |

Reasons: `no-module` (no native side), `unsupported-source` (the camera on a simulator, in an app without
`NSCameraUsageDescription`, or on Android; `message` says which — the platform answers it at once, without UI),
`no-window`, `busy`, `permission-denied` / `restricted` (camera), `error` (a load or copy failed; `message` says why).
`AstryxFilePicker.pick(request, events?)` resolves an `AstryxResult`: `{ok: true, files}` (never empty), `{ok: false,
reason: 'cancelled'}` when the person backs out (not an error), or one of the reasons above (`no-module` without the
module). The first build's `{files} | {cancelled} | {unavailable}` shape (`FilePickerResult`) is gone:
the library's `useFilePicker().pick` resolves this same result.
Only file metadata crosses into JavaScript; the bytes stay on disk for the app to read or upload. iOS temporary copies
can be cleared by the system when the app is not running: an app that keeps files must move them.

Evidence: Jest over a mocked module (`src/filePicker/filePicker.test.ts`) and the library's FileInput tests over a fake
engine; on the iOS simulator the source menu, the photo picker, the document picker and the picked list (the camera
needs a device and is unverified); Android a Release build. Not device qualification.

### `AstryxDatePicker`

Entry: `/controls` (capability `controls`, opted in) · iOS (the picker view), Android (Material dialogs) · device spec 2 (Android module) · engine: the iOS
view is implemented (`datepicker.rs`); the Android dialogs are not modelled yet.

<!-- api:AstryxDatePicker -->

```ts
interface AstryxDatePickerApi extends AstryxCapability {
  /** Shows the Material date picker dialog. */
  openDate(request: OpenDateRequest): Promise<OpenDateResult>;
  /** Shows the Material date range picker dialog. */
  openDateRange(request: OpenDateRangeRequest): Promise<OpenDateRangeResult>;
  /** Shows the Material time picker dialog. */
  openTime(request: OpenTimeRequest): Promise<OpenTimeResult>;
}

type DatePickerReason = 'invalid-value' | 'unavailable';
```

<!-- /api -->

**Engine.** The iOS compact pill opens UIKit's popover look-alike: a 320 pt glass panel above (lower half) or below
(upper half) the pill, the inline calendar (wheels for time); a day commits and closes it, `onEditingChange` reports
open and closed; wheels spin, fling and land on a row, then send `onValueChange` clamped to the bounds. Days answer to
their VoiceOver labels and ISO dates. With `--platform android` the MaterialDatePicker dialog look-alike draws, but the
`AstryxDatePicker` module's dialogs are not driven yet.

The library's DateInput, TimeInput, DateTimeInput and DateRangeInput resolve core's `presentation` (the library's default
`adaptive-bottom-sheet` draws the Astryx picker; a theme's `native.presentation`, the provider's `nativePresentation` or
the prop asks for `native`/`adaptive-native`; core's legacy `nativePicker` maps onto it) through the library's presentation seam and ask the controls
package (`AstryxPlatform.capability('controls')`: `datePickerView()`, `AstryxDatePicker`, `AndroidDatePicker`,
`AndroidDateRangePicker`; the library's `hosts/controls.tsx` composes them) for a native picker, available when the
native side is linked; elsewhere (Jest, the web, Expo Go, no pod or Gradle module) the probe answers no and the library
draws its Astryx field (bottom-sheet calendar, typed time field). Rules the library applies first:
a calendar other than gregory/iso8601, `hasSeconds`, an increment the picker cannot step by, a TimeInput min/max on
Android, DateRangeInput presets or span limits, and an InputGroup keep the Astryx surface (an explicit `native` warns in
development).

|                | iOS (`ios/datePicker/`)                                                                                                                                                                                                                                                                                                                       | Android (`AstryxDatePickerModule.kt`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Control        | `AstryxDatePicker` Fabric view (`AstryxDatePicker.mm`) hosting `AstryxDatePickerContentView` (`AstryxDatePickerView.swift`): one `UIDatePicker`, or a button drawn like its compact pill                                                                                                                                                      | A Turbo native module showing `MaterialDatePicker` (date, range) and `MaterialTimePicker` as dialog fragments from the Astryx field (the library's `renderField`)                                                                                                                                                                                                                                                                                                                                                            |
| DateInput      | the compact pill in the field row (`pickerStyle: 'compact'`, default); no value: a placeholder pill that opens the inline calendar in a native sheet (the library's BottomSheet through the presentation host) with Cancel and Done; `inline` / `wheels` open that picker in the sheet                                                        | MaterialDatePicker (its pencil switches to keyboard entry)                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| TimeInput      | the compact time pill; the sheet shows the wheels (or a time list under `inline`)                                                                                                                                                                                                                                                             | MaterialTimePicker (dial, keyboard entry); only `increment` 1 and no min/max (the dialog takes no bounds; a bounded TimeInput keeps the typed field)                                                                                                                                                                                                                                                                                                                                                                         |
| DateTimeInput  | one picker in `dateAndTime` mode (the system draws two pills)                                                                                                                                                                                                                                                                                 | the date dialog, then the time dialog                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| DateRangeInput | a pill that opens a sheet with Starts and Ends rows of compact date pickers (the Calendar app's event editor; iOS has no range picker); the end's minimum is the start, and a start past the end moves the end                                                                                                                                | `MaterialDatePicker.Builder.dateRangePicker()`                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Props          | mode, ISO value and bounds (`minimumDate`/`maximumDate`), locale (with `hourCycle` from hourFormat via `Locale.Components`, iOS 16+), `calendar.firstWeekday` from weekStartsOn, `minuteInterval`, `tintColor` = Astryx accent, `overrideUserInterfaceStyle` from the Astryx mode, the field's accessible name and hint on the picker or pill | ISO value and bounds (`CalendarConstraints` start/end + forward/backward validators), first day of week, title = label, Done/Cancel words, 12/24 h from hourFormat or the device                                                                                                                                                                                                                                                                                                                                             |
| Values         | ISO wall-clock strings through a Gregorian calendar in the device time zone (`DateComponents`), never UTC; a date-only value stays date-only                                                                                                                                                                                                  | MaterialDatePicker's UTC-midnight selection converted with a UTC calendar both ways, so a date never shifts a day                                                                                                                                                                                                                                                                                                                                                                                                            |
| Feedback       | the wheels tick (`system`); the compact pill's calendar and the inline calendar play nothing (`none`), so the library plays `select` on the commit                                                                                                                                                                                            | the dialogs play nothing (`none`): the library plays `select`                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Look           | system chrome tinted with the accent (the accent and the mode are all of the theme that reaches it: [Theme tokens that reach the native components](#theme-tokens-that-reach-the-native-components))                                                                                                                                          | the package's dialog themes (`res/values/astryx_date_picker.xml`: a Material 3 dialog theme plus the picker overlays' items, since an AppCompat app theme cannot inflate Material components) with every colour role from the Astryx default (Neutral) accent (`astryx_date_picker_colors.xml`, light and night); day/night from the app configuration; a theme switched at run time does not reach them (theme resources only): no theme token reaches the dialogs, and an app's token override says so once in development |

The JS side sizes the iOS view from its `onPickerSize` event (the pill's fitting size, the inline calendar's height) and
places the library's clear button beside the pill (UIDatePicker cannot be empty). Fabric recycles the iOS view:
`prepareForRecycle` resets its content (value, mode, limits, locale, the pill, an open compact-picker editing session,
the reported size), so a reused view never shows a previous instance's state and reports its size again on the next
mount. Evidence: Jest over a host stub and a
mocked module (`src/datePicker/datePicker.test.tsx`) and the library's seam tests; iOS simulator captures (Release
build); Android a Release build only. Feel (haptics), VoiceOver reading of a labelled `UIDatePicker`, Dynamic Type at the
largest sizes and the Material dialogs on a device are unverified.

### What this binary has (`AstryxPlatformInfo`)

`AstryxPlatformInfo.packageVersion` is this package's version (its package.json `version`, the source a host's loader
check reads); `AstryxPlatformInfo.app` is the host app's `{version, build, identifier, installedAt?}` from the constants (iOS
`CFBundleShortVersionString` / `CFBundleVersion` / bundle identifier; Android `versionName` / `versionCode` as a string /
package name; the preview engine reports its host's values), for an update check or an About screen. `installedAt`
(module version 4) is when this binary was installed, ISO 8601 in UTC — iOS: the creation date of the bundle container
(the `.app`'s parent, which every install, update and development reinstall creates afresh; the `.app` itself, which may
carry the archive's dates, is the fallback); Android: `PackageInfo.lastUpdateTime` (set by every install or update, unlike
`firstInstallTime`) — what an update provider compares a build's publish time with for a binary without a
comparable build number; undefined on a revision-3 binary, when the date could not be read, and in a hosted project's
runtime (a project is not told the host's install time).
`await AstryxPlatformInfo.get()` answers each native component's revision (`components.AstryxWebView === 4`), the
per-platform differences as data (`features`: `datePicker.dialogModule` is
Android's, …, each with a note), self-checks of the private React Native, UIKit and Android touchpoints the package
leans on (`compat`), and the calling runtime's namespace. `AstryxPlatformInfo.supports(name)` reads a feature after the
first `get()` (`name`: a `PlatformFeature`, generated from the native feature tables). `AstryxPlatformInfo.contractFeatures` lists, synchronously from the constants, the
named contract features this binary has (`['AstryxStackHost.pop-start', …]`; the names this package declares are the
`ContractFeature` type, generated from `platform/contracts/features.json`); null without the module and on an
epoch-0 binary. `AstryxPlatformInfo.componentRevision(name)` reads a component's revision synchronously from the
constants (module version 3; an older binary answers from the last `get()`, else null), and
`hasComponentRevision(name, min)` gates a feature on it with no first render on the old behaviour. The native tables are kept at the specs' revision, 1, by `src/platformInfo/platformInfo.test.ts` and the contracts generator. **Engine (the contract):** version 1 with the `components` constant (epoch 1), platform `ios`, the components it draws at their revisions, the iOS feature table with the engine's own answers, no compat checks, and `app` with the engine host's own values.
No module does UIKit or system work at creation: the network monitor starts on the first `getState`, the file
picker reads the camera on its first `getSources`.

**Launch (module version 5).** An on-device number for an app's own diagnostics screen. Nothing in the platform sends
it anywhere.

|                                                 | iOS                                                                                                                                                                                                                                                                                                                                                                                                     | Android                                                                                                        |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `launch.processStartedAt` (constants, epoch ms) | `kinfo_proc.p_starttime` from `sysctl` (`KERN_PROC_PID`: this process's own record)                                                                                                                                                                                                                                                                                                                     | `Process.getStartElapsedRealtime()` placed on the wall clock (`currentTimeMillis` less the elapsed time since) |
| `launch.isPrewarmed`                            | `ActivePrewarm` is `1`: iOS ran the process ahead of the person opening the app, so `processStartedAt` is the prewarm time, minutes or hours before the tap. Count such a launch from a later instant: the first window, as a native reference app does, or a JavaScript-side mark such as React Native's startup. Never count it from `processStartedAt`; the platform derives no open duration itself | always false                                                                                                   |

- **Failures.** A hosted project's runtime gets no `launch` (the host's process is not a project's to read), nor does a
  revision-4 binary. When the system does not answer, `launch` is null.
- **Privacy manifest.** This read is no required-reason API: `sysctl` for the process record, not boot time.
- **Testing.** The `'current'` fake reports a process started at 2026-01-01T00:00:00Z (`MOCK_PLATFORM_LAUNCH`).

### `AstryxAppearance`

The app's own light / dark choice, kept natively so it is in force from the first frame of every launch.

```ts
await AstryxAppearance.setOverride('dark'); // saved, and the app's windows turn dark now
AstryxAppearance.getOverride(); // 'dark': synchronous, read once at launch
await AstryxAppearance.setOverride('system'); // forgotten: the app follows the system again

await AstryxAppearance.setOverride('dark', {persist: false}); // this run only: the windows turn dark, nothing saved
AstryxAppearance.getOverride(); // still the saved choice
await AstryxAppearance.setOverride(AstryxAppearance.getOverride()); // back to the saved choice

// The first render agrees with the first frame, a launch link's mode included:
const mode =
  AstryxAppearance.getRunOverride() ?? AstryxAppearance.getOverride();
```

<!-- api:AstryxAppearance -->

```ts
interface AstryxAppearanceApi extends AstryxCapability {
  /** The saved choice: 'system' when none is saved, in a hosted project's runtime, or without the module. */
  getOverride(): AppearanceOverride;
  /** This run's own override (a `persist: false` change, or the opted-in launch link's), or null when the saved choice is in force — also on a binary without the method, in a hosted project's runtime and without the module. */
  getRunOverride(): AppearanceOverride | null;
  /** Applies `override` to the app's windows now and saves it natively, so every later launch starts in it (`system` forgets the choice). */
  setOverride(
    override: AppearanceOverride,
    options?: AppearanceOverrideOptions,
  ): Promise<AppearanceOverrideResult>;
}

type AppearanceOverride = 'light' | 'dark' | 'system';

type AppearanceOverrideReason = 'invalid';
```

<!-- /api -->

- **Why native.** A choice the JavaScript applies reaches the screen only after the bundle runs. With a saved choice
  opposite the system, the window and the status bar glyphs started in the system's style and cross-faded about 0.3 s
  later (the doc app's saved Light/Dark). The generated shell now applies the saved choice before the
  window is shown.
- **iOS.**
  - Kept as the word `light` or `dark` in `Application Support/AstryxAppearance/override` (no file: `system`). A plain
    file, as the platform's other records: no user defaults, so no required-reason API. It is backed up with the
    app's container unless the app's `ios.backup` is `none`.
  - The shell (`AstryxSceneDelegate`, revision 2) sets it as the window's `overrideUserInterfaceStyle` before React
    Native makes the window key, and before `configureWindow:`, which can still change it. Once the window is key it
    has the status bar read the root controller again, without animation.
  - The status bar: the root controller (`AstryxRootViewController`), while nothing registered decides, answers an
    explicit content colour for the window's style (its override, or the style it inherits), never UIKit's automatic
    default. Measured on iOS 26.2 (2026-11-12): with the automatic default the clock and icons kept the launch screen's
    colour and faded over ~0.5 s; with the explicit answer they are right from the first app frame, with a saved choice
    or without, and follow a live system switch within the same frame.
  - `setOverride` keeps the choice and sets the app's own windows of every connected scene at once: normal-level
    windows only, never a hosted project's window (its appearance is the project's), the host's chrome window (it
    follows the app window) or a system window at another level. `Appearance` and `useColorScheme` then report the chosen
    scheme, inside a full-screen presentation too (the presentation host's relay).
  - React Native's own `Appearance.setColorScheme` writes the same windows' style: at runtime the last of the two to
    write wins, and the saved choice is applied again at the next launch. Use one of the two.
- **Android.** Kept as the word in `<noBackupFilesDir>/AstryxAppearance/override`, so Auto Backup never carries it. The
  platform's start step (`AstryxPlatformInitializer`, at process start, before any activity builds its first
  configuration) makes the saved choice AppCompat's default night mode, so every activity's first frame and the system
  bar glyphs are in it with no extra configuration pass; `setOverride` sets AppCompat's default night mode at once, the
  lever React Native's own `Appearance.setColorScheme` uses.
- **This run only (`{persist: false}`, contract revision 2).** For a choice that must not outlive the run (a deep link's
  `mode=`, a demo). It applies to the same windows at once, exactly as a saved change, but writes nothing: on iOS no
  file and no user defaults (a window opened later in the run starts in it, from memory); on Android no file and no
  `UiModeManager.setApplicationNightMode` (the system keeps that across launches on Android 12+), only AppCompat's
  default night mode, which lives in the process, so the activities, their system bars and open Modal / sheet windows
  follow. `getOverride()` keeps answering the saved choice; a new process (a cold start, or the system ending the app in
  the background) starts in the saved choice. There is no separate restore: `setOverride(getOverride())` re-applies
  the saved choice (and saves the same value again; idempotent), and any saved change forgets the run's own. A binary
  at revision 1 would save it, so there `persist: false` answers `unsupported` and changes nothing; `persist` defaults
  to `true`.
- **The launch link (opt-in).** A link such as `myapp://storybook?mode=dark` reached the
  JavaScript only through `Linking.getInitialURL`, so a cold start drew its first frames (the window background, the
  bar glyphs) in the saved choice and switched once the JavaScript applied the link's mode. An app opts in by naming the
  query parameter: the config plugin's `appearance.launchLinkParameter` (in app.json, or the package.json `astryx`
  block: `"appearance": {"launchLinkParameter": "mode"}`), written as Info.plist `AstryxAppearanceLaunchLinkParameter`
  and the Android `<application>` meta-data `org.astryx.platform.appearance.launchLinkParameter`. Then a link on one of
  the app's own schemes whose parameter is exactly `light`, `dark` or `system` is applied natively exactly as
  `setOverride(value, {persist: false})`: on Android in `AstryxReactActivity` before `super.onCreate` (AppCompat
  builds the activity's first configuration in it) and in `onNewIntent`, ACTION_VIEW only, for a URL an intent filter
  of the app's own package opens, AppCompat's default night mode only (no store write, no
  `UiModeManager.setApplicationNightMode`); on iOS in `AstryxSceneDelegate` from the scene's connection URLs before the
  window is shown, and for each URL the scene opens later, for a scheme in the app's `CFBundleURLTypes`. Nothing is
  saved: a plain launch afterwards starts in the saved choice. No opt-in, another scheme or another value: nothing
  happens. `getRunOverride()` (synchronous) answers the run's own override, so the first render agrees with the
  first frame; the app still handles the link itself (its route). The generated shell only: another shell's activity and
  app delegate do not read the link.
- **Not covered.** The launch screen (iOS) and the splash (Android) are drawn by the system from the system's style
  before any app code runs; the first frame of the app's window is the first that follows the choice. **Known limit,
  Android 12+ splash:** the system's starting window is drawn by the system server before (or while) the app's
  process starts, from the app's theme resolved with the system's configuration and the per-app night mode the system
  persisted (`UiModeManager.setApplicationNightMode`, which a saved choice hands over). A run-only mode (`persist:
false`, the launch link's) is never handed over, so the splash keeps the saved choice (or the system's): it cannot
  follow a launch link without persisting it. The system bars inherit the starting window's look for a moment too:
  measured on an API 36 emulator (2026-11-17, system light, `?mode=dark`), the first app frame's window is dark but
  the status-bar glyphs turn light about 330 ms later and the navigation handle about 500 ms later; a warm link (no
  starting window) flips the glyphs on the same frame as the content. With a saved choice the splash, the bars and
  the window agree.
- **Answers.** `invalid` for a value outside `light` / `dark` / `system` (checked in JavaScript, and by the native side
  for a newer JavaScript's value). A hosted project's runtime gets `not-allowed`, and its `getOverride()` reads
  `system`: the host app's appearance is not a project's to read or change. Without the module: `getOverride()` reads
  `system` and `setOverride` answers `no-module`.
- **Engine.** Implements `getRunOverride` (from its run-only override), `persist: false` (applies without saving) and simulates the launch link for the app's own schemes, cold and warm, run-only.
- **Hosted projects:** `ui`. The module refuses a project's runtime itself.
- **Testing.** `mockPlatform({appearance: 'current'})` (in `mockCoreCapability()`) keeps the choice in memory: `system`
  until `setOverride`, or `scriptAppearanceOverride(value)` for a choice an earlier launch saved. `persist: false` leaves
  the saved choice; `appearanceInForce()` reads what the fake's windows show. `getRunOverride()` answers the last
  `persist: false` value (null after a saved change); `scriptAppearanceLaunchLink(value)` starts the run as if from the
  app's launch link (null forgets it).

Evidence: Jest (`src/appearanceOverride/appearanceOverride.test.ts`: the default save, `persist: false` keeping
`getOverride()`, the restore, the revision-1 `unsupported`); XCTest (`ios/Tests/AstryxAppearanceTests.mm`: the
file round trip, `system` removing it, unknown words reading `system`, the window style the shell sets, a run-only
change on every window with the file and user defaults untouched); a JVM test (`AstryxAppearanceRuleTest.kt`: a
run-only change never writes the store or calls the system's per-app night mode; `AstryxLaunchLinkAppearanceTest.kt`:
the launch link's parsing — the opt-in, ACTION_VIEW, the app's own URLs only, the three values — and its change never
writing the store or calling the system's per-app night mode); XCTest for the launch link (URL parsing against
`CFBundleURLTypes`, the run-only apply, no file or user defaults write); first-frame captures with a saved dark and
light choice: unverified until they are taken.

### `AstryxAccessibilitySettings`

<!-- api:AstryxAccessibilitySettings -->

```ts
interface AccessibilitySettings {
  /** Reduce Transparency (iOS). */
  readonly isReduceTransparency: boolean;
  /** Increase Contrast (iOS darker system colours; Android high text contrast, fallback only). */
  readonly isIncreaseContrast: boolean;
  /** Reduce Motion (iOS; Android: animations off, fallback only). */
  readonly isReduceMotion: boolean;
  /** Reduce Motion's Prefer Cross-Fade Transitions (iOS 14+): the OS's own `prefers*` name. */
  readonly prefersCrossFadeTransitions: boolean;
  /** Bold Text (iOS). */
  readonly isBoldText: boolean;
  /** Reduce Bright Effects (iOS 26.4+; module only). */
  readonly isReduceBrightEffects: boolean;
  /** Show Borders (iOS 26.1+; Button Shapes before; module only). */
  readonly isShowBorders: boolean;
}

interface AstryxAccessibilitySettingsApi extends AstryxCapability {
  /** The settings now, from the module (`no-module` without it: the fallback snapshot is not the module's answer). */
  getSettings(): Promise<AccessibilitySettingsResult>;
  /** The latest snapshot (synchronous): the module's constants while nothing subscribes, the followed values while something does. */
  current(): AccessibilitySettings;
  /** Each change of the snapshot (not the current one); returns the unsubscribe function. */
  subscribe(listener: (settings: AccessibilitySettings) => void): () => void;
}
```

<!-- /api -->

The system display settings native glass and system bars follow on their own, as one snapshot, so drawn chrome can
follow them too. `useAccessibilitySettings()` returns the snapshot and re-renders on each real change (the shape
`usePlatformAppearance()` and `useSafeAreaInsets()` return theirs in); `AstryxAccessibilitySettings.current()` reads it
synchronously and `subscribe(listener)` follows it. The library's `AstryxProvider` reads it once and hands the booleans
to `useAstryx()`.

| Key                           | iOS API                                                                                                 | Since                   |
| ----------------------------- | ------------------------------------------------------------------------------------------------------- | ----------------------- |
| `isReduceTransparency`        | `UIAccessibilityIsReduceTransparencyEnabled`                                                            | —                       |
| `isIncreaseContrast`          | `UIAccessibilityDarkerSystemColorsEnabled` (Settings: Increase Contrast)                                | —                       |
| `isReduceMotion`              | `UIAccessibilityIsReduceMotionEnabled`                                                                  | —                       |
| `prefersCrossFadeTransitions` | `UIAccessibilityPrefersCrossFadeTransitions` (Reduce Motion's sub-switch; the OS's own `prefers*` name) | iOS 14                  |
| `isBoldText`                  | `UIAccessibilityIsBoldTextEnabled`                                                                      | —                       |
| `isReduceBrightEffects`       | `AXReduceHighlightingEffectsEnabled` (Accessibility framework; Settings: Reduce Bright Effects)         | iOS 26.4 (false before) |
| `isShowBorders`               | `AXShowBordersEnabled` (Settings: Show Borders); `UIAccessibilityButtonShapesEnabled` before 26.1       | iOS 26.1                |

- **iOS.** One process-wide record of the snapshot, seeded on the main queue at launch (core's load-time registration
  runs the seed on the main queue's first turn, as `AstryxSafeArea`'s: the settings are read and their observers
  installed before any JavaScript has run) and kept current by observers of each setting's notification (and of
  returning to the foreground); the constants answer it from any thread under a lock, with a main-queue hop only for a
  read before the seed ran (the launch measure `astryx.launch.accessibility-settings-constants` shows which path a run
  took). Nothing runs at module creation. The
  constants carry the snapshot (`initialSettings`), so the first frame is drawn right; each runtime's module then emits
  `onSettingsChange` only when the record differs from the last snapshot it reported (a burst of notifications is one
  event, and a change between the constants read and the first observation is still sent).
- **Without the module** (the web, Jest, an older binary, Android today) `isAvailable()` is false and `getSettings()`
  answers `no-module`. The snapshot is then React Native's `AccessibilityInfo` — a degraded answer, never presented as the
  module's: Reduce Motion, Reduce Transparency, Increase Contrast (iOS darker system colours; Android high text
  contrast), Bold Text and Prefer Cross-Fade Transitions (read once: React Native has no event for it). Reduce Bright
  Effects and Show Borders stay false.
- **Not here: Liquid Glass's Clear / Tinted appearance** (iOS 26.1). No public API reports the person's choice
  (`UIGlassEffect` takes an app-chosen style; nothing reads the setting), so `NativeGlassView` follows it — the system draws
  it — and drawn glass keeps the app's variant and tint.
- **Android.** No native module yet: the fallback answers. Bold Text (`Configuration.fontWeightAdjustment`, Android 12+)
  and a reduce-transparency equivalent are not read.
- **Known to change (0.2).** An Android module (font weight adjustment, the transition animation scale, high-contrast
  text) replaces the fallback there. The fallback's Android meanings (`isIncreaseContrast` = high text contrast,
  `isReduceMotion` = animations off) are the documented interim, not the contract.
- **Failures.** `getSettings()` answers `no-module` without the module, `unsupported` on a binary without the method and
  `unavailable` (`AccessibilitySettingsReason`) when the module was torn down during a reload.
- **Engine.** Not simulated yet: the engine answers through the fallback until its toggles land (a toggle per setting, each
  emitting `onSettingsChange` with the whole snapshot and the matching AccessibilityInfo event).
- **Hosted projects:** `ui` (read-only, no app data).
- **Testing.** `mockPlatform({accessibilitySettings: 'current'})` reports every setting off until
  `scriptAccessibilitySettings({...})` changes some (it also delivers `onSettingsChange`; wrap it in `act()` when a
  mounted component follows the settings).

Evidence: Jest (`src/accessibilitySettings/accessibilitySettings.test.tsx`); the iOS 26.2 Simulator, with the platform on (Reduce Transparency, Increase Contrast and Bold Text change the library's chrome as described; under Show Borders the system outlines glass and underlines its bar button titles, the platform's glass view included; the drawn outline and underline are fitted to that, and are Jest evidence only); what iOS reports and draws for each setting
is Simulator evidence, not device qualification.

### `AstryxWebViewInfo`

Entry: `/web` (capability `web`, opted in) · iOS, Android · device spec 3 · engine: absent (`supports` answers false for every feature while
the web view plugin honours sessions and the channel).

<!-- api:AstryxWebViewInfo -->

```ts
interface AstryxWebViewInfoApi extends AstryxCapability<WebViewFeature> {
  /** Whether this binary's web view has `feature` (by its revision). */
  supports(feature: WebViewFeature): boolean;
}
```

<!-- /api -->

The web view's behaviour revision as a constant: 2 embedded sessions and hardening, 3 user agent, external links,
first-render errors. It moves into `AstryxPlatformInfo` when that module lands.

### `AstryxWebData`

Entry: `/web` (capability `web`, opted in) · iOS, Android · device spec 3 · engine: absent (the engine keeps a page's
data in memory; nothing outlives the process). Design: `docs/architecture/web-storage-policy.md` (the page store section);
the network caches: `docs/architecture/http-cache-policy.md`.

<!-- api:AstryxWebData -->

```ts
interface AstryxWebDataApi extends AstryxCapability {
  /** Empties the runtime's page store now: its cookies, web storage (Local Storage, IndexedDB, the Cache API, service worker registrations) and HTTP cache — and, for the app's runtime, what pages left in the platform's default web store before the page store existed (its storage and cache, on Android its HTTP-auth credentials too; never its cookies). */
  clear(): Promise<WebDataClearResult>;
  /** Sets how long the page store lives (`WebDataPolicy`); `unavailable` where this device has no WebView. */
  setPolicy(policy: WebDataPolicy): Promise<WebDataPolicyResult>;
}

interface WebDataPolicy {
  /** When the last of the runtime's shared-store web views closes, the page store is cleared as `clear()` does — and at the next process start, before any page could show, when the process ended with one still open (a restored backup included). */
  readonly clearsWhenLastViewCloses: boolean;
}

type WebDataReason = 'unavailable';
```

<!-- /api -->

The calling runtime's **shared** web data — what its web views keep in the shared store: the app's default store, or a
Hosted project's own (iOS 17+ a data store by identifier; Android the project's WebView profile) — and how long it
lives. The target is the iPhone's behaviour for a page: nothing of it after its screen.

- **`clear()`** empties the store now, on the main thread: iOS `WKWebsiteDataStore`'s every data type since the distant
  past; Android `WebStorage.deleteAllData()`, a throwaway view's `clearCache(true)` (the HTTP cache is per profile and
  reachable only through a view) and `clearFormData()`, `CookieManager.removeAllCookies` then `flush()`,
  `WebViewDatabase.clearHttpAuthUsernamePassword()`; a project's profile through its own cookie manager and web storage.
  The result follows the platform's completion. Live web views keep running over the emptied store (the caller's
  word: sign-out, a settings action). Ephemeral views (`isEphemeral`: a store of their own) are not touched.
  `AstryxStorage` and `AstryxFiles` have their own clears. **The app's network cookie jar is
  never cleared** (version 2, web view revision 9, `docs/architecture/web-storage-policy.md`, the page store section): the app's
  shared-store page views live in a page store of their own — Android the WebView profile `astryx-app-pages`, iOS 17+
  a data store by identifier — and the clear empties that store plus what pages left in the platform's default store
  before revision 9 (its storage and cache; Android's HTTP-auth entries) and never that store's cookies, which are
  React Native's jar (`fetch`). Version 1 cleared the jar with the rest (a cookie-based network
  session was signed out by its last page's close); a binary before revision 9 still does — `useWebViewSupports('pageProfile')`
  tells. Where the device cannot keep the stores apart (`pageProfile` false: Android without `MULTI_PROFILE`, iOS
  before 17) the pages run in the default store with no page storage and the clear spares its cookies, logged once.
  A hosted project's clear is the project's own store, which its `fetch` shares by design. The app's runtime: every
  runtime the project host did not register (the app's bundle, an over-the-air bundle, a dev-server bundle). Android's
  HTTP-auth clear is the default profile's only (a profile's entries live with it, which WebView offers no clear for);
  WebView keeps no form data since API 26.
- **The app's network caches go too** (version 3, `docs/architecture/http-cache-policy.md`): in the app's runtime
  `clear()` also empties what the runtime's network layer cached — the HTTP cache React Native's `fetch`,
  `XMLHttpRequest` and remote images share (iOS the app runtime's own URL cache, `AstryxAppHTTPCache`, never
  `NSURLCache.sharedURLCache`; AstryxFiles' downloads too; Android React
  Native's OkHttp cache, `<cacheDir>/http-cache`) and the image caches (iOS React Native's decoded-image memory cache;
  Android Fresco's memory caches and its main and small-image disk caches) — off the main thread, in parallel with the
  store, bounded at 5 s, and resolves `{ok: true, isHttpCacheCleared, isImageCacheCleared}`: `false` where a step
  failed or was still running at the bound (call again), `null` where the clear does not cover them (a hosted
  project's runtime, whose caches go with its data; a binary before version 3). The reasons are unchanged. The
  policy's automatic clear (below) stays the store's alone. An app that wants nothing of its HTTP cache on disk at all
  sets the shell manifest's `ios.httpCache` / `android.httpCache` to `memory` (Info.plist `AstryxHTTPCache`, meta-data
  `org.astryx.platform.httpCache`): memory-only from process start, as ephemeral URL sessions; Android's image pipeline
  then runs with Fresco's disk caches off.
- **`setPolicy({clearsWhenLastViewCloses: true})`** — the lifetime helper, per runtime namespace and for the process:
  the view manager counts the runtime's mounted shared-store web views (iOS: made, recycled, rebuilt, deallocated;
  Android: set up, dropped). The first one up writes a pending mark (iOS `Application Support/AstryxWebData/pending/<namespace>`,
  Android `files/AstryxWeb/web-data-pending/<namespace>`; backed up with the rest, so a restored container is swept
  too); the last one to go schedules the clear for the next main-thread turn, so a view replaced in the same frame (a
  `key` change) clears nothing; a clear that ends with no view up removes the mark. **At the next start** (iOS
  `UIApplicationDidFinishLaunching`; Android `AstryxWebStartup`, the content provider that also sweeps ephemeral
  profiles, once the main thread is idle) every namespace with a mark and no view up is cleared before any page could
  show, whether or not JavaScript sets the policy again; `setPolicy` on sweeps the same way; a container restored from
  a backup carries its marks and is swept at the first launch. On Android a
  view mounted before the first idle keeps its store until its own close (the sweep skips a namespace with a live
  view). Turning the policy off removes a pending mark (a store the app chose to keep is not swept). Off by default; a
  project's policy reaches only its own store. Sign-out is the app's own `clear()` — the platform has no sign-out notion.
  From version 2 the automatic clear, like `clear()`, leaves the app's network cookie jar alone.
- A binary before the module answers `no-module` / `not-linked` / `unsupported` as the house rules say; `unavailable`
  is a device without WebView or a module torn down during a reload.
- Evidence: the lifetime rule's vectors (iOS `ios/web/tests/AstryxWebDataLifetimeTests.mm`, Android
  `AstryxWebDataLifetimeTest.kt`, the same list); the page store rule (Android `AstryxWebStoreRuleTest.kt`: the profile
  per namespace, the fallback, the cache-on-close rule, the clear plans with the default profile's cookies off limits;
  iOS `AstryxWebDataLifetimeTests.mm`: the page store identifier apart from the default and project stores, an app
  view's WKWebView on it); the network caches (version 3: Android `AstryxAppCachesTest.kt` over a real OkHttp cache filled
  through a loopback server and Fresco's real disk cache — entries on disk before, none after; iOS
  `ios/Tests/AstryxHTTPCacheTests.mm` over the shared URL cache and the memory policy); what the clear reaches on a
  device is emulator and simulator evidence (the lane's report).

### `AstryxWebBundles`

Entry: `/web` (capability `web`, opted in) · iOS, Android (Android serves the registered folder from the private origin
`https://<name>.astryx-bundle.invalid/` through its web view's request interception — the page's events report the
same `astryx-bundle://<name>/…` URLs as iOS — behind the fail-closed network block, with the byte route answered on
the request's WebView I/O thread; `bundledOrigin` is claimed on Android from this module's version 2, after the
emulator proofs in the design doc) · device spec 2 (Android: `register`, `remove` over the app's assets; iOS reports 1) · engine: absent until the `system-webview` plugin registers the
scheme (the fidelity lane's wave; the view is absent on headless Linux as today). Design: `docs/architecture/web-bundled-origin.md`.

<!-- api:AstryxWebBundles -->

```ts
interface AstryxWebBundlesApi extends AstryxCapability {
  /** Declares a bundle: resolves its folder once and answers its origin; re-registering a name replaces it for views mounted afterwards. */
  register(options: WebBundleRegisterOptions): Promise<WebBundleRegisterResult>;
  /** Forgets the bundle (`ok` whether or not it existed); a view already showing it keeps its folder. */
  remove(name: string): Promise<WebBundleRemoveResult>;
  /** Answers a request of the byte route (one answer per request). */
  respond(response: WebBundleResponse): Promise<WebBundleRespondResult>;
  /** Appends a chunk to a streamed answer (`body: {isStream: true}`). */
  write(chunk: {
    readonly requestId: string;
    readonly base64: string;
  }): Promise<WebBundleRespondResult>;
  /** Ends a streamed answer. */
  end(request: {readonly requestId: string}): Promise<WebBundleRespondResult>;
  /** Requests of every bundle this runtime registered (the module's `onRequest` event); the returned function unsubscribes. */
  subscribe(listener: (request: WebBundleRequest) => void): () => void;
  /** Keeps `count` (default 1; no cap of the platform's own — the app chooses) loaded pages of the registered bundle `name` at `path` (default `/index.html`) ready for a `<NativeWebView source={{bundle: {name, path}}} warm />` to adopt (docs/architecture/web-bundled-origin.md "Warm pages"). */
  prewarm(options: WebBundlePrewarmOptions): () => void;
}

type WebBundleSource = {
  readonly bundle: {readonly name: string; readonly path?: string};
};

type WebBundleFolder = {readonly resource: string};

interface WebBundleRequest {
  /** Opaque, random, one answer each. */
  readonly requestId: string;
  /** The bundle the page belongs to. */
  readonly name: string;
  /** The path under `/_app`, percent-decoded, starting with `/` (no `..` or empty segments: the handler refused those already). */
  readonly path: string;
  /** The query string as the page sent it (`''` for none), not decoded. */
  readonly query: string;
  /** Whether the request carried a single `Range: bytes=…` header (a media element seeking; `rangeEnd` -1 means to the end). */
  readonly hasRange: boolean;
  readonly rangeStart: number;
  readonly rangeEnd: number;
}

type WebBundleBody =
  | {readonly text: string}
  | {readonly base64: string}
  | {readonly file: string}
  | {readonly isStream: true};

interface WebBundleResponse {
  readonly requestId: string;
  /** Default 200; 206 when `contentRange` is given, or when a `file` body answers a ranged request (the platform cuts it). */
  readonly status?: number;
  /** The body's media type (`application/json`); served with `X-Content-Type-Options: nosniff`. */
  readonly contentType: string;
  readonly body: WebBundleBody;
  /** For a 206 the app cut itself: the bytes `body` carries out of `total`. */
  readonly contentRange?: {
    readonly start: number;
    readonly end: number;
    readonly total: number;
  };
  /** A token (letters, digits, `-` `_` `.`) the page can read from `X-Astryx-Error` on an error status (`not-found`, `upstream-unavailable`). */
  readonly errorCode?: string;
}

type WebBundlesReason = 'invalid-config' | 'not-found' | 'no-request';
```

<!-- /api -->

A **bundled web folder from a private origin**: an app ships a code-split web app (a document viewer: ~15 MB of
`index.html`, module chunks, fonts, wasm) inside its app bundle and shows it in `NativeWebView` with
`source={{bundle: {name, path}}}` (web view revision 8). The page loads at `astryx-bundle://<name><path>` and every file
it names — module scripts and dynamic `import()`, `fetch` of its own chunks, fonts, wasm, media with `Range` — from the
folder, through the platform's `WKURLSchemeHandler`. The origin has **no network, cookie, credential or token access**
and **a store that keeps nothing**; the page reads the app's own data (an artifact's bytes, its render info) over the
**byte route**: `fetch('/_app/<path>')` becomes an `onRequest` event the app answers with `respond`.

- **`register({name, folder: {resource}})`** declares the bundle: `name` is a DNS label (the host of the origin:
  lower-case letters, digits and hyphens, 1–63 characters, no hyphen at either end), `resource` a relative path to a
  folder inside the app bundle's resources (iOS: a folder reference; Android: `assets/<resource>/`), which the shell
  generator's `resources` key places — no empty, `.` or `..` segment, its real path strictly inside the resources
  folder and never the folder itself. **Only the app's own runtime registers folders**: a hosted project's runtime
  gets `invalid-config` (it would otherwise serve the host app's own files — its JavaScript bundle, its
  configuration — into its page). The folder is resolved once (`not-found` when it is not there or not a directory);
  the answer is `{origin, isReplaced}`.
  Re-registering a name replaces it for views mounted from then on (a live view keeps the folder it resolved);
  `remove(name)` forgets it (`ok` whether or not it existed). Bundles belong to the runtime that registered them: a
  view applies one only when its own runtime did (`invalid-config` otherwise), and a hosted project reaches only its own.
- **What the handler serves.** A path is taken from the URL's percent-encoded path, split on `/`, each segment
  percent-decoded; refused (404): an empty inner segment, `.`, `..`, a segment starting with a dot, a backslash or a
  control character; `/` or a trailing `/` means that folder's `index.html`; then the file's real path (symlinks
  resolved) must start with the root's real path and be a regular file. The media type comes from a closed extension
  table (`html`, `js`/`mjs`, `css`, `json`, `map`, `wasm`, `svg`, `png`, `jpg`/`jpeg`, `gif`, `webp`, `avif`, `ico`,
  `woff`, `woff2`, `ttf`, `otf`, `txt`, `md`, `xml`, `webmanifest`, `mp4`, `m4v`, `webm`, `mp3`, `m4a`, `ogg`, `wav`,
  `pdf`, `csv`); anything else is not served. Every response carries `Content-Type`, `Content-Length`,
  `X-Content-Type-Options: nosniff`, `Cache-Control: no-store` and `Accept-Ranges: bytes`; one `Range: bytes=a-b` /
  `a-` / `-n` is answered 206 with `Content-Range`, an unsatisfiable one 416, several ranges with the whole body (what
  WebKit's media loader needs to seek). HTML documents also carry a Content Security Policy — a hard requirement, not
  an option — that allows only the page's own origin (`'self'`), `blob:`, `data:` and (for frames) `about:`: blob
  workers inherit it, so `connect-src` holds in workers, WebSocket and beacons whatever the rule list covers on a given
  WebKit. No response ever carries a CORS header, so a frame of another origin can read none of them.
  Files are read in 256 KB chunks off the main thread and handed to WebKit on it, each hand-off guarded against a task
  WebKit stopped; nothing is buffered whole, so there is no size cap of the platform's own.
- **No network, by construction.** (1) A `WKContentRuleList` blocking `^(https?|wss?|ftp|file)://` for every resource
  type is compiled once per process and must be in place before the first load; if it cannot be compiled the view loads
  nothing and `onError` says so (fail closed). (2) The navigation policy allows only the view's own origin, and
  `about:`/`blob:`/`data:` documents in subframes only (the main frame stays on its own origin: a top-level opaque-origin
  page inherits nothing vetted); a web link a person taps follows `externalNavigation` as in every web view (an app
  that opens links itself uses `report`); every other main-frame navigation outside the origin is cancelled and reported
  `onNavigationBlocked({reason: 'pin'})` — the bundle origin is the view's home origin and its implicit pin. (3) The
  handler serves only its own view's bundle: a request for another bundle's host gets 403 and no body. (4) The view's
  store is always `WKWebsiteDataStore.nonPersistentDataStore` (the `isEphemeral` option is ignored: a bundle view is
  ephemeral by construction), `session.cookies` refuse the load (`invalid-config`), no client certificate is ever
  presented, and the existing hardening (no WebRTC, no preconnect; `web.privateHardening` for the WebKit-level switches)
  applies. `allowsPageStorage`, `colorScheme`, `textScale`, the channel (`window.astryx.postMessage` /
  `addListener`) and the events work as for any page. Not available on a custom scheme by WebKit's rules: service
  workers and cross-origin isolation (`SharedArrayBuffer`); available: a secure context (`isSecureContext`,
  `crypto.subtle`), module scripts, workers from `blob:` URLs, wasm, `history.pushState` under the origin.
- **Untrusted content inside the origin.** A host page that renders content it does not trust (another user's HTML)
  renders it only in a `sandbox` frame **without** `allow-same-origin`: an opaque origin, which cannot read the page,
  the channel (the native side takes messages from the main frame of the bundle origin only, and the channel script is
  injected there only) or a byte-route answer (no CORS header). The byte route is **read-only**: GET and HEAD only
  (anything else is 405 and raises no event) — the handler cannot tell which frame asked, so a request never has a side
  effect; writes go over the channel.
- **The byte route.** A page's `GET astryx-bundle://<name>/_app/<path>?<query>` becomes `onRequest`
  (`subscribe(listener)`, which answers the unsubscribe function, as every platform stream) with `{requestId, name, path, query, hasRange, rangeStart, rangeEnd}` (the path checked as
  above, percent-decoded). The app answers once with `respond({requestId, contentType, body, status?, contentRange?,
errorCode?})`: `{text}` (UTF-8), `{base64}` (one binary body), `{file}` (an `AstryxFiles` cache name of this runtime,
  streamed from disk with the request's range cut natively — the route for media and big files, after
  `AstryxFiles.downloadToCache`), or `{isStream: true}` followed by `write({requestId, base64})` chunks and
  `end({requestId})`. `status` defaults to 200 (206 with `contentRange`, or for a `file` body on a ranged request); an
  error status may carry `errorCode`, served as `X-Astryx-Error` (a viewer can read it as its own error
  header). A request not answered in 30 seconds is served 504, and a stream with no `write` or `end` for
  30 seconds fails its task (the same bound: an app that forgets `end` cannot pin a task; time bounds, not caps); an
  answer to an unknown, answered or stopped request is `no-request`. Under `/_app/` a trailing slash stays a trailing
  slash (no index mapping: the app sees the path as asked). **Every byte-route answer carries
  `Content-Security-Policy: sandbox`** (errors included): an app-served HTML document — a stored page the host frames,
  or one the page navigates to — gets an opaque origin and runs no script at all (the directive carries no tokens), so
  it can never run as the bundle origin (no parent DOM, no channel, no readable byte route). A host that wants scripted
  untrusted HTML fetches the bytes and shows them in its own `srcdoc` frame with `sandbox="allow-scripts"` (never
  `allow-same-origin`). The page's own main document answered outside 2xx (a `bundle.path` naming no file)
  reaches `onError` (`error`, the status in the message) instead of a blank page; a subresource's 404 is the page's own. Request ids are random and belong to the runtime whose bundle
  the page is from. The app's JavaScript is the only source of these bytes: what the page may read is the app's
  decision (its data layer, as the Swift bridge checks a page's request against the render info it gave).
- **Seam rules.** `source.bundle` with a name that is not a label or a path the handler would refuse (percent-decoded
  first, as the handler does: `/a/%2e%2e/b`, a hidden segment) is `invalid-config` before anything crosses, and so is a
  `session` that names a `pin` or `cookies` beside it (the bundle origin is the pin; no https host takes the cookies —
  refused, not ignored; `sessionId`, `isEphemeral` and `allowsPageStorage` are fine); on a binary whose web view is
  before revision 8, or an Android binary whose `AstryxWebBundles` is before version 2 (`useWebViewSupports('bundledOrigin')` false) nothing loads and `onError` reports
  `unsupported`, never an empty view; the same on a device whose page channel cannot tell frames apart
  (`useWebViewSupports('channelIsolation')` false: an Android WebView without document-start scripts and
  WebMessageListener runs the channel over a bridge every frame reaches, and a bundle's page frames other users'
  content — the seam and the native component both refuse, so a bundle page never runs on the bridge fallback).
- Evidence: XCTest (`ios/web/tests/AstryxWebBundleSchemeHandlerTests.mm`: the path table, the media types, ranges,
  streaming and stop, the cross-bundle refusal, the byte route's answers, POST → 405, the time bound and the idle
  bound, the resource resolver (app runtime only, inside the resources), the rule list, a real `WKWebView` over a
  fixture folder with a module page, a dynamic `import()`, a `fetch` of a chunk, `crypto.subtle`, a same-origin
  `/_app/` read, a blocked https load, a sandboxed `srcdoc` frame that reads nothing and sees no channel, and the
  hardening script's `x-dns-prefetch-control: off` with preconnect neutralised); the lane's simulator smoke (the lane's
  report). DNS: `dns-prefetch`/`preconnect` resolve names without a load; the script layer and `web.privateHardening`
  cover them and WebKit prefetches DNS only for `http:` documents; whether a lookup leaves the device is a recorded
  residual beside WebRTC.

### `AstryxAudio`

Entry: `/media` (capability `media`, opted in) · iOS, Android · device spec 3 · engine: implemented on the host's clock.

<!-- api:AstryxAudio -->

```ts
interface AstryxAudioApi extends AstryxCapability<AudioFeature> {
  /** Whether this binary and host do `feature` (`background`: the host declares the audio mode / service). */
  supports(feature: AudioFeature): boolean;
  /** Opens `source` and starts loading. */
  open(
    source: MediaSource | MediaQueue,
    options?: MediaPlayerOptions,
  ): OpenAudioResult;
  /** The peak levels of a local source (a waveform): decoded off the main thread to linear PCM, each frame read at its loudest channel, one peak (0–1) per `perSamples` frames (default 1024). */
  levels(
    source: MediaSource | string | AudioLevelsBytesSource,
    options?: AudioLevelsOptions,
  ): Promise<AudioLevelsResult>;
  /** Sets the app's audio policy for every player (one per app: the last call wins; a recording takes the session while it records and puts this back). */
  setAudioMode(
    mode: AudioMode,
  ): Promise<AstryxResult<Record<never, never>, 'invalid-option'>>;
  /** Where sound plays now. */
  getOutput(): Promise<AstryxResult<{readonly output: AudioOutput}>>;
  /** Calls `listener` with each audio-session change until the returned function is called (nothing on a binary without the feature). */
  subscribeSession(listener: (event: AudioSessionEvent) => void): () => void;
  /** Fills the app's media cache with `source` (an http(s) URL) without a player, so a later `cache: true` open plays from disk (contract feature `AstryxAudio.cache`). */
  preload(
    source: MediaSource | string,
  ): Promise<AstryxResult<Record<never, never>, 'bad-source'>>;
  /** The media cache's size on disk, in bytes. */
  cacheSize(): Promise<AstryxResult<{readonly bytes: number}>>;
  /** Empties the media cache (a player reading a cached file keeps it until it lets go). */
  clearCache(): Promise<AstryxResult>;
  /** The most the media cache keeps before the least recently used bytes go; 0 restores the default (1 GiB). */
  setCacheLimit(bytes: number): AstryxResult;
}

interface MediaPlayer {
  readonly id: string;
  /** The last state delivered (every `subscribe` listener saw it). */
  readonly state: MediaState;
  /** Calls `listener` with each state change until the returned function is called; a released player delivers nothing. */
  subscribe(listener: (state: MediaState) => void): () => void;
  play(): void;
  pause(): void;
  seekTo(seconds: number): void;
  setRate(rate: number): void;
  /** The player's volume, 0–1 (held inside; the device's volume is on top of it). */
  setVolume(options: {readonly volume: number}): AstryxResult;
  /** Muted plays silently whatever `volume` says, and keeps `volume` for when it is unmuted. */
  setMuted(options: {readonly isMuted: boolean}): AstryxResult;
  /** Looping plays the item again from the start when it ends (sound and video alike): it never reports `ended`. */
  setLooping(options: {readonly isLooping: boolean}): AstryxResult;
  /** Replaces the player's queue and moves to `startIndex` (playing on if it played). */
  setQueue(
    queue: MediaQueue,
  ): Promise<
    AstryxResult<Record<never, never>, 'invalid-option' | 'bad-source'>
  >;
  /** Moves to item `index` (from its start). */
  skipTo(index: number): AstryxResult;
  /** The next item (after the last: the first with `repeatMode: 'all'`, else nothing). */
  next(): AstryxResult;
  /** Back to the current item's start when more than 3 s in, else the previous item. */
  previous(): AstryxResult;
  /** Sets the repeat mode (`one` is the same as `setLooping({isLooping: true})`). */
  setRepeatMode(options: {readonly repeatMode: MediaRepeatMode}): AstryxResult;
  /** New Now Playing words (and artwork) for the current item, without reopening it. */
  setNowPlaying(words: MediaNowPlaying): AstryxResult;
  /** Shows caption track `id` (from `state.textTracks`), or none with null. */
  selectTextTrack(id: string | null): AstryxResult;
  /** Plays audio track `id` (from `state.audioTracks`). */
  selectAudioTrack(id: string): AstryxResult;
  /** Changes the adaptive bitrate cap (bits per second; 0 removes it). */
  setMaxBitrate(bitsPerSecond: number): AstryxResult;
  /** Stops and frees the native player; later calls do nothing. */
  release(): void;
}

interface MediaPlayerOptions {
  /** Keep playing when the app goes to the background or the screen locks (needs the host's background audio mode). */
  readonly allowsBackground?: boolean;
  /** Show the source on the system's Now Playing card and take its remote commands (play, pause, ±15 s, scrubbing). */
  readonly showsNowPlaying?: boolean;
  /** The starting rate. */
  readonly rate?: number;
  /** Seconds the remote skip commands move. */
  readonly skipIntervalSeconds?: number;
  /** A video player: the engine's VideoView renders it (stage 2). */
  readonly hasVideo?: boolean;
  /** The starting volume, 0–1 (held inside). */
  readonly volume?: number;
  /** Start muted. */
  readonly isMuted?: boolean;
  /** Play the item again from the start when it ends (sound and video alike). */
  readonly isLooping?: boolean;
  /** Resume on its own when an interruption that paused it (a call, another app) ends and the system says it may. */
  readonly resumesAfterInterruption?: boolean;
  /** After the last item of a queue: `off` (default) stops there, `all` goes back to the first; `one` plays the current item again (as `isLooping`). */
  readonly repeatMode?: MediaRepeatMode;
  /** The lock-screen buttons beside play and pause: `seek` (± `skipIntervalSeconds`), `track` (previous / next item) or `auto` (default: `track` when the queue has more than one item). */
  readonly remoteControls?: 'seek' | 'track' | 'auto';
  /** The highest bitrate, bits per second, an adaptive stream may pick (iOS preferredPeakBitRate; Android the track selector's maximum video bitrate). */
  readonly maxBitrate?: number;
  /** Seconds to buffer ahead of the playhead (iOS preferredForwardBufferDuration; Android the load control's maximum). */
  readonly forwardBuffer?: number;
}
```

<!-- /api -->

**Engine.** One player per id on the host's clock: `open` reads the source (a `file://` path, a Metro asset URL, or
http(s) through curl into a media cache) and its duration from the file; states `loading`, `ready` until the first play,
`playing` (a state event every 250 ms), `paused`, `ended`; `seekTo` and `setRate` apply at once; `video: true` players
feed `VideoView`. Sound only in the macOS window (AVPlayer). Differs from a device: no Now Playing card, remote
commands, interruptions, route changes or background pausing; `supportsBackground()` is true.

The media package's `AstryxAudio`
(`AstryxPlatform.capability('media')`) gives the library audio playback on the platform's own players; the library's
headless `useAudioPlayer(source, options)` calls it, and an app wires its controller to the library's media controls
(`MediaScrubber`, `PlaybackRateMenu`, IconButtons with the media glyphs; the audio player pattern in MediaScrubber's
examples), as `docs/architecture/component-granularity.md` describes. The library's `useAudioPlayer`/`useVideoPlayer`
read `AstryxAudio` and `NativeVideoView` through `AstryxPlatform.capability('media')` (`src/platform/media/native.ts` in the
library), each behind the object's own probe. The JavaScript side is the media package's `src/audio.ts`; the spec
`src/specs/NativeAstryxAudio.ts`.

|                             | iOS (`ios/media/AstryxAudio.mm`)                                                                                                                                                                                                                                                                                                                                                                                                                               | Android (`media/AstryxAudioModule.kt`, `media/AstryxAudioService.kt`)                                                                                                                                                                                                                                                                         |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Player                      | One `AVPlayer` per player id; the time-domain pitch algorithm keeps voices natural at 0.75–2×. The process-wide index `AstryxVideoView` reads is keyed by id and owning runtime (`AstryxAudioRegistry.h`): an id another runtime holds is refused `busy`, a runtime's close removes only its own, and a video view resolves only a player its own runtime opened (`playerForId:namespace:`) — a hosted project's view naming the app's player id shows nothing | One Media3 `ExoPlayer` per player id on the main looper. The same owner-keyed index (`PlayerTable.kt`): `busy` for another runtime's id; a runtime's close or teardown removes only its own entries; a video view resolves through its own host (`playerFor(id, runtime)`, `AstryxRuntime.hostOf`) and the view table is keyed by host and id |
| State                       | `onState` on every change (item status, `timeControlStatus`, end, seek, rate) and every 0.25 s while playing                                                                                                                                                                                                                                                                                                                                                   | The same: `Player.Listener.onEvents` plus a 250 ms ticker while playing                                                                                                                                                                                                                                                                       |
| Session                     | `AVAudioSession` playback category (plays with the silent switch on), active on the first play; deactivated only when no runtime (the app's or a hosted project's) has an open player                                                                                                                                                                                                                                                                          | Audio focus handled by ExoPlayer (`handleAudioFocus`)                                                                                                                                                                                                                                                                                         |
| Interruptions               | A call or another app pauses it (`reason: interruption`); resumes when the system says it should                                                                                                                                                                                                                                                                                                                                                               | A focus loss pauses it (`interruption`); a transient loss resumes on regain                                                                                                                                                                                                                                                                   |
| Route                       | Headphones out (old device unavailable) pauses it (`reason: route`), no resume                                                                                                                                                                                                                                                                                                                                                                                 | Becoming noisy pauses it (`route`)                                                                                                                                                                                                                                                                                                            |
| Background                  | With `background`, the app's `UIBackgroundModes` `audio` keeps it playing locked or in the background; without it, it pauses when the app leaves (`reason: background`)                                                                                                                                                                                                                                                                                        | The `nowPlaying` player is handed to `AstryxAudioService` (a `MediaSessionService`, foreground service of type `mediaPlayback` while it plays); without `background`, or when the host did not declare what the service needs (`isBackgroundAvailable()` false), it pauses when the activity pauses (`reason: background`)                    |
| Now Playing                 | The `nowPlaying` player that last started, in any runtime, owns `MPNowPlayingInfoCenter` (title, artist, album, artwork from `artworkUri`, duration, elapsed, rate); closing it hands the card to the `nowPlaying` player that started last among those still open, else clears it (`ios/AstryxAudioRegistry.h`, the process-wide owner)                                                                                                                       | The session's media notification (title, artist, artwork from `artworkUri`, a seek bar); the session shows the player that started last across runtimes and moves to the next when that one closes (`NowPlayingCandidates.kt`)                                                                                                                |
| Remote commands             | `MPRemoteCommandCenter`: play, pause, toggle, skip ±`skipInterval`, scrubbing, rate; next/previous track off. The targets are installed once per process and dispatched through the registry to the Now Playing player's runtime, so a hosted project's teardown removes no target and never takes the app's lock-screen controls away                                                                                                                         | The session's commands: play, pause, seek ±`skipInterval`, scrubbing (notification, lock screen, Bluetooth, headphones); one runtime's detach never releases another runtime's session                                                                                                                                                        |
| Volume and mute (version 3) | `AVPlayer.volume` (0–1, held inside; the device's volume is on top) and `muted`, kept apart so unmuting restores the volume (`AstryxMediaControls.h`); from the open request (`volume`, `isMuted`) and `setVolume`/`setMuted`; every `onState` carries both                                                                                                                                                                                                    | The asked volume and mute are kept on the entry and ExoPlayer hears 0 while muted (one volume, no mute of its own: `MediaControls.kt`), so unmuting restores the volume; the same request keys, methods and event keys                                                                                                                        |
| Loop (version 3)            | `isLooping` sets `actionAtItemEnd` to none and the end-of-item notification seeks the item back to the start (the rate stands; a player the system paused restarts only if playing was asked for): a looping player never reports `ended`, `position` wraps to 0                                                                                                                                                                                               | `REPEAT_MODE_ONE`: ExoPlayer wraps to the start itself and never reaches `STATE_ENDED`; the state reads `playing` through the wrap                                                                                                                                                                                                            |
| Bundled assets              | Metro's asset URI (a file in the app bundle; the dev server in Debug)                                                                                                                                                                                                                                                                                                                                                                                          | A Release bundle's raw resource name is played from `res/raw`                                                                                                                                                                                                                                                                                 |

**Host declarations** ([table](#host-declarations)). iOS: `UIBackgroundModes` `audio` in the app's Info.plist (the doc app declares it);
without it playback stops when the app leaves the foreground and `isBackgroundAvailable()` is false. Android: the
capability's manifest fragment (merged into the app) declares `AstryxAudioService` with
`foregroundServiceType="mediaPlayback"`; the **app** declares the `FOREGROUND_SERVICE` (API 28+) and
`FOREGROUND_SERVICE_MEDIA_PLAYBACK` (API 34+) permissions (the config plugin writes them from `declarations/media.json`;
a hand-built app adds the two `uses-permission` lines). Without them `isBackgroundAvailable()` is false and a
`nowPlaying` player plays inline only — the service is never started (`BackgroundPlayback.kt`), so the framework never
refuses its `startForeground` (a `SecurityException` Media3 1.11.1 swallows on Android 10+ behind a misleading
"foregroundServiceType" log, leaving a service without foreground status that the system stops soon after the app
leaves; fatal on Android 9); one log line names the missing declaration instead. The media notification needs no
notification permission. Media3 (`media3-exoplayer`, `media3-session`, `media3-ui` and, for HLS, `media3-exoplayer-hls`;
AndroidX, Apache-2.0, all at one version) is the only dependency (the HLS module adds 146,718 B to an x86_64 Release
APK); iOS links `MediaPlayer`.

**A host without it.** Every method is optional, so a JavaScript project on an older host (a project host built before
media) sees no `open` and the engine reports unavailable: `useAudioPlayer` reports `status: 'unavailable'`, and the
controls wired to it draw disabled (the audio player pattern adds one line saying why).
**Volume, mute and loop in JavaScript (version 3).** `open(source, {volume, isMuted, isLooping})` and
`player.setVolume({volume})` / `setMuted({isMuted})` / `setLooping({isLooping})`: each answers an `AstryxResult` at once
— `ok` when the native side took the call (the new value then arrives in `state` through `subscribe`, like a rate
change), `unsupported` on a binary built before version 3 (`AstryxAudio.version()` says which; the open keys are
ignored there too, so `state.volume`/`isMuted`/`isLooping` read 1, false, false — what such a host plays), `error` for a
value that is not a number or a released player. The volume is held inside 0–1 on both sides. The library's
`useAudioPlayer`/`useVideoPlayer` carry the three in their state and offer `setVolume(volume)`, `setMuted(isMuted)`,
`toggleMuted()` and `setLooping(isLooping)` (the platform's answer returned), and apply a changed option live.

**Queue, Now Playing and audio mode in JavaScript (contract features `queue`, `audio-mode`).** `open({items,
startIndex}, {repeatMode, remoteControls})` plays an ordered queue on one player (`setQueue`, `skipTo`, `next`,
`previous`, `setRepeatMode`, `setNowPlaying`; the state's `index`, `queueLength`, `repeatMode`); `setAudioMode`,
`getOutput` and `subscribeSession` set how the app's sound meets other apps' and report interruptions, route changes and
media-services resets; `resumesAfterInterruption: false` keeps a player paused after an interruption. Each answers
`unsupported` on a binary without its feature. Platform mapping, defaults and evidence: `platform/docs/capabilities/media.md`;
the doc app's Labs → Audio drives them.

### `AstryxBarcode`

Entry: `/camera` (capability `camera`, opted in) · iOS, Android · device spec 1 · engine: QR only.

<!-- api:AstryxBarcode -->

```ts
interface AstryxBarcodeApi extends AstryxCapability {
  /** Every code of `types` in the image at `uri`: `{ok: true, codes, imageSize}` or a failure; never rejects. */
  decodeImage(request: DecodeImageRequest): Promise<DecodeImageResult>;
}

type BarcodeReason = 'no-types' | 'unreadable' | 'unavailable';
```

<!-- /api -->

**Engine.** QR codes only (rqrr over PNG, JPEG, GIF, WebP with the EXIF orientation applied); other symbologies are
not read. A project host's scanner's Choose from Photos works through it.

`AstryxBarcode.decodeImage({uri, types})` (`src/camera/decodeImage.ts`) reads machine-readable codes from an image the
app already has: a photo the person picked with the file picker, a file. Generic: it returns each code's type, text and
box (the image's upright pixels, with its size) and knows nothing of what a code means. Probe with
`AstryxBarcode.isAvailable()`; the promise never rejects (`{ok: true, codes, imageSize}`, `codes` empty for none, or
`{ok: false, reason, message?}`: `no-module`, `no-types`, `unreadable`, `error`). Contract:
`src/specs/NativeAstryxBarcode.ts`.

- **iOS:** Vision's `VNDetectBarcodesRequest` over the image read with ImageIO from a `file://` URL (the photo picker's
  copies are), with the image's EXIF orientation so boxes come back upright; codes sorted top to bottom, then left to
  right; duplicates from Vision's passes merged.
- **Android:** ZXing (`com.google.zxing:core`, the camera view's decoder: no new dependency, no Google Play services),
  over the image read through the ContentResolver (the Photo Picker's `content://` grants, and `file://`), decoded at most
  2048 pixels on its long side and turned upright from its EXIF orientation (the framework `ExifInterface`). QR codes
  through `QRCodeMultiReader` (several per image), other types through `GenericMultipleBarcodeReader`; the hybrid
  binarizer first, then the global histogram one (photos of screens), with `TRY_HARDER`. Boxes are ZXing's result
  points' bounds, grown for QR codes as the camera path does.
- The host app's QR scanner uses it for **Choose from Photos** (the doc app's `src/preview/photoScan.ts`), offered
  wherever the photo picker and the decoder exist, with or without a camera.
- **Version 2:** a hosted project decodes only its own files — its temporary folder, its `AstryxFiles` cache, the
  app's package, or a picked photo — else `not-allowed`; the app's own runtime is not limited. The decoder
  is camera-class in the project policy (`camera` bucket on iOS and Android): a project's `decodeImage` passes the
  camera's consent, and `not-allowed` also means the host blocked the camera or the person declined.
  **Engine (the contract):** version 2, the same rule (a picked file, the project's own cache or the temporary folder).

### `AstryxPermissions`

Entry: `.` · iOS, Android · engine: starts `undetermined`, a drawn prompt on `request`; `hasHardware` false

<!-- api:AstryxPermissions -->

```ts
interface AstryxPermissionsApi extends AstryxCapability {
  /** The permission's current state; never prompts. */
  get(name: PermissionName): Promise<PermissionResult>;
  /** Asks where the system allows it, then resolves the state (no prompt for `granted` or `blocked`). */
  request(name: PermissionName): Promise<PermissionResult>;
  /** Each change the package learns of (not the current state); returns the unsubscribe function. */
  subscribe(listener: (change: PermissionChange) => void): () => void;
}

type PermissionStatus = 'granted' | 'undetermined' | 'denied' | 'blocked';

type PermissionsReason =
  'unknown-permission' | 'busy' | 'no-activity' | 'not-declared';
```

<!-- /api -->

**Engine.** `AstryxPermissions` in the engine starts `undetermined` as a fresh install does and shows a drawn prompt on
`request` (Allow → `granted`; Don't Allow → `blocked` on the iOS profile, `denied` on the Android profile);
`--permissions camera=granted` starts a run granted; `hasHardware` is false (as the Simulator).
Read and ask for a runtime permission explicitly: mounting a view never prompts. Today's set: `camera`.

```ts
import {
  AstryxPermissions,
  useCameraPermission,
} from '@astryxdesign/react-native';

const camera = useCameraPermission(); // {status: 'loading' | 'ready' | 'unavailable', state, hasHardware, reason, request}
if (camera.state === 'undetermined') await camera.request();
if (camera.state === 'blocked') Linking.openSettings();
const now = await AstryxPermissions.get('camera'); // {ok: true, state, hasHardware} — never prompts
```

| State          | Meaning                                    | iOS                    | Android                        |
| -------------- | ------------------------------------------ | ---------------------- | ------------------------------ |
| `granted`      | allowed                                    | `authorized`           | granted                        |
| `undetermined` | never asked                                | `notDetermined`        | not granted, never refused     |
| `denied`       | refused; the app may ask again             | —                      | refused once (rationale shown) |
| `blocked`      | refused for good; only Settings changes it | `denied`, `restricted` | "don't ask again"              |

- `get(name)` never prompts; `request(name)` shows the system prompt only for `undetermined` (and Android `denied`) and
  otherwise resolves the current state at once. Both resolve `AstryxResult<{state, hasHardware}, 'unknown-permission' |
'busy' | 'no-activity' | 'not-declared' | 'not-allowed'>` (`not-allowed`: a hosted project whose camera capability the host blocked or
  whose consent was declined; `CameraView` treats it as a denial; `not-declared`: the app never declared the permission
  — iOS `NSCameraUsageDescription`, Android `android.permission.CAMERA`, both written by the config plugin when `camera`
  is opted in — so nothing is asked: the system would terminate the app on iOS and refuse at once on Android); `hasHardware` is false where the device has no camera (the iOS Simulator, an emulator
  without one; `CameraView` then runs its simulated camera) and null where the platform did not say.
- `subscribe(listener)` delivers each change the package learns of (a read that finds a different state), never the
  current state. `useCameraPermission()` reads on mount and whenever the app returns to the foreground; its `request`
  is stable and updates every component that uses the hook. `reason` says why the last read or request failed:
  `not-allowed` reads as `status: 'ready'`, `state: 'blocked'` (a hosted project without the camera consent), any other
  failure as `status: 'unavailable'`.
- Native: the `AstryxPermissions` Turbo native module (`src/specs/NativeAstryxPermissions.ts`; iOS `AVCaptureDevice`
  authorization, Android the runtime permission with its "don't ask again" state).
- **Engine (the contract):** `granted`, `hasHardware: false` (it has no camera, as the Simulator).
- **Older binaries:** Android without the module reads React Native's `PermissionsAndroid` (a read cannot tell
  `denied` from `undetermined` and answers `undetermined` until a `request` learns of a refusal); iOS answers
  `no-module`, and `CameraView` keeps the native component's own prompt.
- **Testing:** `mockPlatform({permissions: 'current'})` with `scriptPermission('camera', {state, answer, hasHardware})`;
  `'absent'` also turns the Android fallback off.

## Native components

### `CameraView`

Entry: `/camera` (capability `camera`, opted in) · iOS, Android · engine: absent by design — there is no camera, so `isCameraViewAvailable()` is false
and the app shows its no-camera state, as on the Simulator; the simulated viewfinder (`simulation`) runs instead.

<!-- api:CameraView -->

```ts
interface CameraViewProps {
  facing?: CameraFacing;
  /** Display zoom (1 = the main lens), clamped to the camera's range. */
  zoom?: number;
  flash?: CameraFlash;
  /** The torch (continuous light) is on. */
  isTorchOn?: boolean;
  /** Runs the camera; false pauses it (the screen is hidden or a modal covers it). */
  isActive?: boolean;
  /** The simulated camera's switch, scenery seed and codes (one object; see `CameraSimulationOptions`). */
  simulation?: CameraSimulationOptions;
  /** The codes to detect; empty or omitted turns detection off. */
  codeTypes?: readonly CodeType[];
  /** Where to look for codes, in the view's own coordinates (default: the whole view). */
  scanRegion?: ScanRegion;
  /** The codes in view (throttled), and an empty list when they leave: `{codes}`. */
  onCodesScanned?: (event: CameraCodesScannedEvent) => void;
  onReady?: (capabilities: CameraCapabilities) => void;
  /** A failure the camera reports (`permission-required`: not asked yet; `denied`: refused; `error`: the session failed). */
  onError?: (failure: AstryxFailure<CameraReason>) => void;
  /** The camera's status changed: `{status}`. */
  onStatusChange?: (event: CameraStatusChangeEvent) => void;
  /** A two-finger pinch on the preview zooms it, natively and with no JavaScript per frame, within the camera's range. */
  isPinchToZoomEnabled?: boolean;
  /** A tap on the preview (not on content drawn above it) focuses and exposes there, as `focus()` does. */
  isTapToFocusEnabled?: boolean;
  /** A pinch ended: the display zoom it settled on, `{zoom}`. */
  onZoomChange?: (event: CameraZoomChangeEvent) => void;
  /** A tap focused the camera: the point, `{x, y}` in the view's own coordinates (draw a focus indicator there). */
  onTapToFocus?: (event: CameraTapToFocusEvent) => void;
  /** `photo` (default) or `video`, which readies recording (`recordVideo()`); a change waits for a running recording. */
  mode?: CameraMode;
  /** Records video without sound (no microphone permission needed). */
  isMuted?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  /** Drawn above the preview (focus square, grids); laid out over the whole view. */
  children?: React.ReactNode;
}

interface CameraViewHandle {
  /** Takes a photo; resolves `{ok: true, photo}` or `{ok: false, reason}` (never rejects). */
  takePhoto(options?: TakePhotoOptions): Promise<TakePhotoResult>;
  /** Focus and expose at a point in the view's own coordinates. */
  focus(point: {readonly x: number; readonly y: number}): void;
  /** Records a video (`mode="video"`); resolves when it ends — `stopRecording()` or a limit — with `{ok: true, video}`, or `{ok: false, reason}` (never rejects). */
  recordVideo(options?: RecordVideoOptions): Promise<RecordVideoResult>;
  /** Ends the running recording (its `recordVideo()` then resolves). */
  stopRecording(): void;
}

type CameraCaptureReason =
  'not-ready' | 'timeout' | 'unmounted' | 'capture-failed';
```

<!-- /api -->

`CameraView` (`src/camera/CameraView.tsx`) is a camera preview with photo capture and QR/barcode detection over the
Fabric view `AstryxCameraView` (spec `src/specs/AstryxCameraViewNativeComponent.ts`). It is the one camera layer: the
Camera showcase app and a project host's QR scanner both use it, and neither the app nor this package has another
camera or scanner (the app uses no platform capability the shared packages do not provide).

```tsx
import {CameraView, isCameraViewAvailable} from '@astryxdesign/react-native/camera';
import type {CameraViewHandle} from '@astryxdesign/react-native';

const camera = React.useRef<CameraViewHandle>(null);
<CameraView ref={camera} facing="back" zoom={1} flash="auto" onReady={caps => …} onError={error => …} />;
const taken = await camera.current!.takePhoto({timeoutMs: 15000}); // {ok: true, photo: {uri, width, height, isSimulated, seed, facing, takenAt}} | {ok: false, reason: 'not-ready' | 'timeout' | 'unmounted' | 'capture-failed'}

// Pinch to zoom and tap to focus, natively (no JavaScript per frame); keep `zoom` in step with the settled pinch.
const [zoom, setZoom] = React.useState(1);
<CameraView zoom={zoom} isPinchToZoomEnabled onZoomChange={event => setZoom(event.zoom)}
  isTapToFocusEnabled onTapToFocus={({x, y}) => showFocusSquare(x, y)} />;

// Video: mode="video", then recordVideo() resolves when stopRecording() or a limit ends it. Sound needs the camera
// option `camera: {videoAudio: true}` and the microphone permission (useMicrophonePermission()) unless isMuted;
// without the option every take is silent.
<CameraView ref={camera} mode="video" isMuted={false} />;
const recorded = await camera.current!.recordVideo({maxDurationMs: 60_000}); // {ok: true, video: {uri, durationMs, width, height, hasAudio, facing, stoppedBy, isSimulated}} | {ok: false, reason}
// Right after the microphone grant: the take's own mute choice, so it never reads a prop still in flight.
const first = await camera.current!.recordVideo({isMuted: false});
camera.current!.stopRecording();

// Codes: only inside a region, at most every 100 ms; an empty list when they leave.
const detect = createCodeDetector({repeatAfterMs: 3000}); // one moment per code, not ten a second
<CameraView codeTypes={['qr']} scanRegion={{x, y, width, height}} onCodesScanned={({codes}) => {
  const code = detect(codes, Date.now()); // {value, type, corners: [{x, y} ×4] in the view's points} | null
}} />;
```

- **iOS** (`ios/camera/AstryxCameraView.mm`, Objective-C++, `AVFoundation` added to the podspec's frameworks): an
  `AVCaptureSession` (preset Photo) with an `AVCaptureVideoPreviewLayer` and an `AVCapturePhotoOutput`. Back prefers the
  triple, dual-wide, dual, then wide camera; front is the front wide camera. `zoom` is the display zoom: on a virtual
  device with the ultra-wide, display 1 is the first switch-over factor, so 0.5 is the ultra-wide. Flash per photo,
  torch, a focus-and-expose point (`focus(x, y)`, back to continuous when the subject area changes), JPEG to
  `NSTemporaryDirectory()`, orientation from iOS 17's rotation coordinator, front photos mirrored as the preview shows
  them. It looks for a camera before asking for
  permission (`NSCameraUsageDescription`), so the Simulator never prompts.
- **Android** (`android/…/camera/AstryxCameraView.kt` + `AstryxCameraViewManager.kt`, CameraX 1.5: `camera-camera2`,
  `camera-lifecycle`, `camera-view`): a `PreviewView` (COMPATIBLE, a TextureView) and an `ImageCapture` bound to the
  activity's lifecycle; zoom ratio, flash mode, torch, metering-point focus, JPEG to the cache folder. The package declares
  `CAMERA` (and the optional `android.hardware.camera.any` feature) in its own manifest, merged into the app's.
- **Permission: the view never asks** ("Permissions (`AstryxPermissions`)" below). `CameraView` reads
  `AstryxPermissions.get('camera')` and mounts the native camera only when it is `granted` (a permission that cannot be
  read reports status `error` and waits; `not-allowed` in a hosted project reports `denied`); a device without a camera
  (`hasHardware: false`: the iOS Simulator, an emulator without one) runs the simulated camera without asking.
  `undetermined` reports status and reason `permission-required`, `denied` / `blocked` report `denied`; the view draws
  the simulated scenery dimmed under the app's explanation and follows the app's `request` (or a return from Settings).
  An iOS binary without the permissions module keeps the older behaviour (the native component asks when it first has a
  camera to show).
- **Codes** (`codeTypes`: `qr`, `ean13`, `ean8`, `upce`, `code128`, `code39`, `code93`, `itf14`, `codabar`, `pdf417`,
  `aztec`, `datamatrix`; `scanRegion` in the view's points; `onCodesScanned`, src/camera/codes.ts):
  - iOS: an `AVCaptureMetadataOutput` on the same session (added with the photo output, so turning detection on or off
    never reconfigures the session); `metadataObjectTypes` from `codeTypes`, `rectOfInterest` from `scanRegion`
    through the preview layer; each object goes through `transformedMetadataObjectForMetadataObject:`, so its four
    corners arrive in the view's coordinates.
  - Android: a third CameraX use case, `ImageAnalysis` (4:3 like the preview, about 1280×960, keep-only-latest),
    decoded with **ZXing core 3.5.3** (Apache-2.0, pure Java, about 0.6 MB, no native library and no Google Play
    services) in `camera/CodeAnalyzer.kt`. Chosen over ML Kit's bundled barcode scanning, which reads damaged and tilted
    codes better but adds a native model (about 2.4 MB per ABI) under Google's ML Kit terms. The luma plane is cropped
    to the scan region (mapped into the analysis buffer with CameraX's `CoordinateTransform`) and, for 1D formats, also
    tried a quarter turn round. Corners come back through the same transform; ZXing reports a QR code's finder centres,
    so the quad is completed and grown to the code's edge (an estimate), and a 1D code's scan line is widened to a box.
    One code per frame.
  - Both: at most one `onCodesScanned` every 100 ms; an empty list 300 ms after the last code. `createCodeDetector`
    turns the stream into one moment per code. The simulated camera finds `simulatedCodes` after
    `SIMULATED_CODE_DELAY_MS`, centred in the region, so a scanner flow runs in Jest and on the Simulator.
- **Gestures** (named feature `AstryxCameraView.gestures`; both off by default). `isPinchToZoomEnabled`: a pinch on
  the preview sets the display zoom on the UI thread (iOS `UIPinchGestureRecognizer`: scale × the zoom the pinch began
  at; Android `ScaleGestureDetector`: each step's scale × the current zoom), clamped to the range `onReady` reports, and
  `onZoomChange({zoom})` fires once when the pinch ends. The native view applies `zoom` only when the prop changes, so
  a re-render with the old value never undoes a pinch; an app that shows the zoom follows `onZoomChange`.
  `isTapToFocusEnabled`: a tap focuses and exposes there (the `focus` path) and `onTapToFocus({x, y})` reports the
  point in the view's points, for the app's own focus square. Only touches that start on the preview itself count:
  children drawn above it (the shutter, zoom buttons) keep theirs, and React Native's own touch handling still sees
  every touch. The simulated camera has no gestures. A binary without the feature ignores both props and warns once.
- **Video** (named feature `AstryxCameraView.video`). `mode="video"` readies recording on the same session: iOS adds
  an `AVCaptureMovieFileOutput` (preset High; back to Photo without it in `photo`), Android binds a CameraX
  `VideoCapture<Recorder>` (FHD, else the closest lower quality; `androidx.camera:camera-video`, the same CameraX
  release as the view's other artifacts) beside the preview and photo use cases; ImageAnalysis joins only with
  `codeTypes`. `recordVideo({maxDurationMs, maxFileSizeBytes})` records to a temporary file (iOS
  `NSTemporaryDirectory()/astryx-camera-<uuid>.mov`, Android `<cache>/astryx-camera-<uuid>.mp4`), rotated like photos,
  front mirrored, and resolves when `stopRecording()` or a limit ends it: `{ok: true, video: {uri, durationMs, width,
height, hasAudio, facing, stoppedBy: 'stop' | 'max-duration' | 'max-file-size', isSimulated}}`, or a failure
  (`not-ready`, `not-video-mode`, `already-recording`, `microphone-required`, `record-failed`, `unmounted`;
  `unsupported` on a binary without the feature). **Sound** is the app's choice in the camera capability's config:
  `camera: {videoAudio: true}` (beside `capabilities`) has the config plugin write `NSMicrophoneUsageDescription`
  (`permissions.microphone` sets its text) and `RECORD_AUDIO`, with the camera's switch the view reads (Info.plist
  `AstryxCameraVideoAudio`, the `<application>` meta-data `org.astryx.platform.camera.videoAudio`). Without it (the
  default) the app declares no microphone, nothing prompts, and every take is silent (`hasAudio: false`) and never
  fails with `microphone-required`, so a scanner app asks for no microphone. With it, the microphone is recorded unless
  `isMuted`, once its permission is granted (`AstryxPermissions.get('microphone')`, `useMicrophonePermission()`);
  otherwise `recordVideo` fails with `microphone-required` — never a silent video then, never a prompt from the view.
  A hosted project's runtime records no sound. An app that records sound opts in and asks right before its first recording, keeping
  `isMuted` while the answer is no (the doc app's Camera example asks at its first video recording, never on launch,
  on entering Video or in a photo mode, and when refused records with `isMuted` set: no sound, no error). `recordVideo({isMuted})` gives
  one take its own mute choice over the prop (contract feature `record-options`): it travels with the record command,
  so a take asked for in the same commit as a prop change (the first take right after the microphone grant) records
  with sound — a view command can otherwise run before that commit's prop mount and read the old prop. iOS adds the
  microphone to the session first when it lacks it and starts the take then (a `stopRecording()` while the take waits
  drops it: it never starts, and `recordVideo` fails with `record-failed`, "stopped before the recording started");
  Android picks audio per take. A binary
  without the feature reads the prop (one development warning). A `mode` or `isMuted` change during a recording applies once it ends. The simulated camera records
  a simulated video (`uri: null`) of the time between start and stop (or the duration limit).
- **Simulated** wherever the view is absent or reports no camera (the iOS Simulator, an emulator, Jest, an app without
  this package) or with `simulation={{isEnabled: true}}`: the view draws the library's
  `PlaceholderArt` as drifting scenery scaled by the zoom (still under Reduce Motion) and `takePhoto()` resolves a
  placeholder photo (`uri: null`, `isSimulated`, the scene's `seed`). The one `simulation` prop also carries the
  scenery `seed` and the `codes` the simulated camera finds. The simulated camera reports a three-lens back camera
  (0.5×–10×); the view holds its constants.
- Status: `starting`, `ready`, `simulated`, `denied` (the scenery dims; the app explains and offers
  `Linking.openSettings()`), `error`. `onError(failure)` carries `reason` `denied` or `error`.
- Not built: pausing a recording, Live Photos, depth, RAW, HDR control, session interruptions,
  several codes per frame on Android. Evidence: Jest (`src/camera/CameraView.test.tsx`, `src/camera/codes.test.tsx`:
  the props, the event mapping, the simulated codes, de-duplication, the gestures' props and events), hosted XCTests
  (`ios/camera/tests/hosted`: the pinch's zoom rule, the recognizers following their props, `zoom` applied only on a
  change) and Android JVM tests (`src/camera/test`: the pinch's zoom rule), the simulated path on the iOS Simulator, and
  Release builds for iOS (simulator) and Android (arm64). Android code detection ran on an emulator's virtual-scene
  camera (a QR code on a poster in the scene: found, the frame locked onto its corners, a non-preview code refused,
  camera access off). The live iOS camera, its metadata output
  and the region of interest are unmeasured until they run on a device.

### `PdfView`

Entry: `/pdf` (capability `pdf`, opted in) · iOS, Android · engine: implemented.
Absent: renders `fallback` and calls `onError` with `no-native-view` once per mount ([Absent native components](#absent-native-components)).

<!-- api:PdfView -->

```ts
interface PdfViewProps extends AbsentViewProps<PdfDocumentReason> {
  /** A local document: `file://` (Android also `content://`); `{uri}` or the bare string. */
  source: PdfSource;
  /** The page shown first, 0-based. */
  initialPageIndex?: number;
  /** `width` (default): a page fills the width; `page`: a whole page fits. */
  fit?: 'width' | 'page';
  /** `continuous` (default) or `single`. */
  displayMode?: 'continuous' | 'single';
  /** Largest zoom as a multiple of the fitted scale; default 4. */
  maxZoom?: number;
  /** Space between pages (dp); default 8. */
  pageGap?: number;
  /** The view's background behind the pages: `light`, `dark`, or `system` (default) — the appearance provider's scheme where one is set, else the OS's (the native view takes light or dark; `system` is resolved here). */
  colorScheme?: ColorScheme;
  onLoad?: (event: {pageCount: number}) => void;
  /** The page shown changed: `{pageIndex, pageCount}` (0-based). */
  onPageChange?: (event: PdfPageChangeEvent) => void;
  onScaleChange?: (event: {scale: number}) => void;
  /** iOS 16+: the system find bar over the document (UIFindInteraction on PDFView: every match highlighted, next and previous, ⌘F and ⌘G with a keyboard; `presentFindNavigator()` opens it). */
  isFindInteractionEnabled?: boolean;
  /** The programmatic find's state changed: after `find`, `findNext`, `findPrevious`, `clearFind`, or a new document (which clears it). */
  onFindResult?: (state: PdfFindState) => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
}

interface PdfViewHandle {
  /** Scrolls to the 0-based `pageIndex` (a jump when `isAnimated` is false; default true). */
  goToPage(options: {
    readonly pageIndex: number;
    readonly isAnimated?: boolean;
  }): void;
  /** Zooms back to the fitted scale (a jump when `isAnimated` is false; default true). */
  resetZoom(options?: {readonly isAnimated?: boolean}): void;
  /** Finds every match of `query` in the document's text (iOS: PDFKit; Android: the page text of API 35+), highlights them all and moves to the first one on or after the page shown — the current match is selected. */
  find(query: string, options?: PdfFindOptions): Promise<PdfFindResult>;
  /** Moves to the next match (after the last, the first) and selects it; with no find, the empty state. */
  findNext(): Promise<PdfFindResult>;
  /** Moves to the previous match (before the first, the last) and selects it; with no find, the empty state. */
  findPrevious(): Promise<PdfFindResult>;
  /** Ends the find: no highlights, no selection; `onFindResult` reports the empty state. */
  clearFind(): void;
  /** iOS 16+: opens the system find bar (as the Swift viewer's Find in PDF does). */
  presentFindNavigator(): Promise<PdfFindNavigatorResult>;
}

type PdfViewReason = PdfDocumentReason | AstryxViewReason;
```

<!-- /api -->

**Engine.** Pages drawn by CoreGraphics at the view's pixel width (Linux: white placeholders with the page count);
`fit` width or page, `continuous` or `single`, `pageGap`; load, page-change and error events (`missing-file`,
`unreadable`, `locked`). Differs from a device: no finger or trackpad scrolling or zoom inside the view (the page
commands move it), `resetZoom` does nothing, no text selection or links; find answers `unsupported`.

|                                                     | iOS                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Android                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PdfView` (`AstryxPdfView` Fabric native component) | `ios/pdf/AstryxPdfDocumentView.mm` (wrapped by the Fabric view `ios/pdf/AstryxPdfView.mm`): PDFKit's `PDFView` with PDFView's own pinch, double tap and scrolling; `continuous` (vertical) or `single` (the page view controller, horizontal); the fitted scale (`fit` width or page) is the minimum and `maxZoom` × it the maximum, reapplied on a size change until the reader zooms                                                                                                                                                           | `pdf/AstryxPdfView.kt`: PdfRenderer pages in our own view (scroll, fling, pinch around the fingers, double tap, `single` snapping), rendered on the views' one shared bounded pool (each view's work in order on its own lane) at up to 2× the view width per page, pages in one process-wide LRU bitmap cache of an eighth of the heap, dropped when the view goes |
| PDF events and errors                               | `onLoad {pageCount}`, `onPageChange {pageIndex, pageCount}` (0-based), `onScaleChange {scale}` (× the fitted scale); errors `missing-file`, `unreadable`, `locked` (password: no entry is built), a common reason as reported (`not-allowed`: a hosted project may not read the file)                                                                                                                                                                                                                                                            | the same                                                                                                                                                                                                                                                                                                                                                            |
| Find (view revision 2)                              | The system find bar (iOS 16+ `UIFindInteraction` on PDFView, on by default: every match highlighted, next/previous, ⌘F/⌘G; `presentFindNavigator()` opens it, as the Swift viewer's Find in PDF does) and `find(query, {caseSensitive})` / `findNext()` / `findPrevious()` / `clearFind()`: PDFKit's `findString` on its own copy of the document off the main thread, every match kept (no limit) and highlighted, the first on or after the page shown selected and scrolled to; results `{query, count, index, pageIndex}` and `onFindResult` | API 35+: `PdfRenderer.Page.searchText` page by page on the view's lane (case-insensitive only), the matches drawn over the pages and the current one scrolled to; below API 35 (no text layer), a case-sensitive find and `presentFindNavigator()` (no system find bar) are `unsupported`                                                                           |

Not built: PDF text selection, links, annotations and markup, remote PDF URLs (download to the cache first), Android's
androidx.pdf viewer (a separate library and a Fragment). A binary whose PDF view predates revision 2 answers find
`unsupported` in JavaScript, before anything crosses. Testing: `mockPdfCapability()` finds in JavaScript over
`scriptPdfDocument(uri, {pageText})` (`setPdfDocumentTextForTesting`).

### `AstryxPdfModule`

Entry: `/pdf` (capability `pdf`, opted in) · iOS, Android · device spec 1 · engine: absent (`canRenderPage()` false; a caller
keeps its fallback). A PDF page as a picture file — a grid thumbnail, a
share preview — of a PDF file the app has (a `file://` URI):

```ts
if (AstryxPdfModule.canRenderPage()) {
  const page = await AstryxPdfModule.renderPage(
    {uri: fileUri},
    {maxPixels: 640, signal},
  );
  if (page.ok) setThumbnail(page.file); // a PNG in the cache: {file, name, width, height, pageCount}
}
```

<!-- api:AstryxPdfModule -->

```ts
interface AstryxPdfModuleApi extends AstryxCapability {
  /** Whether `renderPage` runs here: the module is linked and implements it (version 1 or later). */
  canRenderPage(): boolean;
  /** One page of a local PDF (`file://`, Android also `content://`; `{uri}` or the bare string) as a PNG in the runtime's AstryxFiles cache, its longest side `maxPixels` pixels. */
  renderPage(
    source: PdfSource,
    options: PdfRenderPageOptions,
  ): Promise<PdfRenderPageResult>;
}

interface PdfRenderPageOptions {
  /** The page, 0-based. */
  readonly pageIndex?: number;
  /** The picture's longest side in pixels (≥ 1): the page's crop box is scaled to it, aspect kept. */
  readonly maxPixels: number;
  /** Aborting it stops the render: `{ok: false, reason: 'cancelled'}`, and no picture is left. */
  readonly signal?: PdfAbortSignal;
}

interface PdfPagePicture {
  /** The picture's `file://` URI (for `Image`'s `source={{uri: file}}`). */
  readonly file: string;
  /** Its AstryxFiles cache name (`pdf-page-<sha256 hex>.png`): `AstryxFiles.remove(name)` deletes it, `clear({prefix: 'pdf-page-'})` every page picture. */
  readonly name: string;
  /** Its size in pixels: the longest side is `maxPixels`. */
  readonly width: number;
  readonly height: number;
  /** The document's page count. */
  readonly pageCount: number;
}

type PdfRenderPageReason =
  | 'not-a-pdf'
  | 'locked'
  | 'missing-file'
  | 'page-out-of-range'
  | 'invalid-option'
  | 'no-space'
  | 'io'
  | 'unavailable';
```

<!-- /api -->

|                 | iOS                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Android                                                                                                                                                                                                                      |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `renderPage`    | `ios/pdf/AstryxPdfModule.mm`: PDFKit opens the document (`locked`: a password protects it); the page's crop box, its rotation applied, is drawn by `PDFPage` into a bitmap whose longest side is `maxPixels` (white behind transparent content), on one serial queue per runtime                                                                                                                                                                                                                                                                                                                                                                                               | `pdf/AstryxPdfModule.kt`: PdfRenderer (a `file://` path or a `content://` descriptor) on the PDF views' shared render pool, one lane per runtime; the page is rendered into a white bitmap whose longest side is `maxPixels` |
| The picture     | a PNG in the runtime's AstryxFiles cache, `pdf-page-<sha256 hex>.png` after the document's resolved path, size and modification time, the page and `maxPixels`: the same request lands on the same file. Written to a hidden temporary file and renamed into place only if the namespace's cache was not cleared since the call: the clear generation is read at the call's entry on AstryxFiles' own queue (the module's methodQueue), in JavaScript's call order, so a clear called after a render always drops it — a queued render draws nothing, one in flight is refused at the rename (AstryxFilesCache.h: a sign-out's clear never finds a picture appearing after it) | the same (`AstryxFilesGeneration`, read on the storage thread where AstryxFiles' clear runs)                                                                                                                                 |
| `signal`        | aborting it sends `cancel({requestId})`: a queued render never starts, one in flight is discarded (its temporary file deleted); the promise resolves `cancelled` at once                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | the same                                                                                                                                                                                                                     |
| Hosted projects | a project renders only files it may read (its cache, tmp and package), judged on the symlink-resolved path the render opens, into its own cache; under the app's `block` override, `not-allowed`                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | the same, on the canonical path (a blocked `pdf` capability leaves the module out of the project's runtime)                                                                                                                  |

`maxPixels` bounds the picture (width × height × 4 bytes while it is drawn), never what a document may hold: no page or
file size is refused, and the caller bounds time (abort the signal). Reasons: `not-a-pdf` and `page-out-of-range`
(`pageCount` on the failure) are definitive for that document; `locked`, `missing-file`, `invalid-option`, `no-space`,
`io`, `unavailable` (the module was torn down during a reload) and the common ones are not.

**Security.** The documents are parsed by the system's own parsers (PDFKit and CoreGraphics on iOS, PdfRenderer and
pdfium on Android) inside the app's process, with no sandbox of their own: a parser memory bug is the OS vendor's to
patch (an accepted residual of version 1). A locked document answers `locked` (no password entry). Messages carry no
URI or path, only the file's name on `missing-file`.

### `AstryxAudioRecorder`

Entry: `/microphone` (capability `microphone`, opted in) · iOS, Android · device spec 1 · engine: simulated (permission `undetermined`
until asked; the states, synthetic levels, a short file on stop). The microphone recorded to a file with a live level
meter, pause and resume — a voice note to upload:

```ts
let permission = await AstryxAudioRecorder.getPermission();
if (permission.ok && permission.state !== 'granted')
  permission = await AstryxAudioRecorder.requestPermission();
if (permission.ok && permission.state === 'blocked') Linking.openSettings(); // only Settings changes it
const started = await AstryxAudioRecorder.start(); // AAC in .m4a, 44.1 kHz mono, 64 kbit/s
if (started.ok) {
  const {recording} = started;
  const stopMeter = recording.subscribeLevels(({level}) => setMeter(level)); // native-timed, every 50 ms
  recording.subscribe(
    status => status.reason === 'interruption' && showResume(),
  );
  // … recording.pause() / recording.resume()
  const file = await recording.stop(); // {uri, durationMs, contentType: 'audio/mp4', size}
  stopMeter();
}
```

Opting `microphone` in has the config plugin (or the shell generator) write iOS `NSMicrophoneUsageDescription`
(`permissions.microphone` overrides the default text) and Android `android.permission.RECORD_AUDIO`; a core-only app
carries neither, and its recorder answers `not-linked`. Nothing asks until the app calls `requestPermission()`.

<!-- api:AstryxAudioRecorder -->

```ts
interface AstryxAudioRecorderApi extends AstryxCapability {
  /** The microphone permission, never prompting. */
  getPermission(): Promise<AudioRecorderPermissionResult>;
  /** Asks for the microphone where the system allows a prompt, then answers the state. */
  requestPermission(): Promise<AudioRecorderPermissionResult>;
  /** Starts recording (the permission must be granted first). */
  start(options?: AudioRecordingOptions): Promise<AudioRecordingStartResult>;
}

interface AudioRecordingOptions {
  /** Default `aac`. */
  readonly format?: AudioRecordingFormat;
  /** Picks `sampleRate`, `channels` and `bitRate` together; a field given beside it wins. */
  readonly preset?: AudioRecordingPreset;
  /** Hz; default 44100 (or the preset's). */
  readonly sampleRate?: number;
  /** 1 (default) or 2 (or the preset's). */
  readonly channels?: 1 | 2;
  /** The AAC encoder's bits per second; default 64000 (or the preset's). */
  readonly bitRate?: number;
  /** How often levels arrive while recording, ms (default 50, at least 16); `false` turns levels off. */
  readonly levelIntervalMs?: number | false;
}

interface AudioRecording {
  /** This recording's id (unique in the runtime). */
  readonly id: string;
  /** The file being written. */
  readonly uri: string;
  /** `audio/mp4`. */
  readonly contentType: string;
  /** The last state the native side reported. */
  status(): AudioRecordingStatus;
  pause(): Promise<AudioRecordingResult>;
  resume(): Promise<AudioRecordingResult>;
  /** Finishes the file and answers it; after the recording ended on its own, answers that file. */
  stop(): Promise<AudioRecordingStopResult>;
  /** Stops and deletes the file. */
  cancel(): Promise<AudioRecordingResult>;
  /** Each state change (never the current one); returns the unsubscribe. */
  subscribe(listener: (status: AudioRecordingStatus) => void): () => void;
  /** Each input level while recording; returns the unsubscribe. */
  subscribeLevels(listener: (level: AudioRecordingLevel) => void): () => void;
}

interface AudioRecordingStatus {
  readonly state: AudioRecordingState;
  readonly reason?: AudioRecordingChangeReason;
  readonly message?: string;
  /** Recorded time so far, ms. */
  readonly durationMs: number;
  /** The input in use (`iPhone Microphone`, a headset's name), '' when unknown. */
  readonly input: string;
  /** Once stopped (by `stop()` or on its own): the finished file. */
  readonly file?: AudioRecordingFile;
}

interface AudioRecordingLevel {
  /** Average power, 0–1 over −50…0 dBFS (a meter's height). */
  readonly level: number;
  /** Peak power, 0–1 over −50…0 dBFS. */
  readonly peak: number;
  /** Average power in dBFS. */
  readonly db: number;
  /** Recorded time so far, ms. */
  readonly durationMs: number;
}

interface AudioRecordingFile {
  /** `file://…/recording-<id>.m4a` (`.wav` for `wav`). */
  readonly uri: string;
  /** Recorded time, ms (pauses left out). */
  readonly durationMs: number;
  /** `audio/mp4` or `audio/wav`. */
  readonly contentType: string;
  /** Bytes. */
  readonly size: number;
}

type AudioRecorderReason =
  | 'not-declared'
  | 'not-granted'
  | 'busy'
  | 'invalid-option'
  | 'not-found'
  | 'invalid-state'
  | 'no-input'
  | 'no-space'
  | 'io'
  | 'no-activity'
  | 'unavailable';
```

<!-- /api -->

|               | iOS                                                                                                                                                                                                                                                                                                                                                                                   | Android                                                                                                                                                                                                                                |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Permission    | AVAudioApplication's record permission (iOS 17+; AVAudioSession's before): `undetermined`, `granted`, `blocked` (denied or restricted; iOS has no ask-again state). Without `NSMicrophoneUsageDescription`: `not-declared`, never prompted                                                                                                                                            | `RECORD_AUDIO`: `granted`, `denied` (refused once, may ask again), `blocked` ("don't ask again"), `undetermined`; not in the merged manifest: `not-declared`; the prompt goes through the current activity (`no-activity` without one) |
| Recording     | `ios/microphone/AstryxAudioRecorder.mm`: an AVAudioEngine input tap into `AstryxAudioRecordingWriter` (AAC in .m4a, converted from the input's format to the requested rate and channels); the shared AVAudioSession in PlayAndRecord (speaker, Bluetooth input) for the recording, its category, mode and options put back afterwards and the session deactivated with notify-others | `microphone/AstryxAudioRecorderModule.kt`: MediaRecorder (MIC, MPEG-4, AAC; pause and resume are MediaRecorder's) on one recorder thread; transient exclusive audio focus while recording                                              |
| The file      | `recording-<id>.m4a` in the runtime's AstryxFiles cache (`AstryxFiles.remove(name)` deletes it; a sign-out's `clear` removes it with the rest). No duration or size cap of ours: it records until `stop`, `cancel`, the app leaving the foreground or the disk filling                                                                                                                | the same                                                                                                                                                                                                                               |
| Levels        | every `levelIntervalMs` (default 50, at least 16; `false` turns them off) a timer on the module's queue reads the RMS and peak of the buffers since the last read: `level` / `peak` 0–1 over −50…0 dBFS, `db` the average                                                                                                                                                             | a tick reads MediaRecorder's largest amplitude since the last read: a peak, so `level` equals `peak` there                                                                                                                             |
| Interruptions | a call, Siri or another app: `paused` + `interruption`; its end: `paused` + `interruption-ended` (the app may `resume()`); media services reset: the file is finished (`stopped` + `media-services-reset`)                                                                                                                                                                            | audio focus lost, or the system silencing the recording (API 29+): `paused` + `interruption`; focus back: `paused` + `interruption-ended`                                                                                              |
| Route         | the input changed (a headset in or out): it keeps recording (the engine re-taps the new input's format); `route` with the new input's name                                                                                                                                                                                                                                            | an input device added or removed: `route` with the routed input's name                                                                                                                                                                 |
| Background    | the app entering the background finishes the file and keeps it: `stopped` + `background` (inside a background task, so the file's last packets are written); `stop()` then answers that file                                                                                                                                                                                          | the app's last started activity stopping does the same                                                                                                                                                                                 |

**Background recording** is not in revision 1: no background-audio mode or microphone foreground service is asked
for, so leaving the app always ends the recording with its file kept (the `media` capability's `UIBackgroundModes audio`
does not change that). A later revision may add it behind a shell option. **hosted projects** may not record: the
module is served and self-gated, so a project's permission read and `start` answer `not-allowed`. Reasons:
`not-declared`, `not-granted` (start before the permission is granted), `busy` (one recording at a time per process; or
a prompt is showing), `invalid-option`, `not-found`, `invalid-state`, `no-input` (no microphone, or the system refused to
start it), `no-space`, `io`, `no-activity`, `unavailable`, and the common ones.

### `AstryxPhotoLibrary`

Entry: `/photos` (capability `photos`, opted in) · iOS, Android · device spec 1 · engine: access `undetermined` → `full`
on request, a small fixed placeholder library, export to the cache with progress. The person's photo library, read: the access, newest-first
pages, a natively decoded thumbnail per asset (`PhotoThumbnail`), export to files and change events — a recent-photos
grid with multi-select — and an add-only save of a file the app holds (`saveToLibrary`, opted in with
`photos.saveToLibrary`):

```ts
const access = await AstryxPhotoLibrary.getAccess(); // never asks
if (access.ok && access.canAsk) await AstryxPhotoLibrary.requestAccess(); // the system prompt
const page = await AstryxPhotoLibrary.listAssets({pageSize: 60}); // then {cursor: page.nextCursor}
// a cell: <PhotoThumbnail assetId={asset.id} style={{width: 120, height: 120}} />
const saved = await AstryxPhotoLibrary.exportAssets(selected, {
  format: 'jpeg',
  maxPixels: 2048,
  onProgress,
  signal,
});
const subscription = AstryxPhotoLibrary.addChangeListener(() =>
  reloadFromTheNewest(),
);
const added = await AstryxPhotoLibrary.saveToLibrary(photo.uri); // a captured photo or video, a downloaded file
// {ok: true, id, mediaType} | {ok: false, reason: 'not-declared' | 'denied' | 'unsupported-type' | 'not-found' | …}
```

<!-- api:AstryxPhotoLibrary -->

```ts
interface AstryxPhotoLibraryApi extends AstryxCapability {
  /** The app's photo access; never asks. */
  getAccess(): Promise<PhotoAccessResult>;
  /** Shows the system prompt when access is undetermined, then answers the access. */
  requestAccess(): Promise<PhotoAccessResult>;
  /** Whether `presentLimitedPicker` runs on this device (iOS 15+, Android 14+); it also needs `limited` access. */
  canPresentLimitedPicker(): boolean;
  /** With `limited` access: the system's picker of which photos the app sees; resolves when it closes. */
  presentLimitedPicker(): Promise<PhotoAccessResult>;
  /** The photos and videos the app can see, newest first, one page at a time (one album's with `albumId`). */
  listAssets(options?: ListPhotosOptions): Promise<PhotoPageResult>;
  /** The albums the app can see that hold the asked media, with their counts (contract feature `albums`). */
  listAlbums(options?: ListAlbumsOptions): Promise<PhotoAlbumsResult>;
  /** One asset's stored file name, media type and size (contract feature `asset-info`). */
  getAssetInfo(id: string): Promise<PhotoAssetInfoResult>;
  /** Writes each asset to a file in the runtime's AstryxFiles cache, in the order given. */
  exportAssets(
    ids: readonly string[],
    options?: ExportPhotosOptions,
  ): Promise<ExportPhotosResult>;
  /** Adds one image or video file the app holds (a `file://` URI — a captured photo or video, an exported or downloaded file; on Android also a `content://` URI the app can read) to the person's photo library with add-only access: iOS asks for add-only photo access (its own prompt, once) and never for read access; Android writes through MediaStore (no permission from Android 10; WRITE_EXTERNAL_STORAGE, asked here, on Android 7–9). */
  saveToLibrary(
    uri: string,
    options?: SaveToLibraryOptions,
  ): Promise<SaveToLibraryResult>;
  /** Called when the visible library or the access changes; restart paging from the newest. */
  addChangeListener(listener: (event: PhotoLibraryChangeEvent) => void): {
    remove(): void;
  };
}

interface PhotoAccessState {
  readonly access: PhotoAccess;
  /** Whether `requestAccess()` would show the system prompt now (false: only Settings can change it). */
  readonly canAsk: boolean;
}

interface ListPhotosOptions {
  /** Where to continue: a page's `nextCursor`; absent or null = the newest. */
  readonly cursor?: string | null;
  /** Assets per page (a whole number ≥ 1). */
  readonly pageSize?: number;
  /** Default both. */
  readonly mediaTypes?: readonly PhotoMediaType[];
  /** One album's items (an id `listAlbums` answered); absent or null = the whole library. */
  readonly albumId?: string | null;
}

interface PhotoAsset {
  /** Opaque: iOS a PhotoKit local identifier, Android a MediaStore content URI. */
  readonly id: string;
  readonly mediaType: PhotoMediaType;
  /** The stored pixel size (0 when the library does not know it). */
  readonly width: number;
  readonly height: number;
  /** When it was taken (Android: else added), milliseconds since 1970; null when unknown. */
  readonly creationDate: number | null;
  /** Seconds; 0 for an image. */
  readonly duration: number;
}

interface ExportPhotosOptions {
  /** `jpeg` (default): an image as a JPEG, upright, a video as an MP4 (iOS re-encodes a QuickTime movie; Android copies the stored file and reports its own type when it is not MP4). */
  readonly format?: 'jpeg' | 'original';
  /** `jpeg` images: the longest side's bound in pixels (a whole number ≥ 1); absent = full size. */
  readonly maxPixels?: number;
  /** `jpeg`: 0–1. */
  readonly quality?: number;
  /** iOS: download an iCloud-only original first (default true; false fails those assets `download-failed`). */
  readonly allowNetwork?: boolean;
  /** Aborting it stops the export: `{ok: false, reason: 'cancelled', files}` keeps what was already written. */
  readonly signal?: PhotoAbortSignal;
  readonly onProgress?: (event: PhotoExportProgressEvent) => void;
}

interface ExportedPhoto {
  readonly id: string;
  /** The file's `file://` URI. */
  readonly file: string;
  /** Its AstryxFiles cache name (`photo-<sha256 hex>.<ext>`): `AstryxFiles.remove(name)` deletes it. */
  readonly name: string;
  readonly mimeType: string;
  readonly mediaType: PhotoMediaType;
  readonly width: number;
  readonly height: number;
  /** Bytes. */
  readonly size: number;
}

type PhotoExportItemReason =
  | 'missing'
  | 'download-failed'
  | 'unreadable'
  | 'no-space'
  | 'io'
  | 'cancelled'
  | 'error';

type PhotoLibraryReason =
  | 'denied'
  | 'invalid-option'
  | 'stale-cursor'
  | 'unavailable'
  | 'no-space'
  | 'io'
  | 'not-found';

interface SaveToLibraryOptions {
  /** What the file holds; absent = from the file's type (its extension, or an Android content URI's type). */
  readonly mediaType?: PhotoMediaType;
}

interface SavedToLibrary {
  /** The new asset's id: iOS a PhotoKit local identifier, Android a MediaStore content URI — the id `listAssets` answers for it (reading it back needs read access). */
  readonly id: string | null;
  readonly mediaType: PhotoMediaType;
}

type SaveToLibraryReason =
  | 'not-declared'
  | 'denied'
  | 'unsupported-type'
  | 'not-found'
  | 'invalid-option'
  | 'unavailable'
  | 'no-space'
  | 'io';
```

<!-- /api -->

|                  | iOS                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Android                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Access           | `ios/photos/AstryxPhotoLibrary.mm`: PHPhotoLibrary's read-write authorization (`full`, `limited`, `denied`, `restricted`, `undetermined`); `requestAccess` asks only while undetermined; `presentLimitedPicker` (iOS 15+) is PHPhotoLibrary's limited-library picker over the top view controller                                                                                                                                                                                  | `photos/AstryxPhotoLibraryModule.kt`: READ_MEDIA_IMAGES / READ_MEDIA_VIDEO (13+; full), READ_MEDIA_VISUAL_USER_SELECTED alone (14+; limited), READ_EXTERNAL_STORAGE (12 and older); `presentLimitedPicker` (14+) asks again, which shows the system's selected-photos picker                                                                                                                                                                                  |
| `listAssets`     | one PHFetchResult per media-type set, newest first by creation date, kept until the library changes; a page reads only its own range; a cursor from before a change answers `stale-cursor` (start again from the newest)                                                                                                                                                                                                                                                           | one MediaStore Files query per page (DATE_TAKEN, then DATE_ADDED and _ID, newest first; an item with no date taken sorts after the dated ones), `pageSize + 1` rows after the cursor's anchor — a keyset (the last row's sort key), so an item added or removed between pages shifts nothing and a cursor stays valid                                                                                                                                         |
| `PhotoThumbnail` | `ios/photos/AstryxPhotoThumbnailView.mm`: PHCachingImageManager at the view's pixel size (a degraded picture first, then the final one; network allowed for iCloud), one process-wide memory cache keyed by asset and size                                                                                                                                                                                                                                                         | `photos/AstryxPhotoThumbnailView.kt`: `ContentResolver.loadThumbnail` (29+; MediaStore thumbnails before) on a three-thread pool, one LRU cache of an eighth of the heap keyed by asset and size; a new id or the view going cancels the decode                                                                                                                                                                                                               |
| `exportAssets`   | into the runtime's AstryxFiles cache (`photo-<sha256 hex>.<ext>`, committed only if the cache was not cleared since the call); `original` streams the stored resource (PHAssetResourceManager; HEIC stays HEIC); `jpeg` re-encodes upright with ImageIO at most `maxPixels`; a video is streamed when MPEG-4, else re-encoded to MP4 (AVAssetExportSession); iCloud originals download first when `allowNetwork` (ten minutes without progress fails that asset `download-failed`) | the same cache rule; `original` copies the stored bytes; `jpeg` decodes with ImageDecoder (28+, orientation applied; BitmapFactory with EXIF rotation before) and writes a JPEG; videos are copied as stored (no transcoding: a non-MP4 video keeps its own type in `mimeType`)                                                                                                                                                                               |
| Change events    | PHPhotoLibraryChangeObserver, and the access re-read when the app becomes active; one event a second at most                                                                                                                                                                                                                                                                                                                                                                       | a ContentObserver on the image and video collections, and the access re-read on resume; the same coalescing                                                                                                                                                                                                                                                                                                                                                   |
| Save             | `saveToLibrary` (feature `save-to-library`): never read access. `not-declared` unless Info.plist has NSPhotoLibraryAddUsageDescription (iOS ends an app that asks without it); PHPhotoLibrary's add-only authorization (`PHAccessLevelAddOnly`, its own prompt, once); a PHAssetCreationRequest adds the file as a photo or video resource (copied, never moved); the answer names the new asset's local identifier; the media type from the file's extension unless given         | `not-declared` without the `<application>` meta-data `org.astryx.platform.photos.saveToLibrary` (and on 9 and older WRITE_EXTERNAL_STORAGE); 10+: a MediaStore row in Pictures or Movies inserted `IS_PENDING`, the bytes written through it, then published (deleted on a failure), no permission; 7–9: WRITE_EXTERNAL_STORAGE asked when not granted, the file copied into the public folder and its row inserted; `file://` and readable `content://` URIs |
| Hosted projects  | every call answers `not-allowed`; the thumbnail view reports `not-allowed` and draws nothing (the person's photo library is the app's alone)                                                                                                                                                                                                                                                                                                                                       | the same                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

No limit of ours on a page, the library or an export: `pageSize` is a page, `maxPixels` bounds a JPEG's decode, and the
caller bounds time (abort the signal). One asset's failure never fails the rest (`failures` names each id and why:
`missing`, `download-failed`, `unreadable`, `no-space`, `io`, `cancelled`). The files are the caller's: remove them with
`AstryxFiles.remove(name)` when done (a cancelled export keeps the ones already written). The app opts in with `photos` in the config
plugin's `capabilities` (`permissions.photoLibrary` overrides the iOS purpose string); the Android permissions and the
iOS usage string are written only then. The add-only save is its own opt-in, the photos option `photos.saveToLibrary`
(`"photos": {"saveToLibrary": true}` beside `capabilities`): it writes iOS `NSPhotoLibraryAddUsageDescription`
(`permissions.photoLibraryAdd` overrides its text), Android `WRITE_EXTERNAL_STORAGE` with maxSdkVersion 28 and the
`<application>` meta-data `org.astryx.platform.photos.saveToLibrary`; without it `saveToLibrary` answers `not-declared`
and writes nothing. A save needs no read access and asks for none (`getAccess` stays what it was); its failures are
named (`not-declared`, `denied`, `unsupported-type`, `not-found` for no readable file, `invalid-option`, `no-space`,
`io`, `not-allowed` in a hosted project, `unavailable` when the module was torn down or Android has no activity for the
prompt, `error`), never a silent success.

### `PhotoThumbnail`

Entry: `/photos` · iOS, Android · engine: flat placeholder tiles.

<!-- api:PhotoThumbnail -->

```ts
interface PhotoThumbnailProps extends AbsentViewProps<PhotoThumbnailReason> {
  /** An asset id `listAssets` answered. */
  assetId: string;
  /** `cover` (default): fill and crop; `contain`: fit the whole picture. */
  contentMode?: 'cover' | 'contain';
  /** The decoded picture's pixel size. */
  onLoad?: (event: {readonly width: number; readonly height: number}) => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
}

type PhotoThumbnailReason = 'missing' | 'denied' | 'unreadable';
```

<!-- /api -->

### `SymbolView`

Entry: `.` · iOS · engine: absent (the library draws its icon masks).
Absent: renders `fallback` and calls `onError` with `no-native-view` once per mount ([Absent native components](#absent-native-components)).

<!-- api:SymbolView -->

```ts
interface SymbolViewProps extends Omit<ViewProps, 'children'>, AbsentViewProps {
  /** The SF Symbol name (`checkmark.circle.fill`). */
  readonly symbolName: string;
  /** The point size (the icon's side). */
  readonly size: number;
  readonly color: ColorValue;
  readonly weight?: SymbolWeight;
  readonly effect?: SymbolEffect;
  /** Flips the glyph for right-to-left (for symbols with a direction). */
  readonly mirrored?: boolean;
  readonly style?: StyleProp<ViewStyle>;
}
```

<!-- /api -->

**iOS** `UIImageView` with `UIImage systemImageNamed:` and `UIImageSymbolConfiguration` (point size = the icon side,
weight from the caller, stepped up under Bold Text), tinted, mirrored for right-to-left icons, inset 1/12 of its side to
match the masks' padding. The view takes an SF Symbol name (`symbolName`); the library maps Astryx icon names.
**Android** not built (the library draws its vector glyphs through `NativeVectorView`).

### `MaterialView`

Entry: `.` · iOS · engine: implemented (`glass.rs`: one Liquid Glass material fitted to iOS 27 Simulator captures).
Absent: renders its children in a plain `View` ([Absent native components](#absent-native-components)).

<!-- api:MaterialView -->

```ts
interface MaterialViewProps extends ViewProps {
  /** Default `glass`. */
  readonly variant?: MaterialVariant;
  /** Default `regular`. */
  readonly intensity?: MaterialIntensity;
  /** The material's colour mode: `light` or `dark` pins it; `system` lets it follow the OS (the trait collection). */
  readonly colorScheme?: ColorScheme;
  /** A tint over the material (glass takes it as its tint colour). */
  readonly tint?: ColorValue;
  /** Glass that reacts to touch (iOS 26). */
  readonly interactive?: boolean;
  readonly cornerRadius?: number;
  readonly children?: React.ReactNode;
}
```

<!-- /api -->

**iOS** a background `UIVisualEffectView`: `UIGlassEffect` (regular / clear, `interactive`, `tintColor`) on iOS 26+, a
system `UIBlurEffect` material (ultra thin → chrome) below iOS 26 or for `blur`; user-interface style pinned to the
caller's mode. **Android** not built (the library draws its translucent fill).

### `GlassContainerView`

Entry: `.` · iOS (26 and later) · engine: glass surfaces inside blend as one group; a plain `View` elsewhere.
Absent: renders its children in a plain `View` ([Absent native components](#absent-native-components)).

<!-- api:GlassContainerView -->

```ts
interface GlassContainerViewProps
  extends
    AccessibilityProps,
    Pick<
      ViewProps,
      | 'style'
      | 'pointerEvents'
      | 'testID'
      | 'nativeID'
      | 'onLayout'
      | 'children'
    > {
  /** How close two glass shapes come before they blend (pt). */
  readonly spacing?: number;
  /** The rendered view (the native container, or the plain `View` where it is absent). */
  readonly ref?: React.Ref<React.ComponentRef<typeof View>>;
}
```

<!-- /api -->

The iOS glass container (`UIGlassContainerEffect`): glass `MaterialView`s inside it blend into one material where they
come within `spacing` points, as SwiftUI's `GlassEffectContainer`. Below iOS 26 the native component is a plain container; on
Android, in Jest and in an older binary the children render in a plain `View`, so content never disappears with the
effect. The library's `MaterialGroup` composes it.

### Icon masks (`NativeIconView`)

Entry: `.` · iOS, Android · native component `AstryxIconView`, module `AstryxIcons`. The library's `Icon` draws its
theme icon masks through it where `NativeIconView` is available, else React Native's `Image`.

| Icon masks (`AstryxIconView` Fabric view, `AstryxIcons` Turbo native module) | `ios/icons/AstryxIconView.mm` + `AstryxIconCache.mm`: a `UIImageView` drawing one theme icon mask (the library's PNG masks) as a template image, tinted, aspect-fit, mirrored for RTL. A mask in the process-wide decoded cache, in the app bundle, on disk or in a `data:` URI is set **in `updateProps`**, so the icon is in the view's first frame; an http(s) mask (Metro, in a development bundle or a hosted project) is fetched once and kept — Metro sends no cache headers, so React Native's `Image` refetches every mount and a menu's icons land one by one. `AstryxIcons.prefetch({uris, scale})` warms the cache with the active theme's remote masks (the library calls it from AstryxProvider; local masks are never prefetched, they decode in the view). Cache: `NSCache` keyed by (URI, scale), 12 MB cost limit, count kept through its delegate. JavaScript: `NativeIconView` (`uri`, `scale`, `tint`, `mirrored`; a plain `Image` without the view) with `isNativeIconViewAvailable()`, and `AstryxIcons.prefetch({uris, scale})` → `AstryxResult<{loaded, failed}>` (`not-allowed` in a hosted project: § project boundary). | `android/…/icons/`: the same view (`AppCompatImageView`, `SRC_IN` tint) over an `LruCache` of bitmaps keyed by (URI, scale), 1/16 of the memory class; drawable-resource names (release assets), `file:`, `asset:/` and `data:` decode synchronously, http(s) once over OkHttp. |
| Material (`AstryxMaterialView` Fabric view) | `ios/material/AstryxMaterialView.mm`: a background layer holding a `UIVisualEffectView`: `UIGlassEffect` (regular / clear, `interactive`, `tintColor`) on iOS 26+, a system `UIBlurEffect` material (ultra thin → chrome) below iOS 26 or for `blur`; user-interface style pinned to `colorScheme` (`light`/`dark`), or following the trait collection (`system`, the default without a `PlatformAppearanceProvider`; revision 2 — a revision-1 binary pins the mode JavaScript reads from the OS); clipped to the corner radius (continuous corners, at most a capsule). Rendered as a leaf behind the surface's content. | **Not built: the library's translucent token fill.** `RenderEffect` blur (API 31+) blurs a view's own content, not what is behind it, so it is no backdrop material; Material 3 uses tonal surfaces instead. |

- **In a hosted project:** `AstryxIcons.prefetch` answers `not-allowed`, and a remote `http(s)` mask draws nothing
  ([project boundary](#project-boundary-capability-policy-ios-android-and-the-engine)).

### Drag and drop (`NativeDragItemView`, `NativeDropZoneView`)

Entry: `.` · iOS, Android · native components `AstryxDragItem`, `AstryxDropZone`.

Two views behind the library's `Draggable`, `DropZone` and `ReorderableList` (`docs/architecture/drag-and-drop.md`):
`src/dragDrop/` exports `DragItemView`, `DropZoneView`, `isNativeDragItemViewAvailable()` and `isNativeDropZoneViewAvailable()` (one per view; a drag needs both) and the
`dragDrop` handle, and imports nothing from the library; `capabilities.tsx` passes the views through as
`gestures.DragItem` / `gestures.DropZone` (`gestures.supports('DragDrop')`). Without them the library draws the drag
in JavaScript. Specs: `src/specs/AstryxDragItemNativeComponent.ts`, `src/specs/AstryxDropZoneNativeComponent.ts`.

|               | iOS (`ios/dragdrop/`)                                                                                                                                                                                                                                                            | Android (`dragdrop/`)                                                                                                                                                                                                                      |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Lift          | `UIDragInteraction` (enabled on iPhone): the system long press, lift animation and preview (clipped to `previewCornerRadius`), arbitration with scroll views and a context menu on the same item, pointer drags, haptics; React Native's touch cancelled when the session begins | a press held for the long-press timeout (movement past the touch slop cancels it) starts `startDragAndDrop` with the drag-start haptic; the shadow is the view clipped to the radius; React Native's touch cancelled (`NativeGestureUtil`) |
| Data          | the session's local object (id, type, text); `itemText` as a plain-text item provider; leaves the app only with `crossApp`                                                                                                                                                       | local state (id, type, text); ClipData `application/x-astryx-drag; type=<itemType>` plus `text/plain`; `DRAG_FLAG_GLOBAL` with `crossApp`                                                                                                  |
| Zone          | `UIDropInteraction`: the innermost zone that accepts the item; a proposal with `dropOperation` (copy badge); text from other apps loaded on the drop                                                                                                                             | an `OnDragListener`: the innermost interested view gets the locations; drag-and-drop permissions for another app's text                                                                                                                    |
| Auto-scroll   | `CADisplayLink` over the nearest enclosing scroll view on each axis, at the platform's frame-rate policy (`interacting`: up to 120 Hz, 60 under Low Power Mode)                                                                                                                  | `Choreographer` over the nearest scrollable ancestor on each axis                                                                                                                                                                          |
| Accessibility | drag source and drop point descriptors                                                                                                                                                                                                                                           | none of the platform's (the library's move actions)                                                                                                                                                                                        |

Not recycled on iOS: `AstryxDragItem` answers `shouldBeRecycled` NO (a drag session and its payload are per instance; each mount is a fresh view, pinned by `AstryxViewRecyclingTests`).

Events (one object each): `onDragItemLift`, `onDragItemStart`, `onDragItemEnd {operation, dropped}` (every lift ends);
`onDropZoneEnter` / `onDropZoneMove {x, y, itemId, itemType}` (zone dp), `onDropZoneLeave {itemId}`,
`onDropZonePerform {x, y, itemId, itemType, text}`. Limits: one item per session (no iPad multi-item); no TalkBack drag
actions; not run on a device yet (unit tests and builds).

### Selectable text (`NativeSelectableTextView`)

Entry: `.` · iOS, Android · native component `AstryxSelectableText`.

`SelectableTextView` is one native text view over styled blocks, so a selection crosses paragraphs, headings and list
items and copies as one text (React Native's `selectable` Text selects one Text at a time). The library's Markdown
`isSelectable` composes each run of prose blocks into it; an app can use it directly
(docs/architecture/selectable-text.md has the model, the events and the per-platform notes).

```tsx
<SelectableTextView
  blocks={[
    {role: 'heading', runs: [{text: 'Title'}]},
    {runs: [{text: 'Body'}]},
  ]}
  onSelectionChange={s => setPicked(s.text)}
/>
```

| Prop                                                                                                                                                                      | Default       | iOS                                                                  | Android                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `blocks` (runs: text, font, colours, decoration, `href`, `isMarker`; block: role, level, line height, spacing, indent, alignment, `dynamicTypeRamp`, accessibility label) | —             | NSAttributedString in a selectable UITextView; fonts through RCTFont | one Spannable in a selectable TextView; fonts through ReactTypefaceUtils |
| `isSelectable`                                                                                                                                                            | `true`        | `selectable`                                                         | `setTextIsSelectable`                                                    |
| `selectionColor`                                                                                                                                                          | platform tint | text view tint                                                       | highlight colour                                                         |
| `colorScheme`                                                                                                                                                             | `system`      | interface style of the menu and handles                              | no effect (the activity's theme)                                         |
| `allowFontScaling`, `maxFontSizeMultiplier`                                                                                                                               | `true`, none  | Dynamic Type per block ramp (UIFontMetrics)                          | system font scale (sp)                                                   |
| `onSelectionChange({start, end, blocks, text})`                                                                                                                           | —             | UITextView selection                                                 | `onSelectionChanged`                                                     |
| `onLinkPress({href, blockIndex})`                                                                                                                                         | —             | link tap (UIKit's link action and menu replaced)                     | tap on a link span with nothing selected                                 |
| ref: `setSelection({start, end})`, `selectBlocks({first, last})`, `clearSelection()`                                                                                      | —             | `setSelection` command                                               | `setSelection` command                                                   |

`AstryxSelectableText.isAvailable()` / `version()` probe the binary. Not recycled on iOS: the view answers `shouldBeRecycled` NO (the selection and the last reported selection and size are per instance; each mount is a fresh view, pinned by `AstryxViewRecyclingTests`). `estimatedHeight` is held until the native component's
first size report (Markdown passes what a settling streamed run measured as Text). Copy writes plain text, blocks and line breaks as
"\n" (iOS overrides UITextView's `copy:`, which would write rich text). The view reports the height its text needs at its
width and the wrapper applies it (one layout pass after the text changes). Accessibility: one element per block (headings as headers; a block's links as actions). Without the native
view (web, Jest, an older binary) each block is a selectable React Native Text (or the `fallback` prop),
`onError({reason: 'no-native-view'})` comes once and `AstryxSelectableText.isAvailable()` is false. An engine plays the same contract (long press or double tap selects a word; Copy and Select All; no
handle drags).

### Vector view (`NativeVectorView`)

Entry: `.` · iOS, Android · native component `AstryxVectorView`, module `AstryxVectorInfo`.

`NativeVectorView` draws one `VectorScene` (`src/vector/types.ts`, wire version 1, or 2 with groups) natively: iOS with CoreGraphics in a
drawing view (`ios/vector/AstryxVectorView.mm`), Android with Canvas and Path (`android/…/vector/AstryxVectorView.kt`).
The library's `Vector` (and LineChart, AreaChart, BarChart, Sparkline and DonutChart on it) writes the scene and renders
`NativeVectorView` where `isNativeVectorViewAvailable()` holds; a project can also render it itself. `src/vector/types.ts` holds the rules
every reader follows (iOS, Android, an engine); `src/vector/conformance.json` holds the cases they share.

- **Scene:** `{version: 1 | 2, viewBox, fit, alignX, alignY, shapes}`. Each shape is `path` (absolute commands in one flat
  array: `0 x y` move, `1 x y` line, `2 x1 y1 x2 y2 x y` cubic, `3 x1 y1 x y` quadratic, `4` close) with `fill` and/or
  `stroke` (a `#RRGGBBAA` color, or a linear or radial gradient in the shape's box or in user space, pad spread),
  `fillRule`, `strokeWidth`, `strokeCap`, `strokeJoin`, `strokeMiterLimit`, `dash`, `dashOffset`, `opacity`,
  `transform` and `nonScalingStroke`. The library parses SVG path data (every command; arcs become cubics) into this
  form, so the native readers stay small.
- **Gradient boxes:** a box-unit gradient maps to the paint's `bbox`, which the library computes from the curve's own
  extent (after the shape's transform), so every renderer maps the same box; without one a renderer measures the path.
  A box of zero width or height draws no paint (SVG).
- **Placement:** `viewBox` with `fit` (`meet`, `slice`, `none`; anything else reads as `meet`) and `alignX`/`alignY`
  follows SVG's preserveAspectRatio. Points are mapped to the view before stroking: widths and dashes scale by
  `sqrt(|sx·sy|)` of that mapping, or not at all with `nonScalingStroke`. Shape and group transforms move geometry but
  never scale strokes (unlike SVG).
- **Large Content Viewer image (revision 2, iOS):** `isLargeContentImage` makes the scene, drawn again offscreen as a
  template image (the HUD tints it) 72 pt on the box's long side, the `largeContentImage` (with `scalesLargeContentImage`)
  of the nearest React Native ancestor that shows the viewer (`accessibilityShowsLargeContentViewer`). It follows the
  scene, flips with a mirrored view, and is taken off when the prop goes or the view leaves (only where it is still this
  view's image; one such view per control: the last to sync wins). Only React Native views are written to, and the walk stops at the surface's root view (a hosted
  project cannot reach the app's views). Android and a revision-1 binary ignore it. The library's bar controls set it
  through `LargeContentGlyph` / `LargeContentIcon`, public at the package root with `largeContentProps` for an app's own fixed-size controls.
- **Opacity** below 1 applies to a shape as a group (iOS: a transparency layer; Android: a layer around the shape when
  it has a fill and a stroke, paint alpha otherwise), so a stroke never shows through its own fill.
- **Groups (wire version 2):** `{type: 'group', children, clip?, mask?, opacity?, transform?}`. `clip` is a path (with
  `fillRule`) in the group's coordinates; `mask.children` are drawn as the mask, by their alpha or (`mode:
'luminance'`) their luminance × alpha, per pixel after the mask is composited (black-on-white holes work); `opacity`
  fades the group as one; `transform` moves the clip, the mask and the children. Alpha masks: a nested layer
  composited destination-in. Luminance masks: iOS draws the mask over black into an sRGB bitmap, turns each pixel into gray with the same
  luminance coefficients as Android and the engine, and clips to it;
  Android (and the engine) draw it over black in a layer composited DST_IN through a luminance-to-alpha color filter.
  Groups nest. A scene without groups stays version 1.
- **Never crashes:** every number is checked (a node with a non-number or non-finite value where one belongs is
  skipped), unknown node types are skipped, and JSON nested deeper than 100 levels is refused by an iterative scan
  before parsing (`VECTOR_MAX_NESTING`).
- **Errors and absence:** a scene that cannot be read (`unreadable`), has a version the binary does not read
  (`unsupported-version`) or nests too deep (`too-deep`) draws nothing and is reported once through `onError`
  (native `onVectorError`), one object (`{ok: false, reason, message}`). Without the native component, `NativeVectorView`
  renders `fallback` (default a View with its style, accessibility props and ref, so the layout holds) and reports
  `no-native-view` once. The ref is the native component's.
- **Version:** `AstryxVectorInfo.version()` (the module's `version` constant) is the highest wire version the binary
  reads (2); the library writes nothing newer. A binary without the module has no vector
  view for the library.
- **Touches and screen readers:** the view takes no touches by default. It is hidden from screen readers unless it gets an
  `accessibilityLabel` (then one image); the ViewProps accessibility props given win; the library's components name their own root instead.
- **Evolution:** the version lives in the JSON (`version`). Fields are only added, with defaults that keep today's
  drawing; both platforms (and an engine) ignore fields and skip node types they do not know and draw
  nothing for a version they do not read.
- **Not built:** text, filters, shadows, images, path animation, hit testing.
- **Checks:** `src/vector/conformance.test.ts` and `android/src/test/…/vector/AstryxVectorSceneTest.kt` (the shared
  cases, scene reading, placement); `src/vector/VectorView.test.tsx` (fallback, errors, ref, accessibility, `AstryxVectorInfo`); the library's
  `src/Vector/Vector.test.tsx` (path parsing, the wire form, finite numbers, gradient boxes); the project host sample's
  Charts screen (`samples/preview-hello`, `module=PreviewHelloCharts`).

### Glass view (`NativeGlassView`)

Entry: `.` · iOS glass, a plain view on Android · native component `AstryxGlassView`.

App-drawn tab bars, headers and bar buttons get real, interactive Liquid Glass. The view carries the
`Native` prefix of a library-composed platform view; the existing views beside it (`GlassContainerView`, `MaterialView`)
keep their unprefixed names for 0.1. `MaterialView` (a leaf
behind content) stays for existing callers; `NativeGlassView` holds its content **inside** the glass.

**Why a new view.** `AstryxMaterialView` is a `UIVisualEffectView` the library renders behind a surface's content with
`pointerEvents="none"` (the library's `MaterialBackdrop`): a touch never hits the effect view or anything inside it, so
`UIGlassEffect.interactive` never sees one, and the library's glass only scales (Animated transforms) instead of
reshaping. UIKit's interactive glass responds to touches whose hit view is inside the effect view (its gesture sees
touches on its descendants), so the content has to live in the effect view's `contentView`.

**How it works (iOS 26+).** `NativeGlassView`'s React children mount into a child host inside the glass effect view's
`contentView`; a touch on a child reaches the child (React Native's touch handler is a recognizer on the root view, so
Pressables work as usual) and the interactive glass responds to it. Where no child is, React Native's `pointerEvents` decides: `auto` (default) makes the shown glass's own shape (rounded
corners included) the target, so the glass responds and the view's responder props fire, and a touch outside the shape
passes through; `box-none` always passes through (a wide bar over content); `none` / `box-only` as on a View. Put the
Pressables inside the glass, not around it. The child host keeps the children at their React Native positions whatever
the glass's current shape; children are hit wherever they are.

| Prop                                                                      | Native                                          | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `variant` `'regular' \| 'clear'`                                          | `UIGlassEffectStyle`                            | default regular                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `tint`                                                                    | `UIGlassEffect.tintColor`                       | sent as `glassTint`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `interactive`                                                             | `UIGlassEffect.interactive`                     | default false                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `cornerRadius` number \| `'capsule'`                                      | `cornerConfiguration` (fixed radius or capsule) | at most half the short side; capsule is `shape: 'capsule'` natively (a negative radius means the same)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `materialized`                                                            | `effect` = glass or nil                         | default true; a change on screen animates `effect` in a UIView animation (UIKit's materialize / dematerialize); the children stay                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `animatesLayout`                                                          | spring on the effect view's frame               | when a mounting transaction moves or resizes the glass on screen — its own frame or any wrapper's — the glass starts where it was and springs (0.45 s, bounce 0.15) to its new shape; neighbours in a `GlassContainerView` morph with it. The view's box is compared in the nearest glass container's space (else the nearest scroll view's, else the window's) before and after each transaction; a commit that changes only `morphFrom`/`morphTo`/`progress` does not spring (the morph applies at once). The children are placed at once. Reduce Motion: no spring. A JavaScript-driven (non-native) Animated transform on an ancestor moves the glass in a commit every frame and restarts the spring each time: drive moving chrome with native-driver transforms, or turn `animatesLayout` off while it moves |
| `morphFrom`, `morphTo` `{x, y, width, height, cornerRadius}` + `progress` | effect view frame + corner per props update     | the shape inside the view at `progress` (0…1); both rects or neither. `progress` takes a native-driver `Animated` value                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `intensity`                                                               | `UIBlurEffect` style below iOS 26               | ultra thin → chrome, as `MaterialView`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `colorScheme` (`ColorScheme`: `'light' \| 'dark' \| 'system'`)            | `overrideUserInterfaceStyle`                    | default: the `PlatformAppearanceProvider`'s scheme, else system (follows the trait collection); sent as `unspecified` / `light` / `dark`, as `MaterialView`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

**Native-driver `progress`.** `Animated.createAnimatedComponent(NativeGlassView)` with `progress={value}` and
`useNativeDriver: true`: the prop keeps its name on its way to the native component, so the native animated module builds a
`props` node for `progress` and updates the view on the UI thread with no React render per frame (on Fabric,
`synchronouslyUpdateViewOnUIThread` → the view's `updateProps`). The Jest probe (`NativeGlassView.test.tsx`) checks the JS
half; the Glass lab's "Slow morph, app busy" button checks the native half on the Simulator (the shape keeps moving while the
JavaScript thread is blocked). Once Animated has updated `progress` natively, a later React commit does not put the
JavaScript value back (the view checks React Native's keys managed by Animated, as React Native does for `opacity` and
`transform`): once Animated owns `progress`, a later static `progress` is ignored until the view is recycled.

**Grouping.** Inside a `GlassContainerView` each `NativeGlassView`'s glass effect view is at least one level below the
container's `contentView` (container content → `AstryxGlassView` → effect view), and React Native wrapper Views add
levels. Whether UIKit groups such descendants is Simulator evidence (the Glass lab's "Group" section shows a direct and
a wrapped pair at the same gap); `NativeGlassView.test.tsx` checks that nothing in JavaScript hoists or flattens a nested
glass away.

**Below iOS 26:** a system `UIBlurEffect` material (`intensity`) with a hairline edge, clipped to the shape, behind the
children (no interactive response). **Reduce Transparency:** UIKit draws the glass and the blur opaque itself; the
library paints its opaque surface instead of rendering glass there. **Android:** a plain view around the children (the
library's tonal fill); every glass prop is ignored. **Absent view** (Jest, web, an older binary): the children render
in a plain `View` with the same layout props; `cornerRadius` becomes its `borderRadius` (a number as is, `'capsule'` as
9999), the glass props are dropped. `usePlatformStatus()` reports `glass` available only where the glass draws (iOS with
the view registered), not for Android's plain view group.

**Accessibility.** `NativeGlassViewProps` extends core's `AccessibilityProps` (with every other View prop): the
accessibility props and `ref` reach the native component, or the plain `View` that stands in where it is absent
(`accessibility.test.tsx`; `NativeScrollEdgeView` follows the same rule).

**Probes.** `isNativeGlassViewAvailable()`: the view is registered (iOS and Android). `isLiquidGlassAvailable()`: real Liquid
Glass draws here (iOS 26+ with the view registered).

**Replacing `@callstack/liquid-glass`.** `NativeGlassView` + `GlassContainerView` cover its two views:

| `@callstack/liquid-glass`                           | Astryx                                                                         |
| --------------------------------------------------- | ------------------------------------------------------------------------------ |
| `LiquidGlassView`                                   | `NativeGlassView`                                                              |
| `effect: 'regular' \| 'clear'`                      | `variant`                                                                      |
| `effect: 'none'` (animated dematerialize)           | `materialized={false}` (animated)                                              |
| `interactive`                                       | `interactive`                                                                  |
| `tintColor`                                         | `tint`                                                                         |
| `colorScheme: 'light' \| 'dark' \| 'system'`        | `colorScheme` (same values)                                                    |
| `Animated.createAnimatedComponent(LiquidGlassView)` | `Animated.createAnimatedComponent(NativeGlassView)` (native-driver `progress`) |
| `LiquidGlassContainerView` `spacing`                | `GlassContainerView` `spacing`                                                 |
| `isLiquidGlassSupported`                            | `isLiquidGlassAvailable()`                                                     |

Evidence: Jest (prop mapping, absent view, grouping tree, native-driver probe) and XCUITest screen recordings of the
Glass lab (`…://labs/glass`) on an iOS 26.2 Simulator (iPhone 17 Pro), light and dark: a press-and-hold on a Pressable
inside the interactive capsule makes the glass respond (brightens and lifts) and fires `onPress`, while a `MaterialView`
behind the same Pressables does not respond; a direct and a wrapped pair 8 pt apart in a container (spacing 24) both
blend, and both spring together when the first one widens (wrapper moves included); materialize fades the glass in and
out with the label kept; the `progress` morph keeps widening while the JavaScript thread is blocked (native driver); a
drawn translucent layer above the glass covers it cleanly, a page sheet over glass chrome shows no halo at its edge, and
Reduce Transparency draws solid shapes with no live glass. One seam to know: where glass meets another material edge to
edge, UIKit draws the glass's thin rim highlight along the shared edge, so the seam reads as an edge (no gap or double
blur). Not device qualification.

### Scroll edge for drawn bars (`NativeScrollEdgeView`)

Entry: `.` · iOS 26 and later (a plain view elsewhere) · native component `AstryxScrollEdgeView`.

- **iOS:** `ios/material/AstryxScrollEdgeView.mm`: wraps an app-drawn header, tab bar or toolbar over a scroll view's edge (its React children render as usual). On iOS 26+ it sets that scroll view's `topEdgeEffect`/`bottomEdgeEffect` (`edge`; `effect`: `UIScrollEdgeEffect.style` automatic / soft / hard, or `hidden`) and adds a `UIScrollEdgeElementContainerInteraction` (scroll view, edge) to itself, so the effect follows the bar's own elements as under a system bar. Target: the scroll view whose `nativeID` is `scrollViewNativeID`, else the nearest vertical scroll view beside the bar up to the view controller's root (each ancestor's other branches, then the ancestor itself, so a sticky header inside a list takes that list; text views skipped; a horizontal-only scroller only when nothing vertical is found); no router or react-native-screens needed. Resolution is the shared Core piece **`AstryxScrollTarget`** (`ios/scrollView/AstryxScrollTarget.h`, public as `<AstryxPlatform/AstryxScrollTarget.h>`): `AstryxScrollTargetResolver resolveNativeID:fromView:owner:` (by-id lookup, nearest fallback) and a tracked `AstryxScrollTarget` a host keeps (`setNeedsResolve` on window entry or prop change, `resolveIfNeeded` from `mountingTransactionDidMount:`, `reset` on leaving the window; `onChange(previous, next)`), so native stack and tab hosts name the page's scroll view by the same `nativeID` (the library's `useChromeScroll()` returns it). Re-resolved when the bar enters a window, a prop changes, or after a mounting transaction that inserted or removed views (or updated props while an id is set) while no live target is attached (a remounted list); an idle screen is not re-walked. `scrollViewNativeID` is the reliable route; the nearest fallback is best effort (a non-scrolling enclosing ScrollView and an unlaid-out horizontal list count as vertical), and a host whose target is outside its screen or that re-enters a window only through UIKit (a tab switch) depends on its own `setNeedsResolve`. Detaching (unmount, recycle, leaving the window, new target or edge) removes the interaction and restores the previous effect only if it still holds this view's value (limits: a later same-value write is restored over; two bars on one edge restore in attach order only). Precedence: react-native-screens 5 writes all four edges on a push, on a `scrollEdgeEffects` change and when a ScrollViewMarker mounts (unset = automatic); this view writes on attach (window entry, new target) and on `effect`/`edge` changes; neither re-asserts, the last writer wins; for a drawn bar's edge leave the screen option unset. Needs the iOS 26 SDK (Xcode 26+) to build, like the material and glass container views. Follow-up: an XCTest for `AstryxScrollTarget` (resolution today is covered by the simulator captures). A plain container below iOS 26. JS: `NativeScrollEdgeView`, `isNativeScrollEdgeViewAvailable()`, `supportsScrollEdgeEffects()`; the library's material engine offers it as `ScrollEdge`.
- **Android:** **Not built: a plain View** (Android has no scroll-edge effect; Material 3's top app bar colour shift is the library's).

### `NativeButton` and `NativeTextField`

Entry: `/controls` (capability `controls`, opted in) · iOS, Android · engine: absent (`presentation: 'native'` draws the Astryx controls in the
engine).
Absent: renders `fallback` and calls `onError` with `no-native-view` once per mount ([Absent native components](#absent-native-components)).

<!-- api:NativeButton -->

```ts
interface NativeButtonProps extends AbsentViewProps, AccessibilityProps {
  readonly label: string;
  /** Default `primary`. */
  readonly variant?: 'primary' | 'secondary' | 'ghost' | 'destructive';
  /** Default `md`. */
  readonly size?: 'sm' | 'md' | 'lg';
  /** Default `standard`. */
  readonly buttonStyle?: 'standard' | 'glass';
  /** The SF Symbol drawn before the label (iOS; Android draws no icon). */
  readonly symbolName?: string;
  /** Default false. */
  readonly isLoading?: boolean;
  /** Default false. */
  readonly isDisabled?: boolean;
  /** Default `content`. */
  readonly width?: 'content' | 'fill';
  /** The button's tint; default: the `PlatformAppearanceProvider`'s accent, else the platform's own. */
  readonly tint?: ColorValue;
  /** The label colour on a filled button; default: the platform's own. */
  readonly tintForeground?: ColorValue;
  /** The destructive variant's tint on Android (Material has no destructive style of its own); default: the platform's own. */
  readonly destructiveTint?: ColorValue;
  /** Default: the `PlatformAppearanceProvider`'s scheme. */
  readonly colorScheme?: NativeColorScheme;
  /** The button's corners: `theme` (default) takes the `PlatformAppearanceProvider`'s element radius (a fixed corner style on iOS, MaterialButton's cornerRadius on Android; glass keeps its capsule); `system` keeps the platform's own shape (UIKit's dynamic corners, Material's shape) whatever the provider's radius. */
  readonly cornerStyle?: 'theme' | 'system';
  readonly onPress: () => void;
  /** Default: `label`. */
  readonly accessibilityLabel?: string;
  /** Default `button`; the control honours `button` and `link` (any other role reads as `button`). */
  readonly accessibilityRole?: 'button' | 'link';
  readonly testID?: string;
  readonly nativeID?: string;
  readonly style?: StyleProp<ViewStyle>;
}
```

<!-- /api -->

<!-- api:NativeTextField -->

```ts
interface NativeTextFieldProps extends AbsentViewProps, AccessibilityProps {
  readonly value: string;
  readonly onChangeText: (text: string) => void;
  readonly placeholder?: string;
  /** Default `md`. */
  readonly size?: 'sm' | 'md' | 'lg';
  /** Default false (core's). */
  readonly secureTextEntry?: boolean;
  /** Default `default`. */
  readonly keyboardType?: NativeKeyboardType;
  /** Default `none`. */
  readonly textContentType?: 'none' | 'password' | 'emailAddress';
  readonly returnKey?:
    'enter' | 'done' | 'go' | 'next' | 'previous' | 'search' | 'send';
  /** Default `sentences` (core's). */
  readonly autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  /** Default true (core's). */
  readonly autoCorrect?: boolean;
  readonly spellCheck?: boolean;
  /** Default false. */
  readonly hasClear?: boolean;
  /** The SF Symbol at the field's start (iOS). */
  readonly startSymbolName?: string;
  /** Default false. */
  readonly isLoading?: boolean;
  /** Default true (core's). */
  readonly editable?: boolean;
  /** Default false. */
  readonly isDisabled?: boolean;
  readonly status?: 'error' | 'warning' | 'success';
  /** Default false (core's). */
  readonly autoFocus?: boolean;
  /** The field's tint; default: the `PlatformAppearanceProvider`'s accent, else the platform's own. */
  readonly tint?: ColorValue;
  readonly statusTint?: ColorValue;
  /** `search`: the system search field (iOS UISearchTextField; Android Material's filled search box). */
  readonly fieldStyle?: 'bordered' | 'filled' | 'search';
  readonly fill?: ColorValue;
  readonly cornerRadius?: number;
  readonly insetX?: number;
  /** Default: the `PlatformAppearanceProvider`'s scheme. */
  readonly colorScheme?: NativeColorScheme;
  readonly onFocus?: () => void;
  readonly onBlur?: () => void;
  readonly onSubmit?: () => void;
  /** Default: `placeholder`. */
  readonly accessibilityLabel?: string;
  /** The field's handle (React 19: `ref` is a prop). */
  readonly ref?: React.Ref<NativeTextFieldHandle>;
  readonly testID?: string;
  readonly nativeID?: string;
  readonly style?: StyleProp<ViewStyle>;
}

interface NativeTextFieldHandle {
  focus(): void;
  blur(): void;
  isFocused(): boolean;
}
```

<!-- /api -->

The library's inline controls can draw the operating system's own control instead of the Astryx one, with their API
unchanged: `presentation` on Button and TextInput (a library addition, in core's date-input vocabulary: `default` /
`native` / `adaptive-native`), or the provider default `nativePresentation` (`'all'`, `'none'` or a map such as
`{Button: 'adaptive-native', TextInput: 'native'}`) on the library's `AstryxCapabilitiesProvider` (or `AstryxAppRoot`). The
library's seam is `src/platform/presentation/` (`usePresentation(control, presentation)` → `'native' | 'default'`); the
library reaches the controls package's views (`NativeButton`, `NativeTextField`, which take an SF Symbol `symbolName`; the library maps
icon names) through `AstryxPlatform.capability('controls')`. Every control's files are self-contained:
`src/specs/AstryxNative<Name>NativeComponent.ts`, `src/controls/Native<Name>.tsx`, `ios/controls/AstryxNative<Name>.mm`,
`android/…/controls/AstryxNative<Name>Manager.kt`. `native` without a host (Jest, the web, Expo Go, an app without this
package) draws the default control with one development warning per control; `adaptive-native` does so silently.

#### Button (`AstryxNativeButton`)

| Astryx                                                                                      | iOS (`UIButton` + `UIButton.Configuration`)                                                                                   | Android (Material 3 `MaterialButton`)                                                                                   |
| ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `primary`                                                                                   | `.filled()`, tint = theme accent                                                                                              | filled: accent container, contrasting label                                                                             |
| `secondary`                                                                                 | `.tinted()`                                                                                                                   | filled tonal: accent blended over the surface, accent label                                                             |
| `ghost`                                                                                     | `.plain()`                                                                                                                    | text button                                                                                                             |
| `destructive`                                                                               | `.filled()` in `systemRed`, `UIButtonRoleDestructive`                                                                         | filled in the theme's `error` colour (Material has no destructive role)                                                 |
| floating (`elevation` ≠ `none`)                                                             | iOS 26+: `.prominentGlass()` (primary, destructive) / `.glass()` (secondary, ghost); below 26 the row above                   | elevated (3 dp), Android has no Liquid Glass                                                                            |
| `size` sm / md / lg                                                                         | `buttonSize` `.small` / `.medium` / `.large`                                                                                  | 32 / 40 / 48 dp, label 12 / 14 / 16 sp                                                                                  |
| `icon`                                                                                      | SF Symbol from the library's `SYMBOL_NAMES` (`configuration.image`)                                                           | none (theme masks are not reachable natively)                                                                           |
| `isLoading`                                                                                 | `showsActivityIndicator`                                                                                                      | Material indeterminate circular drawable as the icon                                                                    |
| `isDisabled`                                                                                | `enabled = NO`                                                                                                                | `isEnabled = false`, Material disabled colours (on-surface 12% / 38%)                                                   |
| light / dark                                                                                | `overrideUserInterfaceStyle` from the Astryx mode                                                                             | surface colours for the Astryx mode                                                                                     |
| shape (`appearance.radius`, the theme's element radius; `cornerStyle` `theme`, the default) | a fixed corner style at that radius on standard buttons; glass keeps UIKit's capsule; no radius keeps UIKit's dynamic corners | `cornerRadius` on standard buttons (capped at half the height); elevated keeps Material's shape; no radius keeps it too |
| `cornerStyle: 'system'` (a theme's `native.buttonShape: 'system'`: iOS Default)             | no radius is sent: UIKit's dynamic corners                                                                                    | Material's shape                                                                                                        |

#### Slider and MediaScrubber (`AstryxNativeSlider`, iOS)

Slider has no `presentation` prop (as Switch): the provider's `nativePresentation` (`{Slider: 'adaptive-native'}`,
`'all'`) or the theme's `native.presentation` (iOS Default) opts it in; MediaScrubber asks for it itself (foundation
decision D, the motion rule). `NativeSlider` (`value`, `min`, `max`, `step`, `onChange`, `onChangeEnd`,
`onSlidingChange`, `changeInterval`, `isRTL`, tints, accessibility) is the view's component; Android has no host yet
(the drawn slider stays).

| Astryx                                              | iOS (`UISlider`)                                                                                                                                                                                                                                                                                                                   |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the thumb                                           | UIKit's: a `value` that arrives while it is held waits for the release and applies then only if it is not this drag's own echo (the thumb never moves backward at release), so a player's position never fights a drag; the UISlider runs over 0…1 with the range mapped onto it (Double precision for milliseconds or timestamps) |
| `onChange`                                          | the value at most every `changeInterval` ms (100) while the thumb moves, the move's last value before the release; never per frame                                                                                                                                                                                                 |
| `onChangeEnd`                                       | the release (touch up or cancel) and each accessibility increment or decrement (each also a move first); a controlled value that does not follow snaps the thumb back (`restoreValue`), so take the value synchronously in `onChange` / `onChangeEnd` (one set after an await shows a snap-back, then the value)                   |
| `step`                                              | the thumb snaps to the grid from `min` as it moves (0: continuous)                                                                                                                                                                                                                                                                 |
| right to left                                       | `semanticContentAttribute` forceRightToLeft (the minimum on the right)                                                                                                                                                                                                                                                             |
| fill                                                | the theme's accent as `minimumTrackTintColor`; UIKit's own tint under a theme that prefers platform controls (iOS Default)                                                                                                                                                                                                         |
| accessibility                                       | the slider is the element (adjustable): the label, hint, `valueText` as its value, increments by `accessibilityStep` (else `step`)                                                                                                                                                                                                 |
| `valueDisplay: 'tooltip'` (the default)             | under a theme that prefers platform controls (iOS Default): the native slider with no bubble, as iOS (the value reads to VoiceOver); under an Astryx-designed theme: the drawn slider and its bubble; Android: Material's value indicator (`showsValueIndicator`)                                                                  |
| marks, `orientation: 'vertical'`, a disabled reason | the drawn slider (shapes UISlider lacks)                                                                                                                                                                                                                                                                                           |

#### PasteButton (`AstryxPasteControl`, iOS 16+)

PasteButton draws the system paste control wherever the view exists on iOS 16+ in the app's own runtime (no opt-in).
`NativePasteControl` (`onPaste`, `acceptedTypes`, `isDisabled`, `foregroundTint`, `backgroundTint`, `cornerRadius`,
`displayMode`, `accessibilityHint`) is the view's component; Android has no system paste control (the library Button reads the clipboard on
the tap).

| Astryx           | iOS (`UIPasteControl`)                                                                                                                                                                                                                                                                                                                                                                                            |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the paste        | the person's tap on the system's own control: no "Allow Paste" prompt; the content arrives only as `onPaste`, never through a read                                                                                                                                                                                                                                                                                |
| `acceptedTypes`  | the control's `UIPasteConfiguration` (`public.plain-text`, `public.url`, `public.image`); UIKit enables it only while the pasteboard holds one; the most specific kind is sent (a URL, an image, then text)                                                                                                                                                                                                       |
| an image         | a PNG the view writes under `tmp/astryx-paste/` (`uri`), with its size in pixels; the folder is emptied on the first image paste of each launch, so the app copies what it keeps                                                                                                                                                                                                                                  |
| the look         | `UIPasteControl.Configuration`: icon and label, or the label only (`display="label"` → `displayMode` `label`, revision 2; the system's words and glyph either way), the Button variant's words and fill as the base colours (ghost keeps UIKit's fill: iOS refuses a paste from a secure control it judges unreadable), the theme's element radius (UIKit's capsule under iOS Default, or with `shape="capsule"`) |
| its size         | never laid out below the control's fitting size, which the view reports with the display mode it was measured for (the word-only control is narrower) and again after a mode change; a revision 1 binary ignores `displayMode` (icon and label) and its own report is the floor                                                                                                                                   |
| a hosted project | not served to projects; the library draws the fallback there (its read asks for `clipboard-read` consent); the view itself delivers nothing inside a project window (fail-closed)                                                                                                                                                                                                                                 |
| accessibility    | the control is the element with the system's spoken "Paste" (not overridden: the secure control's words say what the tap grants); the hint is set on it                                                                                                                                                                                                                                                           |

#### SegmentedControl (`AstryxSegmentedControl`, iOS)

SegmentedControl has no `presentation` prop (as Switch): the provider's `nativePresentation` (`{SegmentedControl:
'adaptive-native'}`, `'all'`) or the theme's `native.presentation` (iOS Default) opts it in. `NativeSegmentedControl`
(`segments`, `selectedIndex`, `onChange(index)`, `layout`, `size`, `isDisabled`, `onFittingSize`) is the view's
component; Android has no host (the library keeps its drawn segments; Material's segmented button is not linked).

| Astryx                                                                                               | iOS (`UISegmentedControl`)                                                                                                                                                                                                                                                                                                                                                               |
| ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| items                                                                                                | segments in order: the label as the title; a hidden label (`isLabelHidden`) draws the icon's SF Symbol, named by the label (UIKit draws a title or an image, so an icon beside a visible label is left out)                                                                                                                                                                              |
| `value`                                                                                              | `selectedSegmentIndex` (none when no item matches); a tap reports the index and the library calls `onChange` with that item's value — no library haptic (UIKit's feel); an `onChange` that keeps the old value snaps the control back (the `restoreSelectedIndex` command), so take the new value synchronously in `onChange` (one set after an await shows a snap-back, then the value) |
| item `isDisabled` / `isDisabled`                                                                     | `setEnabled:forSegmentAtIndex:` / `enabled = NO` (UIKit's dimmed look)                                                                                                                                                                                                                                                                                                                   |
| `layout` hug / fill                                                                                  | `apportionsSegmentWidthsByContent` YES / NO                                                                                                                                                                                                                                                                                                                                              |
| `size` sm / md / lg                                                                                  | height 28 / 32 / 40 pt; titles 13 / 13 / 15 pt (semibold when selected), both scaled with Dynamic Type (UIKit's own 13 pt does not scale)                                                                                                                                                                                                                                                |
| light / dark                                                                                         | `overrideUserInterfaceStyle` from the Astryx mode; the selected segment keeps UIKit's fill                                                                                                                                                                                                                                                                                               |
| a title that would not fit (large text — AX1 and up —, or a fitting width beyond the control's room) | the library draws its own segments instead, which wrap and never cut a label; UIKit would truncate it                                                                                                                                                                                                                                                                                    |
| `disabledMessage`                                                                                    | the library draws its own segments (the reason shows on a long press; UIKit has no place for it)                                                                                                                                                                                                                                                                                         |

Which theme tokens reach the two controls, per platform, is the table in [Theme tokens that reach the native
views](#theme-tokens-that-reach-the-native-components); the JavaScript seam sends exactly those (`destructiveTint` on Android
only; the filled box's `fieldStyle`, `fill`, `cornerRadius` and `insetX` on iOS only; no radius under `cornerStyle:
'system'`, which the library sets from a theme's `native.buttonShape`).

The library keeps Button's semantics on top: press → `onClick` then `href` through the app's opener (role `link`),
presses ignored while disabled or busy (unless interruptible), "Loading" announced, the tooltip (or a wrapping
Tooltip's words) as the accessibility hint. Not carried: the tooltip's long-press bubble, theme component overrides,
the press shrink, the drawn focus ring and the shadow depth of `elevation`. Inside a ButtonGroup or InputGroup the
button stays default (the group owns its members' seams).

Press rule: on iOS the UIButton's own control tracking decides, plus the library's travel rule —
`AstryxTrackingButton` stops tracking (unhighlighted, no action) once the finger moves more than `PRESS_SLOP` (`./host`; 10 pt)
from touch-down, as the press controller's `travel` cancel does. React Native's scroll view cancels a UIControl's
touches when its pan begins (`touchesShouldCancelInContentView` returns YES), a system gesture that takes the touch
cancels it through `cancelsTouchesInView`, and a still hold fires on release as UIButton does (HIG). On
Android the MaterialButton's click handling decides (a release inside the view; a scrolling parent's intercept cancels
it); it has no travel slop of its own beyond the system touch slop.

#### TextInput box (`AstryxNativeTextField`)

| Astryx                                                | iOS (`UITextField`, `.roundedRect`)                                                                                                                                                                                                                            | Android (Material 3 outlined `TextInputLayout` + `TextInputEditText`)                                |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `value` / `onChange`                                  | controlled `text` + `mostRecentEventCount` (React Native's scheme)                                                                                                                                                                                             | same                                                                                                 |
| `placeholder`                                         | `placeholder`                                                                                                                                                                                                                                                  | EditText hint (the layout's floating hint is off: Astryx's label stays above)                        |
| `type` password / email                               | `secureTextEntry` + `textContentType` password; email keyboard + `emailAddress`                                                                                                                                                                                | password input type + password-visibility end icon + autofill hint; email input type + autofill hint |
| `inputMode`                                           | `keyboardType` (numberPad, decimalPad, phonePad, URL, webSearch, emailAddress)                                                                                                                                                                                 | input type class/variation                                                                           |
| `enterKeyHint`                                        | `returnKeyType`                                                                                                                                                                                                                                                | IME action                                                                                           |
| `autoCapitalize` / `hasAutoCorrect` / `hasSpellCheck` | `autocapitalizationType` / `autocorrectionType` / `spellCheckingType`                                                                                                                                                                                          | cap flags / auto-correct or no-suggestions flag (spell check follows it)                             |
| `hasClear`                                            | `clearButtonMode = .whileEditing`                                                                                                                                                                                                                              | Material clear-text end icon                                                                         |
| `startIcon`                                           | SF Symbol as the `leftView`                                                                                                                                                                                                                                    | none                                                                                                 |
| `isLoading`                                           | `UIActivityIndicatorView` as the `rightView`                                                                                                                                                                                                                   | indeterminate drawable as a custom end icon                                                          |
| `isReadOnly` / `isDisabled`                           | edits refused, still focusable / `enabled = NO`, tertiary text                                                                                                                                                                                                 | no key listener / disabled                                                                           |
| `status`                                              | 1 pt border in the status colour; error also tints the caret                                                                                                                                                                                                   | outline in the status colour in every state                                                          |
| `size` sm / md / lg                                   | subheadline / body / title3 (Dynamic Type), height reported                                                                                                                                                                                                    | 40 / 48 / 56 dp boxes, 14 / 16 / 18 sp                                                               |
| focus, Return, InputHandle                            | delegate begin/end editing, `textFieldShouldReturn`, `focus`/`blur` commands                                                                                                                                                                                   | focus listener, editor action, `focus`/`blur` commands                                               |
| theme `native.textField: 'filled'` (iOS Default)      | `fieldStyle` filled: `borderStyle = .none`, the theme's fill (`color.neutral`), continuous `radius.element` corners, `space.s2` text insets (icon and clear button move in too), the status border only while a status is set, the accent border while editing | ignored (Material's outlined field; the theme is iOS-only)                                           |

Astryx keeps the label above, the description, and the status message below in its own field-description type
(always detached: the OS box has no status icon to carry a tooltip). Inside an InputGroup the field stays default.

Sizing: neither control has a C++ measure function, so each reports its fitting size (`onIntrinsicSize`) after its
content changes and the wrapper sizes the view with it; before the first report it takes the platform's standard
height. Coverage today: Button and TextInput on iOS and Android; every other name in the library's
`NATIVE_CONTROL_NAMES` (DateInput, Slider…) reports unsupported here and draws its default (the date family has its own
pickers, above; Switch's native form is React Native's own `Switch`, shown under the same opt-in on a pill-radius theme).

### Gesture primitives (`SwipeRowView`, `DragSnapView`, `ZoomPagerView`)

Entry: `/controls` (capability `controls`, opted in) · iOS, Android · engine: implemented (`prim/`: native-driver frames, the same events).
Absent: renders its children in a plain `View` ([Absent native components](#absent-native-components)).

<!-- api:SwipeRowView -->

```ts
interface NativeSwipeRowProps extends AccessibilityProps {
  /** The panels' widths (0: no entries on that side; the drag toward it is not taken). */
  readonly leadingWidth: number;
  readonly trailingWidth: number;
  /** `reveal` rests open past the rest fraction; `commit` only fires or closes. */
  readonly behavior: 'reveal' | 'commit';
  readonly isRTL: boolean;
  readonly isReduceMotion: boolean;
  readonly isEnabled: boolean;
  /** The leading side's drag rule (`SwipeRowDrag`). */
  readonly leadingDrag?: SwipeRowDrag;
  /** The trailing side's drag rule. */
  readonly trailingDrag?: SwipeRowDrag;
  readonly metrics: SwipeRowMetrics;
  /** The row's physical offset (+ right), driven by the native view through Animated's native driver. */
  readonly offset: Animated.Value;
  /** A drag began toward `side` (also when it grabs a settling row). */
  readonly onBegin: (event: SwipeRowBeginEvent) => void;
  /** The drag crossed the commit point (`isArmed`) or came back. */
  readonly onThreshold: (event: SwipeRowThresholdEvent) => void;
  /** The row came to rest at `index`. */
  readonly onSettle: (event: SwipeRowSettleEvent) => void;
  /** A release past the commit point (or a fling) slid the row out toward `side`: the component fires its outer entry. */
  readonly onCommit: (event: SwipeRowCommitEvent) => void;
  /** The command handle (React 19: `ref` is a prop). */
  readonly ref?: React.Ref<NativeSwipeRowHandle>;
  readonly onLayout?: (event: LayoutChangeEvent) => void;
  readonly onTouchStart?: (event: GestureResponderEvent) => void;
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
  readonly children?: React.ReactNode;
}
```

<!-- /api -->

<!-- api:DragSnapView -->

```ts
interface NativeDragSnapProps extends AccessibilityProps {
  readonly axis: DragSnapAxis;
  /** Rest positions along the axis, ascending (a sheet's offsets below fully open; a Toast's [0]). */
  readonly detents: readonly number[];
  /** The detent the view rests on (anchored without motion when it changes while idle). */
  readonly index: number;
  readonly vertical?: DragSnapEdges;
  readonly horizontal?: DragSnapEdges;
  /** false: a release past a dismiss line settles back (onDismissAttempt instead of onDismiss). */
  readonly canDismiss: boolean;
  readonly isReduceMotion: boolean;
  readonly isEnabled: boolean;
  readonly isRTL: boolean;
  /** Hand the drag to and from a vertical scroll view inside (scroll-to-expand; vertical axis). */
  readonly isScrollHandoff: boolean;
  readonly metrics: DragSnapMetrics;
  /** The positions (dp) and `progress` (|position − first detent| ÷ the view's size on the axis, 0…1), driven through Animated's native driver: bind them with native-driver interpolation, never read them per frame. */
  readonly x?: Animated.Value;
  readonly y?: Animated.Value;
  readonly progress?: Animated.Value;
  /** The drag began, is settling or came to rest (`state`), on the axis it locked to. */
  readonly onDragStateChange?: (event: DragSnapStateChangeEvent) => void;
  /** The view came to rest on detent `index`; `isChosen`: a drag put it there (not a command). */
  readonly onSnap?: (event: DragSnapSnapEvent) => void;
  /** A release crossed a dismiss line: the view holds where it was let go and the component runs its exit. */
  readonly onDismiss?: (event: DragSnapDismissEvent) => void;
  /** A release that would have dismissed with canDismiss false (it settled back). */
  readonly onDismissAttempt?: (event: DragSnapDismissAttemptEvent) => void;
  /** During a drag, the release target changed (a detent, or 'dismiss'): once per crossing, with hysteresis. */
  readonly onThresholdCross?: (event: DragSnapThresholdEvent) => void;
  /** The command handle (React 19: `ref` is a prop). */
  readonly ref?: React.Ref<NativeDragSnapHandle>;
  readonly onLayout?: (event: LayoutChangeEvent) => void;
  /** The surface's style, Animated values allowed (the component drives its own transform). */
  readonly style?: Animated.WithAnimatedValue<StyleProp<ViewStyle>>;
  readonly testID?: string;
  readonly children?: React.ReactNode;
}
```

<!-- /api -->

<!-- api:ZoomPagerView -->

```ts
interface NativeZoomPagerProps extends AccessibilityProps {
  readonly count: number;
  readonly index: number;
  readonly viewport: ZoomSize;
  /** The current page's content size at 1× (its contain-fit frame). */
  readonly contentSize: ZoomSize;
  readonly isRTL: boolean;
  readonly isReduceMotion: boolean;
  readonly isEnabled: boolean;
  readonly metrics: ZoomPagerMetrics;
  /** Driven through Animated's native driver: the strip's x, the current page's zoom, the dismiss drag. */
  readonly strip: Animated.Value;
  readonly zoomScale: Animated.Value;
  readonly zoomX: Animated.Value;
  readonly zoomY: Animated.Value;
  readonly dragX: Animated.Value;
  readonly dragY: Animated.Value;
  /** The dismiss drag's progress, 0 (in place) to 1 (a viewport's height): for the host's grow and shrink transition. */
  readonly dismissProgress?: Animated.Value;
  /** Which drags at 1× dismiss (default `down`; see ZoomDismissDirections). */
  readonly dismissDirections?: ZoomDismissDirections;
  /** A single-image viewer (default false: one finger pans a zoomed page, as Photos does). */
  readonly panRequiresTwoFingers?: boolean;
  /** A double-tap at 1× zooms into a box centred on the tap, so the tapped point moves to the centre (UIScrollView's `zoom(to:)`), clamped at the edges. */
  readonly doubleTapCenters?: boolean;
  /** A zoomed pan's release glide (revision 3): `fast` (the default, Photos') keeps 0.99 of the velocity per ms, `normal` 0.998 — UIScrollView.DecelerationRate's values. */
  readonly decelerationRate?: 'normal' | 'fast';
  /** A page settle ended on another page. */
  readonly onIndexChange: (event: ZoomPagerIndexChangeEvent) => void;
  /** The zoom a gesture or command settles to (native-driven values never report back). */
  readonly onZoom?: (event: ZoomPagerZoomEvent) => void;
  /** A dismiss drag was released past the line: the view holds where it was let go and the component runs its close. */
  readonly onDismiss: (event: ZoomPagerDismissEvent) => void;
  /** A tap on the page, reported once the double-tap window has passed (the viewer toggles its chrome). */
  readonly onTap?: (event: ZoomPagerTapEvent) => void;
  /** An upward release past half the viewport at 1× (the viewer shows its details). */
  readonly onSwipeUp?: (event: ZoomPagerSwipeUpEvent) => void;
  /** The command handle (React 19: `ref` is a prop). */
  readonly ref?: React.Ref<NativeZoomPagerHandle>;
  /** The viewer's style, Animated values allowed. */
  readonly style?: Animated.WithAnimatedValue<StyleProp<ViewStyle>>;
  readonly testID?: string;
  readonly children?: React.ReactNode;
}
```

<!-- /api -->

#### Swipe row

Part 1 of the native interaction primitives (the case and the prototype are in
`docs/research/native-vs-js-tradeoff-2026-11-06.md`, section 6; no third-party gesture or animation engine). The controls capability's `SwipeRowView` gives the library a **swipe row**: a native component whose children are the
component's panels and row, running the row's horizontal swipe on the UI thread and driving Animated's native driver,
so a busy JavaScript thread does not stall the drag, the release or a grab mid-settle. Item's `swipeActions` use it when
the view is available (`useNativeSwipeRow()`), and keep the drawn responder version otherwise (Jest, Expo Go, a host
without this package). Item's API is unchanged.

|                                  | iOS (`ios/gestures/AstryxSwipeRow.mm`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Android (`gestures/AstryxSwipeRow.kt`)                                                                                                                                                                            |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pan and axis gate                | `UIPanGestureRecognizer`, starts only when more horizontal than vertical and toward a side with a panel (either way while open or moving); every enclosing pan waits for it to fail (a scroll view's, and iOS 26's full-width back swipe, a `UIScreenEdgePanGestureRecognizer` subclass told apart by identity); the screen-edge back swipe wins                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `onInterceptTouchEvent` past the `axisLock`, the same rule; then the parent may not intercept                                                                                                                     |
| JavaScript's touch               | cancelled when the pan starts (the row's press does not fire), as a scroll view does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `NativeGestureUtil.notifyNativeGestureStarted`, and `notifyNativeGestureEnded` at the release                                                                                                                     |
| Release                          | the library's numbers as props: fire past the commit point or on a fling, rest open past the rest fraction (`reveal`), else close; resisted past the commit point                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | same                                                                                                                                                                                                              |
| Motion                           | critically damped, clamped spring from the release velocity on a `CADisplayLink` at the platform's frame-rate policy (`animating`: up to 120 Hz, 60 under Low Power Mode); ease-out slide past the edge for a fire, then `onSwipeCommit`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | the same physics on a `Choreographer` frame callback; `VelocityTracker`                                                                                                                                           |
| Frames to Animated               | posted through `RCTNotifyEventDispatcherObserversOfEvent_DEPRECATED` (the only route the default backend observes; Fabric `ScrollView`'s `onScroll` uses it), in **one function** (`AstryxSwipeEmitFrame`), which sends a Fabric direct event instead when the C++ Animated backend is on                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | an ordinary event; `NativeAnimatedNodesManager` listens to the Fabric event dispatcher (no deprecated route). The frame event also reaches JavaScript, coalesced                                                  |
| Interruption                     | a touch-down stops a settle where it is; a drag continues from there, a touch that ends without one resumes the settle                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | same                                                                                                                                                                                                              |
| Leaving the window               | a row that leaves the window mid-settle lands where it was going and reports it (the display link stops)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | the same on detach (a clipped list row scrolled away, an unmount); a drag cut by a detach closes                                                                                                                  |
| View recycling                   | not recycled: `shouldBeRecycled` NO (each mount a fresh view, pinned by `AstryxViewRecyclingTests`; the offset, velocity and a settle in flight are per instance); the `prepareForRecycle` reset is dormant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | not recycled (React Native's view recycling is only for `ReactViewManager` itself, and off by default)                                                                                                            |
| Reduce Motion, RTL               | props (and iOS's system setting): settles jump; directions and panels mirror                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | props                                                                                                                                                                                                             |
| `snapTo({index})`                | the handle's command (the native command `snapTo(index)` is positional, spec name): 0 closed, 1 leading open, 2 trailing open, 3/4 out past the inline-end/start edge; then `onSwipeSettle` → the wrapper's `onSettle({index})`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | same                                                                                                                                                                                                              |
| Per-side drag rules (revision 2) | `leadingDrag` / `trailingDrag` (`SwipeRowDrag`: `panel` · `none` · `hold`, default `panel`): what a **closed** row does with a drag toward the side. `panel`: the revision-1 rule above. `none`: the pan fails at UIKit's first movement, so iOS 26's full-width back swipe (or an enclosing scroll view) takes the drag with no wait; `snapTo` still opens the side and a row open on it still drags closed. `hold`: the pan is taken even without a panel and the row only rubber-bands (never opens or fires), so no enclosing pan begins. An open or moving row takes either direction under every rule (it closes first); a drag is bound to one side and never crosses past closed. The decision is one pure header shared with the tests (`common/cpp/AstryxControls/AstryxSwipeRowRules.h`, `npm run platform:test:native-cpp`) | the same rules in `onInterceptTouchEvent` (`none`: not intercepted, the parent keeps the drag) from `SwipeRowRules.kt` (JVM test `SwipeRowRulesTest.kt`); the system back gesture's exclusion rects are unchanged |

The milestones reach JavaScript as direct events (`onSwipeBegin`, `onSwipeThreshold`, `onSwipeSettle`,
`onSwipeCommit`): Item plays its haptics, keeps one row open at a time, fires entries and moves the row with `snapTo`
(close, a tapped entry, an accessibility action whose entry holds the row out). Item maps its `backGesture` onto the leading side (the back direction): `always` and `atLeadingEdge` → `none`, `never` → `hold` when the row has no leading entries, unset → `panel`; on a binary whose swipe row is below revision 2, a row that sets `backGesture` is drawn. Accessibility: every enabled entry is an
accessibility action on the row's element, as on the drawn path (VoiceOver and TalkBack custom actions, which Switch
Control and Full Keyboard Access reach too).

Limits: the axis lock on iOS is UIKit's pan hysteresis, not the `axisLock` prop; inside a horizontal scroller (a strip)
on Android, the scroller can still take a horizontal drag before the row's lock; the row itself renders no
gesture-owner frame (the native recognizer relations replace it there), and an owner inside the row (a horizontal
Slider in its content) keeps a drag it owns (Gesture owner view, "Inner owners").

#### Drag and snap

Part 2. The controls package's second gesture primitive is a **drag-and-snap view**: a host whose children
are the component's surface (a sheet panel's content, a toast card's face), running a one-axis drag between detents on
the UI thread and driving Animated's native driver (`x`, `y` and `progress`, the share of its size travelled). Two
library consumers use it when the view is available (`useNativeDragSnap()`; `isDragSnapViewAvailable()` per
primitive), and keep their drawn responder drags otherwise:

- the **drawn BottomSheet** (Android; iOS with `presentation="drawn"`): drag between the stops, rubber band past the top
  stop (at most the skirt) and below an undismissable lowest stop, dismiss past the line (or report the attempt), the
  scroll-to-expand hand-off with the content's scroll view, the screen reader's height steps and `detentIndex` as
  `snapTo`, a hug sheet's height change as `placeAt` + `snapTo`;
- **Toast**'s swipe: axis `either` (sideways either way, or toward the region's edge), dismissed by the same rule as the
  drawn swipe (past max(0.4 × size, 48 dp) or a flick), the card's own exit after that.

The rules are the library's pure functions (`platform/gestures/dragSnap`: `dragSnapBand`, `dragSnapRelease`,
`dragSnapHandoff`), held equal by tests to BottomSheet's `sheetRelease` and Toast's `toastLeaves`; both views port them.

|                                   | iOS (`ios/gestures/AstryxDragSnap.mm`)                                                                                                                                                                                                                                                                  | Android (`gestures/AstryxDragSnap.kt`)                                                                                                                                                                                                                                                                                                                                   |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Claim                             | `UIPanGestureRecognizer`, beginning on UIKit's movement on the view's axis (for `either`, sideways or by `verticalIntent`; a vertical drag away from the only dismiss side is not taken); translation read in the window (the view moves under the finger); an enclosing scroll view's pan waits for it | `onInterceptTouchEvent` past `claim`, the same rule; then the parent may not intercept                                                                                                                                                                                                                                                                                   |
| JavaScript's touch                | cancelled when the view starts to move                                                                                                                                                                                                                                                                  | `NativeGestureUtil.notifyNativeGestureStarted` / `Ended`                                                                                                                                                                                                                                                                                                                 |
| Scroll hand-off (`scrollHandoff`) | the view's pan recognizes with the content scroll view's; each step goes to the view (below its first detent, or at it pulling down with the content at its top; the content is then held at its top by resetting its offset and its pan's translation) or to the content (it scrolls itself)           | a touch over the content is intercepted when the view should move; past the first detent going up the content is scrolled (`scrollBy`) and flung at the release; content scrolling that reaches its top pulling down hands back through nested scrolling (`onNestedScroll`, `onNestedPreScroll`, `onNestedPreFling`; the sheet's scroll view sets `nestedScrollEnabled`) |
| Release                           | `dragSnapRelease`: the detent nearest where it would coast (velocity × projection), ahead of the start, one stop per fling; a dismiss past a line or on a flick; with `canDismiss` false it settles back and reports an attempt                                                                         | same                                                                                                                                                                                                                                                                                                                                                                     |
| Motion, interruption              | critically damped, clamped spring from the release velocity (`CADisplayLink` at the platform's frame-rate policy, `animating`: up to 120 Hz, 60 under Low Power Mode); a touch-down stops it, a touch with no drag resumes it                                                                           | the same on `Choreographer`; `VelocityTracker`                                                                                                                                                                                                                                                                                                                           |
| Frames to Animated                | the swipe row's route (`AstryxDragEmitFrame`: the legacy notification, or a Fabric direct event with the C++ Animated backend)                                                                                                                                                                          | an ordinary event                                                                                                                                                                                                                                                                                                                                                        |
| Commands                          | the handle: `snapTo({index, isAnimated})`, `placeAt({position, index})`; native: `snapTo(index, animated)`, `placeAt(position, index)`                                                                                                                                                                  | same                                                                                                                                                                                                                                                                                                                                                                     |
| Reduce Motion, RTL                | prop or the system setting: jumps; a horizontal axis's edges mirror in RTL                                                                                                                                                                                                                              | prop or the animator scale at 0                                                                                                                                                                                                                                                                                                                                          |

Events: `onDragStateChange` {state, axis}, `onDragSnap` {index, chosen}, `onDragDismiss` {axis, direction},
`onDragDismissAttempt`. The wrapper (`DragSnapView`) delivers them as one object each: `onDragStateChange({state, axis})`,
`onSnap({index, isChosen})`, `onDismiss({axis, direction})`, `onDismissAttempt({})`. Accessibility stays the component's: the sheet's grab bar is an adjustable element (expand and
collapse steps become `snapTo`) and its panel keeps the escape gesture for a dismissible sheet; a toast keeps its
dismiss button. A gesture owner inside the view (a vertical Slider in a sheet) keeps a drag it owns from the view and
from the content's scroll view, on both platforms (Gesture owner view, "Inner owners"; the drawn sheet asked the JS
gesture-owner registry). Limits: a hand-off fling on Android is the scroll view's own;
there is no card-deck consumer in the library, so the deck is not built.

#### Zoomable pager

Part 3. The controls package's third gesture primitive is a **zoomable pager**: a host whose children are a
media viewer's strip and pages, running its gestures on the UI thread and driving the viewer's own Animated values
(`strip`, the current page's `zoomScale`/`zoomX`/`zoomY`, the dismiss `dragX`/`dragY`, optional `dismissProgress`)
through Animated's native driver. The viewer draws the same either way; only the gesture source differs. Its consumer is
the Gallery Showcase app's `ZoomPager` stand-in (`useNativeZoomPager()`; `isZoomPagerViewAvailable()`), which keeps
its responder version otherwise (Jest, react-native-web, a host without this package). The rules are the library's pure
functions (`platform/gestures/zoomPager`: `pinchAnchor`, `pinchZoom`, `zoomSettle`, `doubleTapZoom`, `zoomPan`,
`pagerDrag`, `pagerRelease`, `panPageTurn`, `verticalRelease`), used by the drawn pager and ported by both views.

Revision 2 adds `panRequiresTwoFingers`: one finger never pans a page, the trailing-side drag is the system back swipe
on iOS 26 and later where it can begin, and two fingers pan a zoomed page; a touch that ever had two fingers never
becomes the one-finger close. A binary at revision 1 ignores the prop.

Accessibility: the wrapper marks the pager one `adjustable` element and forwards the caller's accessibility props, so
the caller's `accessibilityActions` (`increment`/`decrement` for next/previous, zoom in/out, `escape`) are what a
screen reader uses in place of the gestures; a pager rendered with none warns once in development
(`docs/architecture/gesture-accessibility.md`).

|                    | iOS (`ios/controls/AstryxZoomPager.mm`)                                                                                                                                                                                                                                                                                                                | Android (`android/src/controls/…/gestures/AstryxZoomPager.kt`)                                                                     |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| One finger         | `UIPanGestureRecognizer`; its gesture decided when it begins: pan when zoomed, page when horizontal, dismiss or swipe-up when vertical                                                                                                                                                                                                                 | the same decision past the slop in `onInterceptTouchEvent`/`onTouchEvent`; the touch taken from React Native (`NativeGestureUtil`) |
| Pinch              | `UIPinchGestureRecognizer` with the pan, about the fingers' midpoint; a page drag goes back to its page, a dismiss drag springs back; a pinch that ends zoomed hands on to the pan                                                                                                                                                                     | two pointers (`ACTION_POINTER_DOWN`), the same rules; one pointer lifted while zoomed continues as a pan                           |
| Taps               | double-tap recognizer (UIKit's window) zooms to the point or back out; the single tap waits for it                                                                                                                                                                                                                                                     | a second tap within `doubleTapMs` and 4 × slop is a double tap; otherwise `onPagerTap` after the window                            |
| Motion             | page settle and zoom change timed (`pageMs`, `zoomMs`, ease-out), dismiss drag springs back; `CADisplayLink` at the platform's frame-rate policy (`animating`: up to 120 Hz, 60 under Low Power Mode); a touch-down stops a page settle (interruptible) and makes the page it was heading to the current one, so a second flick turns one page further | the same on `Choreographer`; `VelocityTracker` in screen coordinates                                                               |
| Arbitration        | enclosing pans and iOS 26's full-width back swipe wait for the pager; React Native's touch is cancelled when a gesture begins                                                                                                                                                                                                                          | the parent may not intercept once a gesture is taken                                                                               |
| Frames to Animated | the swipe row's route (`AstryxPagerEmitFrame`)                                                                                                                                                                                                                                                                                                         | an ordinary event                                                                                                                  |
| Reduce Motion, RTL | prop or the system setting: jumps; RTL puts the next page on the left                                                                                                                                                                                                                                                                                  | prop or the animator scale at 0                                                                                                    |

Commands (the handle): `setIndex({index, isAnimated})`, `resetZoom({isAnimated})`, `toggleZoom({x, y})`,
`zoomTo({zoom, isAnimated})`; native: `setIndex(index, animated)`,
`resetZoom(animated)`, `toggleZoom(x, y)`, `zoomTo(scale, x, y, animated)`. Events (native): `onPagerIndexChange`,
`onPagerZoom`, `onPagerDismiss`, `onPagerTap`, `onPagerSwipeUp`; the wrapper (`ZoomPagerView`): `onIndexChange({index})`,
`onZoom({scale})`, `onDismiss({})`, `onTap({})`, `onSwipeUp({})`. Accessibility is the viewer's:
the pager is one adjustable element (next and previous change the index), with zoom-in and zoom-out actions (commands)
and the escape gesture closing it. The viewer keys each page's zoomed view by its role, because a view the native driver
moved keeps its last native-driven transform after its style drops the animated values (on Android a page the strip left
went on zooming with the current one). Limits: the open and close transitions still start from JavaScript; pinch is not
scriptable on the simulator or with `adb input` (unit tests and code review only); iOS's double-tap window is UIKit's.

### `PanZoomView`

Entry: `/controls` (capability `controls`, opted in) · iOS, Android · native component `AstryxPanZoomView` (revision 3).
Absent: renders its children in a plain `View`, and the handle is a fake camera: `animateTo` / `setCamera` jump, report
the camera settled and resolve finished at once (the testing fake: drive the handle and read the events in Jest).

<!-- api:PanZoomView -->

```ts
interface PanZoomViewProps extends AccessibilityProps {
  /** The content's size at scale 1 (dp): the pan bounds and the zoom's frame. */
  readonly contentSize: ZoomSize;
  /** Default 1. */
  readonly minScale?: number;
  /** Default 4. */
  readonly maxScale?: number;
  /** The first camera (default: the content's centre at scale 1). */
  readonly initialCamera?: PanZoomCamera;
  /** A double-tap multiplies the scale by this, a two-finger tap divides by it; 1 turns both off. */
  readonly doubleTapScale?: number;
  /** The pan's release glide: `normal` (the default, UIScrollView's) or `fast`. */
  readonly decelerationRate?: 'normal' | 'fast';
  /** In-flight `onCameraChange` at most once per this many ms; 0 (the default): only when the camera comes to rest. */
  readonly cameraChangeInterval?: number;
  /** Gestures on (default true); the handle works either way. */
  readonly isEnabled?: boolean;
  /** Treat Reduce Motion as on whatever the system says (default false: the system setting decides). */
  readonly isReduceMotion?: boolean;
  readonly onCameraChange?: (event: PanZoomCameraChangeEvent) => void;
  readonly onCameraAnimationEnd?: (event: PanZoomAnimationEndEvent) => void;
  /** A single tap on the surface that no child took (revision 3; see `PanZoomTapEvent`), as a UIKit map's tap: from a native single-tap recognizer that waits for the double-tap window to pass (a double-tap zooms and sends none), never for a pan, a pinch, a two-finger tap or a touch that only stopped a glide. */
  readonly onTap?: (event: PanZoomTapEvent) => void;
  /** Animated values driven every frame the camera moves, on the UI thread (revision 2; see `PanZoomCameraValues`): `scale` and the camera's centre `x`, `y` (content dp at scale 1). */
  readonly values?: PanZoomCameraValues;
  /** The camera handle (React 19: `ref` is a prop). */
  readonly ref?: React.Ref<PanZoomViewHandle>;
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
  readonly children?: React.ReactNode;
}

interface PanZoomViewHandle {
  /** Moves the camera to the target on the UI thread over `durationMs` with `easing`. */
  animateTo(
    options: PanZoomAnimateOptions,
  ): Promise<{readonly isFinished: boolean}>;
  /** Jumps the camera (no animation; interrupts a running `animateTo`). */
  setCamera(camera: PanZoomCamera): void;
  /** The last camera the view reported (the initial camera before any report). */
  getCamera(): PanZoomCamera;
}

interface PanZoomCamera {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

interface PanZoomCameraValues {
  readonly scale?: Animated.Value;
  readonly x?: Animated.Value;
  readonly y?: Animated.Value;
}

interface PanZoomTapEvent {
  readonly x: number;
  readonly y: number;
  readonly viewX: number;
  readonly viewY: number;
}
```

<!-- /api -->

A 2D pan and zoom surface with a programmatic camera, for a map canvas or a large diagram. Its children are the content,
laid out at scale 1 in `contentSize` (lay them out at exactly that size: it is the pan bounds and the zoom's frame). One finger pans with the platform's deceleration, two fingers zoom about their
midpoint (the content point under the fingers stays under them and follows them), a double-tap zooms in by
`doubleTapScale` about the tap and a two-finger tap zooms out (iOS) — all on the UI thread, with no per-frame
JavaScript. The **camera** is the content point at the viewport's centre (`x`, `y`, dp at scale 1) plus the `scale`;
targets out of reach clamp to the content's edges.

```tsx
const camera = React.useRef<PanZoomViewHandle>(null);
<PanZoomView ref={camera} contentSize={{width: 2400, height: 1600}} maxScale={4} onCameraChange={({x, y, scale, isSettled}) => …}>
  <MapWorld />
</PanZoomView>;
// Select a pin near the right edge: ease 48 pt over 1 s, natively.
await camera.current?.animateTo({x: center.x + 48, y: center.y, scale: center.scale, durationMs: 1000, easing: 'easeInOut'});
```

- **Handle:** `animateTo({x, y, scale, durationMs = 300, easing = 'easeInOut'})` → `Promise<{isFinished}>` (exactly one
  settlement; `isFinished: false` when a touch, a newer `animateTo` or `setCamera` interrupts it; `onCameraAnimationEnd`
  carries the same with its `id`), `setCamera({x, y, scale})` (no animation), `getCamera()` (the last reported camera).
  Easing: `easeInOut` is UIKit's (cubic-bezier 0.42 0 0.58 1: 19 % of the way at 30 % of the time), also `easeOut`,
  `linear`. The centre moves linearly and the scale geometrically.
- **Events:** `onCameraChange({x, y, scale, isSettled, reason})` (`reason`: `gesture` | `animation` | `set`) when the
  camera comes to rest; while it moves only with `cameraChangeInterval` > 0 (at most once per that many ms). Never per
  frame by default.
- **Per-frame camera (`values`, revision 2):** `values={{scale, x, y}}` (each an optional `Animated.Value`) are driven
  every frame the camera moves — a pan, its glide and bounce, a pinch (rubber band and ease back included), a double-tap
  or two-finger tap zoom, `animateTo`, `setCamera` — by Animated's native driver (the view's `onCameraFrame` mapped with
  `Animated.event(…, {useNativeDriver: true})`), so no frame reaches JavaScript. `scale` is the camera's scale; `x`,
  `y` the camera's centre (the content point at the viewport's centre, dp at scale 1: the same camera as
  `onCameraChange`). Each starts at the current camera; at rest nothing is sent. A pin or label that keeps its screen
  size while the map zooms: `transform: [{scale: Animated.divide(1, scale)}]` (native-driver styles only). The view keeps
  each given value attached to a hidden consumer of its own for its whole life, so a label that unmounts and mounts
  again still follows (React Native drops a native value's node when its last consumer detaches). Without `values` the
  view sends no frames. The absent-view fake sets the values once per jump.
  One `values` object (not separate `scale` / `x` / `y` props like `DragSnapView`'s `x` / `y` / `progress`): the three
  are one camera, fed by one frame event.
- **Taps (`onTap`, revision 3):** `onTap({x, y, viewX, viewY})` for a single tap on the surface that no child took, as
  a UIKit map's tap: from a native single-tap recognizer that waits for the double-tap window to pass (iOS: a
  `UITapGestureRecognizer` that requires the double-tap recognizer to fail; Android: `GestureDetector`'s
  `onSingleTapConfirmed`), so a double tap zooms and sends none; never for a pan, a pinch, a two-finger tap or a touch
  that only stopped a glide; only while `isEnabled`. `x`, `y` = the tapped content point (dp at scale 1, the camera's
  space); `viewX`, `viewY` = the point in the view. It never cancels a child's press: a pressable child (a pin) takes
  the touch first and no tap is sent (the surface claims the touch as its responder only when no child did, and only
  while `onTap` is given). Deselect on an empty-map tap: `onTap={() => setSelected(null)}`. The absent-view fake sends
  it at once for a press released on the surface itself.
- **Reduce Motion** (the iOS setting; Android "Remove animations", the animator scale 0; or `isReduceMotion`):
  `animateTo` and double-tap zoom jump and complete finished; gesture deceleration stays, as the system's scroll views
  keep theirs.
- **Accessibility:** a container by default, so the content's own elements (pins) stay reachable; on iOS UIScrollView
  answers VoiceOver's three-finger scroll. With `accessible`, the surface is one `adjustable` element: increment and
  decrement zoom in and out by `doubleTapScale` through `animateTo` (the caller's own `accessibilityActions` replace
  them).
- **Not a ZoomPagerView mode:** the zoom pager is a full-screen media pager (fit at 1×, one finger pages or dismisses,
  scale ≥ 1, every frame to Animated); this surface is the opposite on each point, so it is its own view over
  UIScrollView (iOS). Rejected too: React Native's ScrollView zoom (iOS only, no duration or easing, no completion)
  and JavaScript-driven gestures (the motion rule: no per-move positions computed in JavaScript).

|                               | iOS (`ios/controls/AstryxPanZoomView.mm`)                                                                                        | Android (`android/src/controls/…/gestures/AstryxPanZoomView.kt`)                                                                                                                                                              |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Content                       | a content view inside a `UIScrollView` (`viewForZoomingInScrollView`), centred by `contentInset` when narrower than the viewport | the library's one content view (never flattened, at `contentSize`) moved by its scale and translation (pivot 0), so the children's own transforms (a counter-scaled label) stay theirs; React Native's hit testing follows it |
| One finger                    | UIScrollView's pan, bounce and `decelerationRate`                                                                                | past the touch slop; fling on `OverScroller` (`fast`: more friction)                                                                                                                                                          |
| Pinch                         | our `UIPinchGestureRecognizer` (UIScrollView's own is off), about the midpoint, rubber-banded past min/max and eased back        | `ScaleGestureDetector`, the same rule                                                                                                                                                                                         |
| Taps                          | double-tap in, two-finger tap out; `onTap` from a single-tap recognizer that requires the double tap to fail                     | double-tap in (no two-finger tap yet); `onTap` from `GestureDetector.onSingleTapConfirmed`                                                                                                                                    |
| `animateTo`                   | display link (the platform's frame-rate policy) writing `zoomScale` + `contentOffset`                                            | `ValueAnimator` with `PathInterpolator`                                                                                                                                                                                       |
| Frames to Animated (`values`) | the swipe row's route (`AstryxPanZoomEmitFrame`), from every camera write and `scrollViewDidScroll`                              | an ordinary event (`topCameraFrame`) from every camera write                                                                                                                                                                  |
| JavaScript's touch            | cancelled when a pan or pinch begins (`RCTSurfaceTouchHandler`)                                                                  | `NativeGestureUtil`; the children hear a cancel                                                                                                                                                                               |

Testing: Jest `platform/src/controls/panZoom.test.tsx`; hosted XCTest `AstryxPanZoomViewTests` (animateTo at 30 % / 100 %
of a 48 pt, 1 s move; one completion; Reduce Motion; the pinch's fixed focal point under a synthesized scale; revision 2:
a frame per pinch and animateTo step with scale and x monotonic, the rubber band and its ease back, none after settling,
none with frames off; revision 3 with real touches: one tap only after the double-tap window with the content and view
points, none for a double tap (which zooms), a pan, a two-finger pinch or a glide stop); Jest `panZoomValues.test.tsx` (the native-driver mapping per value, the values staying attached
across a consumer remount, the fake's frames); Android JVM `PanZoomFramesTest` (the frame gate, monotonic frames) and `PanZoomTapTest` (the tap rule); instrumented
`PanZoomTapsTest` (GestureDetector with real MotionEvents: single tap after the timeout, double tap, pan, two fingers).

### `PinchScaleView`

Entry: `/controls` (capability `controls`, opted in) · iOS, Android · native component `AstryxPinchScaleView` (revision 1;
new after the revision-1 baseline, so its presence is its feature). Absent (the web, Jest, an app without `controls`, a
binary from before the view): the children render in a plain `View` and the pinch does nothing; on iOS and Android a
caller that passed `values`, `onPinchBegin` or `onPinchEnd` hears one development warning.

<!-- api:PinchScaleView -->

```ts
interface PinchScaleViewProps extends AccessibilityProps {
  /** Animated values driven every move of a pinch, on the UI thread (see `PinchScaleValues`). */
  readonly values?: PinchScaleValues;
  readonly onPinchBegin?: (event: PinchScaleBeginEvent) => void;
  readonly onPinchEnd?: (event: PinchScaleEndEvent) => void;
  /** Pinch on (default true). */
  readonly isEnabled?: boolean;
  /** The view draws the pinch itself on the scroll view's content (default true): the content scales natively so the point under the fingers when the pinch began follows them, with no style of the caller's. */
  readonly isContentScaled?: boolean;
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
  readonly children?: React.ReactNode;
}

interface PinchScaleValues {
  readonly scale?: Animated.Value;
  readonly focalX?: Animated.Value;
  readonly focalY?: Animated.Value;
}

interface PinchScaleBeginEvent {
  readonly focalX: number;
  readonly focalY: number;
}

interface PinchScaleEndEvent {
  readonly scale: number;
  readonly focalX: number;
  readonly focalY: number;
  readonly velocity: number;
  readonly isCancelled: boolean;
}
```

<!-- /api -->

A native two-finger pinch source around a scroll view — a `List` (data mode included), a `ScrollView`, a `FlatList` —
for a pinch-to-resize grid with no JavaScript per move. It wraps the scroller instead of replacing it and adds no scroll
view, so a screen's content-scroll-view lookup still finds the scroller inside it and the large title keeps collapsing
with it (a zoom surface such as `PanZoomView` holds its own scroll view and would be found first). While two fingers are
down the scroller stops dragging (until every finger lifts); one finger scrolls as usual. A pinch begins once the
fingers' span changes past the platform's slop, cancels React Native's touch (a pressed row lets go), scales the
scroller's content natively about the fingers, drives `values` on the UI thread every move and ends with exactly one
`onPinchEnd`.

```tsx
const [columns, setColumns] = React.useState(5);
<PinchScaleView
  style={{flex: 1}}
  onPinchEnd={({scale, velocity, isCancelled}) => {
    // Change the layout here: the held content scale goes back to 1 in the same commit.
    if (!isCancelled)
      setColumns(c =>
        scale > 1.12 || velocity > 1.5
          ? Math.max(3, c - 2)
          : scale < 0.9 || velocity < -1.5
            ? Math.min(7, c + 2)
            : c,
      );
  }}
  accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]}
  onAccessibilityAction={e =>
    setColumns(c =>
      e.nativeEvent.actionName === 'increment'
        ? Math.max(3, c - 2)
        : Math.min(7, c + 2),
    )
  }>
  <List
    data={photos}
    numColumns={columns}
    renderItem={renderPhoto}
    scrollProps={screenScroll}
  />
</PinchScaleView>;
```

- **Content scale (`isContentScaled`, default true):** the view draws the pinch itself on the scroller's content: the
  content scales by `scale` so the point under the fingers when the pinch began follows the fingers' midpoint (iOS: a
  `sublayerTransform` on the content container's layer, so React Native keeps its frame; Android: the content child's
  scale, pivot and translation). Nothing moves the scroll view, its offset or its content size, and no style or
  Animated transform of the caller's is involved. After the end the content holds its last scale until the view's next
  render, which comes with whatever `onPinchEnd` set (the view moves its reset token on in the same React update), so the
  new layout and the content back at 1 land in one frame; change the layout inside `onPinchEnd`. With
  `isContentScaled={false}` nothing moves and `values` are the only output.
- **Values:** `values={{scale, focalX, focalY}}` (each an optional `Animated.Value`), driven every move of a pinch by
  Animated's native driver (the view's `onPinchFrame` attached natively, never an `Animated.event` prop), so no move
  reaches JavaScript. `scale` = the fingers' span over their span when the pinch began: exactly 1 at the begin (the
  begin sends one frame at 1), never clamped (clamp or map it with `interpolate`); `focalX`, `focalY` = the fingers'
  midpoint in the view (dp). After the end each keeps its last value until the view's next render (the one that carries
  what `onPinchEnd` set); then the view drives `scale` back to exactly 1 natively (one last frame at the last focal
  point, in the same prop update that resets the held content scale), so whatever is keyed to `scale` (a header
  counter-scaled against the grid, a caller's own transform) is back to normal in the frame the new layout draws, with
  `isContentScaled` off too. Keep the same values across pinches: no swap and no `setValue(1)` is needed. The view keeps each given value
  attached to a hidden consumer of its own for its life (as `PanZoomView` does), so cells remounting at a new column
  count never leave the event driving a dropped node. Without `values` the view sends no frames.
- **Events:** `onPinchBegin({focalX, focalY})` once per pinch; `onPinchEnd({scale, focalX, focalY, velocity,
isCancelled})` exactly once per begun pinch, when fewer than two fingers remain (`isCancelled: false`), or when the
  system cancels the touch, the view leaves the window or `isEnabled` turns off (`isCancelled: true`). `velocity` is
  the scale's rate of change at the end, per second (above 0 while spreading): a flick picks the next layout even when
  the scale moved little.
- **The scroller while pinching:** iOS disables the pan recognizer of every `UIScrollView` between the touched view and
  the wrapper when the second finger comes down (the drag is cancelled where it is, with no fling) and enables it again
  when every finger has lifted. Android stops dispatching to its children at the second finger (they hear
  `ACTION_CANCEL`, so a `ScrollView` ends its drag) until every finger lifts. Either way the first finger of a pinch does
  not scroll after the second lifts, as Photos behaves.
- **Accessibility:** pinching has no screen-reader gesture; the wrapper forwards accessibility props (a grid's larger /
  smaller columns as `accessibilityActions`), as in the example.
- **Rejected:** a `pinch` prop on the scroll views themselves (React Native's ScrollView is not ours to extend; a fork of
  its native view per platform for one gesture), `PanZoomView` or the zoom pager around the list (each holds its own
  scroll view, which the screen's large-title lookup finds first, and pans with one finger), and a JavaScript pinch
  (PanResponder / gesture callbacks: one JavaScript wake per move).

|                    | iOS (`ios/controls/AstryxPinchScaleView.mm`)                                                                                                                                                                                                                        | Android (`android/src/controls/…/gestures/AstryxPinchScaleView.kt`)                                                     |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Recognizer         | `UIPinchGestureRecognizer` on the wrapper (sees touches in the scroll view; `cancelsTouchesInView` off), running beside the inner scroll views' pans                                                                                                                | `ScaleGestureDetector` (quick scale off) fed from `dispatchTouchEvent`, before any child                                |
| Two fingers        | a touch watcher disables the inner scroll views' pans until the touch sequence ends                                                                                                                                                                                 | the children get `ACTION_CANCEL`, then nothing until the touch ends (`PinchScaleSession`)                               |
| Content scale      | the content container's `layer.sublayerTransform` (`AstryxPinchContentTransform`), with a mask of the scroll view's visible area below its top inset (the grown content stays under a large title and the back button), both reset when `contentResetToken` changes | the content child's `scaleX/Y`, `pivotX/Y`, `translationX/Y` (`PinchScaleSession.contentTransform`), reset the same way |
| Scale and velocity | recognizer scale / its scale at the begin; recognizer velocity over the same base                                                                                                                                                                                   | product of the detector's factors; (last − first) / Δt over the last 100 ms of moves                                    |
| Frames to Animated | the swipe row's route (`AstryxPinchEmitFrame`)                                                                                                                                                                                                                      | straight to `NativeAnimatedNodesManager` (`DragFrameRoute`)                                                             |
| JavaScript's touch | cancelled at the begin (`RCTSurfaceTouchHandler`)                                                                                                                                                                                                                   | `NativeGestureUtil` at the begin                                                                                        |

Testing: Jest `platform/src/controls/pinchScale.test.tsx` (the native-driver mapping, frames only with values, the
keep-alive consumer, one object per event, `isEnabled`, the absent view and its one warning); hosted XCTest
`AstryxPinchScaleViewTests` (recognizer on the wrapper; real touches: one finger scrolls, a second finger holds the pan
off until every finger lifts, a spread begins one pinch and ends it once with a positive velocity when the second finger
lifts; the scale and velocity over the begin; leaving the window cancels once; off holds nothing; the content transform
keeps the anchor under the fingers, holds after the end and resets on a new token); Android JVM `PinchScaleSessionTest`
(the hold, the begin at 1, one end per pinch, the 100 ms velocity, the content transform, the reset rule). Device evidence: the doc
app's Labs › Sectioned grid with `run=pinch` (3 / 5 / 7 columns) and `run=pinch-jsblock` (the grid follows the fingers
while JavaScript is busy).

### React Native private touchpoints

The one place that lists React Native internals the package leans on, so a React Native upgrade checks each. Every row is
guarded at run time by a `compat` check (`AstryxPlatformInfo.get()`, from `ios/AstryxPlatformInfo.mm`), which reports it
broken in a binary instead of failing silently.

| User                                                                                                                      | Private API                                                                                                            | Why                                                                                                                                                                         | File                                                                      | Guarded by                                          |
| ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------- |
| `SwipeRowView` (Item's native swipe actions)                                                                              | `RCTNotifyEventDispatcherObserversOfEvent_DEPRECATED` (a legacy `RCTEvent` posted to the event dispatcher's observers) | the drag and settle frames reach Animated's default native driver, which observes only that route for a Fabric native component's events                                    | `ios/controls/AstryxSwipeRow.mm` (`AstryxSwipeEmitFrame`)                 | `gestureFrameRoute`                                 |
| `ZoomPagerView`                                                                                                           | the same notification                                                                                                  | the pinch, pan and page frames to the native driver                                                                                                                         | `ios/controls/AstryxZoomPager.mm`                                         | `gestureFrameRoute`                                 |
| `DragSnapView`                                                                                                            | the same notification                                                                                                  | the drag and snap frames to the native driver                                                                                                                               | `ios/controls/AstryxDragSnap.mm`                                          | `gestureFrameRoute`                                 |
| `PanZoomView` (`values`)                                                                                                  | the same notification                                                                                                  | the camera frames (pan, glide, pinch, animateTo) to the native driver                                                                                                       | `ios/controls/AstryxPanZoomView.mm` (`AstryxPanZoomEmitFrame`)            | `gestureFrameRoute`                                 |
| `PinchScaleView` (`values`)                                                                                               | the same notification                                                                                                  | the pinch frames to the native driver                                                                                                                                       | `ios/controls/AstryxPinchScaleView.mm` (`AstryxPinchEmitFrame`)           | `gestureFrameRoute`                                 |
| `PinchScaleView`                                                                                                          | `RCTSurfaceTouchHandler` (disabled and enabled again, by class name)                                                   | React Native's touch lets go when a pinch begins, as the zoom pager's and the pan-zoom surface's do                                                                         | `ios/controls/AstryxPinchScaleView.mm` (`cancelReactTouches`)             | none: a missing class only leaves the touch running |
| `AstryxStackScreen` `onBarEdge` (the router's bar edge: the drawn search row and sticky headers anchor to it)             | the same notification                                                                                                  | the bar's live bottom edge, per frame through UIKit's collapse, snap and push/pop, to the native driver (`src/navigation/chrome/barEdge.ts` attaches it on the screen view) | `ios/navigation/AstryxStackScreenView.mm` (`AstryxBarEdgeToNativeDriver`) | `gestureFrameRoute`                                 |
| The gesture views above, the gesture owner and root views, the stack and presentation hosts, drag items, the project host | `RCTSurfaceTouchHandler` (by class name)                                                                               | cancelling JavaScript's touch when a native gesture begins, as a scroll view does                                                                                           | those views' `.mm` files                                                  | `surfaceTouchHandler`                               |

With the C++ Animated backend (React Native's `cxxNativeAnimatedEnabled` + `useSharedAnimatedBackend` feature flags) the
Fabric direct events reach the driver themselves and the notification is not needed; `gestureFrameRoute` passes on either.

### `NativeVideoView`

Entry: `/media` (capability `media`, opted in) · iOS, Android · engine: implemented.
Absent: renders `fallback` and calls `onError` with `no-native-view` once per mount ([Absent native components](#absent-native-components)).

<!-- api:VideoView -->

```ts
interface NativeVideoViewProps extends AbsentViewProps {
  readonly playerId: string;
  readonly resizeMode?: 'contain' | 'cover';
  /** `none`: the bare picture; `system`: the platform's own playback controls over it. */
  readonly controls?: 'none' | 'system';
  readonly allowsPictureInPicture?: boolean;
  /** Start picture in picture on its own when the app leaves while it plays. */
  readonly startsPictureInPictureAutomatically?: boolean;
  /** The system controls offer no seeking or skipping. */
  readonly requiresLinearPlayback?: boolean;
  /** This view is the app's fullscreen presentation of the player (the system controls' fullscreen button shows "exit"). */
  readonly isFullscreen?: boolean;
  readonly onPictureInPictureChange?: (state: PictureInPictureState) => void;
  /** The system controls' fullscreen button: `isFullscreen` is the state asked for; the app presents or leaves its fullscreen. */
  readonly onFullscreenRequest?: (request: {isFullscreen: boolean}) => void;
  /** The picture's natural size once known. */
  readonly onVideoSize?: (size: {width: number; height: number}) => void;
  /** The player's volume, 0–1: the view has no sound of its own, so a set prop is applied to the player it renders (`player.setVolume`) when it changes or the view takes another player, and the player's state shows it. */
  readonly volume?: number;
  /** The player's mute, applied like `volume` (`player.setMuted`); a muted clip that plays on its own. */
  readonly isMuted?: boolean;
  /** The player's loop, applied like `volume` (`player.setLooping`). */
  readonly isLooping?: boolean;
  /** The view's handle (React 19: `ref` is a prop). */
  readonly ref?: React.Ref<NativeVideoViewHandle>;
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
}
```

<!-- /api -->

**Engine.** Black, with the video's frame at the player's position (`contain` / `cover`), decoded on macOS by
AVFoundation (at most 30 frames a second of position); elsewhere a surface at the video's ratio with a position line.
The video-size event comes from the file's video track; picture in picture reports `supported: false` (the library
hides its control, as on the iPhone Simulator). `controls: 'system'` draws the bare picture.

A video player is an `AstryxAudio` player opened with
`hasVideo: true` (module version 2); the Fabric view `AstryxVideoView` (spec `src/specs/AstryxVideoViewNativeComponent.ts`,
JavaScript `src/media/video.tsx`) renders the player named by its `playerId` prop and plays nothing itself, so a
second view — the library's fullscreen — shows the same player without restarting it. Probed with
`isNativeVideoViewAvailable()`; the engine reports `supports('video' | 'pictureInPicture')` with the view
registered and the audio module present. The library's `useVideoPlayer` (the controller: playback, fullscreen, picture in picture) and `VideoView` (the picture: a primitive; the controls are the app's composition) read it.

|                                                             | iOS (`ios/media/AstryxVideoView.mm`)                                                                                                                                                                                                                                                                                                                                                                                 | Android (`media/AstryxVideoView.kt`, `AstryxVideoViewManager.kt`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Picture                                                     | `AVPlayerLayer` over the module's `AVPlayer` (registry `AstryxAudioRegistry.h`), `contain` / `cover`                                                                                                                                                                                                                                                                                                                 | Media3 `PlayerView` with no controller over the module's `ExoPlayer` (`AstryxAudioModule.playerFor`), `contain` / `cover`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Picture in picture                                          | `AVPictureInPictureController` over the view's layer; `startsPictureInPictureAutomatically` sets `canStartPictureInPictureAutomaticallyFromInline` (iOS 14.2+); while it shows the player, leaving the app does not pause it. Not offered by the iPhone simulator (`isPictureInPictureSupported` is false there): the view reports `supported: false` and the library hides its control                              | An activity's (the whole window shrinks), so the view starts `AstryxPictureInPictureActivity` (its own task, one `PlayerView`, declared in the package's manifest): it takes the player (`PlayerView.switchTargetView`), enters picture in picture with the video's ratio and the view as the source rectangle, and hands the player back when the window closes or is expanded; the app's activity is left alone. Tried first and dropped: the app's own activity in picture in picture (it shows the whole app; a React Native `Modal` is a separate window it does not show) and a full-window view added to it during the transition (crashed FrameLayout's measure pass). No auto-enter on Android: `startsPictureInPictureAutomatically` is ignored (logged once) and `AstryxPlatformInfo.supports('media.autoPictureInPicture')` is false (true on iOS) |
| Controls (`controls`)                                       | `none`: the bare `AVPlayerLayer`; `system`: an `AVPlayerViewController` in its place (the system's controls and picture-in-picture button), joined to the nearest view controller                                                                                                                                                                                                                                    | `none`: `PlayerView` without its controller; `system`: `PlayerView`'s own controller                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Commands                                                    | `startPictureInPicture`, `stopPictureInPicture`                                                                                                                                                                                                                                                                                                                                                                      | `startPictureInPicture` (Android has no programmatic stop)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Events                                                      | `onPictureInPictureChange {active, possible}`, `onVideoSize`                                                                                                                                                                                                                                                                                                                                                         | the same (mode changes from the activity's `OnPictureInPictureModeChangedProvider`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Volume, mute, loop (`volume`, `isMuted`, `isLooping` props) | The player's, not the picture's: a set prop is applied to the player the view renders through `AstryxAudio` (`player.setVolume`/`setMuted`/`setLooping`, this runtime's players) when it changes or the view takes another player, so the player's state shows it and a second view of the same player agrees; an unset prop leaves the player alone. Nothing crosses to the native component (its revision stays 1) | the same (JavaScript only)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

| Linear playback (`requiresLinearPlayback`, feature `linear-playback`) | `AVPlayerViewController.requiresLinearPlayback` | fast forward and rewind hidden, the time bar locked |
| Fullscreen (`isFullscreen`, `onFullscreenRequest`, feature `fullscreen-request`) | not offered: `AVPlayerViewController` presents its own fullscreen | the controller's fullscreen button asks the app (presses only; `setFullscreenButtonState`'s own callback is not one) and shows "exit" on the app's fullscreen view; the library's VideoView opens and leaves its fullscreen with it |
| Background | outside picture in picture the view lets go of the player on entering the background (AVFoundation pauses a player whose picture is on screen) and takes it back on returning; a player opened with `background` keeps playing its sound | nothing to do (the player is not paused by its view) |

Dependencies: iOS links AVKit; Android adds `media3-ui`.

**The player behind a video (AstryxAudio features `stream-type`, `tracks`, `max-bitrate`, `drm`, `cache`,
`forward-buffer`).** Streaming, tracks, protection and caching belong to the player, so audio players have them too:

|                                                                                     | iOS (`AstryxAudio.mm`, `AstryxMediaTracks.mm`, `AstryxFairPlay.mm`, `AstryxMediaCache.mm`)                                                                                                                                                                                               | Android (`AstryxAudioModule.kt`, `MediaTracks.kt`, `MediaCache.kt`)                                                                        |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| HLS, adaptive bitrate (`contentType`, `maxBitrate`)                                 | AVPlayer; `hls` overrides the type on iOS 17+ (earlier: by the URL and the server); `preferredPeakBitRate`                                                                                                                                                                               | Media3's HLS module (`media3-exoplayer-hls`, the same version); the track selector's maximum video bitrate. No DASH                        |
| Caption and audio tracks (`onTracks`, `selectTrack`)                                | the legible and audible `AVMediaSelectionGroup`s (forced-only captions left out); until the app selects, the system's captions setting                                                                                                                                                   | the player's `Tracks` (supported tracks only); captions preferred from `CaptioningManager`; a selection is a `TrackSelectionOverride`      |
| DRM (`drmType`, `drmLicenseUri`, `drmCertificateUri`, `drmContentId`, `drmHeaders`) | FairPlay Streaming through `AVContentKeySession` (certificate once, SPC POSTed to the license URL, the CKC bytes back); needs a device                                                                                                                                                   | Widevine, ClearKey (`MediaItem.DrmConfiguration`); FairPlay answers `bad-source`                                                           |
| Cache (`cache`, `preload`, `cacheInfo`, `clearCache`, `setCacheLimit`)              | progressive http(s) files in Caches/astryx-media through an `AVAssetResourceLoader` delegate: range requests answered from disk, only missing bytes fetched, each written once; `preload` downloads whole; least recently opened files go past the limit (default 1 GiB); HLS not cached | `SimpleCache` in the app's cache folder through `CacheDataSource` (progressive and HLS segments), least recently used spans past the limit |
| Forward buffer (`forwardBuffer`)                                                    | `preferredForwardBufferDuration`                                                                                                                                                                                                                                                         | `DefaultLoadControl`'s maximum buffer                                                                                                      |

The cache is the app's: a hosted project's `cache` is ignored and its `preload` answers `error`. License headers are
never logged. FairPlay and Widevine are not verified against a production license server here.

### `NativeWebView`

Entry: `/web` (capability `web`, opted in) · iOS, Android · revision 13 (`onContentProcessEnded`, `reloadsOnContentProcessEnd`: the page's content process ended — crash, memory, a page too large; both platforms); 12 (`warm`: a bundle view adopts a warm page of `AstryxWebBundles.prewarm` — iOS; Android reports 11 and ignores it); 11 (`messageOrigin`: `onMessage` carries the sender's `origin` and `isMainFrame` from the engine — check both for defence in depth); 10 (`linkMenu`: a long-pressed link's menu of the app's actions — iOS; Android reports 10 and ignores it); 9 (the page store: the app's shared-store page views apart from its network cookie jar, feature `pageProfile`; 8: `source={{bundle}}`: a bundled folder from a private origin, [`AstryxWebBundles`](#astryxwebbundles) — iOS; Android reports 8 and does not serve it yet; 7: `allowsPageStorage`; 5: Android `preventsCapture`, which iOS accepts and ignores) · engine: the `system-webview` plugin (macOS WKWebView, at revision 4); without it (Linux,
Windows, not installed, a hosted project) the view is absent and the library's `WebContent` shows its fallback.
Absent: renders `fallback` and calls `onError` with `no-native-view` once per mount ([Absent native components](#absent-native-components)).

<!-- api:WebView -->

```ts
interface NativeWebViewProps {
  readonly source: NativeWebViewSource;
  /** Origins whose links stay in the view; any other link a person follows opens in the system browser. */
  readonly allowedOrigins?: readonly string[];
  /** `light`, `dark` or `system` (the OS's). */
  readonly colorScheme?: ColorScheme;
  /** The text size as a multiple of the default (React Native's fontScale). */
  readonly textScale?: number;
  /** False when the page is laid out at its full height inside an outer scroll view. */
  readonly isScrollEnabled?: boolean;
  /** How the page is drawn. */
  readonly layerTypeAndroid?: 'software' | 'hardware';
  /** Embedded session options, or a registered session's id (WebView's `session`). */
  readonly session?: WebSessionProp;
  /** Non-web schemes a link may open outside the view (`mailto`, `tel`, `sms` by default, web view revision 4); a link to any other scheme is cancelled and reported as onNavigationBlocked (`scheme`). */
  readonly allowedExternalSchemes?: readonly string[];
  /** No screenshots, recordings or recents image while the view shows (Android FLAG_SECURE; revision 5, feature `preventsCapture`; iOS ignores it). */
  readonly preventsCapture?: boolean;
  /** Appended to the platform's user agent (`MyApp/1.2`); printable ASCII. */
  readonly applicationNameForUserAgent?: string;
  /** Replaces the whole user agent; printable ASCII. */
  readonly userAgent?: string;
  /** Links that would open outside the view: `allow` (default), `report` (cancelled, onNavigationBlocked), `block` (cancelled silently). */
  readonly externalNavigation?: 'allow' | 'report' | 'block';
  /** A navigation the view cancelled: outside `session.pin`, or (with externalNavigation `report`) a link leaving the view. */
  readonly onNavigationBlocked?: (event: WebNavigationBlockedEvent) => void;
  readonly onLoadStart?: (event: WebLoadStartEvent) => void;
  readonly onLoad?: (event: WebLoadEvent) => void;
  /** A load failure, or `no-native-view` once where the view is absent (the absent-view contract). */
  readonly onError?: (failure: NativeWebViewFailure) => void;
  /** 0–1 while a page loads. */
  readonly onProgress?: (event: WebProgressEvent) => void;
  /** The document's height, whenever it changes. */
  readonly onContentHeight?: (event: WebContentHeightEvent) => void;
  /** A string the page sent with `window.astryx.postMessage`. */
  readonly onMessage?: (event: WebMessageEvent) => void;
  /** A link the view handed to the system browser. */
  readonly onOpenExternal?: (event: WebOpenExternalEvent) => void;
  /** The menu a long press on a link shows (web view revision 10, feature `linkMenu`; iOS — Android ignores it for now and does not claim the feature): the actions whose `match` fits the link, in order, titled with the link (`title: 'href'`, the default) or untitled (`'none'`); choosing one calls `onLinkMenuAction({id, href})` and the view opens nothing. */
  readonly linkMenu?: LinkMenu;
  /** An action of `linkMenu` was chosen: its `id` and the link (`href`, as the view resolved it). */
  readonly onLinkMenuAction?: (event: LinkMenuActionEvent) => void;
  /** With a `{bundle}` source: adopt a loaded page of the bundle's warm pool (`AstryxWebBundles.prewarm`) on mount, so the page shows without a load — `onLoad` fires at once, then any message the page sent while it waited, in order; the message channel and `ref` reach the adopted page. */
  readonly warm?: boolean;
  /** Whether the view loads the page again by itself when the page's content process ends (web view revision 13, feature `contentProcessEnd`): true (the default — iOS reloads the page in the same view; Android drops the dead engine view and loads the page in a fresh one) or false (the view stays empty and `onContentProcessEnded` reports `willReload: false`, so the app shows its own card — "This page stopped" — and recovers with `ref.reload()` or a new `key`). */
  readonly reloadsOnContentProcessEnd?: boolean;
  /** The page's content process ended (a crash, the system reclaiming memory, a page too large to show): its reason and whether the view reloads by itself (`reloadsOnContentProcessEnd`). */
  readonly onContentProcessEnded?: (event: WebContentProcessEndedEvent) => void;
  /** The view's handle (React 19: `ref` is a prop). */
  readonly ref?: React.Ref<NativeWebViewHandle>;
  /** Drawn where the native view is absent (nothing by default); `onError` then reports `no-native-view` once. */
  readonly fallback?: React.ReactNode;
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
}
```

<!-- /api -->

**Engine.** Desktop WebKit with an iPhone user agent: the device's bootstrap script and `window.astryx.postMessage`
both ways, heights, colour scheme, text size; the navigation rule, new windows and the message channel follow the iOS
view's rules; links to other origins open in the system browser (window) or are reported (headless). Pictures come from
a snapshot taken on each change (animations and video show their last state). With `--platform android`, WebKit stands
in for Chromium. No touch events, desktop form controls and scrollbars.

The library's `webContent` capability: `WebView` (the primitive) and
`WebContent` (the inline-document pattern on it) draw an HTML string or a web page in this view where `isNativeWebViewAvailable()` holds, and its text-only fallback
elsewhere. iOS: `WKWebView` (`ios/web/AstryxWebContentView.mm`, wrapped by the Fabric view `ios/web/AstryxWebView.mm`); Android: `android.webkit.WebView`
(`android/…/web/AstryxWebViewManager.kt`). Contract: `src/specs/AstryxWebViewNativeComponent.ts`.

- **Safe defaults.** No file or content access (only `loadHTMLString`/`loadDataWithBaseURL` with an http(s) base and
  `loadRequest`/`loadUrl` of http(s) URLs), no pop-up windows, no link previews or data detectors (iOS), no geolocation,
  mixed content blocked and certificate errors refused (Android). JavaScript runs for the page; the app cannot inject
  any script but the one bootstrap below.
- **No WebRTC, no DNS prefetching.** A page could otherwise open UDP to a host it chooses
  through a peer connection's ICE/STUN, which no Content Security Policy covers (WebKit ignores `webrtc 'block'`), in
  the top frame or any frame it makes. **By default** a document-start script in every frame (`src/web/hardening.ts`,
  `forMainFrameOnly: NO`) removes the WebRTC family and `navigator.mediaDevices` and adds `x-dns-prefetch-control: off`.
  **An app that opts in** with Info.plist `AstryxWebViewPrivateHardening` = YES (default off; the config plugin writes
  nothing for it) also has iOS switch WebKit's peer connection, media device and DNS prefetching features off in every
  web view's preferences (private `WKPreferences` setters and feature flags, used only where this WebKit responds to
  them, `ios/web/AstryxWebHardening.mm`), so no frame of any kind has `RTCPeerConnection`, a fresh about:blank frame
  included. Those are private WebKit APIs: an App Store review risk the app chooses to take, which is why the library
  does not take it by default (the doc app opts in). **Without it an iOS app loses** the guarantee that no
  frame of any kind has `RTCPeerConnection`: it has the script layer alone, with Android's residual risk (below: a
  same-origin frame reached before the script sweeps it, such as a fresh about:blank frame read as `frames[i]` in the
  same task, still has WebRTC), DNS prefetching is off only through the page's `x-dns-prefetch-control` (a page can
  turn it back on; link preconnect stays on), and media devices are removed from `navigator` but not from WebKit
  (capture permission stays denied either way). The log says which layer is active. Media capture permission is always
  denied and media plays only after a tap. Evidence: `samples/preview-hello` (`module=PreviewHelloWebProbe`) against
  `scripts/webrtc-probe-server.mjs`, whose page tries a peer connection to a STUN host it names in the top frame, a
  fresh about:blank frame reached as `frames[i]`, and srcdoc frames made in markup, by script (sandboxed and not),
  through innerHTML, in a shadow root and nested. In the simulator's Safari every case created one and 32 UDP packets
  arrived. In a hosted project's web view (Release) every case found none and no packet arrived.
  The script also covers frames the platform does not inject into: every same-origin frame window the page can reach
  is hardened the same way, its own DOM prototypes included (insertion paths sweep `window.frames` when they return;
  `contentWindow`/`contentDocument` of `<iframe>`, `<object>` and `<frame>` harden on access; a MutationObserver sweeps
  after parser insertions). No `eval`, so a page's CSP cannot stop it.
- **No `<link rel=preconnect>`.** WebKit opens a TCP connection (DNS and handshake) to the host a preconnect link
  names, even with scripts off and `default-src 'none'`; no CSP covers it. iOS switches WebKit's `LinkPreconnect` and
  `LinkPreconnectEarlyHintsEnabled` features off (same guarded lookup). The script takes the token out of a link
  before the page inserts it and out of `<link>` markup before it is parsed; a parser-inserted link is cleaned only
  after the fact. Evidence: the probe server's `/preconnect` page (no script, `default-src 'none'`; head, upper case,
  multi-token, crossorigin, body, and a sandboxed frame without scripts, each on its own TCP port): Safari made 5
  connections, a project web view none. **Android: not blocked.** Chromium's WebView preconnects too (all six
  variants, 6 connections, the same as Chrome), and it offers no switch for it; the script cannot stop a link the
  parser inserts or one in a frame without scripts. Only a link a page's script inserts is covered there.
- **Android: the document-start script is the only layer.** Android's WebView offers no way to turn WebRTC off:
  nothing in `WebSettingsCompat`/`WebViewFeature` (androidx.webkit up to 1.19.0-alpha01), Chromium's WebRTC IP-handling
  policy only through a command-line file that applies on debuggable devices, `ProxyController` proxies HTTP(S) only,
  and WebRTC's sockets open in the app's own process and UID, so no per-WebView network sandbox. The script runs in
  every frame (`addDocumentStartJavaScript` with `*`, srcdoc and sandboxed frames included), and every permission
  request is denied. WebView does not run it in an iframe's initial about:blank document; the sweep above hardens such a
  frame. **Residual risk:** a same-origin frame reached before the script sweeps it still has WebRTC. Covered: the DOM
  insertion methods and HTML setters (Range `insertNode`/`surroundContents`, `setHTMLUnsafe` and `execCommand` too), a
  frame's element getters, an about:blank frame's synchronous load event and custom element callbacks. **Not covered:**
  a custom element's constructor that an upgrade runs inside an insertion (code before or after `super()`), next to an
  iframe that has a `src` (no synchronous load event), reads `frames[i]` before any sweep and gets the frame's
  `RTCPeerConnection` (reproduced in Chrome with the script in the top document only, as WebView leaves the initial
  about:blank document; no script-level hook runs earlier). A page set on using WebRTC on Android can do so. Evidence (emulator, API 36, WebView 133): the probe page's 17
  cases (top; about:blank via `frames[i]`, parsed markup, `javascript:` src, template clone, contextual fragment,
  DOMParser + importNode, `<object>`, `window.open`, a grandchild; srcdoc in markup, by script, sandboxed, innerHTML,
  shadow DOM, nested) all found none and no UDP arrived; Chrome on the same emulator created a peer connection in 16 of
  them and sent UDP. On a WebView without
  document-start scripts (`WebViewFeature.DOCUMENT_START_SCRIPT` missing), a hosted project's web views run with
  JavaScript off: the page loads without script, and `onError` and the log say why. The app's own web views there get
  the script at page start, which a page's own script can outrun, and only in the main frame.
- **Embedded sessions** (`WebView`'s `session`; AstryxWebView props `sessionCookies`, `ephemeral`, `pinnedOrigin`,
  `pinnedPathPrefix`, event `onWebNavigationBlocked`). For a page embedded with a session of its own:
  - `cookies`: put in the view's store before the page loads, each HttpOnly (page scripts never read it), Secure, a
    session cookie and host-only, for exactly the page's host (https only; anything else refuses the load with
    `invalid-config`). Each cookie passes **the platform's one cookie rule** (iOS `AstryxCookieRules`, Android `network/AstryxCookieRules`), for a cookie written Secure, HttpOnly,
    session and host-only: a token name, cookie-octets (no `"`, `\`, `;`, `,`, space or control character; empty is
    allowed), a path starting with `/`, the `__Host-` prefix only at path `/`, no size cap of the platform's own — so
    `AstryxWebSessions.create` (before the page is known: the cookie's own host stands in) and the view's flat
    `sessionCookies` (for the page) refuse exactly the same cookies. Names and values are never logged. iOS:
    `WKHTTPCookieStore` (cookies made from a Set-Cookie line for the page's URL); Android: the view's profile's
    `CookieManager`. They require `isEphemeral` (else `invalid-config`): in the runtime's shared store (the project's,
    or the app's) the runtime's other web views would send them too.
  - `isEphemeral`: a store of the view's own. iOS: `WKWebsiteDataStore.nonPersistentDataStore()`, in memory only
    (nothing on disk; a recycled view gets a new one). **Changing `isEphemeral` on a live view** (the one statement of
    this contract; the types and both native components point here): iOS rebuilds the view with the new store; Android
    refuses the change and reports `invalid-config` (the view keeps its profile and the rest of that props update is
    not applied; mount a new view instead). **Android: on disk while the view lives.** Android's WebView
    has no in-memory profile: androidx.webkit's `ProfileStore` (checked up to 1.19.0-alpha01) only creates named,
    persistent profiles, `ProcessGlobalConfig`'s data directory settings are process-wide and on disk too, and
    WebView has no incognito mode. So the view gets a throwaway profile (`MULTI_PROFILE`; without it the view refuses
    to load). Chromium writes its cookies (session cookies too, flushed within ~30 s), Local Storage, IndexedDB and HTTP
    cache under the app's data directory while the view lives, and refuses to delete a profile it has loaded until the
    process ends (`Cannot delete in-use profile`). So (web view revision 5 on Android, measured with a marker page on Android 16 /
    WebView 133: nothing of the page is left in the app's data directory after the view goes, or after a killed
    process once the app starts again): when the view goes, its profile's cookies (then flushed), web storage and HTTP
    cache are deleted through WebView's APIs while the view still exists; the profile itself goes at the next process
    start (`AstryxWebStartup`, a content provider: once the app is idle, only when a pending mark in `filesDir` — backed
    up with `app_webview`, so a restored leftover is swept too — says one may exist; at most 5 start sweeps that leave
    one behind) and before every ephemeral view. A view whose pending mark cannot be written loads nothing (fail
    closed). The Cache API and service workers are hidden in an ephemeral view (WebView kept the Cache API's files after
    deleting the profile's web storage) — best effort, not a boundary (a Web Worker still has `caches`); the profile's
    deletion bounds what such a page keeps. Still true: while the view lives its data is on disk (app-private,
    file-based encrypted), unlike iOS. The approximations against iOS's store, in one table, and the shared-store
    counterpart (`AstryxWebData`): `docs/architecture/web-storage-policy.md`.
  - `allowsPageStorage` (revision 7, both platforms; a session option, also `AstryxWebSessions.create`'s; feature
    `pageStorage`): false gives the page **no web storage** — no `localStorage`/`sessionStorage` (Android: WebView's DOM
    storage setting off, so a read finds `null`; iOS: a document-start script), no IndexedDB, Cache API or service
    workers (the page-storage-off script, `src/web/hardening.ts`, in every frame on both — best effort, as the
    ephemeral script: a Worker keeps its own globals, which the store's lifetime bounds) — and the HTTP cache is not
    read for its loads (Android `LOAD_NO_CACHE`; iOS the main request ignores the local cache, subresources still go
    through the store's cache, memory only in an ephemeral store). Orthogonal to `isEphemeral`: that says where the
    view's data lives and when it goes; this says whether the page may write at all. A change reloads the page (iOS
    rebuilds the WKWebView: the scripts live in its configuration; Android re-applies the settings and swaps the script).
    On a binary before revision 7 the seam refuses it before anything crosses — nothing loads, `onError` reports
    `unsupported` (as an empty `sessionId` is refused) — and `AstryxWebSessions.create({allowsPageStorage: false})` on a
    version-1 module answers `unsupported`: the guarantee is never silently dropped; check `useWebViewSupports('pageStorage')`
    first. Best effort for what a script reaches: a Worker, and on Android an about:blank child frame WebView does not
    inject into, keep their own globals; the store's lifetime bounds them.
  - `preventsCapture` (a WebView prop; Android, revision 5; feature `preventsCapture`, claimed on Android only): while the
    view is in a window, that window is `FLAG_SECURE` (no screenshots, screen recordings or recents image). The window
    is the one whose root holds the view: the activity's (`Window.addFlags`), or another root such as an RN Modal's
    dialog (its `WindowManager.LayoutParams`, updated in place). Holds are counted per window and each view releases
    exactly the window it took. No window found: the page is not protected, and `onError` and the log say so. iOS
    accepts the prop and ignores it (no per-view capture block).
  - `pin`: every main-frame navigation (links, scripts, redirects, history, form posts) outside the origin and path
    prefix (whole segments: `/docs` admits `/docs/a`, not `/docsx`) is cancelled and sent to `onNavigationBlocked`; the
    page itself must be under the pin. Android cancels in `shouldOverrideUrlLoading` and stops a main-frame request it
    does not see there (a form POST) in `shouldInterceptRequest` with an empty 204, so it never reaches the network.
    Setting or changing a pin clears Android's back/forward history (a back/forward served from the page cache can skip
    both hooks): right away, and again once the first page under the pin is current.
  - Page scripts stay under the hardening above (no WebRTC, no preconnect).
  - Evidence: `samples/preview-hello` (`module=PreviewHelloEmbed`) against `scripts/mtls-test-server.mjs`'s `/embed`
    pages (https, a throwaway test CA trusted on the simulator and in a QA-only Android build). On iOS (Release) and
    Android (emulator, Release) the server saw the cookie on every page under the pin, the page's script saw none,
    and an image on another host got none. Five escapes were blocked and reported, and none reached the server: same
    origin outside the prefix, another host, a 302 out, a form POST out, and the redirect's target. On iOS the cookie's
    value was nowhere in the app's data container. The Android profile's deletion is not checked on the device
    (Release builds are not debuggable).
- **User agent** (AstryxWebView version 3). `applicationNameForUserAgent` (`MyApp/1.2`) is appended to the platform's
  user agent: iOS `WKWebViewConfiguration.applicationNameForUserAgent` (a change rebuilds the WKWebView), Android the
  default user agent, a space, then the name. `userAgent` replaces the whole user agent and wins: iOS
  `customUserAgent`, Android `userAgentString`. Both must be printable ASCII (no CR or LF); otherwise the default stays
  and `onError` says so. There is no length limit of the view's own. A change reloads the page.
- **External links** (version 3). `externalNavigation` decides what happens to links the view would open outside
  itself: another origin a person follows, a non-web scheme (`mailto:`), `target=_blank` and `window.open`. `allow`
  (default) opens them as usual. `report` opens nothing and calls `onNavigationBlocked({url, reason})` with reason
  `external` or `newWindow`; a pin's blocks come with reason `pin`. `block` opens nothing and says nothing. Android
  loads `target=_blank` in the same view (no multiple windows), so it reports `external` there, never `newWindow`, and a
  `target=_blank` link to the page's own origin simply loads in place. A non-web link (`mailto:`) leaves an Android view
  only from the main frame and a person's tap; iOS opens one a person follows in any frame (an iframe's `mailto:`
  included). Evidence (`PreviewHelloEmbed`, Release): iOS
  reported another-origin link `external`, `target=_blank` `newWindow`, `mailto:` `external` and `window.open`
  `newWindow`, and opened none of them. Android reported `mailto:`, `window.open` and the other-origin link as
  `external`. On both, a view whose first page was outside its pin delivered `onError`, and an appended user agent
  name reached the server (`… AstryxEmbedTest/1.0`).
- **Errors on the first render.** A load the view refuses while applying its first props (a page outside the pin,
  session cookies without an ephemeral store, a bad user agent) reaches `onError`. Fabric applies a view's first props
  before it attaches the event emitter, so iOS keeps such events until the emitter is attached, and Android posts them
  to the view's queue.
- **Feature check.** `useWebViewSupports('session' | 'userAgent' | 'hardening' | 'externalNavigation')` (library) answers whether the web view
  in effect honours a feature, so a project need not probe. The platform engine reads it from the
  `AstryxWebViewInfo` Turbo native module (`getConstants().version`, AstryxWebView's behaviour revision: 2 session and
  hardening, 3 user agent and external links). A binary without that module (before version 3) answers false for everything.
  `channelIsolation` (revision 4: `window.astryx.addListener`, which a cross-origin frame cannot forge as it can a
  `message` event) is also the binary's own word, the module's `channelIsolation` constant: an Android WebView without
  document-start scripts and WebMessageListener runs the channel over the `@JavascriptInterface` bridge — one object
  every frame reaches — so the feature reads false there (the view still works; a page must not trust frame identity
  on it); iOS always tells frames apart. A binary without the constant leaves the revision rule in charge.
- **The channel.** One bootstrap script (`src/web/bootstrap.ts`, embedded byte for byte in both native components and held
  equal by `src/web/bootstrap.test.ts`) gives the page `window.astryx.postMessage(string)` (to `onWebMessage`, main frame
  only) and turns the app's `postMessage` command into a `message` event on `window`. iOS: a document-start
  `WKUserScript` and a script message handler that answers the main frame only. Android: AndroidX WebKit's
  document-start script and web message listener (main frame only) where the installed WebView supports them; on an
  older WebView a `@JavascriptInterface` that answers only while the page's own URL is allowed (frames cannot be told
  apart there) and the bootstrap evaluated at page start and finish. On both platforms the channel belongs to the page
  the app loaded: messages count, and the app's `postMessage` is delivered, only while the main frame's origin is the
  page's own (the URL's, the HTML's web base, or the opaque origin of HTML without one) or an `allowedOrigins` entry, so
  a page reached by a redirect or a script navigation neither sends nor receives.
- **Sizing.** The bootstrap reports the body's height (`onWebContentHeight`, ResizeObserver) so `WebContent` can lay the
  page out at its full height inside a scroll view (`scrollEnabled` false), and adds a device-width viewport to a page
  without one.
- **Navigation.** The first load and main-frame navigations to the page's own origin or an `allowedOrigins` entry stay
  in the view; a link or form a person follows to any other origin, any non-web scheme (`mailto:`, `tel:`) and any
  `target="_blank"` open in the system browser (`onWebOpenExternal`). A non-web scheme leaves the app only from a link a
  person follows (iOS: a link activation; Android: a navigation with a user gesture): a page cannot launch other apps,
  or this one's deep links, by script. In a hosted project's runtime every such link goes through the project's
  Linking gate (below, "Links a project opens"): `http`/`https` (Android: in a browser), `mailto:`, `tel:`, `sms:`, each
  after the person confirms; any other scheme — another app's, `market:`, this app's own deep links — is dropped, and
  `onWebOpenExternal` fires only for a link that opened. The app's own web views open as usual.
- **Appearance.** `colorScheme` (the Astryx mode) sets the root's CSS `color-scheme`; on iOS also the view's interface
  style, which drives `prefers-color-scheme`. Android has no per-view switch for that media query (it follows the app's
  theme), and algorithmic darkening stays off. `textScale` sets `-webkit-text-size-adjust` (iOS) or `textZoom`
  (Android).
- **Android drawing: `layerTypeAndroid`, software by default (a trade-off).** Drawn into an offscreen layer
  during a screen push's transition, WebView's GL draw functor crashed the render thread on the API 36 emulator
  (SkSurface::getCanvas on a null surface). A software layer has no functor, and it stopped the crash on every screen
  that crashed. Switching to software only while an ancestor view has a layer was tried and did not help: the crashing
  layer is not an ancestor's layer type, so it cannot be read from the view tree. Cost of the default: no GPU-backed
  page effects (WebGL, hardware video) and slower scrolling of long pages. `layerTypeAndroid="hardware"` (library
  `WebView` / `WebContent`) opts into the GPU path (no layer of its own) where the caller needs those and accepts the
  transition risk. The layer type is re-applied after every props update, since React Native's base view manager sets
  it. Follow-up: find the layer (screens' transition, a RenderNode effect) and switch only around it.
- **Events.** Load start, load (URL and title), error (`offline`, `timeout`, `ssl`, `invalid-url`, `invalid-config`,
  `unsupported` — a bundled page this binary's view does not serve, revision 8 — `no-native-view`, `error`; cancelled
  loads are not errors), progress (0–1), height, message, external link. iOS reloads after its web content process ends.
- **Revision 4.** `AstryxWebSessions.create({cookies, isEphemeral, pin})` hands an embedded page's session to native
  once and answers an opaque `sessionId`; `WebView`'s `session={{sessionId}}` attaches a view to it.

  | `create` option | Type                             | Meaning                                                                                                                                                                                                                                   |
  | --------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `cookies`       | `{name, value, domain, path?}[]` | Put in the view's store before its page loads: HttpOnly, Secure, session, host-only cookies for exactly `domain` (the page's https host), each under the platform's one cookie rule (above). Need `isEphemeral` (else `invalid-config`).  |
  | `isEphemeral`   | `boolean`, default `true`        | The view gets a store of its own that keeps nothing (iOS non-persistent data store; Android a throwaway WebView profile). `false`: the runtime's own store (the app's, or the project's namespace store).                                 |
  | `pin`           | `{origin, pathPrefix?}`          | Every main-frame navigation, redirects included, stays under `origin` (an https origin: host and port) and, if given, `pathPrefix` (starting with `/`) as whole path segments; a link elsewhere is blocked (`onNavigationBlocked` `pin`). |

  `create` resolves `{ok: true, sessionId}` (an opaque string; the cookie values never come back) or `{ok: false,
reason: 'invalid-config' | <common>, message}` (a cookie outside its rules, a pin origin that is not https, a path
  prefix without a pin or not starting with `/`, cookies without an ephemeral store). `remove(sessionId)` resolves
  `{ok: true}`; an id that is unknown or another runtime's is left alone (already gone). The record holds
  the cookies (HttpOnly, Secure, session, host-only, put in the view's store before the page loads), whether the view's
  store keeps nothing (`isEphemeral`, default true: each view gets a store of its own), and the pin; values never ride
  as view props and are never logged. It belongs to the runtime that created it (a project reaches only its own: an
  unknown id loads nothing and reports `invalid-config`). **Lifecycle:** `remove(sessionId)` frees the record; a view
  that already loaded with it keeps it (the record is resolved once per `sessionId` value), a view mounted after
  `remove` gets `invalid-config`. `allowedExternalSchemes` replaces the schemes handed to the system (default `mailto`,
  `tel`, `sms`; an empty list means the default); a scheme outside it is cancelled and reported as `scheme`.
  `grantsOrigin` (default false) lets an inline document's `baseUrl` origin load as allowed. **A binary at revision ≤ 3
  always grants the `baseUrl` origin**: the behaviour change is native, so a consumer that needs the narrower rule
  checks `AstryxPlatformInfo` / `useWebViewSupports` for revision 4. The page's bridge gains
  `window.astryx.addListener(fn)` (messages from the app); a configuration mistake (an empty or unknown session, a bad
  scheme list) answers `invalid-config`, not `invalid-url` — an empty `sessionId` is refused by the JavaScript seam
  before anything crosses (the host's prop is `''` for "none" too, so the page would otherwise load without its
  session), an unknown or removed one by the view; both load nothing. **Engine (the contract):** the preview engine's
  `system-webview` plugin is not at revision 4 and has no `AstryxWebSessions` (not built yet):
  `useWebViewSupports` reads false and `webView.ephemeralStore` is false in its `AstryxPlatformInfo`.

- **Revision 5 (per platform):** both platforms report 5, but they differ.
  - **Android:** `preventsCapture` makes the view's window FLAG_SECURE while the view shows. An ephemeral view's data is
    deleted when it goes, and its profile at the next start (bounded lifetime, above).
  - **iOS:** accepts `preventsCapture` and ignores it: there is no per-view capture block. Its ephemeral store was
    already in memory, so nothing else changes.
  - `useWebViewSupports('preventsCapture')` is true on Android only.
  - **Engine (the contract):** not at revision 5. It ignores `preventsCapture`, and its ephemeral store stays as the
    revision-4 line above says.
- **Revision 6.** `noExternalSchemes` (the caller's empty `allowedExternalSchemes`: no external scheme at all); the
  `channelIsolation` constant.
- **Revision 7 (both platforms; `docs/architecture/web-storage-policy.md`).** `allowsPageStorage` (above; feature
  `pageStorage`), `AstryxWebSessions` version 2 (the `create` request takes it), and the shared-store view count behind
  [`AstryxWebData`](#astryxwebdata)'s `setPolicy({clearsWhenLastViewCloses})`: every non-ephemeral view reports itself
  while it is up, so the runtime's shared store can be emptied after the last one, and at the next start after a
  process ended with one open. **Engine (the contract):** the `system-webview` plugin is at revision 4; it ignores
  `allowsPageStorage` and has no `AstryxWebData` until it catches up (a page's data lives in memory there).
- **Revision 9 (both platforms; `docs/architecture/web-storage-policy.md`, the page store section).** The app runtime's shared-store page
  views keep their cookies, storage and HTTP cache in a **page store** of their own — Android the WebView profile
  `astryx-app-pages`, iOS 17+ a `WKWebsiteDataStore` by identifier — apart from the platform's default store, whose
  cookies are React Native's cookie jar (`fetch`). [`AstryxWebData`](#astryxwebdata) version 2's
  `clear()` and policy empty the page store (and the default store's storage and cache left by older binaries) and
  never the jar: an app on cookie sessions stays signed in when its last page closes. A page view does not see
  cookies set by `fetch`; the explicit route into a page stays the ephemeral session
  (`AstryxWebSessions.create({cookies, isEphemeral: true})`). A shared-store view with `allowsPageStorage: false` drops
  its store's HTTP cache when it goes (Android's `LOAD_NO_CACHE` writes what it loads, measured; iOS's subresource
  cache likewise) — the whole store's cache, so other open page views refetch (a cost, not a correctness matter; in the
  fallback it is the default store's cache, shared with any other web view of the app). Feature `pageProfile` — also the binary's own word through the module's `pageProfile` constant:
  false on a WebView without `MULTI_PROFILE` or on iOS before 17, where the pages run in the default store with **no
  page storage** (`allowsPageStorage` read as false — the same best effort as `allowsPageStorage: false`: a Worker, a
  fresh same-origin frame or OPFS can still reach the default store's web storage, which the clear and the policy
  empty) and the clear spares that store's cookies (logged once). There a page's cookies share React Native's jar both
  ways and nothing clears them for the page: an app's sign-out on such a device also clears React Native's
  cookie jar, as it does for the one-time leftover of pages a binary before revision
  9 wrote into the default jar.
  Hosted projects are unchanged (a project's web views share the project's own store with its `fetch` by design).
  No prop changes; the engine's revision table moves with it (no behaviour change there).
- **Revision 8 (iOS; `docs/architecture/web-bundled-origin.md`).** `source={{bundle: {name, path}}}` shows a page of a
  bundled web folder registered with [`AstryxWebBundles`](#astryxwebbundles) from the private origin
  `astryx-bundle://<name>/`: no network, cookie, credential or token access, a store that keeps nothing, files limited
  to the folder, and the `/_app/` byte route the page reads the app's data over. `html`, `url`, `baseUrl`,
  `grantsOrigin`, `allowedOrigins` and `isEphemeral` are ignored with it; `session.cookies` refuse the load. Feature
  `bundledOrigin` (iOS from revision 8; Android from revision 8 with `AstryxWebBundles` at version 2 or later — the
  binary that serves the folder from the private origin; the seam refuses the source elsewhere with `unsupported`), and
  `channelIsolation` is required too (a bundle page never runs over the bridge fallback: the seam
  and Android's view refuse with `unsupported`). **Engine (the contract):** not at revision 8 until the `system-webview` plugin registers the scheme.
- **Revision 13 (both platforms; feature `contentProcessEnd`).** When a page's content process ends — a crash, the
  system reclaiming memory, a page too large to show — the view calls `onContentProcessEnded({reason, willReload, url})`
  (never `onError`: nothing failed to load). `reason`: `terminated` (iOS: WebKit's `webViewWebContentProcessDidTerminate`
  gives no cause; Android: a renderer killed while important), `crashed` (Android `didCrash()`), `killed-for-memory`
  (Android: killed while not important, `rendererPriorityAtExit`), `unknown` (a reason this JavaScript does not know).
  `reloadsOnContentProcessEnd` (default true) keeps the behaviour from before: iOS reloads the page; Android drops the
  dead WebView (`onRenderProcessGone` answers true, so the app never ends; the WebView is detached and destroyed, as
  WebView requires) and loads the page in a fresh one with the same props. With `reloadsOnContentProcessEnd={false}` the
  view stays empty and `willReload` is false: show your own card ("This page stopped") and recover with `ref.reload()`
  (iOS loads the page afresh from its source; Android makes a fresh WebView) or by remounting the view (a new `key`). A
  binary before 13 ignores both (iOS reloads silently; an Android binary before 13, or any Android before API 26, can
  let a killed renderer end the app). Testing: `/testing`'s `emitWebContentProcessEnded({reason?, willReload?, url?},
testID?)` scripts an end on the mounted views (`willReload` defaults to each view's own setting).
- **Revision 12 (iOS; feature `warmBundle`; docs/architecture/web-bundled-origin.md, "Warm pages").** A bundle page's first
  open skips its page load: `const release = AstryxWebBundles.prewarm({name, path?, count?})` keeps `count` (default 1;
  the app chooses, no cap of the platform's own) loaded pages of a registered bundle at `path` (default `/index.html`),
  and `<NativeWebView source={{bundle: {name, path}}} warm />` adopts one on mount: `onLoad` fires at once, then any
  message the page sent while it waited, in order; the channel, `ref` and the byte route reach the adopted page. A
  warm page is built as the view builds a bundle page (the same hardening, scheme handler, network block and a store
  that keeps nothing) and parked out of sight in the app's window (alpha 0.01, no touches, hidden from accessibility;
  iOS has no public per-view capture exclusion, and the page sits under the app's own root view). The pool warms a
  replacement after each adoption, drops every page on a memory warning or when the app goes to the background (warming
  again on its return), and **never takes a page back**: an adopted page goes with its view, so no content is shared
  between two opens. With no page ready — or an appended or replaced user agent, page storage off, session cookies — the
  view loads its own page as usual, with no error. `release()` drops the pool. Android, an engine and older binaries:
  `prewarm` keeps nothing and `warm` is ignored (`AstryxWebViewInfo.supports('warmBundle')` says which). Measured on a
  native reference app's equivalent viewer pool: first-open body ≈ +1.25 s vs +2.0–2.5 s without.
- **Revision 11 (both platforms; feature `messageOrigin`).** `onMessage` events carry `origin` (the sending frame's
  serialized origin, `scheme://host[:port]`, `null` for an opaque one) and `isMainFrame`, filled from the engine — WebKit's
  `WKScriptMessage.frameInfo`, Android's WebMessageListener source origin and main-frame flag — never from the page's
  data. The platform's own rule stays (only the main frame of the page's own or an allowed origin is delivered); a host
  wanting defence in depth checks both itself: `event.isMainFrame === true && event.origin === <its bundle's or page's
origin>`. Android's legacy `@JavascriptInterface` bridge (no `channelIsolation`; the interface is in every frame)
  cannot tell frames apart and reports the sender as unknown — `origin: "null"`, `isMainFrame: false` — so a strict host
  drops those messages (old WebView builds, pre-2020); a host that does not check still gets the data. An older binary
  sends `data` alone (both fields undefined).
- **Revision 10 (iOS; the rules in `src/web/linkMenu.ts`).** `linkMenu={{title?: 'href' | 'none', actions}}` gives a
  long-pressed link a menu of the app's actions — each `{id, title, icon?, match?, isDestructive?}` — and
  `onLinkMenuAction({id, href})` reports the one chosen; the view opens nothing itself. `match` is declarative, so every
  platform agrees: `schemes`, `hosts` (exact, case-insensitive; `*.example.com` for subdomains only, never over a public
  suffix) and `pathPrefix` (whole segments), every given field must fit; omitted, every link. Only http, https, mailto,
  tel and sms links get a menu, whatever a matcher allows (`javascript:`, `data:`, `blob:`, `file:` never do). The menu
  holds the fitting actions in order under the link (`title: 'href'`, the default) or untitled; with none, the link (or
  an image) is lifted with no menu and nothing loads — never WebKit's own link or image menu. Without `linkMenu` every
  link and image is answered that way (a long press on text selects it). `icon` is an Astryx icon name (the library's icon table) or an SF Symbol name. No link
  preview: the menu never carries one, so nothing loads the link's page. (WebKit's previews setting stays on in every
  view: with it off WebKit's own long-press highlight keeps UIKit's back swipe from following the finger over the page;
  `docs/architecture/web-link-menu.md`.) `href` in `onLinkMenuAction` is the page's link: an action that opens or fetches it decides for itself
  whether to (the platform guarantees only the five schemes). Hosts in a matcher are ASCII or punycode (`xn--…`), as
  the view reads links. A hosted project's view ignores `linkMenu`. Feature `linkMenu` (iOS; Android reports 10, accepts the prop
  and ignores it until its twin over `WebView.HitTestResult`). **Engine (the contract):** not at revision 10 until the
  `system-webview` plugin draws the menu.

### Safe area (`AstryxSafeAreaProvider`, `AstryxSafeAreaView`, `AstryxSafeArea`; iOS and Android)

Core measures safe areas itself: react-native-safe-area-context's API — `SafeAreaProvider`,
`useSafeAreaInsets`, `useSafeAreaFrame`, `SafeAreaView` (`edges`, `mode`), `initialWindowMetrics`, `SafeAreaInsetsContext`,
`SafeAreaFrameContext` and the types `EdgeInsets`, `Rect`, `Metrics`, `Edge`, `EdgeMode` — over the platform's own native
views, so moving off that package is an import swap. Apps import them from the package root
(`@astryxdesign/react-native`; the root barrel carries no `*Context` by convention, so the package exports no
context objects), with `AstryxSafeArea` (the module object) and the probes
`isSafeAreaProviderAvailable()` / `isSafeAreaViewAvailable()`; the app-facing names live in `src/safeArea/index.ts`, typed
with React and React Native types only. `AstryxAppRoot` mounts a `SafeAreaProvider` around the tree (`safeArea: false`
leaves it out), so the hooks work anywhere under it; it feeds no library layout by itself (`insets` stays app-fed).
`usePlatformStatus()` reports the three as `safeArea`.

- **First numbers.** `AstryxSafeArea`'s constants carry the window's insets and frame **now** — the native side keeps
  them live (absent before any window was measured). A `SafeAreaProvider` starts from `initialMetrics`, else its parent
  provider's numbers, else those (read when it mounts), so the first frame is laid out with real insets, also for a
  provider mounted after a rotation, in a sheet or in a hosted project. With none of them it waits for its first native
  measurement, as react-native-safe-area-context does. The exported `initialWindowMetrics` is the same read once at load
  (react-native-safe-area-context's load-time constant).
- **Provider** (`AstryxSafeAreaProvider`, codegen, a normal flex child): reports its own safe area — iOS: UIKit's
  `safeAreaInsets` from `safeAreaInsetsDidChange` and layout; Android: the window's `systemBars | displayCutout` insets
  (WindowInsetsCompat, the keyboard excluded) that fall inside its frame, in dp, from `setOnApplyWindowInsetsListener`, attach
  and pre-draw — and its frame in its window, once it has a size and on every change bigger than a pixel, through
  `onInsetsChange` (the context) and natively to the safe-area views under it. It is not root-kind and has no shadow-node
  state: its numbers never change its own layout. Off-window (a covered screen) it keeps its last numbers.
- **SafeAreaView** (`AstryxSafeAreaView`, `interfaceOnly`): a hand-written shadow node shared by both platforms
  (`common/cpp/AstryxSafeArea/`) writes the provider's insets into the Yoga padding (or margin) during layout. The edge
  rule is a pure function (`AstryxSafeAreaEdges.h`, tested as a plain program by `npm run platform:test:native-cpp` in packages/react-native): per
  physical edge, `additive` (inset + the style's own value for that edge), `maximum` (the larger) or `off` (the edge is
  left exactly as the style has it). The own value is what Yoga resolves for the physical edge — Start/End by direction,
  then Left/Right, the axis, the shorthand — read as points (a percentage or `auto` is 0). Under React Native's RTL
  left/right swap (I18nManager `isRTL` and `doLeftAndRightSwapInRTL`, passed as props) the rule writes the physical left
  to the logical edge that is left in the view's own direction (End right to left, Start left to right) and the right
  likewise, so the swap moves nothing and an inset stays on its physical side. The direction is the view's own
  `direction` style, else the app's; an ancestor's `direction` style is not seen (set it on the SafeAreaView). Its first
  state is the context's insets (the `initialInsets` prop), so the very first layout is padded; the native component then
  reads its nearest provider and updates the state when they differ — on iOS synchronously (`unstable_Immediate`), on
  Android through the StateWrapper (next commit). With no provider above it, it reads its own safe area in padding mode
  and its parent's in margin mode (its own frame moves with its margins). Without the native component (web, Jest, an older
  binary) `SafeAreaView` applies the same rule in JavaScript from the context (`safeAreaEdgeStyle`).
- **Threads.** One live record of the window's metrics per process, written on the UI thread — iOS: seeded at launch
  (core's load-time registration runs the seed on the main queue's first turn: the observers are installed and the
  window that becomes key is recorded the moment UIKit says so, before the JavaScript bundle has loaded), then by every
  provider when it measures and on key-window, orientation and activation changes; a read before any window became key
  makes one main-queue hop, outside the lock (the fallback; the launch measure `astryx.launch.safe-area-constants`
  shows which path a run took); Android: by a global-layout listener on the resumed activity's window (attached from
  process start) and by every provider — and read by `getConstants` from any thread without blocking. Android's provider
  re-reads the window insets on attach, layout and insets dispatch; its pre-draw check compares raw numbers and allocates
  nothing unless one changed. Neither platform recycles the two views.
- **Readout (the doc app, dev only).** iOS launch argument `-astryxSafeAreaReadout 1`; Android launch link
  `astryx://catalog/dev/safe-area-readout` (debug builds only). `remount` mounts a fresh provider (after a rotation its
  first numbers must equal the live ones). `SafeAreaProvider`'s `onMetricsChange` (not in react-native-safe-area-context)
  reports each native measurement; the readout uses it to show that the children rendered before the first one.
- **Android linking.** The shadow node is C++, so core's Android build compiles it with the codegen output:
  `react-native.config.js` names `cmakeListsPath` (`android/src/main/jni/CMakeLists.txt`) and `componentDescriptors`
  (derived from the specs by the CLI's own rule, plus `AstryxSafeAreaViewComponentDescriptor`).
- **Core, not `navigation`.** The two views are core components (`declarations/core.json`); `navigation`'s reserved
  list keeps only the stack and tab hosts.
- **Not built:** react-native-safe-area-context's corner-adapted insets, `SafeAreaListener`, `withSafeAreaInsets` and the
  deprecated `useSafeArea`; per-screen insets come from the navigation hosts (`useScreenInsets()`). Hosted projects: the
  module and both views are `ui` (the project policy).
- **Testing.** `mockPlatform({safeArea: 'current'})` reports `MOCK_WINDOW_METRICS` (a Dynamic Island iPhone in portrait)
  until `scriptWindowMetrics(metrics | null)`; `views: {SafeAreaProvider: true, SafeAreaView: true}` renders the native
  hosts, whose `onInsetsChange` a test fires on the host element.

Evidence: Jest (`src/safeArea/safeArea.test.tsx`), the Android JVM test of the inset arithmetic
(`SafeAreaMathTest`), iOS and Android builds; what the numbers are on a device is Simulator / emulator evidence, not device
qualification.

### Keyboard dock (`AstryxKeyboardDock`; iOS, Android)

`KeyboardDockView` (probe `isKeyboardDockAvailable()`; `ios/keyboard/AstryxKeyboardDockView.mm`; the design note
`docs/architecture/proposals/keyboard-accessory.html`) is a container whose React children ride the software keyboard
natively. It is the host under the library's `KeyboardAccessoryView` (ChatLayout's composer dock); an app composes
it directly only when it docks a composer of its own.

Entry: `.` · iOS · engine: absent (the JavaScript passthrough: children render as they are; the keyboard's per-frame
position is not simulated).

- **React keeps the layout.** The view never changes its own size. The caller lays the dock out and pads its bottom by
  the keyboard's overlap at the start and the end of a keyboard change — the library reads React Native's `Keyboard`
  events through its shared keyboard frame — and rides the change with a `LayoutAnimation` on the keyboard's own
  duration and curve (`useKeyboardCurve`), as `KeyboardAvoidingView` does. Without that animation the dock's frame
  jumps at the change, as any React Native layout does.
- **The native part: following the finger.** The children mount into a carrier. A zero-height tracker is pinned to the
  view's `keyboardLayoutGuide` top anchor (iOS 15+), so UIKit lays the view out whenever the keyboard's top moves: once,
  inside its own animation block, for a show, hide or height change; every frame during an interactive dismissal
  (`keyboardDismissMode="interactive"` on the scroll view above). At each layout the carrier moves down by how far the
  keyboard's top now sits below the top it settled at (`AstryxKeyboardDockOffset`: the last keyboard notification's
  docked end frame), so the composer's bottom stays on the keyboard's top with no JavaScript in the loop. The top it
  reads is the guide's model top — what this layout pass puts on screen, in the same commit as the keyboard — not the
  presentation, which still holds the previous frame's top while UIKit lays the dock out for a drag step
  (`AstryxKeyboardDockFollowTop`; the presentation stands in only for a guide animated on its own and for a hide solved
  before its notification). The dock itself moving down in the window — a form sheet dragged down by its content — is
  measured as a drift: UIKit keeps the guide solved in window space while the sheet moves, so the children stay on the
  keyboard's top whether the keyboard stays (held up against the drift) or follows the finger down
  (`AstryxKeyboardDockFollowOffset`; XCTest `ios/HostedTests/AstryxKeyboardDockSheetDragTests.mm`); when that sheet's
  drag-close hides the keyboard, the children stay where they are drawn, on the keyboard's top, while the keyboard
  leaves below them, and the sheet's dismissal takes them away. While a
  notification's animation runs (will-change-frame to did-change-frame: a show, a hide, a height change) the children
  ride the keyboard's PRESENTED top: UIKit animates the guide's constraint change on the keyboard's own curve, which no
  layout animation reproduces (React Native's Fabric interpolates the `keyboard` animation type linearly, so a padded
  composer lagged the keyboard and popped into place at the end — measured on iOS 26.2 and 27 simulators), so a
  display link under the platform's frame-rate policy reads the tracker's presentation layer each frame and the carrier
  offsets the children to `min(presented top − gap, their rest) − laid-out bottom` (`AstryxKeyboardDockAnimatingOffset`;
  `gap` is what the layout leaves between the children and a settled keyboard — the content's own margin — learned from
  every settled docked layout): on the keyboard while it covers the band they rest in, at rest otherwise, re-applied on
  every layout frame of the padding's own layout animation (the library keeps it: linear on Fabric, it moves the dock's
  frame and the layout around it — a chat transcript — over the keyboard's duration instead of leaping; the children
  ride the real curve on top), and after did-change-frame the children hold their keyboard place until the layout
  reaches it (`_awaitingLayout`, `AstryxKeyboardDockSettlingOffset`; a hold the layout never satisfies ends a moment
  after the animation, easing to the layout's place). The presented top is read
  through presentation geometry on both sides of the conversion, and a sample implying more than 6 000 pt/s is held
  until the next confirms it. Reduce Motion keeps the follow: it adds no motion of its own, it tracks the system's
  keyboard. An interrupted animation (a show reversed into a hide) keeps the same link and the same rule, so the motion
  stays continuous. The transcript lookup stays inside the dock's own view-controller boundary
  (`AstryxViewControllerBoundary.h`): the walk up never crosses one, and a named view or scroll view under another
  boundary is refused — `nativeID` is a free string, so a hosted project's dock naming an app view's id (or the app's a
  project's) moves nothing outside its own runtime. A drag released mid-way ends in a notification too; the children
  then go to their keyboard place or their rest on the keyboard layout guide's own timing (never the notification's
  duration). A dismissal whose guide lands at once (iOS 26.2) keeps them on the keyboard's drawn top until the keyboard
  itself leaves — UIKit resigns the text input first and takes the keyboard away only with the hide's own
  notifications — and lands them, and the transcript, at their rest in that transaction (XCTest
  `ios/HostedTests/AstryxKeyboardDockReleaseTests.mm`). A show's padding commit that lays the children out higher above
  the keyboard than the gap the dock has learned (KeyboardAccessoryView's `keyboardGap` on the dock's first keyboard)
  retargets the ride: the children reach the layout's keyboard place over the rest of the keyboard's animation (an
  additive animation of the difference beside the ride's), arriving with the keyboard rather than easing up after it;
  only the dock's own padding retargets, never a dock UIKit moves (XCTest
  `ios/HostedTests/AstryxKeyboardDockRideTests.mm`, first show with a gap).
- **Focus-gated.** `followsKeyboard` false parks the carrier whatever the keyboard does; the library passes the router's
  focus, since a covered stack screen stays rendered and only the focused screen's dock may move.
- **A transcript riding with the children** (`transcriptNativeID`, optional; **revision 2** — a revision-1 binary ignores
  the prop and the list keeps its own inset). A chat's list laid out under an overlaid
  dock (ChatLayout with the dock present: the list keeps its frame and pads its content only by the gap above the dock)
  names the view holding its scroll view; the dock finds that view's first scroll view (breadth-first over the whole
  layout they share, whatever its size; a miss is looked up again only once the tree has changed: a mount transaction
  that changed something, the dock entering a window, another id) and on every frame the children move — the follow, a drag, the hold, a settled layout — sets its
  bottom content inset to what the children cover of the list, from its bottom edge up to the children's drawn top
  (`AstryxKeyboardDockTranscriptInset`: `listBottom − drawnTop`, never negative — the composer and the inset it rests on
  with the keyboard hidden, the composer and the keyboard with it up; the scroll indicator's inset follows). The whole
  inset being the dock's, React Native's own `scrollToEnd` (which counts the content inset) rests the list above the
  composer, and an inset arriving after such a scroll moves the list with it, keeping a list at its end at its end
  (`AstryxKeyboardDockTranscriptOffset`: within 2 pt of the old maximum offset it moves to the new one, so the newest
  row stays glued to the composer; a list the reader scrolled up keeps its offset, Messages' behaviour; a list under a
  finger or decelerating — an interactive dismissal is a drag on this very list — keeps the touch's offset and only its
  insets change, UIKit clamping the offset when the drag ends). The scroll view is looked up on the dock's layout passes
  only (never per follow tick) and must sit inside the dock's nearest three ancestors; such a list sets no
  `contentInset`, `scrollIndicatorInsets` or `automaticallyAdjustKeyboardInsets` of its own. The layout's
  own (linear) animation then moves nothing the reader sees: the list's frame does not change, and its content rides the
  keyboard's real curve with the composer. React Native's `automaticallyAdjustKeyboardInsets` stays off on such a list:
  it only extends the inset (never anchors) and runs a UIView animation the follow would fight. Off-window, or told
  another id, the dock leaves the list with no inset of its own. Two more rules keep the list and its JavaScript in
  step: the list's frame ends where the dock's content rests with the keyboard hidden (ChatLayout's margin under the
  overlay: the accessory's resting padding — the window's bottom inset plus the chrome beyond it, `keyboardAccessoryRest`
  — which covers the strip UIKit would otherwise add as an automatic inset), so UIKit adds no automatic bottom inset on
  top of the dock's — React Native's
  `scrollToEnd` counts only `contentInset`, and a list reaching into the home indicator's strip would rest one strip
  higher after a flick to the end than after the dock's follow; and an inset write that moves no offset (a thread
  shorter than its viewport, a list held where the reader left it) still reaches the scroll view's delegate as a scroll
  would, so React Native's scroll event carries the new `contentInset` to JavaScript, where the list sizes a short
  thread's container by it. The list found is re-checked on every use (a layout pass, a follow frame): off-window or in
  another view-controller boundary than the dock's (moved or recycled into a nested runtime's host), it is let go — its
  inset taken back, the cache dropped — and the next layout pass looks the transcript up again.
- **In a hosted project** (the `ui` capability serves it: a project's composer needs it) the dock positions and reports
  only from its own frame against the keyboard — geometry inside the project boundary's window — never the host app's
  chrome: the overlap is the dock's own frame, the following its own keyboard layout guide, and the chrome report
  reaches the project's own React tree.
- **Events.** `onKeyboardDockChange({height, overlap, settled})` at a change's start (the end frame's numbers, `settled`
  false) and at its end (`settled` true); never per frame. `height` is the docked keyboard's height in points (0 when
  hidden, or an iPad floating or split keyboard, which the dock does not follow), `overlap` how much of the dock's own
  frame the keyboard covers.
- **Side insets** (revision 4, iOS; library-internal `animatesSideInsets`, passed by KeyboardAccessoryView only when
  ChatLayout's `restingDockInset` differs from its keyboard inset): a commit that changes the dock's own left/right
  padding (the dock's Update mutation with other `contentInsets`, seen in `mountingTransactionWillMount:`) is animated
  instead of arriving in one frame. The dock captures its subtree's geometry before the commit mounts and, once it has
  (`mountingTransactionDidMount:`), `ios/keyboard/AstryxDockSideAnimator.mm` adds an additive Core Animation from the old
  geometry to the model for every changed layer — positions and sizes (never a scroll view's offset), corner radii, and
  the shadow and mask paths of React Native's background, border and box-shadow layers (a rebuilt box-shadow layer is
  matched to the one it replaced by kind and order); drawn contents (a text bitmap) keep the new size and slide. Timing
  is Messages' (cloud captures new-348b/new-348c): inside a notification-driven ride, the ride's own animation from the
  ride's start (Messages' width moves frame for frame with the keyboard); after a release, a critically damped spring
  (ω ≈ 23.3 /s, `AstryxDockSideSpring`) from the commit (1–4 frames after the release, so the curve is Messages' own); while a finger still holds the transcript (the keyboard left
  during an interactive dismissal before the touch-up) the old geometry stays drawn (`holdLayersUnder:`) until the
  last finger lifts — a passive finger counter on the transcript (`AstryxDockTouchWatcher`: never cancels, delays or
  prevents a touch or another recognizer; only while the prop is on), or the transcript's own pan — then that spring
  runs from the touch-up (bounded at 10 s); otherwise that spring from the commit. A timeline that began
  before the commit adds a 0.1 s catch-up of what it had covered, so nothing jumps at the commit. The model is final at
  once (the ride, the transcript inset and later commits read it); a second commit composes; a layer unmounted mid-
  animation is swept in the next did-mount (a recycled view carries nothing), and leaving the window or the prop
  turning off lands everything. Reduce Motion: nothing animates. Nothing runs per frame on the main or JavaScript
  thread. Hosted XCTest `ios/HostedTests/AstryxKeyboardDockSideInsetTests.mm`.
- **Android** (revision 3, `keyboard/AstryxKeyboardDock.kt`): the dock follows the IME's animation through
  `WindowInsetsAnimationCompat` and moves itself by `translationY` on the UI thread, measured against the bottom padding
  React laid it out with (`bottomInset`, dp) and the padding its children rest at with the keyboard hidden
  (`restingInset`, dp): on every frame of a show and a hide the children stand on the IME's drawn top (or at their rest
  while the IME is below it), whether React's padding for the change has arrived yet or not; once the IME has settled
  and the padding matches, the translation is 0 (within 1.5 dp of rounding). `onKeyboardDockChange` comes at an IME
  animation's start (its end state, `settled` false) and end, and once for a change with no animation (dp). No
  interactive dismissal and no transcript there (`transcriptNativeID` is ignored); `followsKeyboard` false parks it (the
  library passes false inside a drawn sheet, whose panel moves natively, and on a covered screen). The arithmetic is
  `KeyboardDockMath` (JVM tests). Web and Jest get a plain `View`.
- **Trace (evidence only).** With the environment variable `ASTRYX_KEYBOARD_DOCK_TRACE` set to a writable file path,
  the view appends one record per keyboard notification and per layout that moves the carrier — the keyboard's top, the
  settled top, the offset, the dock's and the children's bottom edges in window points and the count of mount
  transactions it observed so far — and writes the list as JSON to that path. The simulator test reads it: every drag
  sample shows the children's bottom a constant distance from the keyboard's top, and no mount transaction between the
  first sample and the last.
- **Testing.** `views: {KeyboardDockView: true}` renders the native host in Jest (`followsKeyboard` and the event are its
  props). The geometry rules are pure functions with an XCTest (`ios/Tests/AstryxKeyboardDockTests.mm`).

<!-- api:KeyboardDockView -->

```ts
interface KeyboardDockViewProps extends AccessibilityProps {
  /** Whether the children follow the keyboard (default true); false parks them at their laid-out place. */
  readonly followsKeyboard?: boolean;
  /** The start and the end of each keyboard change (native only; see the file comment). */
  readonly onKeyboardDockChange?: (change: KeyboardDockChange) => void;
  /** The `nativeID` of a view inside the dock's nearest three ancestors whose first scroll view rides the keyboard with the children (native only): its bottom content inset follows how far they have risen above their rest, frame by frame, and a list at its end stays at its end — a chat transcript's newest row glued to the composer (a list under a finger keeps the touch's offset). */
  readonly transcriptNativeID?: string;
  // Android: the same `nativeID` names the transcript whose downward drag hides the IME (the view's first scroll view;
  // see above); nothing there follows the finger and no inset is written.
  /** Android: the bottom padding (dp) the caller lays the dock out with now, and the padding its children rest at with the keyboard hidden. */
  readonly bottomInset?: number;
  readonly restingInset?: number;
  readonly style?: StyleProp<ViewStyle>;
  /** React Native's `pointerEvents` (a dock over a window's content passes `box-none`: touches reach what is under it). */
  readonly pointerEvents?: 'auto' | 'none' | 'box-none' | 'box-only';
  /** The dock's own layout (React Native's `onLayout`): the caller measures its window frame from it. */
  readonly onLayout?: (event: LayoutChangeEvent) => void;
  readonly testID?: string;
  readonly nativeID?: string;
  /** The rendered view (the native dock, or the plain `View` where it is absent). */
  readonly ref?: React.Ref<React.ComponentRef<typeof View>>;
  readonly children?: React.ReactNode;
}

interface KeyboardDockChange {
  /** The docked keyboard's height in points (0 when hidden, or an iPad floating or split keyboard). */
  readonly height: number;
  /** How much of the dock's own frame the keyboard's end frame covers, in points (0 when none). */
  readonly overlap: number;
  /** False at the start of the change (the end frame is where the keyboard is going), true once it has arrived. */
  readonly settled: boolean;
}
```

<!-- /api -->

Evidence: Jest (`src/keyboard/KeyboardDockView.test.tsx`, the library's `src/KeyboardAccessoryView/`), the XCTest of
the geometry, and the simulator run of the doc app's chat thread (a stepped interactive drag: composer bottom on the
keyboard top within a point, no mount transaction during the drag); not device qualification.

## Right-to-left scroll views (iOS)

In an Arabic or Hebrew locale every iOS 26+ large title (the doc app's Components and Apps, the Showcase apps'
Library and Albums …) drew mirrored, on the leading side, while inline titles were fine. The cause is React Native,
not react-native-screens or the navigation tier: Fabric's `RCTScrollViewComponentView` mirrors every scroll view in a
right-to-left layout (scaleX −1 on the `UIScrollView` and on its content container, which cancel out for the content),
and UIKit lays the large title out against the scroll view the navigation bar observes, so the title inherits the flip.
Resetting just those two transforms on a live page (lldb, iOS 27 simulator, `-AppleLanguages (ar)`) drew the title
right-aligned and readable with the content unchanged; react-native-screens' forced `semanticContentAttribute` on the
bar's views was reset too and made no difference.

The stack screen takes the flip off the scroll view it owns as its content (the one it hands UIKit with
`setContentScrollView:forEdge:`, `ios/navigation/AstryxStackScreenSurfaceView.mm`): it puts both transforms back to
identity while that scroll view scrolls vertically (content no wider than the view and `alwaysBounceHorizontal` off;
React Native's iOS ScrollView never sends `horizontal` to native, so the C++ `horizontal` prop is always false there,
and React Native derives `alwaysBounceHorizontal` from it) and gives it UIKit's right-to-left semantic attribute, so the
vertical indicator stays on the left (React Native forces the scroll view left to right and relied on its flip for
that). Every other scroll view, horizontal lists and pagers included, keeps React Native's mirroring, which they need to
start at their right edge. For a vertical scroll view React Native's RTL offset conversions are no-ops (content as wide
as the view), so nothing else changes. React Native sets the flip again only when the layout direction changes; the
screen looks at every layout, when it adopts its content scroll view, before it appears and on a layout-direction trait
change. No React Native class is modified at runtime (the iOS core swaps no methods); the rule is
`AstryxContentScrollUnmirrors` in `ios/navigation/AstryxContentScrollRule.h`. A scroll view a large title follows
outside a stack screen (an app's own UINavigationController) is not covered. It cannot live in the navigation tier's
JavaScript: the only JavaScript lever is `direction: 'ltr'` on the scroll view with `direction: 'rtl'` on its content
container, and pages override `style` and `contentContainerStyle` after spreading `useScreenScrollProps()` (a page that
dropped the container half would lay its content out left to right).

Upstream issue draft for React Native (not filed):

> **iOS: RTL mirroring of vertical ScrollViews flips the UINavigationBar large title (iOS 26+)**
>
> _Versions:_ React Native 0.88 (New Architecture), react-native-screens 5, iOS 26 and 27 (simulator).
>
> _What happens:_ with a right-to-left locale (Arabic, Hebrew), a native-stack screen whose main ScrollView or FlatList
> drives a large title shows that title with mirrored glyphs on the leading side. Inline titles are fine.
>
> _Why:_ `RCTScrollViewComponentView -updateLayoutMetrics:oldLayoutMetrics:` sets `CGAffineTransformMakeScale(-1, 1)` on
> both `_scrollView` and `_containerView` whenever the layout direction is right to left. The two flips cancel for the
> content, but UIKit's large title (laid out against the content scroll view the navigation bar tracks) inherits the
> scroll view's flip.
>
> _Proposal:_ apply the flip only to horizontal scroll views, where it is needed for RTL scrolling (iOS does not send
> `horizontal` to native today, so it would need to, or the flip could follow the content container's flex direction);
> vertical scroll views need no transform (the RTL offset conversions are already no-ops for them).
>
> _Repro:_ any native-stack screen with `headerLargeTitleEnabled` and a ScrollView, launched with
> `-AppleLanguages (ar)` in an app that declares an `ar` localization (`CFBundleLocalizations`).

The doc app declares `en`, `ar` and `he` (`CFBundleLocalizations` in its Info.plist): without them iOS runs the
app in English, left to right, whatever the device language, so a real right-to-left locale never reached it.

## Testing (`./testing`)

The package is source-only TypeScript, so an app's Jest config transforms it and installs the setup file (with React
Native 0.88's preset, `@react-native/jest-preset` — a devDependency at the created app's pin; `react-native` itself no
longer ships a `jest-preset`):

```js
// jest.config.js
module.exports = {
  preset: '@react-native/jest-preset',
  transformIgnorePatterns: [
    'node_modules/(?!(@astryxdesign|(jest-)?react-native|@react-native(-community)?)/)',
  ],
  setupFiles: ['@astryxdesign/react-native/testing/jest-setup'],
};
```

The preset transforms only `react-native` and `@react-native*` under `node_modules`; the pattern above
lets `@astryxdesign` through too. Under plain Node (no bundler, no Jest transform) only `package.json`, `declarations`, `declarations/*`
and `app.plugin.js` load. An app's Jest run sees every module absent and every view unregistered (the library draws its
fallbacks).

`jest-setup` starts every test file with every module absent and every view unregistered, so a suite that forgets
`restore()` does not leak into the next file. It also installs the navigation hosts' stand-ins (`mockNavigationHosts()`),
so an app's own "renders correctly" test of a tree built with `createStack` / `createTabs` renders; a suite that checks
the missing-hosts path calls `resetPlatformForTesting()` first, or sets `ASTRYX_NAVIGATION_DOUBLES=off` (or `false`, `0`, `no`) for the run. A suite's own `mockNavigationHosts()`
`restore()` puts back what it replaced (the defaults), not nothing; restore in reverse order of install (an outer
`restore()` before an inner one leaves the outer stand-ins installed).
Without the stand-ins a navigator under Jest throws naming `mockNavigationHosts()` (there is no native app to rebuild). Put `jest-setup` in `setupFilesAfterEnv` instead of `setupFiles` when
tests in one file must not leak into each other; in `setupFiles` it resets once per file. Inside this repository the package is a `file:` link resolved outside
`node_modules`, which is why the apps' Jest configs work without the pattern; a tarball consumer's does not.

To script the native side:

```ts
import {mockPlatform} from '@astryxdesign/react-native/testing';

const mock = mockPlatform({
  storage: 'current', // an in-memory store with today's methods and version
  files: 'old', // the first release: its methods work, later ones answer `unsupported`
  barcode: 'absent', // not linked: `no-module`
  haptics: 'current', // plays are recorded: playedHaptics()
  views: {PdfView: true}, // isPdfViewAvailable() answers true
  linked: ['camera'], // the app opted only camera in: linkState('pdf') is `not-linked`, and so are its calls
});
afterEach(() => mock.restore());
```

- **Module keys:** `storage`, `files`, `filePicker`, `barcode`,
  `actionSheet`, `permissions`, `haptics`, `clipboard`, `audio`, `datePicker`, `webViewInfo`, each
  `'absent' | 'old' | 'current' | Partial<Spec>`. `'old'` is the first release's version and its methods (generated
  from `src/specs/first-release.json`, which the spec checker shares); `'current'` versions are 1, the specs'
  revision, held to their `Version history` lines by `testing.test.ts`. `'current'` fakes keep state (storage maps, the files
  cache with its listing and trim, audio players); a partial object lays your methods over the current
  fake.
- **Named contract features:** `contractFeatures: ['AstryxStackHost.pop-start']` lays the list over the platform info
  fake (`[]`: a binary of this package without any, so the library refuses or falls back and warns once); without the
  key the `'current'` fake lists every feature `platform/contracts/features.json` declares.
- **Views** by exported component name (`views: {PdfView: true}`).
- **`linked`** names the capabilities the binary links (`[]` is core only; omitted, every one in
  `LINKABLE_CAPABILITIES`): the others answer `not-linked`, as in an app that did not opt them in.
  **`capabilities: {camera: null}`** instead makes `AstryxPlatform.capability('camera')` answer `null` (its JavaScript
  could not load).

- **Emitters** take the public shapes: `emitMediaState(player, {status, position, …})` (the `player` `AstryxAudio.open` returned, or its id),
  `emitPermissionChange('camera', 'blocked')`.
- **Scripting helpers:** `scriptPermission(name, {state, answer, hasHardware})`, `playedHaptics()` (what the current
  haptics fake played), `fakeModule(key, shape)` (the module a shape installs, to inspect or compose).
- **Navigation and presentation hosts:** `mockNavigationHosts()` stands in for the native stack and tab hosts
  (screens render in order; the controller fires native pops, tab taps, bar item presses and reads the props the hosts
  received), and `mockPresentationHost()` for the native presentation host (iOS's sheets and full-screen
  presentations). They are separate and compose: a stack's modal route needs both — the stack host for the route, the
  presentation host to present it in place inside the presenter's tree, as on a device (without it, the route falls
  back to the drawn sheet).

  ```ts
  import {
    mockNavigationHosts,
    mockPresentationHost,
  } from '@astryxdesign/react-native/testing';

  const hosts = mockNavigationHosts();
  const presentation = mockPresentationHost(); // kinds default to every kind the native host builds
  // … navigate to a modal route: presentation.presented() lists it; presentation.userDismiss() swipes it away
  afterEach(() => {
    presentation.restore();
    hosts.restore();
  });
  ```

  `mockPresentationHost({kinds})` presents only those kinds (default: `sheet`, `pageSheet`, `formSheet`,
  `fullScreen`, `overFullScreen`, what the current native host builds). For any other kind `supports(kind)` is false,
  so the caller falls back exactly as where the native host does not build that kind: a stack's modal route presents
  as the detent `sheet` (if `sheet` is in the set), a BottomSheet draws itself. A stack's routes ask `modal` →
  `pageSheet`, `fullScreenModal` → `fullScreen`, `transparentModal` → `overFullScreen`, `formSheet` → `sheet`; so a
  route that did not present as its kind was created with `kinds` that leave that kind out. `dismissAttempt(index?,
reason?)` reports a resisted swipe (default) or a refused VoiceOver `escape`. A test about the drawn sheet pins
  `presentation="drawn"`.

  `resetPlatformForTesting()` (also `mockPlatform(…).restore()`) puts the navigation hosts back (`jest-setup`'s reset
  then installs fresh stand-ins unless `ASTRYX_NAVIGATION_DOUBLES=off`); the presentation stand-in stays until its own `restore()`. So a suite that also restores `mockPlatform`
  installs `mockNavigationHosts()` in a `beforeEach`; a suite that installs a stand-in in a test restores it in that
  test's `afterEach`.

- **Warnings:** `recordedWarnings()` (every development warning the platform said, key and message, in order),
  `tokenReachWarnings()` (each "token cannot reach the system control" warning: control, token, platform, the library
  component and the reachable set), `resetWarnings()` and `resetTokenReachWarnings()` (let them say themselves again;
  `restore()` does too). A suite still silences the console (`jest.spyOn(console, 'warn')`) and asserts through these.

### Typed doubles (`mock<Noun>`, `mock<Entry>Capability`)

`mockPlatform`'s module keys script the **native wire** (`Partial<Spec>`: `getItem` answering `{status, value, …}`). An
app's test programs against the **public interfaces** instead: one typed double per public object, and one per entry.

```ts
import {
  mockStorage,
  mockCameraCapability,
  resetPlatformForTesting,
} from '@astryxdesign/react-native/testing';
import {fail} from '@astryxdesign/react-native';

const storage = mockStorage(); // AstryxStorage, in memory: AstryxStorageApi
await storage.set('draft', 'x'); // the app's own imports see the same object
mockStorage({set: async () => fail('no-space')}); // an override, typed by the interface, for the app code under test
const camera = mockCameraCapability(); // the ./camera entry (CameraCapabilityModule): view registered, decoder faked, capability linked
afterEach(() => resetPlatformForTesting()); // the overrides and the fakes go back (mockPlatform's restore() does the same)
```

- **`mock<Noun>(overrides?)`** — `mockStorage`, `mockFiles`,
  `mockHaptics`, `mockClipboard`, `mockFilePicker`, `mockPermissions`,
  `mockPlatformInfo`, `mockIcons`, `mockVectorInfo`, `mockSafeArea`, `mockBarcode`, `mockAudio`,
  `mockWebViewInfo`, `mockWebSessions`, `mockWebData`, `mockPdfModule`, `mockDatePicker` — installs the object's `'current'` fake (one in-memory store per
  test, deterministic), lays `overrides`
  (`Partial<Astryx<Noun>Api>`) over the live object so the app code that imports it sees them, and returns the object typed
  as its `Astryx<Noun>Api`. The emitters and scripts keep working on top (`emitMediaState`,
  `emitPermissionChange`, `scriptPermission`, `scriptWindowMetrics`,
  `scriptPdfDocument`, `pdfRenders`, `playedHaptics`).
- **`mock<Entry>Capability(overrides?)`** — `mockCoreCapability`, `mockStorageCapability`,
  `mockCameraCapability`, `mockMediaCapability`, `mockWebCapability`, `mockPdfCapability`, `mockControlsCapability`,
  `mockNavigationCapability` — installs every fake the entry's objects and views read, links the opt-in capabilities,
  and returns the entry (its objects, views and probes by export name) typed as its `<Entry>CapabilityModule`
  (`NavigationHostsApi` for the hosts, over `mockNavigationHosts()`'s stand-ins). An entry-level override replaces a
  member of the returned entry only; an object-level one reaches the app.
- Every object an entry exports has its double and every entry its interface, double and contract (spec rule R16 and
  `testing/doubles.test.ts` hold them together; each declaration's `testing` field names the three).

### Contract suites (`describe<Entry>Contract`)

One behaviour suite per entry — `src/contracts/<entry>.contract.ts`, exporting `describeContract(api, harness?)` —
written against the public interfaces alone, so the same suite runs twice: against the doubles under Jest
(`testing/contracts.test.ts`, part of `npm run platform:verify`; each entry over its double and over the absent
platform) and against the real modules on a device (the doc app's contract runner, which reports a `ContractReport`).
A suite asserts what holds wherever the module is linked — round trips, closed reason sets, idempotence, the
`AstryxResult` shape — never a device's values, and where `isAvailable()` is false it asserts the absent contract (every
call answers a common reason, nothing throws). Everything it writes sits under `CONTRACT_PREFIX` and is removed.

```ts
import {
  CONTRACTS,
  describeStorageContract,
  mockStorageCapability,
} from '@astryxdesign/react-native/testing';
import * as storage from '@astryxdesign/react-native/storage';

describe('storage', () => {
  beforeEach(() => mockStorageCapability());
  describeStorageContract(storage); // Jest's test/expect are the default harness
});
// A device runner iterates CONTRACTS (name → suite) with its own harness ({test, expect} over the matchers of
// ContractExpectation: toBe, toEqual, toMatchObject, toBeTruthy, toBeNull, toContain, toBeGreaterThanOrEqual, not).
```

### The device runner (`runContracts`, `reportHarness`)

The same suites run against the doubles in Jest and against the real modules on a device. `/testing` holds the
second runner's parts, with no Jest and no mocks underneath them: `reportHarness()` is a `ContractHarness` that records the tests a suite
registers and answers `expect` with Jest's semantics for the matcher subset (`Object.is`, recursive equality that reads
an `undefined` key as absent, subset matching; a failure's message names the matcher and shows what was expected and
received), and `runContracts(apis, options)` runs the suite of every entry in `apis` in `CONTRACTS` order, one test at
a time under a time limit (`timeoutMs`, default 5000 ms), and resolves the `ContractReport`. `onTest(suite, test)`
reports each test as it settles; `countContractTests(report | suite | tests)` counts passed, failed and time.

```ts
import {Platform} from 'react-native';
import * as core from '@astryxdesign/react-native';
import * as storage from '@astryxdesign/react-native/storage';
import * as navigation from '@astryxdesign/react-native/host';
import {runContracts} from '@astryxdesign/react-native/testing';

// Every entry an app imports goes in the same way (`core` is the root entry; `navigation` is the hosts on `/host`).
const report = await runContracts(
  {core, storage, navigation},
  {
    runner: 'device',
    platform: Platform.OS,
    packageVersion: core.AstryxPlatformInfo.packageVersion,
  },
);
```

The doc app's Labs → Contracts screen is that runner over every entry: one row per suite fills in as its tests
settle, a failed test shows its message, and the finished report is written to the files cache
(`contract-report.json`) — the report — and summed up in one `ASTRYX_CONTRACT_REPORT <json>` log line (counts, the
failed tests' names, where the file went; under 900 bytes, since a device log keeps about 1 KB of a message) — the
signal; the deep link `astryx://labs/contracts?run=auto` starts the run on arrival. The doc app's `scripts/run-contracts.sh [ios|android] [--out <file>] [--check]` opens that
link on an already-booted simulator (accepting iOS's "Open in" prompt through idb when it is installed; or an emulator
through adb), waits for the file and copies it out; `scripts/check-contract-report.mjs <report.json> [--platform ios] [--runner device]` prints one
row per suite with every failure and exits 1 on a failed test, a suite without tests, or a malformed report.

## Build, link, prebuild

Which edits Fast Refresh picks up and which need these steps: [docs/boundaries.md](docs/boundaries.md).

### Android

The gesture owner view on Android (`gestures/AstryxGestureOwnerView.kt`) only keeps owned drags from what encloses it; it has no back swipe to hold back. The native drag-and-snap view, swipe row and zoomable pager ask `GestureOwners.claims` before they intercept: an owner inside them that the touch went down on and that owns the drag's direction keeps it (decided by the primitive at its own claim). Enclosing scroll views intercept on their own and see each move before the owner, so the owner stops them with `requestDisallowInterceptTouchEvent`: at touch-down when it owns both directions of an axis an enclosing view scrolls along (a vertical Slider in a sheet's list), else at its first move past 4 dp in an owned direction (ahead of the scroll view's touch slop, as a rule, not by guarantee). Disallowing stops every enclosing interceptor for that touch, so a drag along the other axis that starts on such a whole-axis owner stays on it. `releasesScroll` is a plain view on Android. The gesture root has no Android code: `GestureRootView` adds nothing (the doc app's Android menu is the library's DropdownMenu, whose dismiss tap the LayerProvider's shield swallows) and `nativePresentationHost.supports()` is false, so BottomSheet draws its own sheet (Material 3's `BottomSheetDialog` is not bridged). Predictive back is a
separate system gesture with its own callback (`OnBackInvokedCallback`); it is out of scope here and does not conflict
with in-content horizontal drags the way iOS's content pop does. Core's Gradle module in `android/` holds the haptics,
clipboard, file picker, storage, files and network Turbo native modules, the gesture owner and touch
shield (`AstryxPlatformPackage`); each capability's source set (`android/src/<capability>/`, built when listed in
`astryxCapabilities`) has its own ReactPackage (`AstryxPlatform<Capability>Package`), which core's package
composes (the generated `AstryxCapabilityRegistrations`); `react-native.config.js` points autolinking at core's.

### Android verification

Per native component and module: the latest emulator or device run on record (the evidence paragraphs above), the JVM unit
suites that cover it (`android-tests`), or the Release compile alone (`android-compile`); emulator evidence is not device qualification.

| Name                                                                                                            | Kind                         | Android code                 | Emulator or device run (latest)                                                                                                                         | JVM suites                                                                                                                                                                                | Standing        |
| --------------------------------------------------------------------------------------------------------------- | ---------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| `AstryxHaptics`                                                                                                 | module                       | yes                          | none recorded                                                                                                                                           | —                                                                                                                                                                                         | compile only    |
| `AstryxClipboard`                                                                                               | module                       | yes                          | none recorded                                                                                                                                           | —                                                                                                                                                                                         | compile only    |
| `AstryxStorage`                                                                                                 | module                       | yes                          | emulator arm64, 2026-11-07 (storage survived a relaunch)                                                                                                | —                                                                                                                                                                                         | run on emulator |
| `AstryxFiles`                                                                                                   | module                       | yes                          | emulator arm64, 2026-11-07 (cache write, create-document picker, share sheet)                                                                           | —                                                                                                                                                                                         | run on emulator |
| `AstryxPermissions`                                                                                             | module                       | yes                          | emulator API 36, 2026-11-10 (camera consent in the project boundary smoke)                                                                              | PermissionsModule                                                                                                                                                                         | run on emulator |
| `AstryxPlatformInfo`                                                                                            | module                       | yes                          | emulator API 36, 2026-11-10 (its constants read at launch: the Release APK run)                                                                         | PreviewServedComponents (the component and feature tables against the specs)                                                                                                              | run on emulator |
| `AstryxFilePicker`                                                                                              | module                       | yes                          | none recorded                                                                                                                                           | —                                                                                                                                                                                         | compile only    |
| `AstryxAccessibilitySettings`                                                                                   | module                       | no (React Native's fallback) | —                                                                                                                                                       | —                                                                                                                                                                                         | no Android code |
| `AstryxActionSheet`                                                                                             | module                       | no                           | —                                                                                                                                                       | —                                                                                                                                                                                         | no Android code |
| `AstryxSafeArea`, `AstryxSafeAreaProvider`, `AstryxSafeAreaView`                                                | module + views               | yes                          | none recorded                                                                                                                                           | SafeAreaMath                                                                                                                                                                              | compile + JVM   |
| `AstryxGestureOwnerView`                                                                                        | view                         | yes                          | none recorded                                                                                                                                           | —                                                                                                                                                                                         | compile only    |
| `AstryxTouchShieldView`                                                                                         | view                         | yes                          | none recorded                                                                                                                                           | —                                                                                                                                                                                         | compile only    |
| `AstryxGestureRootView`                                                                                         | view                         | no                           | —                                                                                                                                                       | —                                                                                                                                                                                         | no Android code |
| `AstryxIconView`, `AstryxIcons`                                                                                 | view + module                | yes                          | none recorded                                                                                                                                           | IconSource                                                                                                                                                                                | compile + JVM   |
| `AstryxVectorView`, `AstryxVectorInfo`                                                                          | view + module                | yes                          | none recorded                                                                                                                                           | VectorScene                                                                                                                                                                               | compile + JVM   |
| `AstryxSelectableText`                                                                                          | view                         | yes                          | none recorded                                                                                                                                           | —                                                                                                                                                                                         | compile only    |
| `AstryxDragItem`, `AstryxDropZone`                                                                              | views                        | yes                          | none recorded                                                                                                                                           | —                                                                                                                                                                                         | compile only    |
| `AstryxGlassView`                                                                                               | view                         | yes (plain view)             | none recorded                                                                                                                                           | —                                                                                                                                                                                         | compile only    |
| `AstryxGlassContainerView`, `AstryxMaterialView`, `AstryxSymbolView`, `AstryxScrollEdgeView`                    | views                        | no                           | —                                                                                                                                                       | —                                                                                                                                                                                         | no Android code |
| `AstryxSystemMenu`, `AstryxPresentationHost`                                                                    | hosts                        | no                           | —                                                                                                                                                       | —                                                                                                                                                                                         | no Android code |
| `AstryxKeyboardDock`                                                                                            | view                         | no (a later slice)           | —                                                                                                                                                       | —                                                                                                                                                                                         | no Android code |
| `AstryxCameraView`                                                                                              | view (`camera`)              | yes                          | emulator arm64, virtual-scene camera (a QR code found, the frame locked, a non-preview code refused; the record is undated)                             | —                                                                                                                                                                                         | run on emulator |
| `AstryxBarcode`                                                                                                 | module (`camera`)            | yes                          | the same run (code detection)                                                                                                                           | —                                                                                                                                                                                         | run on emulator |
| `AstryxNativeButton`, `AstryxNativeTextField`                                                                   | views (`controls`)           | yes                          | none recorded                                                                                                                                           | ControlShape                                                                                                                                                                              | compile + JVM   |
| `AstryxDatePicker`                                                                                              | module (`controls`; dialogs) | yes                          | none recorded                                                                                                                                           | —                                                                                                                                                                                         | compile only    |
| `AstryxSwipeRow`                                                                                                | view (`controls`)            | yes                          | none recorded                                                                                                                                           | SwipeRowRules, SwipeRowSystemBack                                                                                                                                                         | compile + JVM   |
| `AstryxDragSnap`, `AstryxZoomPager`                                                                             | views (`controls`)           | yes                          | none recorded                                                                                                                                           | —                                                                                                                                                                                         | compile only    |
| `AstryxAudio`                                                                                                   | module (`media`)             | yes                          | none recorded                                                                                                                                           | BackgroundPlayback, MediaControls, NowPlayingCandidates, PlayerTable                                                                                                                      | compile + JVM   |
| `AstryxAudioRecorder`                                                                                           | module (`microphone`)        | yes                          | unverified (no emulator run recorded yet)                                                                                                               | RecorderRules                                                                                                                                                                             | compile + JVM   |
| `AstryxVideoView`                                                                                               | view (`media`)               | yes                          | none recorded                                                                                                                                           | VideoViewTwoHosts                                                                                                                                                                         | compile + JVM   |
| `AstryxPdfView`                                                                                                 | view (`pdf`)                 | yes                          | emulator arm64, 2026-11-07 (page 1 of 5, a drag to page 2, TalkBack label)                                                                              | PdfDocumentSlot, PdfPageCache, PdfRenderPool                                                                                                                                              | run on emulator |
| `AstryxWebView`                                                                                                 | view (`web`)                 | yes                          | emulator API 36 / WebView 133, 2026-11-10 (client-certificate scope record; earlier, undated in the record: WebRTC probe, cookie pin, profile lifetime) | ClientCertScopes, EmbedSession, EphemeralSweep, WebHardening, WebNavigation                                                                                                               | run on emulator |
| `AstryxWebSessions`                                                                                             | module (`web`)               | yes                          | emulator API 36 (profile lifetime, with the web view; undated in the record)                                                                            | EphemeralSweep, WebSessionResolve                                                                                                                                                         | run on emulator |
| `AstryxWebData`                                                                                                 | module (`web`)               | yes                          | none recorded (what a clear reaches on a device: not run)                                                                                               | WebDataLifetime                                                                                                                                                                           | compile + JVM   |
| `AstryxWebViewInfo`                                                                                             | module (`web`)               | yes                          | none recorded                                                                                                                                           | —                                                                                                                                                                                         | compile only    |
| `AstryxStackHost`, `AstryxStackScreen`, `AstryxHeaderSlot`                                                      | views (`navigation`)         | yes                          | none recorded                                                                                                                                           | StackPlan, ScreenOptions, ScreenAppearance, AppBarData, StatusBarRequests, FragmentBackBridge, AppBarOffsetBridge                                                                         | compile + JVM   |
| `AstryxTabsHost`, `AstryxTabScreen`, `AstryxTabAccessory`                                                       | views (`navigation`)         | yes                          | none recorded                                                                                                                                           | TabsLogic                                                                                                                                                                                 | compile + JVM   |
| Install hooks: `AstryxReactApplication`, `AstryxPlatformInitializer`, `AstryxWebStartup`, `AstryxImagePipeline` | Android-only runtime         | yes                          | emulator API 36, 2026-11-10 (Release APK: both providers created, the initializer order, home renders)                                                  | ReactApplication, LaunchModules, PlatformInitializer, PreviewInitializer, ImagePipeline, ProjectCacheKey, CapabilityGate, TrustedOrigins, LogRedaction, RuntimeTwoHosts, PublicApiSurface | run on emulator |

### Linking (probe app)

The doc app depends on the package through `file:../../packages/react-native` and opts in all six
capabilities (its Podfile's `astryx_capabilities`, `astryxCapabilities` in android/gradle.properties;
`ASTRYX_CAPABILITIES=` before `pod install` and `-PastryxCapabilities=` build it core only). A worktree
whose `node_modules` predates the one-package layout has links to the old per-capability packages: run `npm install` in the app; if
its Android build then fails on a stale autolinking list, `rm -rf android/build/generated/autolinking`. Metro watches
the folder, and autolinking adds the `AstryxPlatform` pod (its `Core` subspec; the Podfile helper adds the capability
subspecs). Codegen (`codegenConfig`: `AstryxPlatformSpec`, every spec under `src/specs/`) generates the components'
props and descriptors and the modules' specs during `pod install` and the Gradle build; its providers list core's views
and modules only, and each capability registers its own when linked. The C-probe entry (`index.probe.js`) wraps the app in `NativeGestureOwnerProvider`. Launch arguments `-probeBridge off` and `-probeOwnerStrategy requireToFail` switch it for comparison. The doc site root (`src/DocsApp.tsx`) wraps the app in `NativeGestureOwnerProvider` and passes the capability engines to the library (Settings → Labs → Capabilities switches them).

### Expo prebuild and EAS Build

Expo support is the separate package `@astryxdesign/react-native-expo` (`packages/react-native-expo`): its config
plugin only, no native code. At prebuild it writes this package's neutral app-lifecycle calls into Expo's `AppDelegate`
("App lifecycle"; Android needs none), with no manual native edits. This package has no Expo dependency, pod, subspec,
autolinking entry or Expo-named API; `samples/expo-router-astryx` is the test bed.

1. Add `"@astryxdesign/react-native"` and `"@astryxdesign/react-native-expo"` (a version its peer range allows) to the app's dependencies,
   list the Expo package's config plugin with the capabilities the app uses
   (`["@astryxdesign/react-native-expo", {"capabilities": ["camera", "pdf"]}]`), and render the root layout in the
   library's `AstryxAppRoot`.
2. Run `npx expo prebuild`: the plugin writes the Podfile helper call, the Gradle property and every host declaration
   the listed capabilities need ("Host declarations"); React Native's autolinking (through Expo's) finds this package's
   podspec, Gradle module and `codegenConfig`, and `pod install` generates the components.
3. Build a development or Release build (`npx expo run:ios`). Expo Go has none of the package's native components or
   modules, so there the frames stay plain `View`s and every object and host reports unavailable.

`npx expo-modules-autolinking react-native-config --platform ios` lists this package with its podspec.

EAS Build is not exercised for 0.1: `eas build --local` needs an Expo account and an `eas.json`. The Android evidence is
`expo prebuild --platform android` and Gradle `assembleRelease` on the Expo sample (its README).

### Swift package

`Package.swift` (package root) names the podspec's source sets, one target per subspec, and
the platform capability check holds the two together — its data block (the
capabilities, Core's header search paths, the frameworks, the privacy manifests, the Swift sources and the test folders)
and the forwarding headers under `platform/include/AstryxPlatform/` are generated from `declarations/` and the folders
(`--write`), and the check fails when either is stale, when a capability imports a `<AstryxPlatform/…>` header the
podspec does not list as public, or when the npm `files` leave the manifest out.

| Podspec                                 | Swift package                                                                | Sources                                                                                               | Notes                                                                                                                                                                                                                                                                                                |
| --------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AstryxPlatform/Core` (default subspec) | target and product `AstryxPlatform` (+ `AstryxPlatform-Swift`)               | `platform/ios` outside the capability folders and `ios/Tests`, `platform/common/cpp` without `tests/` | `publicHeadersPath` `platform/include` (the forwarders: capabilities import `<AstryxPlatform/…>`); resource `ios/PrivacyInfo.xcprivacy` (the package ships no Public Suffix List resource, so `ios/network/AstryxPublicSuffix.mm` treats each host name as its own public suffix); Core's frameworks |
| `AstryxPlatform/<Capability>`           | target and product `AstryxPlatform-<Capability>` (+ `-Swift` for `controls`) | `platform/ios/<capability>` without `tests/`                                                          | depends on `AstryxPlatform`; its frameworks from `declarations/<capability>.json`; its `PrivacyInfo.xcprivacy` as a resource; registers its views through `+load` (React Native's project sets `-ObjC`, so the objects of a linked product stay)                                                     |
| test spec `Tests`                       | test targets `AstryxPlatformTests` (`ios/Tests`)                             | the XCTest sources                                                                                    | not part of an app build                                                                                                                                                                                                                                                                             |

Rules the two build systems share: one language per target (each Swift source is its own target; the Objective-C++
beside it reaches the class by name, which the XCTest `AstryxSwiftBridgeTests` holds to the protocol), no header map
(Core's folders are search paths; a capability sees Core's public headers only, so a header a capability needs is public
in the podspec too), the configuration defines of the prebuilt React Native (`DEBUG` / `NDEBUG`), C++20, iOS 15.1,
Swift language mode 5 (the podspec's `swift_version`). The by-name bridge and the capabilities' `+load` registration
rely on the app linking with `-ObjC` (React Native's `spm add` puts it in `OTHER_LDFLAGS`, as its Podfile does): a
project that strips it gets `no-presenter` from the file picker and an empty date picker, not a link error. The
manifest reads the file system once, for folders the tarball leaves out (the XCTest sources): the test targets exist
in this repository only.

Verified (React Native 0.88.0, Xcode 27.1, a bare `@react-native-community/cli init` app on the SceneDelegate template,
`npx react-native spm add --deintegrate`, all seven capabilities linked by `swiftpm.js`): the autolinker reports the
package self-managed and links its product, Xcode resolves the package graph, and the app builds for the iOS Simulator
in Debug — every capability's registration class, both Swift classes and the capabilities' frameworks are in the
binary, and each target's privacy manifest ships in its own resource bundle (`AstryxPlatform_AstryxPlatform.bundle`); installed from the release tarball (`npm pack`, which ships no test
folder), the autolinker and the manifest load the same way (`scripts/release-platform.test.mjs` keeps it so), the app
builds in Release (`-DNDEBUG` on the package's compile lines) and, launched on the simulator, the file picker reaches its
Swift presenter by name (`pick({source: 'camera'})` answers `unsupported-source`, not `no-presenter`) and the controls
capability's native date picker is drawn. Not verified: a device build, remote React Native packages
(`RN_SPM_REMOTE_URL`), the Expo prebuild path with SwiftPM, and the XCTest targets through Xcode's package schemes (the
podspec route, `scripts/ios-unit-tests.sh`, runs them).

### Checks

From `packages/react-native` (`npm run verify` runs them with the library's checks):

```sh
npm run platform:typecheck              # the platform layer's TypeScript
npm run platform:check:spec-rules       # the spec evolution and public-surface rules (R1–R16)
npm run platform:check:host-state       # rule H1: every process-wide native declaration is listed in scripts/host-state.json with its scope
npm run platform:test:scripts           # the H1 scanner's own vectors (what is and is not a process-wide declaration)
npm run platform:check:gesture-a11y     # every native or platform file registering a gesture declares its accessible alternative (docs/architecture/gesture-accessibility.md)
npm run platform:check:readme-api       # this README's API blocks equal the source
npm run platform:check:capabilities     # the capability layout, the host declarations and this README's footprint table
npm run platform:check:accepted-gaps    # the accepted-gaps ledger covers every drawn component with an OS counterpart and is current
npm run platform:check:consumer-types   # every entry type-checks through the exports map from a consumer with no paths
npm run platform:test                   # Jest over the platform layer and its /testing fakes
npm run platform:test:plugin            # the config plugin: capabilities, extensions, every declaration against the schema
npm run platform:test:size-report       # the binary-size report's unit tests (scripts/report-capability-size.mjs, repository root)
npm run platform:test:android           # the Android JVM unit tests (platform/android/src/**/test) through the app's generated shell: Gradle
                                        # :astryxdesign_react-native:testDebugUnitTest, one "Tests: N passed, N failed" line from the JUnit XML;
                                        # needs JDK 17 + an Android SDK. The Linux runner gate runs the same task as its android-tests step
```

### The doc app's lock

`npm run check:podlock` (from `packages/react-native`; macOS with CocoaPods, a notice elsewhere) recomputes the
`AstryxPlatform` checksum the way CocoaPods stores it and compares it with the doc app's committed lock,
its `shell/ios/Podfile.lock` (the app shell's seed; `docs/architecture/app-shell.md`, "Lock files and
reproducibility"). It is a
**merge step, not part of `platform:verify`**: the podspec lists every header under `platform/ios/` by name, so the
checksum also moves when a header is added, removed or renamed, and a change's local verify must not go red for a
header another change added. When it fails after a merge, the merger runs `pod install` in the doc app's generated
`ios`, then `npx astryx-react-native shell --save-lock` there, and commits the seed — once per
merge, and always at a release-candidate cut. The check returns to `platform:verify` once the podspec's header lists are
patterns, so that only a podspec or version edit moves the checksum.

### Release

The release commit sets the package's `version`. `node scripts/release-platform.mjs --version <semver>` (repository
root) packs the committed tree into `dist/release/<version>/` (ignored), writes `manifest.json` (each tarball's size,
SHA-256 and npm integrity) and prints the `platform-api-<version>` tag command. It modifies nothing in the repository,
refuses uncommitted changes, and refuses a `--version` that differs from the committed `version`. The manifest also
lists the release's `contracts.json` (the generated native contracts file, copied beside the tarballs; the library
README's "Contracts file"), so a release gate reads it without unpacking. A tarball ships only
the package's `files` list (no tests, build output or repository scripts), which the release test checks with `npm pack
--dry-run`. Consumers install the release tarball (a `file:` dependency) or, once published, a `canary` version. Unit tests: `node --test
scripts/release-platform.test.mjs`.

**Release gates on the packed tarball** (`scripts/release/README.md` has the sequence):

- `node scripts/release/release-smoke.mjs <tarball>` (Linux or macOS; a consumer app's node_modules for the toolchain)
  installs the tarball into a scratch app and runs the packed-smoke checks: names, exports, node, tsc, jest, deps,
  metro, rewrite, then **`bundle-entry`** — the prelude `preview bundle` wraps around a project's entry, executed
  against React Native's real `resolveAssetSource` and `NativeSourceCode` module shapes (compiled with React Native's
  Babel preset, as Metro compiles them) under a hosted, a dev-server and a packaged script URL on iOS and Android — and
  **`preview-bundle`**, the packed CLI's `preview bundle --platform ios` on the scratch app (the bundle and manifest it
  writes are checked), and **`preview-single-file`**, the packed `preview bundle --single-file --platform ios` on the
  same project (it draws one image at 1x/2x/3x): `ios/index.js` alone, Metro's prelude as its first bytes, the inline
  asset after it, the 3x file and not the 1x as a `data:` URI, `layout: "single-file"`, no temporary file left. `--only <check,check>` runs a subset. A hosted bundle whose prelude reads an ESM module as
  CommonJS throws `undefined is not a function` at start while dev-server previews work; `bundle-entry` fails on that
  prelude and passes on a correct one.

### Evidence and limits of the gesture approach

This is simulator evidence only: an iPhone simulator on iOS 27.0 with react-native-screens 5.0.0-beta.1, driven by synthetic HID touches. It is not device qualification and says nothing about how the gestures feel. The approach relies on behaviour UIKit does not document:

- that failure requirements toward `interactiveContentPopGestureRecognizer` are honoured;
- that toggling `enabled` on a recognizer the app does not own fails it for one touch;
- that react-native-screens keeps its current delegate logic.

An iOS or react-native-screens update can change any of these.

## Third-party notices

The platform layer's native code bundles one third-party library:

| Library                                                                | Version | Where                                                                                              | Licence            |
| ---------------------------------------------------------------------- | ------- | -------------------------------------------------------------------------------------------------- | ------------------ |
| [ZXing core](https://github.com/zxing/zxing) (`com.google.zxing:core`) | 3.5.3   | Android, the camera view's code detection (`android/…/camera/CodeAnalyzer.kt`), from Maven Central | Apache License 2.0 |

ZXing core: Copyright (C) 2010 ZXing authors. Licensed under the Apache License, Version 2.0 (below); distributed on an
"AS IS" basis, without warranties or conditions of any kind. The core artifact carries no NOTICE file.

<details>
<summary>Apache License, Version 2.0</summary>

```text
                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS

   APPENDIX: How to apply the Apache License to your work.

      To apply the Apache License to your work, attach the following
      boilerplate notice, with the fields enclosed by brackets "[]"
      replaced with your own identifying information. (Don't include
      the brackets!)  The text should be enclosed in the appropriate
      comment syntax for the file format. We also recommend that a
      file or class name and description of purpose be included on the
      same "printed page" as the copyright notice for easier
      identification within third-party archives.

   Copyright [yyyy] [name of copyright owner]

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
```

</details>
