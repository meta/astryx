// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxFiles' work behind its native seam (the generated AstryxFilesModule interface),
// with no engine type: the runtime's file cache (`<cacheDir>/AstryxFiles/<namespace>/<name>`, the namespace its
// AstryxModuleHost's), on the one storage thread; downloads into it (OkHttp through the namespace's client, progress
// through the engine's event sink); bundled asset reads; and exports (the system's create-document picker or the share
// sheet, over the calling surface's activity). The engine calls `invalidate` when its runtime goes away (an open export
// settles `cancelled`).
package org.astryx.platform.storage

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.util.Base64
import android.webkit.MimeTypeMap
import androidx.activity.ComponentActivity
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.FileProvider
import java.io.File
import java.io.IOException
import java.io.InterruptedIOException
import java.net.SocketTimeoutException
import java.net.URL
import java.util.UUID
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import okhttp3.Call
import okhttp3.CookieJar
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.Request
import org.astryx.platform.AstryxMainThread
import org.astryx.platform.AstryxModuleHost
import org.astryx.platform.LogRedaction
import org.astryx.platform.network.AstryxCrossOriginRule
import org.astryx.platform.network.AstryxProjectNetworking
import org.astryx.platform.network.AstryxProjectFiles
import org.astryx.platform.seam.AstryxFilesModule as FilesSeam
import org.astryx.platform.seam.AstryxFilesModuleEvents
import org.astryx.platform.seam.AstryxFilesSeamBundledAssetRequest
import org.astryx.platform.seam.AstryxFilesSeamBundledAssetResult
import org.astryx.platform.seam.AstryxFilesSeamCacheClearRequest
import org.astryx.platform.seam.AstryxFilesSeamCacheEntry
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
import org.astryx.platform.seam.AstryxFilesSeamConstants
import org.astryx.platform.seam.AstryxFilesSeamDownloadRequest
import org.astryx.platform.seam.AstryxFilesSeamDownloadResult
import org.astryx.platform.seam.AstryxFilesSeamExportRequest
import org.astryx.platform.seam.AstryxFilesSeamExportResult
import org.astryx.platform.seam.AstryxSeamPromise

/** AstryxFiles' work as its native seam: any engine calls it with typed values and takes download progress through `eventSink`. */
internal class AstryxFilesWork(private val host: AstryxModuleHost) : FilesSeam {
  private val context
    get() = host.context

  /** Where download progress goes: the engine sets it. */
  override var eventSink: AstryxFilesModuleEvents? = null

  override fun constants(): AstryxFilesSeamConstants = AstryxFilesSeamConstants(version = MODULE_VERSION.toDouble())

  override fun writeCache(request: AstryxFilesSeamCacheWriteRequest, promise: AstryxSeamPromise<AstryxFilesSeamCacheWriteResult>) = writeCacheWork(request, promise)

  override fun readCache(request: AstryxFilesSeamCacheNameRequest, promise: AstryxSeamPromise<AstryxFilesSeamCacheReadResult>) = readCacheWork(request, promise)

  override fun removeCache(request: AstryxFilesSeamCacheNameRequest, promise: AstryxSeamPromise<AstryxFilesSeamCacheWriteResult>) = removeCacheWork(request, promise)

  override fun exportFile(request: AstryxFilesSeamExportRequest, promise: AstryxSeamPromise<AstryxFilesSeamExportResult>) = exportFileWork(request, promise)

  override fun downloadToCache(request: AstryxFilesSeamDownloadRequest, promise: AstryxSeamPromise<AstryxFilesSeamDownloadResult>) = downloadToCacheWork(request, promise)

  override fun listCache(request: AstryxFilesSeamCacheListRequest, promise: AstryxSeamPromise<AstryxFilesSeamCacheListResult>) = listCacheWork(request, promise)

  override fun trimCache(request: AstryxFilesSeamCacheTrimRequest, promise: AstryxSeamPromise<AstryxFilesSeamCacheTrimResult>) = trimCacheWork(request, promise)

  override fun clearCache(request: AstryxFilesSeamCacheClearRequest, promise: AstryxSeamPromise<AstryxFilesSeamCacheTrimResult>) = clearCacheWork(request, promise)

  override fun cancelDownload(request: AstryxFilesSeamCancelDownloadRequest, promise: AstryxSeamPromise<AstryxFilesSeamCancelDownloadResult>) = cancelDownloadWork(request, promise)

  override fun readBundledAsset(request: AstryxFilesSeamBundledAssetRequest, promise: AstryxSeamPromise<AstryxFilesSeamBundledAssetResult>) = readBundledAssetWork(request, promise)

  private var exporting: AstryxSeamPromise<AstryxFilesSeamExportResult>? = null
  private var launcher: ActivityResultLauncher<String>? = null

  private val cacheDirectory: File
    get() = StorageSpace.filesCacheDir(context, host.namespace)

  // Not starting with a dot: hidden names are the module's own in-progress downloads (and `.`, `..`).
  private fun validName(name: String?): Boolean = !name.isNullOrEmpty() && !name.startsWith('.') && !name.contains('/') && !name.contains('\u0000')

  private fun writeCacheWork(request: AstryxFilesSeamCacheWriteRequest, promise: AstryxSeamPromise<AstryxFilesSeamCacheWriteResult>) =
      StorageSpace.runSeam(promise) {
        val name: String? = request.name
        if (!validName(name)) return@runSeam writeResult("error", "", 0, "invalid-name", "A file name, without a path, not starting with a dot")
        val data = request.data
        val bytes =
            if (request.encoding == "base64") {
              try {
                Base64.decode(data, Base64.DEFAULT)
              } catch (error: IllegalArgumentException) {
                return@runSeam writeResult("error", "", 0, "invalid-data", "Not base64")
              }
            } else {
              data.toByteArray(Charsets.UTF_8)
            }
        try {
          cacheDirectory.mkdirs()
          val file = File(cacheDirectory, name!!)
          val atomic = android.util.AtomicFile(file)
          val stream = atomic.startWrite()
          try {
            stream.write(bytes)
            atomic.finishWrite(stream)
          } catch (error: IOException) {
            atomic.failWrite(stream)
            throw error
          }
          writeResult("ok", Uri.fromFile(file).toString(), bytes.size)
        } catch (error: IOException) {
          writeResult("error", "", 0, StorageSpace.ioReason(error), LogRedaction.result(error.message))
        }
      }

  private fun readCacheWork(request: AstryxFilesSeamCacheNameRequest, promise: AstryxSeamPromise<AstryxFilesSeamCacheReadResult>) =
      StorageSpace.runSeam(promise) {
        val name: String? = request.name
        if (!validName(name)) return@runSeam AstryxFilesSeamCacheReadResult(status = "error", data = "", uri = "", reason = "invalid-name", message = "A file name, without a path, not starting with a dot")
        val file = File(cacheDirectory, name!!)
        if (!file.exists()) return@runSeam AstryxFilesSeamCacheReadResult(status = "missing", data = "", uri = "", reason = "", message = "")
        val bytes = file.readBytes()
        val data = if (request.encoding == "base64") Base64.encodeToString(bytes, Base64.NO_WRAP) else bytes.toString(Charsets.UTF_8)
        file.setLastModified(System.currentTimeMillis())
        AstryxFilesSeamCacheReadResult(status = "found", data = data, uri = Uri.fromFile(file).toString(), reason = "", message = "")
      }

  // Version 4: a file the running bundle ships (BundledAsset.kt: the routes and the project boundary), on a pool of its
  // own so a large asset does not hold the storage thread.
  private fun readBundledAssetWork(request: AstryxFilesSeamBundledAssetRequest, promise: AstryxSeamPromise<AstryxFilesSeamBundledAssetResult>) {
    val uri = request.uri
    val encoding = request.encoding
    bundledAssetPool.execute {
      val result =
          try {
            readBundledAssetNow(uri, encoding)
          } catch (error: StorageSpace.NoNamespaceException) {
            assetResult("error", "", 0, "no-namespace", error.message ?: "")
          } catch (error: Exception) {
            assetResult("error", "", 0, "error", LogRedaction.result(error.message ?: error.javaClass.simpleName))
          }
      promise.resolve(result)
    }
  }

  private fun readBundledAssetNow(uri: String, encoding: String?): AstryxFilesSeamBundledAssetResult {
    if (encoding != null && encoding != "utf8" && encoding != "base64") return assetFailure("invalid-option", "encoding is utf8 or base64")
    val namespace = StorageSpace.bound(host.namespace)
    val app = namespace == StorageSpace.APP
    val route =
        BundledAsset.route(
            namespace,
            uri,
            fileBundleFolder = if (app) BundledAsset.fileBundleFolder(runCatching { host.bundleUrl }.getOrNull()) else null,
            projectCache = if (app) null else runCatching { StorageSpace.filesCacheDir(context, namespace).canonicalPath }.getOrNull(),
            appCache = if (app) null else runCatching { context.cacheDir.canonicalPath }.getOrNull(),
        )
    val open: () -> java.io.InputStream =
        when (route) {
          is BundledAsset.Route.Refused -> return assetFailure(route.reason, if (route.reason == "not-allowed") "Not this runtime's own bundled asset" else "Not an asset URI")
          is BundledAsset.Route.Resource -> {
            val resources = context.resources
            val id = resources.getIdentifier(route.name, "raw", context.packageName).takeIf { it != 0 } ?: resources.getIdentifier(route.name, "drawable", context.packageName)
            if (id == 0) return assetFailure("missing-file", "No such asset in this bundle")
            ({ resources.openRawResource(id) })
          }
          is BundledAsset.Route.PackagedAsset -> {
            val stream =
                try {
                  context.assets.open(route.path)
                } catch (error: IOException) {
                  return assetFailure("missing-file", "No such asset in this bundle")
                }
            ({ stream })
          }
          is BundledAsset.Route.OnDisk -> {
            val file = File(route.path)
            if (!file.isFile) return assetFailure("missing-file", "No such asset in this bundle")
            ({ file.inputStream() })
          }
        }
    return when (val read = BundledAsset.readEncoded(open, encoding == "base64")) {
      is BundledAsset.Result.Ok -> assetResult("ok", read.data, read.size)
      is BundledAsset.Result.Failed -> assetFailure(read.reason, LogRedaction.result(read.message))
    }
  }

  private fun assetResult(status: String, data: String, size: Int, reason: String = "", message: String = "") =
      AstryxFilesSeamBundledAssetResult(status = status, data = data, size = size.toDouble(), reason = reason, message = message)

  private fun assetFailure(reason: String, message: String) = assetResult("error", "", 0, reason, message)

  private fun removeCacheWork(request: AstryxFilesSeamCacheNameRequest, promise: AstryxSeamPromise<AstryxFilesSeamCacheWriteResult>) =
      StorageSpace.runSeam(promise) {
        val name: String? = request.name
        if (!validName(name)) return@runSeam writeResult("error", "", 0, "invalid-name", "A file name, without a path, not starting with a dot")
        File(cacheDirectory, name!!).delete()
        writeResult("ok", "", 0)
      }

  // ----- The cache as a directory (version 2) -----

  /** The namespace's cache files (hidden in-progress files skipped), most recently used first. */
  private fun cacheFiles(prefix: String?): List<File> =
      (cacheDirectory.listFiles() ?: emptyArray())
          .filter { it.isFile && !it.name.startsWith('.') && (prefix.isNullOrEmpty() || it.name.startsWith(prefix)) }
          .sortedByDescending { it.lastModified() }

  private fun downloadToCacheWork(request: AstryxFilesSeamDownloadRequest, promise: AstryxSeamPromise<AstryxFilesSeamDownloadResult>) {
    val address = request.url
    val url = runCatching { URL(address) }.getOrNull()
    if (url == null || (url.protocol != "https" && url.protocol != "http") || url.host.isNullOrEmpty()) {
      return promise.resolve(downloadFailure("invalid-url", "An http(s) URL", 0))
    }
    val name = request.name?.takeIf { it.isNotEmpty() } ?: defaultDownloadName(address, url.path ?: "")
    if (!validName(name)) return promise.resolve(downloadFailure("invalid-name", "A file name, without a path, not starting with a dot", 0))
    val mode = AstryxCrossOriginRule.mode(request.redirect) ?: return promise.resolve(downloadFailure("invalid-option", "redirect: follow, same-origin or error", 0))
    val credentials = request.credentials?.takeIf { it.isNotEmpty() } ?: "omit"
    if (credentials != "omit" && credentials != "include") return promise.resolve(downloadFailure("invalid-option", "credentials: omit or include", 0))
    val timeoutMs = request.timeoutMs ?: DEFAULT_TIMEOUT_MS
    if (!(timeoutMs > 0)) return promise.resolve(downloadFailure("invalid-option", "timeoutMs: a positive number of milliseconds", 0))
    val downloadId = request.downloadId ?: ""
    val reportsProgress = request.reportsProgress == true
    val headers = (request.headers ?: emptyList()).filter { AstryxCrossOriginRule.downloadHeaderAllowed(it.name) }.map { it.name to it.value } // a hand-set Origin never goes
    val namespace = host.namespace
    val key = "$namespace $downloadId"
    if (downloadId.isNotEmpty()) {
      synchronized(running) {
        if (running.containsKey(key)) return promise.resolve(downloadFailure("invalid-option", "downloadId: already running", 0))
        running[key] = Running()
      }
    }
    val directory =
        try {
          cacheDirectory
        } catch (error: StorageSpace.NoNamespaceException) {
          if (downloadId.isNotEmpty()) synchronized(running) { running.remove(key) }
          return promise.resolve(downloadFailure("no-namespace", error.message ?: "", 0))
        }
    val base = AstryxProjectNetworking.downloadClient(context, namespace)
    val client =
        base.newBuilder()
            .connectTimeout(timeoutMs.toLong(), TimeUnit.MILLISECONDS)
            .readTimeout(timeoutMs.toLong(), TimeUnit.MILLISECONDS)
            .apply { if (credentials == "omit") cookieJar(CookieJar.NO_COOKIES) }
            .build()
    // A hop to another host than the one asked for runs without the namespace's certificate (AstryxCertificateHopRule).
    val plain by lazy { org.astryx.platform.network.AstryxCertificateHopRule.withoutCertificate(client) }
    val originalUrl = url.toString().toHttpUrlOrNull()
    downloads.execute {
      var status = 0
      val staged = File(directory, ".${UUID.randomUUID()}.download")
      val handle = if (downloadId.isNotEmpty()) synchronized(running) { running[key] } else null
      try {
        directory.mkdirs()
        var hop = AstryxCrossOriginRule.Hop(url.toURI(), "GET", headers, hasBody = false)
        var hops = 0
        while (true) {
          if (handle?.cancelled == true) return@execute promise.resolve(downloadFailure("cancelled", "", status))
          val builder = Request.Builder().url(hop.url.toString()).get()
          hop.headers.forEach { (header, value) -> builder.addHeader(header, value) }
          val hopUrl = hop.url.toString().toHttpUrlOrNull()
          val presents = originalUrl != null && hopUrl != null && org.astryx.platform.network.AstryxCertificateHopRule.presentsAt(originalUrl, hopUrl)
          val call = (if (presents) client else plain).newCall(builder.build())
          handle?.call = call
          // A cancel that landed between the check above and publishing the call: cancel it now (review N10).
          if (handle?.cancelled == true) call.cancel()
          val response = call.execute()
          response.use {
            status = response.code
            if (response.isRedirect) {
              val location = response.header("Location")?.let { runCatching { hop.url.resolve(it) }.getOrNull() }
              when (val outcome = AstryxCrossOriginRule.next(hop, status, location, mode, hops)) {
                is AstryxCrossOriginRule.Outcome.Refused -> return@execute promise.resolve(downloadFailure("redirect", outcome.message, status))
                is AstryxCrossOriginRule.Outcome.Next -> {
                  hop = outcome.hop
                  hops += 1
                }
              }
              return@use
            }
            if (status !in 200..299) return@execute promise.resolve(downloadFailure("http", "HTTP $status", status))
            val body = response.body ?: return@execute promise.resolve(downloadFailure("network", "No response body", status))
            val total = body.contentLength()
            val mimeType = body.contentType()?.let { "${it.type}/${it.subtype}" } ?: ""
            var received = 0L
            var reportedAt = 0L
            body.byteStream().use { input ->
              staged.outputStream().use { output ->
                val buffer = ByteArray(64 * 1024)
                while (true) {
                  if (handle?.cancelled == true) throw IOException("Canceled")
                  val count = input.read(buffer)
                  if (count < 0) break
                  output.write(buffer, 0, count)
                  received += count
                  val now = System.nanoTime()
                  if (reportsProgress && now - reportedAt >= PROGRESS_INTERVAL_NS) {
                    reportedAt = now
                    reportProgress(downloadId, received, total)
                  }
                }
              }
            }
            if (reportsProgress) reportProgress(downloadId, received, if (total > 0) total else received)
            StorageSpace.execute {
              val file = File(directory, name)
              if (!staged.renameTo(file)) {
                staged.delete()
                return@execute promise.resolve(downloadFailure("io", "Could not move the download into the cache", status))
              }
              file.setLastModified(System.currentTimeMillis())
              promise.resolve(
                  AstryxFilesSeamDownloadResult(
                      status = "ok",
                      uri = Uri.fromFile(file).toString(),
                      name = name,
                      size = file.length().toDouble(),
                      mimeType = mimeType,
                      httpStatus = status.toDouble(),
                      reason = "",
                      message = "",
                  ))
            }
            return@execute
          }
        }
      } catch (error: IOException) {
        staged.delete()
        val reason =
            when {
              handle?.cancelled == true -> "cancelled"
              error is SocketTimeoutException || error is InterruptedIOException && error.message?.contains("timeout", ignoreCase = true) == true -> "timeout"
              StorageSpace.ioReason(error) == "no-space" -> "no-space"
              else -> "network"
            }
        promise.resolve(downloadFailure(reason, if (reason == "cancelled") "" else LogRedaction.result(error.message ?: error.javaClass.simpleName), status))
      } catch (error: Exception) {
        staged.delete()
        promise.resolve(downloadFailure("error", LogRedaction.result(error.message ?: error.javaClass.simpleName), status))
      } finally {
        if (downloadId.isNotEmpty()) synchronized(running) { running.remove(key) }
      }
    }
  }

  private fun cancelDownloadWork(request: AstryxFilesSeamCancelDownloadRequest, promise: AstryxSeamPromise<AstryxFilesSeamCancelDownloadResult>) {
    val downloadId = request.downloadId
    val handle = if (downloadId.isEmpty()) null else synchronized(running) { running["${host.namespace} $downloadId"] }
    if (handle == null) {
      return promise.resolve(AstryxFilesSeamCancelDownloadResult(status = "error", reason = "not-found", message = "No running download with that id"))
    }
    handle.cancelled = true
    handle.call?.cancel()
    promise.resolve(AstryxFilesSeamCancelDownloadResult(status = "ok", reason = "", message = ""))
  }

  private fun reportProgress(downloadId: String, received: Long, total: Long) {
    eventSink?.onDownloadProgress(downloadId, received.toDouble(), if (total > 0) total.toDouble() else -1.0)
  }

  /** A running download with an id: its current call (redirect hops replace it) and whether it was cancelled. */
  private class Running {
    @Volatile var call: Call? = null
    @Volatile var cancelled = false
  }

  private fun listCacheWork(request: AstryxFilesSeamCacheListRequest, promise: AstryxSeamPromise<AstryxFilesSeamCacheListResult>) =
      StorageSpace.runSeam(promise) {
        val files = cacheFiles(request.prefix)
        val entries = files.map { file -> AstryxFilesSeamCacheEntry(name = file.name, uri = Uri.fromFile(file).toString(), size = file.length().toDouble(), usedAt = file.lastModified().toDouble()) }
        AstryxFilesSeamCacheListResult(
            status = "ok",
            directory = Uri.fromFile(cacheDirectory).toString(),
            entries = entries,
            totalBytes = files.sumOf { it.length() }.toDouble(),
            reason = "",
            message = "",
        )
      }

  private fun trimCacheWork(request: AstryxFilesSeamCacheTrimRequest, promise: AstryxSeamPromise<AstryxFilesSeamCacheTrimResult>) =
      StorageSpace.runSeam(promise) {
        val maxBytes = request.maxBytes
        val maxAgeMs = request.maxAgeMs
        val files = cacheFiles(null)
        var total = files.sumOf { it.length() }
        val oldest = maxAgeMs?.takeIf { it >= 0 }?.let { System.currentTimeMillis() - it.toLong() }
        var count = 0
        var removed = 0L
        // Least recently used first.
        for (file in files.asReversed()) {
          val stale = oldest != null && file.lastModified() < oldest
          val over = maxBytes != null && maxBytes >= 0 && total > maxBytes
          if (!stale && !over) continue
          val size = file.length()
          if (file.delete()) {
            count += 1
            removed += size
            total -= size
          }
        }
        trimResult(count, removed, total)
      }

  private fun clearCacheWork(request: AstryxFilesSeamCacheClearRequest, promise: AstryxSeamPromise<AstryxFilesSeamCacheTrimResult>) =
      StorageSpace.runSeam(promise) {
        // Before anything is removed: a picture still being made into this folder is then dropped, never committed after
        // the clear (AstryxFilesGeneration.kt).
        AstryxFilesGeneration.bump(host.namespace)
        var count = 0
        var removed = 0L
        for (file in cacheFiles(request.prefix)) {
          val size = file.length()
          if (file.delete()) {
            count += 1
            removed += size
          }
        }
        trimResult(count, removed, cacheFiles(null).sumOf { it.length() })
      }

  private fun defaultDownloadName(address: String, path: String): String {
    val hash = StorageSpace.sha256(address).take(16)
    val extension = path.substringAfterLast('/').substringAfterLast('.', "").lowercase()
    return if (extension.isNotEmpty() && extension.length <= 8 && extension.all { it.isLetterOrDigit() }) "$hash.$extension" else hash
  }

  private fun downloadFailure(reason: String, message: String, httpStatus: Int) =
      AstryxFilesSeamDownloadResult(status = "error", uri = "", name = "", size = 0.0, mimeType = "", httpStatus = httpStatus.toDouble(), reason = reason, message = message)

  private fun trimResult(count: Int, removed: Long, remaining: Long) =
      AstryxFilesSeamCacheTrimResult(status = "ok", removedCount = count.toDouble(), removedBytes = removed.toDouble(), remainingBytes = remaining.toDouble(), reason = "", message = "")

  private fun writeResult(status: String, uri: String, size: Int, reason: String = "", message: String = "") =
      AstryxFilesSeamCacheWriteResult(status = status, uri = uri, size = size.toDouble(), reason = reason, message = message)

  private fun exportFileWork(request: AstryxFilesSeamExportRequest, promise: AstryxSeamPromise<AstryxFilesSeamExportResult>) {
    val mode = request.mode
    val source: Uri? = Uri.parse(request.uri)
    if (mode != "save" && mode != "share") return promise.resolve(exportResult("unavailable", "", "invalid-mode", "mode is save or share"))
    if (source == null || !exists(source)) return promise.resolve(exportResult("unavailable", "", "missing-file", "The source must be an existing file:// or content:// URI"))
    // A namespaced runtime exports only what it may read (network/AstryxProjectFiles.kt): never the app's own files.
    if (!AstryxProjectFiles.isAllowedLocalUri(context, host.namespace, source.toString())) {
      return promise.resolve(exportResult("unavailable", "", "not-allowed", "A namespaced runtime exports only files in its own cache"))
    }
    val name = request.name?.takeIf { validName(it) } ?: source.lastPathSegment?.substringAfterLast('/') ?: "file"
    val type = request.mimeType?.takeIf { it.isNotEmpty() } ?: mimeType(name)
    AstryxMainThread.post {
      if (exporting != null) return@post promise.resolve(exportResult("unavailable", "", "busy", "Another export is open"))
      val activity = host.surfaceActivity(request.rootTag) as? ComponentActivity
      if (activity == null) return@post promise.resolve(exportResult("unavailable", "", "no-window", "No activity to present over"))
      if (mode == "share") {
        // The share sheet and the receiving app see the file's own name: share a renamed copy when `name` differs.
        StorageSpace.execute {
          val shared = renamedForShare(source, name)
          AstryxMainThread.post { share(activity, shared, type, promise) }
        }
        return@post
      }
      exporting = promise
      val key = "astryx-files-save-${UUID.randomUUID()}"
      launcher =
          activity.activityResultRegistry.register(key, ActivityResultContracts.CreateDocument(type)) { created ->
            launcher?.unregister()
            launcher = null
            if (created == null) return@register finish(exportResult("cancelled", "", "", ""))
            StorageSpace.execute {
              val copied = copy(source, created)
              AstryxMainThread.post { finish(copied) }
            }
          }
      try {
        launcher?.launch(name)
      } catch (error: ActivityNotFoundException) {
        launcher?.unregister()
        launcher = null
        finish(exportResult("unavailable", "", "error", "No document picker on this device"))
      }
    }
  }

  /** A copy of a `file://` source under `name` in `<cacheDir>/AstryxFiles/.share/` (replaced on each share), else the source. */
  private fun renamedForShare(source: Uri, name: String): Uri {
    if (source.scheme != "file") return source
    val file = File(source.path ?: return source)
    if (file.name == name) return source
    return try {
      val directory = File(File(context.cacheDir, "AstryxFiles"), ".share")
      directory.deleteRecursively()
      directory.mkdirs()
      val copy = File(directory, name)
      file.copyTo(copy, overwrite = true)
      Uri.fromFile(copy)
    } catch (error: IOException) {
      source
    }
  }

  private fun share(activity: ComponentActivity, source: Uri, type: String, promise: AstryxSeamPromise<AstryxFilesSeamExportResult>) {
    try {
      val shared = if (source.scheme == "file") FileProvider.getUriForFile(activity, "${activity.packageName}.astryxfiles", File(source.path!!)) else source
      val send =
          Intent(Intent.ACTION_SEND).apply {
            this.type = type
            putExtra(Intent.EXTRA_STREAM, shared)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
          }
      activity.startActivity(Intent.createChooser(send, null).apply { addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION) })
      // No `isCompleted`: the chooser reports nothing after opening (JavaScript reads the absent key as null).
      promise.resolve(exportResult("shared", "", "", ""))
    } catch (error: IllegalArgumentException) {
      // FileProvider refuses a file outside the app's cache and files directories.
      promise.resolve(exportResult("unavailable", "", "error", "Only files in the app's cache or files directory can be shared: ${LogRedaction.result(error.message)}"))
    } catch (error: ActivityNotFoundException) {
      promise.resolve(exportResult("unavailable", "", "error", "Nothing can share this file"))
    }
  }

  private fun copy(source: Uri, target: Uri): AstryxFilesSeamExportResult =
      try {
        val resolver = context.contentResolver
        val input = if (source.scheme == "file") File(source.path!!).inputStream() else resolver.openInputStream(source)
        val output = resolver.openOutputStream(target, "wt")
        if (input == null || output == null) {
          input?.close()
          output?.close()
          exportResult("unavailable", "", "error", "Could not open the source or the new document")
        } else {
          input.use { from -> output.use { to -> from.copyTo(to) } }
          // The document a namespaced runtime saved is one it may read back (network/AstryxProjectFiles.kt).
          AstryxProjectFiles.recordGrant(host.namespace, target)
          exportResult("saved", target.toString(), "", "")
        }
      } catch (error: Exception) {
        exportResult("unavailable", "", "error", LogRedaction.result(error.message ?: error.javaClass.simpleName))
      }

  private fun finish(result: AstryxFilesSeamExportResult) {
    val promise = exporting
    exporting = null
    promise?.resolve(result)
  }

  private fun exists(uri: Uri): Boolean =
      when (uri.scheme) {
        "file" -> uri.path?.let { File(it).isFile } == true
        "content" -> runCatching { context.contentResolver.openAssetFileDescriptor(uri, "r")?.use { true } ?: false }.getOrDefault(false)
        else -> false
      }

  private fun mimeType(name: String): String =
      MimeTypeMap.getSingleton().getMimeTypeFromExtension(name.substringAfterLast('.', "").lowercase()) ?: "application/octet-stream"

  private fun exportResult(status: String, uri: String, reason: String, message: String) =
      AstryxFilesSeamExportResult(status = status, uri = uri, reason = reason, message = message)

  /** The runtime went away: an open export settles `cancelled`. */
  fun invalidate() {
    AstryxMainThread.post {
      launcher?.unregister()
      launcher = null
      finish(exportResult("cancelled", "", "", ""))
    }
  }

  internal companion object {
    const val MODULE_VERSION = 1

    /** Downloads run here, beside (not on) the storage thread, so a slow server never holds up cache reads. */
    private const val DEFAULT_TIMEOUT_MS = 60_000.0
    private const val PROGRESS_INTERVAL_NS = 100_000_000L
    private val running = HashMap<String, Running>()
    private val downloads = Executors.newFixedThreadPool(4) { runnable -> Thread(runnable, "AstryxFilesDownload").apply { isDaemon = true } }
    /** Bundled asset reads (version 4), off the storage thread. */
    private val bundledAssetPool = Executors.newCachedThreadPool { runnable -> Thread(runnable, "AstryxBundledAsset").apply { isDaemon = true } }
  }
}
