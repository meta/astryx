// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxPageSnapshots on Android: a picture of an HTML document drawn inert by an offscreen WebView
// (src/specs/web/NativeAstryxPageSnapshots.ts; docs/architecture/inert-page-snapshot.md). The iOS twin is
// ios/web/AstryxPageSnapshots.mm; the reference is a native reference app's PageSnapshots.
//
// The contract, fixed here (nothing in it comes from JavaScript but the document, the geometry, the load window and the
// canvas colour):
// - One WebView per job, never attached to a window, in a throwaway profile of its own (AstryxEphemeralProfiles: created
//   with a pending mark, scrubbed and deleted after the view is destroyed, swept at the next start after a crash) — never
//   the app's default or page profile. No fallback: without MULTI_PROFILE the module says `isSupported: false` and every
//   capture answers `unavailable`.
// - JavaScript off, file and content access off, DOM storage and databases off, no multiple windows, Safe Browsing off
//   (its lookups would leave the device beside the interceptor), `blockNetworkLoads` under everything; no JavaScript
//   interface, message listener or document-start script; the user agent untouched.
// - The document is served once by `shouldInterceptRequest` at `https://snapshot.astryx.invalid/` (a host under a reserved
//   TLD, never a bundle's) with the CSP response header (AstryxPageSnapshotRules.CONTENT_SECURITY_POLICY, `sandbox`
//   first); every other request is an empty 403 with the same header, never null (Chromium never goes to the network for
//   it). `data:` images are not requests. Every navigation after the first load is cancelled (shouldOverrideUrlLoading).
// - Every challenge is cancelled (client certificate, HTTP auth, SSL errors): the client identity is never reached.
// - One at a time, process-wide (AstryxPageSnapshotQueue, FIFO); `cancel` stops a queued or running job.
// - The picture is taken when the page finished loading or at `timeoutMs`, whichever comes first, drawn (software layer)
//   into a bitmap over the canvas colour, scaled to the picture's size, checked for blankness, encoded as PNG and written
//   through a hidden temporary file in the app's AstryxFiles cache, committed under its deterministic name only if no
//   AstryxFiles clear of the namespace ran meanwhile (AstryxFilesGeneration); a clear during the job answers `cancelled`.
//   `timeout` only when the picture itself does not come within a further `timeoutMs`.
// - The app's runtime only: a Preview project's runtime answers `not-allowed`.
package org.astryx.platform.web

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import org.astryx.platform.AstryxReactModuleHost
import org.astryx.platform.NativeAstryxPageSnapshotsSpec
import org.astryx.platform.SeamGlue
import org.astryx.platform.seam.AstryxPageSnapshotsModule as PageSnapshotsSeam
import org.astryx.platform.seam.AstryxPageSnapshotsSeamPageSnapshotCancelRequest
import org.astryx.platform.seam.AstryxPageSnapshotsSeamPageSnapshotCaptureRequest

/** Public: the React Native module `AstryxPageSnapshots`, created by name through the package; its contract is the JavaScript spec. */
public class AstryxPageSnapshotsModule(reactContext: ReactApplicationContext) : NativeAstryxPageSnapshotsSpec(reactContext) {
  override fun getName(): String = NAME

  /** The module's work, behind its native seam (AstryxPageSnapshotsWork): pictures of an HTML document. */
  private val work = AstryxPageSnapshotsWork(AstryxReactModuleHost(reactContext))

  /** The engine-neutral seam (the generated `AstryxPageSnapshotsModule` interface). */
  internal val seam: PageSnapshotsSeam = work

  /** The binary's word on this device (MULTI_PROFILE and a Safe Browsing switch): JavaScript's `isAvailable()` reads only this. */
  override fun getTypedExportedConstants(): Map<String, Any> {
    val constants = seam.constants()
    return mapOf("version" to constants.version.toInt(), "isSupported" to (constants.isSupported == true))
  }

  // Strings absent or null read as '', numbers as 0.
  override fun capture(request: ReadableMap, promise: Promise): Unit =
      seam.capture(
          AstryxPageSnapshotsSeamPageSnapshotCaptureRequest(
              requestId = request.string("requestId"),
              html = request.string("html"),
              width = request.number("width"),
              height = request.number("height"),
              timeoutMs = request.number("timeoutMs"),
              background = request.string("background"),
              maxPixels = request.number("maxPixels"),
          ),
          SeamGlue.promise(promise) { r ->
            Arguments.createMap().apply {
              putString("status", r.status)
              putString("file", r.file)
              putString("name", r.name)
              putDouble("width", r.width)
              putDouble("height", r.height)
              putBoolean("isBlank", r.isBlank)
              putString("reason", r.reason)
              putString("message", r.message)
            }
          })

  override fun cancel(request: ReadableMap, promise: Promise): Unit =
      seam.cancel(
          AstryxPageSnapshotsSeamPageSnapshotCancelRequest(requestId = request.string("requestId")),
          SeamGlue.promise(promise) { r ->
            Arguments.createMap().apply {
              putString("status", r.status)
              putString("reason", r.reason)
              putString("message", r.message)
            }
          })

  private fun ReadableMap.string(key: String): String = if (hasKey(key) && !isNull(key)) getString(key) ?: "" else ""

  private fun ReadableMap.number(key: String): Double = if (hasKey(key) && !isNull(key)) getDouble(key) else 0.0

  override fun invalidate() {
    work.invalidate()
    super.invalidate()
  }

  internal companion object {
    const val NAME = "AstryxPageSnapshots"
    const val MODULE_VERSION = AstryxPageSnapshotsWork.MODULE_VERSION
  }
}
