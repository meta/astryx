# The `photos` capability

Exploration-only, private, source-only. It is not a release, is never published, and is not Astryx native support.

AstryxPhotoLibrary (photo access, newest-first pages, export to files, change events: PhotoKit on iOS, MediaStore on Android) and PhotoThumbnail (a natively decoded, cached thumbnail per asset). Part of `@astryxdesign/react-native` (native capabilities opted in per app).

## Use

- JavaScript: `import {AstryxPhotoLibrary, PhotoThumbnail} from '@astryxdesign/react-native/photos'` (its types are also on the root entry). Every capability's JavaScript ships; without the native code its object and view answer `not-linked`.
- Opt the native code in — Expo: list `"photos"` in the config plugin's `capabilities` (`permissions.photoLibrary` overrides the iOS purpose string); without Expo: `astryx_capabilities(%w[photos])` in the Podfile (subspec `AstryxPlatform/Photos`; with React Native's Swift Package Manager integration, product `AstryxPlatform-Photos`) and `photos` in `astryxCapabilities` (android/gradle.properties), plus the host declarations below by hand.
- Host declarations, written only when the app lists `photos`: iOS `NSPhotoLibraryUsageDescription`; Android `READ_MEDIA_IMAGES`, `READ_MEDIA_VIDEO` (13+), `READ_MEDIA_VISUAL_USER_SELECTED` (14+, limited access) and `READ_EXTERNAL_STORAGE` up to API 32.
- Native sources: `ios/photos/`, `android/src/photos/`; specs: `src/specs/photos/`; host declarations: `declarations/photos.json`.

## What it does

- `getAccess()` reads the access (`full`, `limited`, `denied`, `restricted`, `undetermined`) and never asks; `requestAccess()` shows the system prompt when it can (`canAsk`). Only these two calls and `presentLimitedPicker` ever show system UI.
- `presentLimitedPicker()` (iOS 15+, Android 14+; `canPresentLimitedPicker()` first): with `limited` access, the system's picker of which photos the app sees; resolves when it closes, and a change event follows.
- `listAssets({cursor, pageSize, mediaTypes})`: newest first, `pageSize` per page with an opaque cursor; no ceiling of ours on the page or the library. Each asset: `id`, `mediaType`, `width`, `height`, `creationDate`, `duration`. Android's cursor is a keyset (the last row's sort key: stays valid as the library changes); iOS's is a position, so after a change it answers `stale-cursor` and paging starts again from the newest.
- `listAlbums({mediaTypes})` (contract feature `albums`): the albums the app can see that hold the asked media, each with `id`, `title`, `kind` and `count` (with `limited` access only the selected items count; empty albums are left out). iOS: PhotoKit's smart albums (Favorites, Videos, Screenshots, …; not the whole library, Recently Deleted or Hidden), then the person's albums in their order; Android: the media buckets (folders), newest first by their newest item, all `kind: 'user'`. `listAssets({albumId})` pages one album with the same order and cursor rules; an unknown album answers `not-found`.
- `getAssetInfo(id)` (contract feature `asset-info`): the asset's stored file `name` (`IMG_0042.HEIC`), `mimeType` and `size` (null on iOS, where PhotoKit gives no size without reading the file). No location or other metadata.
- `PhotoThumbnail assetId=…`: the asset's picture decoded natively at the view's size, off the main thread, through one process-wide memory cache keyed by asset and size (iOS also PhotoKit's caching image manager); a cell that leaves the screen cancels its request. No picture crosses JavaScript.
- `exportAssets(ids, {format, maxPixels, quality, allowNetwork, signal, onProgress})`: each asset to a file in the runtime's AstryxFiles cache (`photo-<sha256 hex>.<ext>`; the cache's `clear` removes them). `jpeg` (default): images as upright JPEGs, longest side at most `maxPixels`; videos as MP4 (iOS re-encodes a QuickTime movie; Android copies the stored file and reports its own type when it is not MP4 — no transcoding on Android). `original`: the stored bytes. iOS downloads iCloud-only originals when `allowNetwork` (default true), with progress; ten minutes without progress fails that asset `download-failed`. The files are the caller's to remove (`AstryxFiles.remove(name)`). One asset's failure never fails the rest; aborting `signal` stops the export and keeps the files already written.
- `addChangeListener`: the visible library or the access changed (PHPhotoLibraryChangeObserver; Android a MediaStore content observer), coalesced to about once a second.
- A Preview project gets `not-allowed`: the person's photo library is the app's alone (neither the module nor the view is served to projects).

## Evidence

- Jest: `src/photos/*.test.ts(x)` (API, access states, paging, albums, asset info, export, cancel, change events, the view's props and events) and the `./photos` contract over its double.
- iOS: `ios/photos/tests/hosted/AstryxPhotoLibraryHostedTests.mm` (hosted XCTest; seeds the simulator library with known images, then list → ids, an album of two lists and pages alone, asset info names the file, the thumbnail view draws, export → the file exists).
- Android: JVM suite `PhotoPagesTest` (cursor, page, selection and bucket rules); device behaviour unverified until an emulator run.
