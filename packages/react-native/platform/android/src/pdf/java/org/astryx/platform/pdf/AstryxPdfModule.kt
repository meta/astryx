// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxPdfModule on Android: a PDF page as a picture file
// (src/specs/pdf/NativeAstryxPdfModule.ts; the iOS twin is ios/pdf/AstryxPdfModule.mm).
//
// - `renderPage({requestId, uri, pageIndex, maxPixels})`: the calling runtime's document — a `file://` path or a
//   `content://` descriptor; a namespaced runtime only what it may read (AstryxProjectNetworking.isAllowedLocalUri on the
//   canonical path the render opens, as the PDF view) — opened by PdfRenderer on the PDF views' shared render pool, on this module's own lane (one per runtime:
//   PdfRenderer is not thread-safe, and renders run one at a time). The page is rendered into a white ARGB bitmap whose
//   longest side is maxPixels (PdfPagePictures.size; a null transform fits the page to it), written as a PNG to a hidden
//   temporary file in the runtime's AstryxFiles cache and renamed to `pdf-page-<sha256 hex>.png` only if the namespace's
//   cache was not cleared since the render was asked (AstryxFilesGeneration, read on the storage thread in JavaScript's
//   call order: a clear called after the render drops it, a queued render then drawing nothing — PdfPageQueue). The name hashes the document's identity (canonical path or URI, size, modification time by
//   fstat), the page and maxPixels. Reasons: `invalid-option`, `missing-file`, `locked` (PdfRenderer's SecurityException:
//   a password), `not-a-pdf` (anything else it cannot open), `page-out-of-range` (with `pageCount`), `no-space` / `io`
//   (the picture could not be written), `unavailable` (no storage namespace, or the module torn down), `not-allowed`, and
//   `error` (a picture too large for this process's memory: the caller's maxPixels, never refused up front).
// - `cancel({requestId})`: answers that render `cancelled` at once (PdfPageJobs); a queued render then never starts and one
//   in flight drops its bitmap and temporary file at its next checkpoint. `not-found` when nothing of that id is unanswered.
// - Teardown (`invalidate`): every unanswered render is answered `unavailable` and the lane's queued work dropped.
package org.astryx.platform.pdf

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableMap
import org.astryx.platform.AstryxReactModuleHost
import org.astryx.platform.NativeAstryxPdfModuleSpec
import org.astryx.platform.seam.AstryxPdfModuleSeamPdfCancelRequest
import org.astryx.platform.seam.AstryxPdfModuleSeamPdfCancelResult
import org.astryx.platform.seam.AstryxPdfModuleSeamPdfRenderPageRequest
import org.astryx.platform.seam.AstryxSeamPromise
import org.astryx.platform.seam.AstryxPdfModuleModule as PdfSeam
import org.astryx.platform.seam.AstryxPdfModuleSeamPdfRenderPageResult as RenderResult

public class AstryxPdfModule(reactContext: ReactApplicationContext) : NativeAstryxPdfModuleSpec(reactContext) {
  override fun getName(): String = NAME

  override fun getTypedExportedConstants(): Map<String, Any> = mapOf("version" to seam.constants().version.toInt())

  /**
   * The module's seam (platform/seam): its methods with typed requests and results. React Native's methods below read the
   * request maps into records, call it, and answer with the same maps as always. A nested object, because the seam is
   * internal to the platform module and this class is public. The work is AstryxPdfModuleWork.
   */
  private val work = AstryxPdfModuleWork(AstryxReactModuleHost(reactContext))

  internal val seam: PdfSeam = work

  private fun ReadableMap.text(key: String): String = if (hasKey(key)) getString(key) ?: "" else ""

  override fun renderPage(request: ReadableMap, promise: Promise) {
    val pageIndex = if (request.hasKey("pageIndex")) request.getDouble("pageIndex") else -1.0
    val maxPixels = if (request.hasKey("maxPixels")) request.getDouble("maxPixels") else 0.0
    seam.renderPage(
        AstryxPdfModuleSeamPdfRenderPageRequest(request.text("requestId"), request.text("uri"), pageIndex, maxPixels),
        object : AstryxSeamPromise<RenderResult> {
          override fun resolve(value: RenderResult) = promise.resolve(renderMap(value))

          override fun reject(code: String, message: String) = promise.reject(code, message)
        })
  }

  override fun cancel(request: ReadableMap, promise: Promise) {
    seam.cancel(
        AstryxPdfModuleSeamPdfCancelRequest(request.text("requestId")),
        object : AstryxSeamPromise<AstryxPdfModuleSeamPdfCancelResult> {
          override fun resolve(value: AstryxPdfModuleSeamPdfCancelResult) =
              promise.resolve(
                  Arguments.createMap().apply {
                    putString("status", value.status)
                    putString("reason", value.reason)
                    putString("message", value.message)
                  })

          override fun reject(code: String, message: String) = promise.reject(code, message)
        })
  }

  /** A render's answer as React Native's result map: the same keys, in the same order, with whole numbers kept whole. */
  private fun renderMap(value: RenderResult): WritableMap =
      Arguments.createMap().apply {
        putString("status", value.status)
        putString("reason", value.reason)
        putString("message", value.message)
        putString("uri", value.uri)
        putString("name", value.name)
        putInt("width", value.width.toInt())
        putInt("height", value.height.toInt())
        putInt("pageCount", value.pageCount.toInt())
      }

  override fun invalidate() {
    work.invalidate()
    super.invalidate()
  }

  internal companion object {
    const val NAME = "AstryxPdfModule"
    const val MODULE_VERSION = AstryxPdfModuleWork.MODULE_VERSION
  }
}
