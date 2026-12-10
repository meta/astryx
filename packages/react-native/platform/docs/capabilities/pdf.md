# The `pdf` capability

Exploration-only, private, source-only. It is not a release, is never published, and is not Astryx native support.

PdfView (PDFKit on iOS, PdfRenderer on Android) and AstryxPdfModule (a page as a picture file in the AstryxFiles cache). Part of `@astryxdesign/react-native` (native capabilities opted in per app).

## Use

- JavaScript: `import … from '@astryxdesign/react-native/pdf'` (its types are also on the root entry). Every capability's JavaScript ships; without the native code its objects and views answer `not-linked`.
- Opt the native code in — Expo: list `"pdf"` in the config plugin's `capabilities`; without Expo: `astryx_capabilities(%w[pdf])` in the Podfile (subspec `AstryxPlatform/Pdf`; with React Native's Swift Package Manager integration, product `AstryxPlatform-Pdf` through `platform/plugin/swiftpm.js`) and `pdf` in `astryxCapabilities` (android/gradle.properties).
- Native sources: `ios/pdf/`, `android/src/pdf/`; specs: `src/specs/pdf/`; host declarations: `declarations/pdf.json`. Privacy manifest: `ios/pdf/PrivacyInfo.xcprivacy` (bundled as `AstryxPlatform_pdf_privacy`) declares file timestamps, C617.1 — `AstryxPdfModule` reads a document's size and modification date to name its picture, on the app's own files; the declaration's `ios.privacy.accessedApiTypes` says the same (README "Privacy manifest"; `npm run platform:check:privacy` holds it to the sources).
- `AstryxPdfModule.renderPage(source, {pageIndex, maxPixels, signal})`: one page as a PNG in the runtime's AstryxFiles cache (`pdf-page-<sha256 hex>.png`; the cache's `clear` — sign-out — removes it, and a clear while a render runs leaves nothing), its longest side `maxPixels` pixels (a bound on the picture, not on the document); `canRenderPage()` first; aborting `signal` cancels it. On Android it renders on the PDF views' shared pool.
- Find (`PdfView` revision 2): `find(query, {caseSensitive})`, `findNext()`, `findPrevious()`, `clearFind()` on the ref, results and `onFindResult` `{query, count, index, pageIndex}` (every match, no limit); iOS 16+'s system find bar on by default (`isFindInteractionEnabled`, `presentFindNavigator()`). Android: API 35+ only (`PdfRenderer.Page.searchText`, case-insensitive), else `unsupported`.
- Android resources: every PDF view renders on one shared bounded pool (two daemon threads, idle ones end after 30 s) and keeps its pages in one process-wide LRU cache of an eighth of the heap, dropped when the view goes, so many PDF views cost no extra threads and a bounded amount of memory.

Host declarations and the footprint row: the package README's "Host declarations" and "One package, opt-in capabilities" tables (generated from `declarations/`).

Behaviour, options and evidence: the core README's "Storage, secure storage, files, the PDF view and network state (iOS and Android)".

Android verification: `AstryxPdfView` ran on an emulator (2026-11-07: pages, a drag to the next page, TalkBack label); JVM suites PdfDocumentSlot, PdfPageCache, PdfRenderPool — the package README's "Android verification" table.
