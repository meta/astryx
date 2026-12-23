// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxFilePicker's work behind its native seam (the generated AstryxFilePickerModule
// interface), with no engine type: the system pickers as a promise — the Photo Picker (`photos`) and the Storage Access
// Framework
// (`files`), launched through the calling surface's ComponentActivity's ActivityResultRegistry (its AstryxModuleHost's
// `surfaceActivity`), one at a time, resolving with {uri, name, size, type} read from the ContentResolver; a photo or
// video also carries its pixel size, length and date (feature `media-details`: BitmapFactory bounds and EXIF for images,
// MediaMetadataRetriever for videos), read off the main thread from the grant, which is returned as it is (no copy, so
// no metadata is removed on Android). A recreated
// activity gets the open pick registered again under the same key when the engine reports its runtime resumed
// (`onHostResume`); the engine calls `invalidate` when its runtime goes away (the open pick resolves `cancelled`).
package org.astryx.platform

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.OpenableColumns
import android.util.Log
import android.webkit.MimeTypeMap
import androidx.activity.ComponentActivity
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.ActivityResultRegistry
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import java.lang.ref.WeakReference
import java.util.concurrent.atomic.AtomicInteger
import org.astryx.platform.network.AstryxProjectFiles
import org.astryx.platform.seam.AstryxFilePickerSeamConstants
import org.astryx.platform.seam.AstryxFilePickerSeamNativePickedFile
import org.astryx.platform.seam.AstryxFilePickerSeamPickOptions
import org.astryx.platform.seam.AstryxFilePickerSeamPickResult
import org.astryx.platform.seam.AstryxSeamPromise
import org.astryx.platform.seam.AstryxFilePickerModule as FilePickerSeam

/** AstryxFilePicker's work as its native seam: any engine calls it with typed values, and reports its runtime's resume and end. */
internal class AstryxFilePickerWork(private val host: AstryxModuleHost) : FilePickerSeam {
  private val context: Context
    get() = host.context

  /** The open pick: its registry key, promise, the activity that launched it (weakly) and how to register it again. */
  private class Pending(
      val key: String,
      val promise: AstryxSeamPromise<AstryxFilePickerSeamPickResult>,
      var activity: WeakReference<Activity>,
      /** Registers the pick's contract and result callback under `key` on a registry; returns the launcher. */
      val attach: (ActivityResultRegistry) -> ActivityResultLauncher<*>,
      var launcher: ActivityResultLauncher<*>? = null,
  )

  private var pending: Pending? = null

  override fun constants(): AstryxFilePickerSeamConstants = AstryxFilePickerSeamConstants(version = MODULE_VERSION.toDouble())

  override fun getSources(): List<String> = listOf("photos", "files")

  override fun pick(options: AstryxFilePickerSeamPickOptions, onLoading: () -> Unit, promise: AstryxSeamPromise<AstryxFilePickerSeamPickResult>) {
    AstryxMainThread.post { start(options, promise) }
  }

  private fun start(options: AstryxFilePickerSeamPickOptions, promise: AstryxSeamPromise<AstryxFilePickerSeamPickResult>) {
    pending?.let { open ->
      if (!isGone(open.activity.get())) {
        promise.resolve(unavailable("busy"))
        return
      }
      // The activity that launched it is gone and no new one delivered its result: the picker is not coming back.
      Log.d(TAG, "pick: the earlier pick's activity is gone; it resolves cancelled")
      settle(open.key, emptyList(), persist = false)
    }
    // Version 2: the calling surface's activity (the request's `rootTag`); else the current one.
    val activity = host.surfaceActivity(options.rootTag) as? ComponentActivity
    if (activity == null) {
      promise.resolve(unavailable("no-window"))
      return
    }
    val source = options.source
    val multiple = options.multiple
    val limit = options.limit.toInt()
    val media = options.media
    val key = "astryx-file-picker-${SEQUENCE.incrementAndGet()}"
    try {
      val launch: (ActivityResultLauncher<*>) -> Unit
      val attach: (ActivityResultRegistry) -> ActivityResultLauncher<*>
      when (source) {
        "photos" -> {
          val type = when (media) {
            "images" -> ActivityResultContracts.PickVisualMedia.ImageOnly
            "videos" -> ActivityResultContracts.PickVisualMedia.VideoOnly
            else -> ActivityResultContracts.PickVisualMedia.ImageAndVideo
          }
          val request = PickVisualMediaRequest.Builder().setMediaType(type).build()
          if (multiple && limit != 1) {
            // The contract needs a limit of at least 2; 0 means the platform's own maximum.
            val contract = if (limit >= 2) ActivityResultContracts.PickMultipleVisualMedia(limit) else ActivityResultContracts.PickMultipleVisualMedia()
            attach = { registry -> registry.register(key, contract) { uris -> settle(key, uris, persist = false) } }
          } else {
            attach = { registry -> registry.register(key, ActivityResultContracts.PickVisualMedia()) { uri -> settle(key, listOfNotNull(uri), persist = false) } }
          }
          @Suppress("UNCHECKED_CAST")
          launch = { launcher -> (launcher as ActivityResultLauncher<PickVisualMediaRequest>).launch(request) }
        }
        "files" -> {
          val types = mimeTypes(options.mimeTypes, options.extensions)
          attach =
              if (multiple) {
                { registry -> registry.register(key, ActivityResultContracts.OpenMultipleDocuments()) { uris -> settle(key, uris, persist = true) } }
              } else {
                { registry -> registry.register(key, ActivityResultContracts.OpenDocument()) { uri -> settle(key, listOfNotNull(uri), persist = true) } }
              }
          @Suppress("UNCHECKED_CAST")
          launch = { launcher -> (launcher as ActivityResultLauncher<Array<String>>).launch(types) }
        }
        "camera" -> {
          // Not offered on Android (see the file comment); the same `unsupported-source` as iOS without a camera or
          // without NSCameraUsageDescription, with the reason in `message`.
          promise.resolve(unavailable("unsupported-source", "No camera source on Android: the picker offers photos and files"))
          return
        }
        else -> {
          promise.resolve(unavailable("unsupported-source", "Unknown source: $source"))
          return
        }
      }
      val open = Pending(key, promise, WeakReference(activity), attach)
      pending = open
      open.launcher = attach(activity.activityResultRegistry)
      launch(open.launcher!!)
      Log.d(TAG, "pick: $source (multiple $multiple, limit $limit)")
    } catch (error: Throwable) {
      pending?.takeIf { it.key == key }?.let { release(it) }
      promise.resolve(unavailable("error", LogRedaction.result(error.message ?: error.javaClass.simpleName)))
    }
  }

  // A recreated activity: register the open pick on its registry, which delivers a result it holds for the key (the
  // result is dispatched before onResume). Nothing delivered means the result is lost: the pick resolves cancelled. The
  // engine calls this when its runtime resumes.
  fun onHostResume() {
    val open = pending ?: return
    val activity = host.currentActivity as? ComponentActivity ?: return
    if (open.activity.get() === activity) return
    Log.d(TAG, "pick: activity recreated; re-registering ${open.key}")
    open.launcher?.unregister()
    open.activity = WeakReference(activity)
    try {
      open.launcher = open.attach(activity.activityResultRegistry)
    } catch (error: Throwable) {
      Log.d(TAG, "pick: re-register failed (${error.javaClass.simpleName})")
    }
    if (pending === open) settle(open.key, emptyList(), persist = false)
  }

  private fun isGone(activity: Activity?): Boolean = activity == null || activity.isDestroyed || activity.isFinishing

  private fun release(open: Pending) {
    open.launcher?.unregister()
    open.launcher = null
    if (pending === open) pending = null
  }

  /** Resolves the pick under `key` once (a stale key, from a pick already settled, is ignored). */
  private fun settle(key: String, uris: List<Uri>, persist: Boolean) {
    val open = pending?.takeIf { it.key == key } ?: return
    release(open)
    val promise = open.promise
    if (uris.isEmpty()) {
      Log.d(TAG, "pick: cancelled")
      promise.resolve(result("cancelled", emptyList()))
      return
    }
    for (uri in uris) {
      if (persist) {
        // Keep read access across restarts when the provider allows it (most document providers do).
        try {
          context.contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
        } catch (_: SecurityException) {
        }
      }
      // A namespaced runtime may read what it picked, and nothing else of other apps' (network/AstryxProjectFiles.kt).
      AstryxProjectFiles.recordGrant(host.namespace, uri)
    }
    Log.d(TAG, "pick: picked ${uris.size}")
    // Reading a video's details opens it: off the main thread.
    Thread({ promise.resolve(result("picked", uris.map(::describe))) }, "AstryxFilePicker-describe").start()
  }

  private fun describe(uri: Uri): AstryxFilePickerSeamNativePickedFile {
    val resolver = context.contentResolver
    var name: String? = null
    var size = -1.0
    try {
      resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use { cursor ->
        if (cursor.moveToFirst()) {
          val nameIndex = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
          val sizeIndex = cursor.getColumnIndex(OpenableColumns.SIZE)
          if (nameIndex >= 0 && !cursor.isNull(nameIndex)) name = cursor.getString(nameIndex)
          if (sizeIndex >= 0 && !cursor.isNull(sizeIndex)) size = cursor.getLong(sizeIndex).toDouble()
        }
      }
    } catch (error: Throwable) {
      Log.d(TAG, "describe: ${error.javaClass.simpleName}")
    }
    val type = resolver.getType(uri) ?: ""
    val details = MediaDetails.read(resolver, uri, type)
    return AstryxFilePickerSeamNativePickedFile(
        uri = uri.toString(),
        name = name ?: uri.lastPathSegment ?: "file",
        size = size,
        type = type,
        width = details?.width,
        height = details?.height,
        duration = details?.duration,
        creationDate = details?.creationDate,
    )
  }

  private fun result(status: String, files: List<AstryxFilePickerSeamNativePickedFile>, reason: String = "", message: String = "") =
      AstryxFilePickerSeamPickResult(status = status, files = files, reason = reason, message = message)

  private fun unavailable(reason: String, message: String = "") = result("unavailable", emptyList(), reason, message)

  /** The runtime went away: the open pick resolves `cancelled`. */
  fun invalidate() {
    pending?.let { settle(it.key, emptyList(), persist = false) }
  }

  internal companion object {
    const val MODULE_VERSION = 1
    private const val TAG = "AstryxFilePicker"
    private val SEQUENCE = AtomicInteger(0)

    /** OpenDocument's filters: the media types as given, extensions through MimeTypeMap; any file when none maps. */
    fun mimeTypes(mimeTypes: List<String>, extensions: List<String>): Array<String> {
      val types = linkedSetOf<String>()
      for (type in mimeTypes) types.add(type.lowercase())
      for (extension in extensions) MimeTypeMap.getSingleton().getMimeTypeFromExtension(extension.lowercase())?.let(types::add)
      return if (types.isEmpty()) arrayOf("*/*") else types.toTypedArray()
    }
  }
}
