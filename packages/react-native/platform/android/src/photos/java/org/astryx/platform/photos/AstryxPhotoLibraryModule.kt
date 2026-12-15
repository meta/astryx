// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxPhotoLibrary on Android, React Native's Turbo Native Module (src/specs/photos/
// NativeAstryxPhotoLibrary.ts; the iOS twin is ios/photos/AstryxPhotoLibrary.mm). The work lives in AstryxPhotoLibraryWork
// (AstryxPhotoLibraryWork.kt: MediaStore access, listing, albums, asset info, export and change events behind the native
// seam, no React Native type; its header describes the behaviour). This module decodes React Native's maps into the
// seam's records, forwards, answers with the maps it always resolved, emits the work's events, drops the thumbnail cache
// on a library change, and passes its runtime's resume and teardown on.
package org.astryx.platform.photos

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableArray
import com.facebook.react.bridge.WritableMap
import org.astryx.platform.AstryxReactModuleHost
import org.astryx.platform.NativeAstryxPhotoLibrarySpec
import org.astryx.platform.SeamGlue
import org.astryx.platform.seam.AstryxPhotoLibraryModuleEvents
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoAccessResult as AccessResult
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoAlbumRequest as AlbumRequest
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoAlbumResult as AlbumResult
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoAssetInfoRequest as InfoRequest
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoAssetInfoResult as InfoResult
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoCancelExportRequest as CancelRequest
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoCancelExportResult as CancelResult
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoExportRequest as ExportRequest
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoExportResult as ExportResult
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoListRequest as ListRequest
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoListResult as ListResult
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoSaveRequest as SaveRequest
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoSaveResult as SaveResult
import org.astryx.platform.seam.AstryxPhotoLibraryModule as PhotoLibrarySeam

/** Public: the React Native module `AstryxPhotoLibrary`, created by name through the package; its contract is the JavaScript spec. */
public class AstryxPhotoLibraryModule(reactContext: ReactApplicationContext) : NativeAstryxPhotoLibrarySpec(reactContext), LifecycleEventListener {
  private val work = AstryxPhotoLibraryWork(AstryxReactModuleHost(reactContext)) { AstryxPhotoThumbnailCache.clear() }

  /** The engine-neutral seam (the generated `AstryxPhotoLibraryModule` interface): the work. */
  internal val seam: PhotoLibrarySeam
    get() = work

  init {
    work.eventSink =
        object : AstryxPhotoLibraryModuleEvents {
          override fun onLibraryChange(reason: String) = emitOnLibraryChange(Arguments.createMap().apply { putString("reason", reason) })

          override fun onExportProgress(requestId: String, idValue: String, index: Double, count: Double, fraction: Double) =
              emitOnExportProgress(
                  Arguments.createMap().apply {
                    putString("requestId", requestId)
                    putString("id", idValue)
                    putInt("index", index.toInt())
                    putInt("count", count.toInt())
                    putDouble("fraction", fraction)
                  })
        }
    reactContext.addLifecycleEventListener(this)
  }

  override fun getName(): String = NAME

  override fun getTypedExportedConstants(): Map<String, Any> = mapOf("version" to seam.constants().version.toInt())

  // ----- React Native's side: requests decoded into the seam's records, records encoded into the maps it always resolved -----

  override fun getAccess(promise: Promise): Unit = seam.getAccess(SeamGlue.resultPromise(promise) { encode(it) })

  override fun requestAccess(promise: Promise): Unit = seam.requestAccess(SeamGlue.resultPromise(promise) { encode(it) })

  override fun presentLimitedPicker(promise: Promise): Unit = seam.presentLimitedPicker(SeamGlue.resultPromise(promise) { encode(it) })

  override fun listAssets(request: ReadableMap, promise: Promise): Unit =
      seam.listAssets(
          ListRequest(
              cursor = request.text("cursor") ?: "",
              pageSize = if (request.hasKey("pageSize") && !request.isNull("pageSize")) request.getDouble("pageSize") else 0.0,
              mediaTypes = request.texts("mediaTypes"),
              albumId = request.text("albumId"),
          ),
          SeamGlue.resultPromise(promise) { encode(it) })

  override fun listAlbums(request: ReadableMap, promise: Promise): Unit = seam.listAlbums(AlbumRequest(mediaTypes = request.texts("mediaTypes")), SeamGlue.resultPromise(promise) { encode(it) })

  override fun getAssetInfo(request: ReadableMap, promise: Promise): Unit = seam.getAssetInfo(InfoRequest(idField = request.text("id") ?: ""), SeamGlue.resultPromise(promise) { encode(it) })

  override fun exportAssets(request: ReadableMap, promise: Promise): Unit =
      seam.exportAssets(
          ExportRequest(
              requestId = request.text("requestId") ?: "",
              ids = request.texts("ids"),
              format = request.text("format") ?: "",
              maxPixels = if (request.hasKey("maxPixels") && !request.isNull("maxPixels")) request.getDouble("maxPixels") else 0.0,
              quality = if (request.hasKey("quality") && !request.isNull("quality")) request.getDouble("quality") else 0.85,
              allowNetwork = !request.hasKey("allowNetwork") || request.isNull("allowNetwork") || request.getBoolean("allowNetwork"),
          ),
          SeamGlue.resultPromise(promise) { encode(it) })

  override fun cancelExport(request: ReadableMap, promise: Promise): Unit = seam.cancelExport(CancelRequest(requestId = request.text("requestId") ?: ""), SeamGlue.resultPromise(promise) { encode(it) })

  override fun saveToLibrary(request: ReadableMap, promise: Promise): Unit =
      seam.saveToLibrary(SaveRequest(uri = request.text("uri") ?: "", mediaType = request.text("mediaType") ?: ""), SeamGlue.resultPromise(promise) { encode(it) })

  private fun ReadableMap.text(key: String): String? = if (hasKey(key) && !isNull(key)) getString(key) else null

  private fun ReadableMap.texts(key: String): List<String> {
    val array = if (hasKey(key) && !isNull(key)) getArray(key) else null
    return (0 until (array?.size() ?: 0)).mapNotNull { array?.getString(it) }
  }

  private fun header(status: String, reason: String, message: String): WritableMap =
      Arguments.createMap().apply {
        putString("status", status)
        putString("reason", reason)
        putString("message", message)
      }

  private fun encode(r: AccessResult): WritableMap = header(r.status, r.reason, r.message).apply { putString("access", r.access); putBoolean("canAsk", r.canAsk) }

  private fun encode(r: ListResult): WritableMap =
      header(r.status, r.reason, r.message).apply {
        putArray(
            "assets",
            Arguments.createArray().apply {
              r.assets.forEach { asset ->
                pushMap(
                    Arguments.createMap().apply {
                      putString("id", asset.idField)
                      putString("mediaType", asset.mediaType)
                      putDouble("width", asset.width)
                      putDouble("height", asset.height)
                      putDouble("creationDate", asset.creationDate)
                      putDouble("duration", asset.duration)
                    })
              }
            })
        putString("nextCursor", r.nextCursor)
      }

  private fun encode(r: AlbumResult): WritableMap =
      header(r.status, r.reason, r.message).apply {
        putArray(
            "albums",
            Arguments.createArray().apply {
              r.albums.forEach { album ->
                pushMap(
                    Arguments.createMap().apply {
                      putString("id", album.idField)
                      putString("title", album.title)
                      putString("kind", album.kind)
                      putDouble("count", album.count)
                    })
              }
            })
      }

  private fun encode(r: InfoResult): WritableMap =
      header(r.status, r.reason, r.message).apply {
        putString("id", r.idField)
        putString("name", r.name)
        putString("mimeType", r.mimeType)
        putDouble("size", r.size)
      }

  private fun encode(r: ExportResult): WritableMap =
      header(r.status, r.reason, r.message).apply {
        val files: WritableArray = Arguments.createArray()
        r.files.forEach { file ->
          files.pushMap(
              Arguments.createMap().apply {
                putString("id", file.idField)
                putString("uri", file.uri)
                putString("name", file.name)
                putString("mimeType", file.mimeType)
                putString("mediaType", file.mediaType)
                putDouble("width", file.width)
                putDouble("height", file.height)
                putDouble("size", file.size)
              })
        }
        val failures: WritableArray = Arguments.createArray()
        r.failures.forEach { failure ->
          failures.pushMap(
              Arguments.createMap().apply {
                putString("id", failure.idField)
                putString("reason", failure.reason)
                putString("message", failure.message)
              })
        }
        putArray("files", files)
        putArray("failures", failures)
      }

  private fun encode(r: CancelResult): WritableMap = header(r.status, r.reason, r.message)

  private fun encode(r: SaveResult): WritableMap = header(r.status, r.reason, r.message).apply { putString("id", r.idField); putString("mediaType", r.mediaType) }

  override fun onHostResume(): Unit = work.onHostResume()

  override fun onHostPause() {}

  override fun onHostDestroy() {}

  override fun invalidate() {
    work.invalidate()
    reactApplicationContext.removeLifecycleEventListener(this)
    super.invalidate()
  }

  internal companion object {
    const val NAME = "AstryxPhotoLibrary"
    const val MODULE_VERSION = AstryxPhotoLibraryWork.MODULE_VERSION
  }
}
