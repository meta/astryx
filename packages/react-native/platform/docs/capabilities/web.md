# The `web` capability

Lab code: not Astryx native support or device qualification.

NativeWebView, AstryxWebSessions, AstryxWebData and AstryxWebBundles (bundled web folders from a private origin). Part of `@astryxdesign/react-native` (native capabilities opted in per app).

## Use

- JavaScript: `import … from '@astryxdesign/react-native/web'` (its types are also on the root entry). Every capability's JavaScript ships; without the native code its objects and views answer `not-linked`.
- Opt the native code in — Expo: list `"web"` in the config plugin's `capabilities`; without Expo: `astryx_capabilities(%w[web])` in the Podfile (subspec `AstryxPlatform/Web`; with React Native's Swift Package Manager integration, product `AstryxPlatform-Web` through `platform/plugin/swiftpm.js`) and `web` in `astryxCapabilities` (android/gradle.properties).
- Native sources: `ios/web/`, `android/src/web/`; specs: `src/specs/web/`; host declarations: `declarations/web.json`. Privacy manifest: its native code calls no required-reason API, so the capability ships no `PrivacyInfo.xcprivacy` and its declaration's `ios.privacy.accessedApiTypes` is `[]` (README "Privacy manifest"; `npm run platform:check:privacy` holds it to the sources).

Host declarations and the footprint row: the package README's "Host declarations" and "One package, opt-in capabilities" tables (generated from `declarations/`).

Behaviour, options and evidence: the core README's "Web view (`AstryxWebView`, iOS and Android)", "`AstryxWebData`" (the runtime's shared web data and how long it lives; `docs/architecture/web-storage-policy.md`) and "`AstryxWebBundles`" (bundled web folders from a private origin and the byte route; `docs/architecture/web-bundled-origin.md`).

`NativeWebView` is the library's building block for its `WebView` and `WebContent` components, which most apps render;
`./web` exports no component named `WebView`.

Android verification: `AstryxWebView` (2026-11-10, client-certificate scopes; earlier WebRTC, cookie pin, profile lifetime) and `AstryxWebSessions` (profile lifetime) ran on an emulator; `AstryxWebData` has JVM only (WebDataLifetime); `AstryxWebViewInfo` compile only — the package README's "Android verification" table.
