// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxPhotoLibrary's work on Android, behind its native seam
// (AstryxPhotoLibraryModule), with no React Native type: React Native's module (AstryxPhotoLibraryModule.kt) turns its
// values into these records, forwards, and emits the work's events; another engine calls it directly. The person's
// photos and videos, read (src/specs/photos/NativeAstryxPhotoLibrary.ts; the iOS twin is
// ios/photos/AstryxPhotoLibrary.mm). MediaStore through the ContentResolver.
//
// - Access: Android 14+ READ_MEDIA_IMAGES / READ_MEDIA_VIDEO (full) or READ_MEDIA_VISUAL_USER_SELECTED alone (limited:
//   the person's selection); Android 13 the two media reads; Android 12 and older READ_EXTERNAL_STORAGE. The app declares
//   them (the config plugin writes them when `photos` is listed); a build without them answers `unsupported` naming the
//   fix. `undetermined` until this module first showed the prompt (a flag in its preferences, as AstryxPermissions keeps);
//   then `denied`, with `canAsk` while the system still offers a rationale. `requestAccess` asks only when `canAsk`
//   (through the engine's permission prompter, AstryxModuleHost, one prompt at a time); `presentLimitedPicker` (Android 14+, limited
//   access) asks again, which shows the system's selected-photos picker.
// - `listAssets`: one MediaStore Files query per page (images and videos by MEDIA_TYPE), newest first by DATE_TAKEN, then
//   DATE_ADDED and _ID (an item without a date taken sorts after the dated ones), `pageSize + 1` rows after the cursor's
//   anchor (a keyset: the last row's sort key, so an item added or removed between pages shifts nothing) so a page knows
//   whether another follows. Ids are the item's content URI in its own collection. With `albumId` (feature `albums`) the
//   query keeps one bucket (BUCKET_ID), same order and keyset.
// - `listAlbums` (feature `albums`): the buckets (folders of media) holding items of the asked types the app can see,
//   newest first by their newest item, with their counts: one pass over BUCKET_ID and BUCKET_DISPLAY_NAME of those items
//   (MediaStore has no GROUP BY through the resolver). Every bucket is `kind: user`; Android has no smart albums.
// - `getAssetInfo` (feature `asset-info`): DISPLAY_NAME, MIME_TYPE and SIZE of the item's row.
// - `exportAssets`: one export at a time on this module's own thread, each asset in turn, into the runtime's AstryxFiles
//   cache (a hidden temporary file committed only if the cache was not cleared since the export was asked). Images:
//   `original` copies the stored bytes; `jpeg` decodes (ImageDecoder on API 28+, orientation applied; BitmapFactory with
//   EXIF rotation before) at most `maxPixels` on the longest side and writes a JPEG. Videos are copied as stored (no
//   transcoding on Android: an MP4 is an MP4; any other container keeps its own type, reported in `mimeType`).
// - Change events: a ContentObserver on the external media collections once the app can read (after its first
//   `getAccess`, `requestAccess` or `listAssets`), plus the access re-read when the app resumes; coalesced to one
//   `onLibraryChange` a second.
// - A Preview project's runtime gets `not-allowed` from every method (the photo library is the app's alone).
package org.astryx.platform.photos

import android.content.ContentResolver
import android.content.ContentUris
import android.content.Context
import android.content.pm.PackageManager
import android.database.ContentObserver
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import android.provider.MediaStore
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.util.concurrent.ConcurrentHashMap
import kotlin.math.max
import org.astryx.platform.AstryxModuleHost
import org.astryx.platform.AstryxPermissionResult
import org.astryx.platform.LogRedaction
import org.astryx.platform.seam.AstryxPhotoLibraryModuleEvents
import org.astryx.platform.seam.AstryxPhotoLibrarySeamConstants
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoAccessResult as AccessResult
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoAlbumRecord as AlbumRecord
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoAlbumRequest as AlbumRequest
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoAlbumResult as AlbumResult
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoAssetInfoRequest as InfoRequest
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoAssetInfoResult as InfoResult
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoAssetRecord as AssetRecord
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoCancelExportRequest as CancelRequest
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoCancelExportResult as CancelResult
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoExportFailure as ExportFailure
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoExportRequest as ExportRequest
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoExportResult as ExportResult
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoExportedFile as ExportedFile
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoListRequest as ListRequest
import org.astryx.platform.seam.AstryxPhotoLibrarySeamPhotoListResult as ListResult
import org.astryx.platform.seam.AstryxSeamPromise
import org.astryx.platform.seam.AstryxPhotoLibraryModule as PhotoLibrarySeam
import org.astryx.platform.storage.AstryxFilesGeneration
import org.astryx.platform.storage.StorageSpace

/**
 * AstryxPhotoLibrary's work as its native seam: any engine calls it with typed values and gets its events through
 * `eventSink`. `onLibraryChanged` runs on every library change before the event (React Native's module drops its
 * thumbnail cache there). The engine calls `onHostResume` when its runtime resumes and `invalidate` when it goes away.
 */
internal class AstryxPhotoLibraryWork(private val host: AstryxModuleHost, private val onLibraryChanged: () -> Unit = {}) : PhotoLibrarySeam {
  private val thread = HandlerThread("AstryxPhotoLibrary").apply { start() }
  private val worker = Handler(thread.looper)
  private val main = Handler(Looper.getMainLooper())
  private val exports = ConcurrentHashMap<String, Export>()
  private val preferences = host.context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
  @Volatile private var observer: ContentObserver? = null
  @Volatile private var changePending = false
  @Volatile private var lastAccess: String? = null
  @Volatile private var prompting = false

  override var eventSink: AstryxPhotoLibraryModuleEvents? = null

  override fun constants(): AstryxPhotoLibrarySeamConstants = AstryxPhotoLibrarySeamConstants(version = MODULE_VERSION.toDouble())

  override fun getAccess(promise: AstryxSeamPromise<AccessResult>) = accessWork(promise)

  override fun requestAccess(promise: AstryxSeamPromise<AccessResult>) = requestAccessWork(promise)

  override fun presentLimitedPicker(promise: AstryxSeamPromise<AccessResult>) = limitedPickerWork(promise)

  override fun listAssets(request: ListRequest, promise: AstryxSeamPromise<ListResult>) = listWork(request, promise)

  override fun listAlbums(request: AlbumRequest, promise: AstryxSeamPromise<AlbumResult>) = albumsWork(request, promise)

  override fun getAssetInfo(request: InfoRequest, promise: AstryxSeamPromise<InfoResult>) = infoWork(request, promise)

  override fun exportAssets(request: ExportRequest, promise: AstryxSeamPromise<ExportResult>) = exportWork(request, promise)

  override fun cancelExport(request: CancelRequest, promise: AstryxSeamPromise<CancelResult>) = cancelWork(request, promise)

  private class Export(val requestId: String) {
    @Volatile var cancelled: Boolean = false
  }

  // ---- Access ------------------------------------------------------------------------------------------------------------

  private val sdk: Int
    get() = Build.VERSION.SDK_INT

  private fun isProject(): Boolean = !host.isApp

  private fun declared(): Boolean {
    val context = host.context
    val requested =
        try {
          @Suppress("DEPRECATION")
          context.packageManager.getPackageInfo(context.packageName, PackageManager.GET_PERMISSIONS).requestedPermissions?.toSet() ?: emptySet()
        } catch (error: Exception) {
          emptySet()
        }
    // The read this API level needs (Android 14's partial grant is optional: without it the person grants all or nothing).
    return PhotoPages.readPermissions(sdk).filter { it != PhotoPages.READ_MEDIA_VISUAL_USER_SELECTED }.all { it in requested }
  }

  private fun currentAccess(): PhotoPages.Access {
    val context = host.context
    val granted = PhotoPages.readPermissions(sdk).filter { ContextCompat.checkSelfPermission(context, it) == PackageManager.PERMISSION_GRANTED }.toSet()
    val activity = host.currentActivity
    val rationale = activity != null && PhotoPages.readPermissions(sdk).any { ActivityCompat.shouldShowRequestPermissionRationale(activity, it) }
    return PhotoPages.access(sdk, granted, rationale, preferences.getBoolean(ASKED, false))
  }

  private fun canRead(): Boolean = currentAccess().access.let { it == "full" || it == "limited" }

  private fun accessAnswer(): AccessResult {
    val access = currentAccess()
    return AccessResult(status = "ok", reason = "", message = "", access = access.access, canAsk = access.canAsk)
  }

  private fun accessFailure(reason: String, message: String): AccessResult =
      AccessResult(status = "error", reason = reason, message = message, access = if (isProject()) "denied" else currentAccess().access, canAsk = false)

  private fun notAllowed(): String = "A Preview project may not read the photo library"

  private fun notDeclared(): String = "The app's manifest does not declare ${PhotoPages.readPermissions(sdk).first()}: list `photos` in the config plugin's capabilities"

  private fun accessWork(promise: AstryxSeamPromise<AccessResult>) {
    if (isProject()) return promise.resolve(accessFailure("not-allowed", notAllowed()))
    if (!declared()) return promise.resolve(accessFailure("unsupported", notDeclared()))
    startObservingIfReadable()
    promise.resolve(accessAnswer())
  }

  private fun requestAccessWork(promise: AstryxSeamPromise<AccessResult>) {
    if (isProject()) return promise.resolve(accessFailure("not-allowed", notAllowed()))
    if (!declared()) return promise.resolve(accessFailure("unsupported", notDeclared()))
    if (!currentAccess().canAsk) {
      startObservingIfReadable()
      return promise.resolve(accessAnswer())
    }
    prompt(promise)
  }

  private fun limitedPickerWork(promise: AstryxSeamPromise<AccessResult>) {
    if (isProject()) return promise.resolve(accessFailure("not-allowed", notAllowed()))
    if (sdk < 34) return promise.resolve(accessFailure("unsupported", "The selected-photos picker needs Android 14"))
    if (!declared()) return promise.resolve(accessFailure("unsupported", notDeclared()))
    if (currentAccess().access != "limited") return promise.resolve(accessFailure("invalid-option", "The picker changes a limited selection: access is not limited"))
    // Asking again with only a partial grant shows the system's picker of the selection.
    prompt(promise)
  }

  /** The system prompt for this API level's reads, through the current activity; resolves the access after. */
  private fun prompt(promise: AstryxSeamPromise<AccessResult>) {
    val prompter = host.permissionPrompter() ?: return promise.resolve(accessFailure("unavailable", "No activity to show the prompt over"))
    synchronized(this) {
      if (prompting) return promise.resolve(accessFailure("invalid-option", "A photo access prompt is already showing"))
      prompting = true
    }
    preferences.edit().putBoolean(ASKED, true).apply()
    val listener = AstryxPermissionResult { requestCode, _, _ ->
      if (requestCode != REQUEST_CODE) return@AstryxPermissionResult false
      synchronized(this) { prompting = false }
      lastAccess = currentAccess().access
      startObservingIfReadable()
      promise.resolve(accessAnswer())
      true
    }
    main.post {
      try {
        prompter.request(PhotoPages.readPermissions(sdk).toTypedArray(), REQUEST_CODE, listener)
      } catch (error: Exception) {
        synchronized(this) { prompting = false }
        promise.resolve(accessFailure("error", LogRedaction.result(error.javaClass.simpleName)))
      }
    }
  }

  // ---- Change events -----------------------------------------------------------------------------------------------------

  private fun startObservingIfReadable() {
    if (lastAccess == null) lastAccess = currentAccess().access
    if (observer != null || !canRead()) return
    synchronized(this) {
      if (observer != null) return
      val next =
          object : ContentObserver(worker) {
            override fun onChange(selfChange: Boolean) {
              changed("library")
            }
          }
      val resolver = host.context.contentResolver
      resolver.registerContentObserver(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, true, next)
      resolver.registerContentObserver(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, true, next)
      observer = next
    }
  }

  private fun changed(reason: String) {
    onLibraryChanged()
    synchronized(this) {
      if (changePending) return
      changePending = true
    }
    main.postDelayed(
        {
          synchronized(this) { changePending = false }
          eventSink?.onLibraryChange(reason)
        },
        COALESCE_MS)
  }

  /** The engine's runtime resumed: the access is read again (a change in Settings is reported). */
  fun onHostResume() {
    val now = currentAccess().access
    val before = lastAccess
    lastAccess = now
    if (before != null && before != now) {
      changed("access")
      startObservingIfReadable()
    }
  }

  // ---- Listing -----------------------------------------------------------------------------------------------------------

  private fun listWork(request: ListRequest, promise: AstryxSeamPromise<ListResult>) {
    if (isProject()) return promise.resolve(listFailure("not-allowed", notAllowed()))
    if (!declared()) return promise.resolve(listFailure("unsupported", notDeclared()))
    val pageSize = request.pageSize
    if (!(pageSize >= 1.0 && pageSize == Math.floor(pageSize) && pageSize < Int.MAX_VALUE)) return promise.resolve(listFailure("invalid-option", "pageSize: a whole number from 1"))
    val anchor =
        when (val parsed = PhotoPages.parse(request.cursor)) {
          PhotoPages.Parsed.Newest -> null
          PhotoPages.Parsed.Invalid -> return promise.resolve(listFailure("invalid-option", "cursor: a nextCursor this module answered"))
          is PhotoPages.Parsed.After -> parsed.anchor
        }
    val types = mutableSetOf<String>()
    for (type in request.mediaTypes) {
      if (type != "image" && type != "video") return promise.resolve(listFailure("invalid-option", "mediaTypes: $type"))
      types.add(type)
    }
    if (types.isEmpty()) types.addAll(listOf("image", "video"))
    val albumId = request.albumId ?: ""
    if (albumId.isNotEmpty() && albumId.toLongOrNull() == null) return promise.resolve(listFailure("not-found", "No album of that id is visible to the app"))
    if (!canRead()) return promise.resolve(listFailure("denied", "The app has no photo access"))
    startObservingIfReadable()
    worker.post {
      try {
        // An album id this module answered names a bucket that holds a photo or video the app can see; any other is not-found.
        if (albumId.isNotEmpty() && !bucketExists(albumId)) return@post promise.resolve(listFailure("not-found", "No album of that id is visible to the app"))
        promise.resolve(page(anchor, pageSize.toInt(), types, albumId.ifEmpty { null }))
      } catch (error: SecurityException) {
        promise.resolve(listFailure("denied", LogRedaction.result(error.message ?: "The app has no photo access")))
      } catch (error: Exception) {
        promise.resolve(listFailure("error", LogRedaction.result(error.message ?: "The library could not be read")))
      }
    }
  }

  /** Whether a bucket holds at least one photo or video the app can see. */
  private fun bucketExists(albumId: String): Boolean {
    val selection = "${mediaTypeSelection(setOf("image", "video"))} AND ${MediaStore.Images.ImageColumns.BUCKET_ID} = ?"
    val resolver = host.context.contentResolver
    val collection = MediaStore.Files.getContentUri("external")
    val cursor =
        if (sdk >= Build.VERSION_CODES.O) {
          resolver.query(
              collection,
              arrayOf(MediaStore.MediaColumns._ID),
              Bundle().apply {
                putString(ContentResolver.QUERY_ARG_SQL_SELECTION, selection)
                putStringArray(ContentResolver.QUERY_ARG_SQL_SELECTION_ARGS, arrayOf(albumId))
                putInt(ContentResolver.QUERY_ARG_LIMIT, 1)
              },
              null)
        } else {
          resolver.query(collection, arrayOf(MediaStore.MediaColumns._ID), selection, arrayOf(albumId), "${MediaStore.MediaColumns._ID} LIMIT 1")
        }
    return cursor?.use { it.moveToFirst() } ?: false
  }

  private fun mediaTypeSelection(types: Set<String>): String {
    val mediaTypes = buildList {
      if ("image" in types) add(MediaStore.Files.FileColumns.MEDIA_TYPE_IMAGE)
      if ("video" in types) add(MediaStore.Files.FileColumns.MEDIA_TYPE_VIDEO)
    }
    return "${MediaStore.Files.FileColumns.MEDIA_TYPE} IN (${mediaTypes.joinToString(",")})"
  }

  private fun page(anchor: PhotoPages.Anchor?, pageSize: Int, types: Set<String>, albumId: String?): ListResult {
    val collection = MediaStore.Files.getContentUri("external")
    val keyset = anchor?.let { PhotoPages.after(it) }
    val album = albumId?.let { " AND ${MediaStore.Images.ImageColumns.BUCKET_ID} = ?" } ?: ""
    val selection = mediaTypeSelection(types) + album + (keyset?.let { " AND ${it.first}" } ?: "")
    val selectionArgs = (listOfNotNull(albumId) + (keyset?.second ?: emptyList())).takeIf { it.isNotEmpty() }?.toTypedArray()
    val order = PhotoPages.ORDER
    val projection =
        arrayOf(
            MediaStore.MediaColumns._ID,
            MediaStore.Files.FileColumns.MEDIA_TYPE,
            MediaStore.MediaColumns.WIDTH,
            MediaStore.MediaColumns.HEIGHT,
            MediaStore.MediaColumns.DATE_TAKEN,
            MediaStore.MediaColumns.DATE_ADDED,
            MediaStore.MediaColumns.DURATION,
            MediaStore.MediaColumns.ORIENTATION,
        )
    val limit = pageSize + 1
    val resolver = host.context.contentResolver
    val cursor =
        if (sdk >= Build.VERSION_CODES.O) {
          val args =
              Bundle().apply {
                putString(ContentResolver.QUERY_ARG_SQL_SELECTION, selection)
                if (selectionArgs != null) putStringArray(ContentResolver.QUERY_ARG_SQL_SELECTION_ARGS, selectionArgs)
                putString(ContentResolver.QUERY_ARG_SQL_SORT_ORDER, order)
                putInt(ContentResolver.QUERY_ARG_LIMIT, limit)
              }
          resolver.query(collection, projection, args, null)
        } else {
          resolver.query(collection, projection, selection, selectionArgs, "$order LIMIT $limit")
        }
    val assets = ArrayList<AssetRecord>()
    var rows = 0
    var last: PhotoPages.Anchor? = null
    cursor?.use {
      val id = it.getColumnIndexOrThrow(MediaStore.MediaColumns._ID)
      val type = it.getColumnIndexOrThrow(MediaStore.Files.FileColumns.MEDIA_TYPE)
      val width = it.getColumnIndexOrThrow(MediaStore.MediaColumns.WIDTH)
      val height = it.getColumnIndexOrThrow(MediaStore.MediaColumns.HEIGHT)
      val taken = it.getColumnIndexOrThrow(MediaStore.MediaColumns.DATE_TAKEN)
      val added = it.getColumnIndexOrThrow(MediaStore.MediaColumns.DATE_ADDED)
      val duration = it.getColumnIndexOrThrow(MediaStore.MediaColumns.DURATION)
      val orientation = it.getColumnIndexOrThrow(MediaStore.MediaColumns.ORIENTATION)
      while (it.moveToNext()) {
        rows += 1
        if (rows > pageSize) break
        val video = it.getInt(type) == MediaStore.Files.FileColumns.MEDIA_TYPE_VIDEO
        val base = if (video) MediaStore.Video.Media.EXTERNAL_CONTENT_URI else MediaStore.Images.Media.EXTERNAL_CONTENT_URI
        val uri = ContentUris.withAppendedId(base, it.getLong(id))
        // MediaStore stores the sensor's size: a quarter-turned photo is reported as the person sees it.
        val turned = !video && (it.getInt(orientation) == 90 || it.getInt(orientation) == 270)
        val w = if (it.isNull(width)) 0 else it.getInt(width)
        val h = if (it.isNull(height)) 0 else it.getInt(height)
        val takenValue = if (it.isNull(taken)) null else it.getLong(taken)
        val addedValue = if (it.isNull(added)) 0L else it.getLong(added)
        last = PhotoPages.Anchor(takenValue, addedValue, it.getLong(id))
        val date = if (takenValue != null && takenValue > 0) takenValue.toDouble() else if (!it.isNull(added)) addedValue * 1000.0 else -1.0
        assets.add(
            AssetRecord(
                idField = uri.toString(),
                mediaType = if (video) "video" else "image",
                width = (if (turned) h else w).toDouble(),
                height = (if (turned) w else h).toDouble(),
                creationDate = date,
                duration = if (video && !it.isNull(duration)) it.getLong(duration) / 1000.0 else 0.0,
            ))
      }
    }
    return ListResult(status = "ok", reason = "", message = "", assets = assets, nextCursor = PhotoPages.nextCursor(last, pageSize, rows))
  }

  // ---- Albums and asset info ---------------------------------------------------------------------------------------------

  private fun albumsWork(request: AlbumRequest, promise: AstryxSeamPromise<AlbumResult>) {
    val failure = { reason: String, message: String -> AlbumResult(status = "error", reason = reason, message = message, albums = emptyList()) }
    if (isProject()) return promise.resolve(failure("not-allowed", notAllowed()))
    if (!declared()) return promise.resolve(failure("unsupported", notDeclared()))
    val types = mutableSetOf<String>()
    for (type in request.mediaTypes) {
      if (type != "image" && type != "video") return promise.resolve(failure("invalid-option", "mediaTypes: $type"))
      types.add(type)
    }
    if (types.isEmpty()) types.addAll(listOf("image", "video"))
    if (!canRead()) return promise.resolve(failure("denied", "The app has no photo access"))
    startObservingIfReadable()
    worker.post {
      try {
        // Newest first, so the first row of each bucket orders the buckets by their newest item.
        val rows = mutableListOf<Pair<Long?, String?>>()
        host.context.contentResolver
            .query(
                MediaStore.Files.getContentUri("external"),
                arrayOf(MediaStore.Images.ImageColumns.BUCKET_ID, MediaStore.Images.ImageColumns.BUCKET_DISPLAY_NAME),
                mediaTypeSelection(types),
                null,
                PhotoPages.ORDER,
            )
            ?.use {
              val id = it.getColumnIndexOrThrow(MediaStore.Images.ImageColumns.BUCKET_ID)
              val name = it.getColumnIndexOrThrow(MediaStore.Images.ImageColumns.BUCKET_DISPLAY_NAME)
              while (it.moveToNext()) rows.add(Pair(if (it.isNull(id)) null else it.getLong(id), if (it.isNull(name)) null else it.getString(name)))
            }
        val albums = PhotoPages.buckets(rows.asSequence()).map { AlbumRecord(idField = it.id.toString(), title = it.title, kind = "user", count = it.count.toDouble()) }
        promise.resolve(AlbumResult(status = "ok", reason = "", message = "", albums = albums))
      } catch (error: SecurityException) {
        promise.resolve(failure("denied", LogRedaction.result(error.message ?: "The app has no photo access")))
      } catch (error: Exception) {
        promise.resolve(failure("error", LogRedaction.result(error.message ?: "The library could not be read")))
      }
    }
  }

  private fun infoWork(request: InfoRequest, promise: AstryxSeamPromise<InfoResult>) {
    val id = request.idField
    val failure = { reason: String, message: String -> InfoResult(status = "error", reason = reason, message = message, idField = id, name = "", mimeType = "", size = -1.0) }
    if (isProject()) return promise.resolve(failure("not-allowed", notAllowed()))
    if (!declared()) return promise.resolve(failure("unsupported", notDeclared()))
    if (id.isEmpty()) return promise.resolve(failure("invalid-option", "id: an asset id listAssets answered"))
    val uri = Uri.parse(id)
    if (uri.scheme != ContentResolver.SCHEME_CONTENT || uri.authority != MediaStore.AUTHORITY) return promise.resolve(failure("not-found", "No asset of that id is visible to the app"))
    if (!canRead()) return promise.resolve(failure("denied", "The app has no photo access"))
    worker.post {
      try {
        val answer =
            host.context.contentResolver
                .query(uri, arrayOf(MediaStore.MediaColumns.DISPLAY_NAME, MediaStore.MediaColumns.MIME_TYPE, MediaStore.MediaColumns.SIZE), null, null, null)
                ?.use {
                  if (!it.moveToFirst()) return@use null
                  val name = it.getColumnIndexOrThrow(MediaStore.MediaColumns.DISPLAY_NAME)
                  val mime = it.getColumnIndexOrThrow(MediaStore.MediaColumns.MIME_TYPE)
                  val size = it.getColumnIndexOrThrow(MediaStore.MediaColumns.SIZE)
                  InfoResult(
                      status = "ok",
                      reason = "",
                      message = "",
                      idField = id,
                      name = if (it.isNull(name)) "" else it.getString(name),
                      mimeType = if (it.isNull(mime)) "" else it.getString(mime),
                      size = if (it.isNull(size)) -1.0 else it.getLong(size).toDouble(),
                  )
                }
        promise.resolve(answer ?: failure("not-found", "No asset of that id is visible to the app"))
      } catch (error: SecurityException) {
        promise.resolve(failure("not-found", "No asset of that id is visible to the app"))
      } catch (error: Exception) {
        promise.resolve(failure("error", LogRedaction.result(error.message ?: "The asset could not be read")))
      }
    }
  }

  private fun listFailure(reason: String, message: String): ListResult = ListResult(status = "error", reason = reason, message = message, assets = emptyList(), nextCursor = "")

  // ---- Export ------------------------------------------------------------------------------------------------------------

  private fun exportWork(request: ExportRequest, promise: AstryxSeamPromise<ExportResult>) {
    if (isProject()) return promise.resolve(exportFailure("not-allowed", notAllowed()))
    val requestId = request.requestId
    val format = request.format
    val maxPixels = request.maxPixels
    val quality = request.quality
    val ids = request.ids.filter { it.isNotEmpty() }
    if (requestId.isEmpty()) return promise.resolve(exportFailure("invalid-option", "A requestId"))
    if (ids.isEmpty()) return promise.resolve(exportFailure("invalid-option", "ids: one or more asset ids"))
    if (format != "jpeg" && format != "original") return promise.resolve(exportFailure("invalid-option", "format: jpeg or original"))
    if (!(maxPixels >= 0.0 && maxPixels == Math.floor(maxPixels) && maxPixels < Int.MAX_VALUE)) return promise.resolve(exportFailure("invalid-option", "maxPixels: a whole number from 0"))
    if (!(quality >= 0.0 && quality <= 1.0)) return promise.resolve(exportFailure("invalid-option", "quality: 0 to 1"))
    if (!declared()) return promise.resolve(exportFailure("unsupported", notDeclared()))
    if (!canRead()) return promise.resolve(exportFailure("denied", "The app has no photo access"))
    val namespace = host.namespace
    if (StorageSpace.isUnbound(namespace)) return promise.resolve(exportFailure("unavailable", "This runtime has no storage namespace"))
    val job = Export(requestId)
    if (exports.putIfAbsent(requestId, job) != null) return promise.resolve(exportFailure("invalid-option", "An export of that requestId is still running"))
    // Read on the storage thread, where AstryxFiles' clear bumps it, in JavaScript's call order: a clear called after this
    // export drops what it writes.
    StorageSpace.execute {
      val generation = AstryxFilesGeneration.current(namespace)
      worker.post {
        val files = ArrayList<ExportedFile>()
        val failures = ArrayList<ExportFailure>()
        ids.forEachIndexed { index, id ->
          if (job.cancelled) {
            failures.add(itemFailure(id, "cancelled", "Cancelled").failure)
            return@forEachIndexed
          }
          when (val outcome = exportOne(job, id, index, ids.size, format, maxPixels.toInt(), quality, namespace, generation)) {
            is Outcome.Written -> files.add(outcome.file)
            is Outcome.Failed -> failures.add(outcome.failure)
          }
        }
        exports.remove(requestId)
        val status = if (job.cancelled) "cancelled" else "ok"
        promise.resolve(ExportResult(status = status, reason = if (job.cancelled) "cancelled" else "", message = if (job.cancelled) "Cancelled" else "", files = files, failures = failures))
      }
    }
  }

  private fun cancelWork(request: CancelRequest, promise: AstryxSeamPromise<CancelResult>) {
    val requestId = request.requestId
    val job = exports[requestId] ?: return promise.resolve(CancelResult(status = "error", reason = "not-found", message = "No export $requestId"))
    job.cancelled = true
    promise.resolve(CancelResult(status = "ok", reason = "", message = ""))
  }

  /** One asset's export: the written file, or why it was not written. */
  private sealed interface Outcome {
    class Written(val file: ExportedFile) : Outcome

    class Failed(val failure: ExportFailure) : Outcome
  }

  private class Item(val uri: Uri, val video: Boolean, val mimeType: String, val size: Long, val modified: Long, val width: Int, val height: Int)

  /** The asset behind an id, if the app can see it. */
  private fun item(id: String): Item? {
    val uri = Uri.parse(id)
    if (uri.scheme != ContentResolver.SCHEME_CONTENT || uri.authority != MediaStore.AUTHORITY) return null
    val projection = arrayOf(MediaStore.MediaColumns.MIME_TYPE, MediaStore.MediaColumns.SIZE, MediaStore.MediaColumns.DATE_MODIFIED, MediaStore.MediaColumns.WIDTH, MediaStore.MediaColumns.HEIGHT)
    host.context.contentResolver.query(uri, projection, null, null, null)?.use {
      if (!it.moveToFirst()) return null
      val mime = it.getString(0) ?: ""
      return Item(uri, video = mime.startsWith("video/") || uri.path?.contains("/video/") == true, mimeType = mime, size = if (it.isNull(1)) -1 else it.getLong(1), modified = if (it.isNull(2)) 0 else it.getLong(2), width = if (it.isNull(3)) 0 else it.getInt(3), height = if (it.isNull(4)) 0 else it.getInt(4))
    }
    return null
  }

  private fun exportOne(job: Export, id: String, index: Int, count: Int, format: String, maxPixels: Int, quality: Double, namespace: String, generation: Long): Outcome {
    val item =
        try {
          item(id)
        } catch (error: SecurityException) {
          null
        } ?: return itemFailure(id, "missing", "No such asset, or not visible to this app")
    var last = 0L
    val progress = { fraction: Double ->
      val now = System.currentTimeMillis()
      if (fraction >= 1.0 || now - last >= PROGRESS_MS) {
        last = now
        eventSink?.onExportProgress(job.requestId, id, index.toDouble(), count.toDouble(), fraction.coerceIn(0.0, 1.0))
      }
    }
    val directory = StorageSpace.filesCacheDir(host.context, namespace)
    return try {
      if (item.video || format == "original") copyOriginal(job, id, item, directory, format, maxPixels, quality, namespace, generation, progress)
      else encodeJpeg(job, id, item, directory, maxPixels, quality, namespace, generation, progress)
    } catch (error: SecurityException) {
      itemFailure(id, "missing", LogRedaction.result(error.message ?: "Not visible to this app"))
    } catch (error: IOException) {
      itemFailure(id, StorageSpace.ioReason(error).let { if (it == "no-space") it else "io" }, LogRedaction.result(error.message ?: "The file could not be written"))
    } catch (error: OutOfMemoryError) {
      itemFailure(id, "error", "No memory to decode this image at that size")
    } catch (error: Exception) {
      itemFailure(id, "unreadable", LogRedaction.result(error.message ?: "The asset could not be read"))
    }
  }

  /** The stored bytes, streamed (videos always: no transcoding on Android). */
  private fun copyOriginal(job: Export, id: String, item: Item, directory: File, format: String, maxPixels: Int, quality: Double, namespace: String, generation: Long, progress: (Double) -> Unit): Outcome {
    val mime = item.mimeType.ifEmpty { host.context.contentResolver.getType(item.uri) ?: if (item.video) "video/mp4" else "image/jpeg" }
    val name = PhotoPages.exportName(id, item.modified, format, maxPixels, quality, PhotoPages.extensionFor(mime, item.video))
    val temporary = AstryxFilesGeneration.temporaryFile(directory, name)
    var copied = 0L
    val input = host.context.contentResolver.openInputStream(item.uri) ?: return itemFailure(id, "unreadable", "The provider has no such file")
    try {
      input.use { source ->
        FileOutputStream(temporary).use { out ->
          val buffer = ByteArray(BUFFER)
          while (true) {
            if (job.cancelled) break
            val read = source.read(buffer)
            if (read < 0) break
            out.write(buffer, 0, read)
            copied += read
            progress(PhotoPages.fraction(copied, item.size))
          }
        }
      }
    } catch (error: IOException) {
      temporary.delete()
      throw error
    }
    if (job.cancelled) {
      temporary.delete()
      return itemFailure(id, "cancelled", "Cancelled")
    }
    progress(1.0)
    return commit(id, temporary, File(directory, name), mime, item.video, item.width, item.height, copied, namespace, generation)
  }

  /** An image as an upright JPEG, its longest side at most `maxPixels` (0 = full size). */
  private fun encodeJpeg(job: Export, id: String, item: Item, directory: File, maxPixels: Int, quality: Double, namespace: String, generation: Long, progress: (Double) -> Unit): Outcome {
    val resolver = host.context.contentResolver
    var bitmap: Bitmap? = null
    try {
      bitmap =
          if (sdk >= Build.VERSION_CODES.P) {
            ImageDecoder.decodeBitmap(ImageDecoder.createSource(resolver, item.uri)) { decoder, info, _ ->
              val (w, h) = PhotoPages.boundedSize(info.size.width, info.size.height, maxPixels)
              decoder.setTargetSize(w, h)
              decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
            }
          } else {
            decodeLegacy(resolver, item.uri, maxPixels)
          }
      val decoded = bitmap ?: return itemFailure(id, "unreadable", "The image could not be decoded")
      if (job.cancelled) return itemFailure(id, "cancelled", "Cancelled")
      progress(0.5)
      val name = PhotoPages.exportName(id, item.modified, "jpeg", maxPixels, quality, "jpg")
      val temporary = AstryxFilesGeneration.temporaryFile(directory, name)
      try {
        FileOutputStream(temporary).use { out -> if (!decoded.compress(Bitmap.CompressFormat.JPEG, (quality * 100).toInt().coerceIn(0, 100), out)) throw IOException("The JPEG encoder failed") }
      } catch (error: IOException) {
        temporary.delete()
        throw error
      }
      if (job.cancelled) {
        temporary.delete()
        return itemFailure(id, "cancelled", "Cancelled")
      }
      progress(1.0)
      return commit(id, temporary, File(directory, name), "image/jpeg", false, decoded.width, decoded.height, temporary.length(), namespace, generation)
    } finally {
      bitmap?.recycle()
    }
  }

  /** API 24–27: a sampled BitmapFactory decode, scaled to the bound and turned upright from its EXIF orientation. */
  private fun decodeLegacy(resolver: ContentResolver, uri: Uri, maxPixels: Int): Bitmap? {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null
    var sample = 1
    if (maxPixels > 0) while (max(bounds.outWidth, bounds.outHeight) / (sample * 2) >= maxPixels) sample *= 2
    val raw = resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = sample }) } ?: return null
    val degrees =
        resolver.openInputStream(uri)?.use {
          when (ExifInterface(it).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)) {
            ExifInterface.ORIENTATION_ROTATE_90 -> 90f
            ExifInterface.ORIENTATION_ROTATE_180 -> 180f
            ExifInterface.ORIENTATION_ROTATE_270 -> 270f
            else -> 0f
          }
        } ?: 0f
    val (w, h) = PhotoPages.boundedSize(raw.width, raw.height, maxPixels)
    val matrix = Matrix().apply {
      postScale(w.toFloat() / raw.width, h.toFloat() / raw.height)
      if (degrees != 0f) postRotate(degrees)
    }
    val upright = Bitmap.createBitmap(raw, 0, 0, raw.width, raw.height, matrix, true)
    if (upright !== raw) raw.recycle()
    return upright
  }

  private fun commit(id: String, temporary: File, destination: File, mimeType: String, video: Boolean, width: Int, height: Int, size: Long, namespace: String, generation: Long): Outcome {
    if (!AstryxFilesGeneration.commitIf(namespace, generation, temporary, destination)) return itemFailure(id, "cancelled", "The cache was cleared while the export ran")
    return Outcome.Written(
        ExportedFile(
            idField = id,
            uri = Uri.fromFile(destination).toString(),
            name = destination.name,
            mimeType = mimeType,
            mediaType = if (video) "video" else "image",
            width = width.toDouble(),
            height = height.toDouble(),
            size = size.toDouble(),
        ))
  }

  private fun itemFailure(id: String, reason: String, message: String): Outcome.Failed = Outcome.Failed(ExportFailure(idField = id, reason = reason, message = message))

  private fun exportFailure(reason: String, message: String): ExportResult = ExportResult(status = "error", reason = reason, message = message, files = emptyList(), failures = emptyList())

  /** The engine's runtime is going away: running exports are cancelled, the observer goes, the work thread ends. */
  fun invalidate() {
    exports.values.forEach { it.cancelled = true }
    observer?.let { host.context.contentResolver.unregisterContentObserver(it) }
    observer = null
    thread.quitSafely()
  }

  internal companion object {
    const val MODULE_VERSION = 1
    private const val PREFERENCES = "astryx_photo_library"
    private const val ASKED = "asked"
    private const val REQUEST_CODE = 0x5048
    private const val COALESCE_MS = 1000L
    private const val PROGRESS_MS = 100L
    private const val BUFFER = 64 * 1024
  }
}
