// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxFiles on Android: files in the app's cache, and saving or sharing a file.
//
// Cache: `<cacheDir>/AstryxFiles/<namespace>/<name>` (the calling runtime's namespace: `app` or a namespaced runtime's, StorageNamespace.kt). Android may delete
// cache files when space runs low.
//
// Export (`exportFile`), over the calling surface's activity (SurfaceActivity with the request's root tag):
// - `save`: the Storage Access Framework's create-document picker (ActivityResultContracts.CreateDocument with the
//   media type and the suggested name), then the source's bytes are copied into the document the person created;
//   resolves `saved` with that `content://` URI, or `cancelled`. If the activity is recreated while the picker is open,
//   the export resolves `cancelled` (the file picker's re-registration is not repeated here).
// - `share`: the system share sheet (Intent.createChooser over ACTION_SEND with the file as EXTRA_STREAM). A `file://`
//   source is shared through the package's FileProvider (`${applicationId}.astryxfiles`, which covers the app's cache
//   and files directories: res/xml/astryx_files_paths.xml) with a read grant; a `content://` source is passed as it is.
//   Android does not report whether the person completed a share: `shared` means the sheet opened, and the result
//   carries no `isCompleted` key (iOS puts true there once an activity completed), which JavaScript reads as
//   `ShareResult.isCompleted: null` — "cannot say", never a completion. A `name` other than the file's own shares a
//   renamed copy (`<cacheDir>/AstryxFiles/.share/`), as iOS does.
//
// The cache as a directory (version 2): `downloadToCache` streams a URL (OkHttp, on a small download pool) into a
// hidden file in the cache directory and renames it into place on the storage thread once complete. Writes,
// reads and downloads set a file's modification time, its last use: `listCache` lists most recently used first,
// `trimCache` removes the least recently used until the app's budget (`maxBytes`) and age limit (`maxAgeMs`) hold.
// Plain-http URLs follow the app's network security config (cleartext is refused by default on API 28+).
//
// Bounded, cancellable downloads (version 3): the namespace's download client (AstryxProjectNetworking.downloadClient:
// its jar, cleartext policy and, for a project, TLS client certificates; no HTTP cache, no automatic redirects).
// Redirects are followed here under AstryxCrossOriginRule (a cross-origin hop drops Authorization,
// Proxy-Authorization, an explicit Cookie and every header outside the safe list; https -> http refused; at most 20
// hops; `redirect: same-origin | error`), each hop through the client so the jar re-adds the new URL's cookies only
// with `credentials: include` (`omit`, the default, uses no jar at all: nothing sent or stored). `timeoutMs` (default
// 60 000) is the connect and read timeout -> `timeout`. A `downloadId` names the download for `cancelDownload`
// (-> `cancelled`; only from the runtime that started it) and for `onDownloadProgress` (with `reportsProgress`, at
// most every 100 ms and once at the end).
//
// Bundled assets (version 4): `readBundledAsset` reads a file the running bundle ships (BundledAsset.kt: res/raw by name,
// packaged assets, the file bundle's raw/ and drawable-*/ folders for the app; for a namespaced runtime only what it may
// read itself).
package org.astryx.platform.storage

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableMap
import com.facebook.react.bridge.WritableNativeArray
import org.astryx.platform.AstryxReactModuleHost
import org.astryx.platform.NativeAstryxFilesSpec
import org.astryx.platform.SeamGlue
import org.astryx.platform.SurfaceActivity
import org.astryx.platform.seam.AstryxFilesModule as FilesSeam
import org.astryx.platform.seam.AstryxFilesModuleEvents
import org.astryx.platform.seam.AstryxFilesSeamBundledAssetRequest
import org.astryx.platform.seam.AstryxFilesSeamBundledAssetResult
import org.astryx.platform.seam.AstryxFilesSeamCacheClearRequest
import org.astryx.platform.seam.AstryxFilesSeamCacheListRequest
import org.astryx.platform.seam.AstryxFilesSeamCacheListResult
import org.astryx.platform.seam.AstryxFilesSeamCacheNameRequest
import org.astryx.platform.seam.AstryxFilesSeamCacheReadResult
import org.astryx.platform.seam.AstryxFilesSeamCacheTrimRequest
import org.astryx.platform.seam.AstryxFilesSeamCacheTrimResult
import org.astryx.platform.seam.AstryxFilesSeamCacheWriteRequest
import org.astryx.platform.seam.AstryxFilesSeamCacheWriteResult
import org.astryx.platform.seam.AstryxFilesSeamCancelDownloadRequest
import org.astryx.platform.seam.AstryxFilesSeamCancelDownloadResult
import org.astryx.platform.seam.AstryxFilesSeamDownloadHeader
import org.astryx.platform.seam.AstryxFilesSeamDownloadRequest
import org.astryx.platform.seam.AstryxFilesSeamDownloadResult
import org.astryx.platform.seam.AstryxFilesSeamExportRequest
import org.astryx.platform.seam.AstryxFilesSeamExportResult

/** Public: the React Native module `AstryxFiles`, created by name through the package; its contract is the JavaScript spec. */
public class AstryxFilesModule(reactContext: ReactApplicationContext) : NativeAstryxFilesSpec(reactContext) {
  override fun getName(): String = NAME

  /**
   * The engine-neutral seam (the generated `AstryxFilesModule` interface): the runtime's file cache, downloads, bundled
   * assets and exports, for another engine running in the same runtime to call directly. The work belongs to this
   * module's runtime (its storage namespace, bundle and surfaces); its `eventSink` starts as the module's own progress
   * emitter, and an engine that sets its own receives the download progress instead. The work is AstryxFilesWork.
   */
  public val seam: FilesSeam = AstryxFilesWork(AstryxReactModuleHost(reactContext))

  init {
    seam.eventSink =
        object : AstryxFilesModuleEvents {
          override fun onDownloadProgress(downloadId: String, receivedBytes: Double, totalBytes: Double) =
              emitDownloadProgress(
                  Arguments.createMap().apply {
                    putString("downloadId", downloadId)
                    putDouble("receivedBytes", receivedBytes)
                    putDouble("totalBytes", totalBytes)
                  })
        }
  }

  private fun emitDownloadProgress(payload: WritableMap) = emitOnDownloadProgress(payload)

  // The module's behaviour revision (spec evolution rules, README; history in src/specs/NativeAstryxFiles.ts).
  override fun getTypedExportedConstants(): Map<String, Any> = mapOf("version" to seam.constants().version.toInt())

  // ----- React Native's side: requests decoded into the seam's records, records encoded into the maps it always resolved -----

  override fun writeCache(request: ReadableMap, promise: Promise): Unit =
      seam.writeCache(AstryxFilesSeamCacheWriteRequest(name = request.string("name") ?: "", data = request.string("data") ?: "", encoding = request.string("encoding")), SeamGlue.resultPromise(promise) { encode(it) })

  override fun readCache(request: ReadableMap, promise: Promise): Unit =
      seam.readCache(AstryxFilesSeamCacheNameRequest(name = request.string("name") ?: "", encoding = request.string("encoding")), SeamGlue.resultPromise(promise) { encode(it) })

  override fun readBundledAsset(request: ReadableMap, promise: Promise): Unit =
      seam.readBundledAsset(AstryxFilesSeamBundledAssetRequest(uri = request.string("uri") ?: "", encoding = request.string("encoding")), SeamGlue.resultPromise(promise) { encode(it) })

  override fun removeCache(request: ReadableMap, promise: Promise): Unit =
      seam.removeCache(AstryxFilesSeamCacheNameRequest(name = request.string("name") ?: ""), SeamGlue.resultPromise(promise) { encode(it) })

  // Header rows without a string name are dropped (a missing value is ''); absent options take the defaults below.
  override fun downloadToCache(request: ReadableMap, promise: Promise) {
    val list = if (request.hasKey("headers") && !request.isNull("headers")) request.getArray("headers") else null
    val headers =
        list?.let { (0 until it.size()).mapNotNull { i -> it.getMap(i) }.mapNotNull { header -> header.string("name")?.let { name -> AstryxFilesSeamDownloadHeader(name = name, value = header.string("value") ?: "") } } }
    seam.downloadToCache(
        AstryxFilesSeamDownloadRequest(
            url = request.string("url") ?: "",
            name = request.string("name"),
            headers = headers,
            redirect = request.string("redirect"),
            credentials = request.string("credentials"),
            timeoutMs = if (request.hasKey("timeoutMs") && !request.isNull("timeoutMs")) request.getDouble("timeoutMs") else null,
            downloadId = request.string("downloadId"),
            reportsProgress = request.hasKey("reportsProgress") && request.getBoolean("reportsProgress"),
        ),
        SeamGlue.resultPromise(promise) { encode(it) })
  }

  override fun cancelDownload(request: ReadableMap, promise: Promise): Unit =
      seam.cancelDownload(AstryxFilesSeamCancelDownloadRequest(downloadId = request.string("downloadId") ?: ""), SeamGlue.resultPromise(promise) { encode(it) })

  override fun listCache(request: ReadableMap, promise: Promise): Unit =
      seam.listCache(AstryxFilesSeamCacheListRequest(prefix = request.string("prefix")), SeamGlue.resultPromise(promise) { encode(it) })

  override fun trimCache(request: ReadableMap, promise: Promise): Unit =
      seam.trimCache(
          AstryxFilesSeamCacheTrimRequest(
              maxBytes = if (request.hasKey("maxBytes") && !request.isNull("maxBytes")) request.getDouble("maxBytes") else null,
              maxAgeMs = if (request.hasKey("maxAgeMs") && !request.isNull("maxAgeMs")) request.getDouble("maxAgeMs") else null,
          ),
          SeamGlue.resultPromise(promise) { encode(it) })

  override fun clearCache(request: ReadableMap, promise: Promise): Unit =
      seam.clearCache(AstryxFilesSeamCacheClearRequest(prefix = request.string("prefix")), SeamGlue.resultPromise(promise) { encode(it) })

  override fun exportFile(request: ReadableMap, promise: Promise): Unit =
      seam.exportFile(
          AstryxFilesSeamExportRequest(
              uri = request.string("uri") ?: "",
              mode = request.string("mode") ?: "",
              name = request.string("name"),
              mimeType = request.string("mimeType"),
              rootTag = SurfaceActivity.rootTagField(request),
          ),
          SeamGlue.resultPromise(promise) { encode(it) })

  private fun header(status: String, reason: String, message: String): WritableMap =
      Arguments.createMap().apply {
        putString("status", status)
        putString("reason", reason)
        putString("message", message)
      }

  private fun encode(r: AstryxFilesSeamCacheWriteResult): WritableMap = header(r.status, r.reason, r.message).apply { putString("uri", r.uri); putDouble("size", r.size) }

  private fun encode(r: AstryxFilesSeamCacheReadResult): WritableMap = header(r.status, r.reason, r.message).apply { putString("data", r.data); putString("uri", r.uri) }

  private fun encode(r: AstryxFilesSeamBundledAssetResult): WritableMap = header(r.status, r.reason, r.message).apply { putString("data", r.data); putInt("size", r.size.toInt()) }

  private fun encode(r: AstryxFilesSeamDownloadResult): WritableMap =
      header(r.status, r.reason, r.message).apply {
        putString("uri", r.uri)
        putString("name", r.name)
        putDouble("size", r.size)
        putString("mimeType", r.mimeType)
        putDouble("httpStatus", r.httpStatus)
      }

  private fun encode(r: AstryxFilesSeamCancelDownloadResult): WritableMap = header(r.status, r.reason, r.message)

  private fun encode(r: AstryxFilesSeamCacheListResult): WritableMap =
      header(r.status, r.reason, r.message).apply {
        putString("directory", r.directory)
        putArray(
            "entries",
            WritableNativeArray().apply {
              r.entries.forEach { entry ->
                pushMap(
                    Arguments.createMap().apply {
                      putString("name", entry.name)
                      putString("uri", entry.uri)
                      putDouble("size", entry.size)
                      putDouble("usedAt", entry.usedAt)
                    })
              }
            })
        putDouble("totalBytes", r.totalBytes)
      }

  private fun encode(r: AstryxFilesSeamCacheTrimResult): WritableMap =
      header(r.status, r.reason, r.message).apply {
        putDouble("removedCount", r.removedCount)
        putDouble("removedBytes", r.removedBytes)
        putDouble("remainingBytes", r.remainingBytes)
      }

  private fun encode(r: AstryxFilesSeamExportResult): WritableMap =
      Arguments.createMap().apply {
        putString("status", r.status)
        putString("uri", r.uri)
        r.isCompleted?.let { putBoolean("isCompleted", it) }
        putString("reason", r.reason)
        putString("message", r.message)
      }

  override fun invalidate() {
    (seam as AstryxFilesWork).invalidate()
    super.invalidate()
  }

  internal companion object {
    const val MODULE_VERSION = AstryxFilesWork.MODULE_VERSION
    const val NAME = "AstryxFiles"
  }
}
