// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxStorage's work behind its native seam (the generated AstryxStorageModule
// interface), with no engine type: an async string key-value store kept as files in the app's internal storage
// (`<filesDir>/AstryxStorage/<namespace>/<sha256(key)>.value` and `….key`), each write atomic (AtomicFile), on the one
// storage thread (StorageSpace). The namespace is the calling runtime's (its AstryxModuleHost): `app`, or a hosted
// project's own `preview-<hash>`. No limits of the module's own: a value is bounded by the free space of the data
// partition and by memory.
package org.astryx.platform.storage

import android.content.Context
import android.os.storage.StorageManager
import android.util.AtomicFile
import android.util.Log
import java.io.File
import java.io.IOException
import org.astryx.platform.AstryxModuleHost
import org.astryx.platform.LogRedaction
import org.astryx.platform.seam.AstryxSeamPromise
import org.astryx.platform.seam.AstryxStorageSeamConstants
import org.astryx.platform.seam.AstryxStorageSeamInfoRequest
import org.astryx.platform.seam.AstryxStorageSeamInfoResult
import org.astryx.platform.seam.AstryxStorageSeamKeyRequest
import org.astryx.platform.seam.AstryxStorageSeamKeysResult
import org.astryx.platform.seam.AstryxStorageSeamListRequest
import org.astryx.platform.seam.AstryxStorageSeamProjectDataRequest
import org.astryx.platform.seam.AstryxStorageSeamProjectDataResult
import org.astryx.platform.seam.AstryxStorageSeamSetRequest
import org.astryx.platform.seam.AstryxStorageSeamValueResult
import org.astryx.platform.seam.AstryxStorageSeamWriteResult
import org.astryx.platform.seam.AstryxStorageModule as StorageSeam

/** AstryxStorage's work as its native seam: any engine calls it with typed values. */
internal class AstryxStorageWork(private val host: AstryxModuleHost) : StorageSeam {
  private val context: Context
    get() = host.context

  private val namespace: String
    get() = host.namespace

  private val directory: File
    get() = StorageSpace.storageDir(context, namespace)

  private fun file(key: String, extension: String) = File(directory, "${StorageSpace.sha256(key)}.$extension")

  private fun keys(prefix: String?): List<String> =
      (directory.listFiles() ?: emptyArray())
          .filter { it.name.endsWith(".key") }
          .mapNotNull { runCatching { AtomicFile(it).readFully().toString(Charsets.UTF_8) }.getOrNull() }
          .filter { prefix.isNullOrEmpty() || it.startsWith(prefix) }
          .sorted()

  override fun constants(): AstryxStorageSeamConstants = AstryxStorageSeamConstants(version = MODULE_VERSION.toDouble())

  override fun getItem(request: AstryxStorageSeamKeyRequest, promise: AstryxSeamPromise<AstryxStorageSeamValueResult>) =
      StorageSpace.runSeam(promise) {
        val key = request.key.takeIf { it.isNotEmpty() } ?: return@runSeam valueResult("error", "", "invalid-key", "No key")
        val value = file(key, "value")
        if (!value.exists()) return@runSeam valueResult("missing", "")
        try {
          valueResult("found", AtomicFile(value).readFully().toString(Charsets.UTF_8))
        } catch (error: IOException) {
          valueResult("error", "", "io", LogRedaction.result(error.message))
        }
      }

  override fun setItem(request: AstryxStorageSeamSetRequest, promise: AstryxSeamPromise<AstryxStorageSeamWriteResult>) =
      StorageSpace.runSeam(promise) {
        val key = request.key.takeIf { it.isNotEmpty() } ?: return@runSeam writeResult("error", "invalid-key", "A key and a string value are required")
        try {
          directory.mkdirs()
          write(file(key, "value"), request.value)
          write(file(key, "key"), key)
          writeResult("ok")
        } catch (error: IOException) {
          Log.w(TAG, "setItem failed: ${error.message}")
          writeResult("error", StorageSpace.ioReason(error), LogRedaction.result(error.message))
        }
      }

  override fun removeItem(request: AstryxStorageSeamKeyRequest, promise: AstryxSeamPromise<AstryxStorageSeamWriteResult>) =
      StorageSpace.runSeam(promise) {
        val key = request.key.takeIf { it.isNotEmpty() } ?: return@runSeam writeResult("error", "invalid-key", "No key")
        AtomicFile(file(key, "value")).delete()
        AtomicFile(file(key, "key")).delete()
        writeResult("ok")
      }

  override fun getAllKeys(request: AstryxStorageSeamListRequest, promise: AstryxSeamPromise<AstryxStorageSeamKeysResult>) =
      StorageSpace.runSeam(promise) { AstryxStorageSeamKeysResult(status = "ok", keys = keys(request.prefix), reason = "", message = "") }

  override fun clear(request: AstryxStorageSeamListRequest, promise: AstryxSeamPromise<AstryxStorageSeamWriteResult>) =
      StorageSpace.runSeam(promise) {
        val prefix = request.prefix
        if (prefix.isNullOrEmpty()) {
          directory.deleteRecursively()
        } else {
          for (key in keys(prefix)) {
            AtomicFile(file(key, "value")).delete()
            AtomicFile(file(key, "key")).delete()
          }
        }
        writeResult("ok")
      }

  // Version 2 (the app's runtime only, as on iOS): removes what one hosted project stored — its AstryxStorage values,
  // AstryxSecureStorage secrets and Keystore keys, AstryxFiles cache, cookies, downloaded bundle and image cache, and
  // its web view profile (preview/AstryxProjectData.kt).
  override fun clearProjectData(request: AstryxStorageSeamProjectDataRequest, promise: AstryxSeamPromise<AstryxStorageSeamProjectDataResult>) {
    if (namespace != StorageSpace.APP) {
      promise.resolve(projectDataResult("error", "", reason = "not-allowed", message = "Only the app's runtime removes a project's data"))
      return
    }
    val url = request.bundleUrl
    if (url.isEmpty() || android.net.Uri.parse(url).scheme.isNullOrEmpty()) {
      promise.resolve(projectDataResult("error", "", reason = "not-allowed", message = "That URL is the app's own bundle (or not a URL)"))
      return
    }
    val ns = StorageSpace.forBundleUrl(url)
    // Off the storage thread: the project host's clearer waits (up to 5 s) for the web profile's deletion on the main
    // thread, and other runtimes' storage calls must not queue behind that wait; its file removals go back through
    // `StorageSpace.sync`, so they stay serialized with storage I/O and only the wait is detached. The promise
    // resolves once the web profile is gone too, as iOS's does.
    StorageSpace.runDetachedSeam(promise) {
      // Every package's stores for that namespace, through core's registry (the project host's package registers its project
      // data clearer: the namespace's storage, secrets, files, caches, identities and web profile).
      StorageSpace.takeClearNote(ns)
      org.astryx.platform.AstryxPlatformRegistry.clearNamespace(context, ns)
      // `isWebDataCleared` is false when the web profile's deletion failed or its wait timed out (the project host's clearer
      // reports it): the typed partial outcome; `message` stays the failure field. A profile still in use counts as
      // cleared (its cookies and web storage were removed).
      val note = StorageSpace.takeClearNote(ns)
      if (note != null) Log.i(TAG, "clearProjectData $ns: $note")
      projectDataResult("ok", ns, isWebDataCleared = note == null)
    }
  }

  // `usedBytes` is the bytes on disk of every (non-hidden) file in the namespace's directory, values and keys alike —
  // what `clear` frees; `keyCount` the `.key` files. iOS and the engine count the same files.
  override fun getInfo(request: AstryxStorageSeamInfoRequest, promise: AstryxSeamPromise<AstryxStorageSeamInfoResult>) =
      StorageSpace.runSeam(promise) {
        val files = (directory.listFiles() ?: emptyArray()).filter { it.isFile && !it.name.startsWith(".") }
        val available =
            try {
              val manager = context.getSystemService(StorageManager::class.java)
              val dir = context.filesDir
              if (manager != null && android.os.Build.VERSION.SDK_INT >= 26) manager.getAllocatableBytes(manager.getUuidForPath(dir)).toDouble() else dir.usableSpace.toDouble()
            } catch (error: Exception) {
              -1.0
            }
        AstryxStorageSeamInfoResult(
            status = "ok",
            namespaceField = namespace,
            keyCount = files.count { it.name.endsWith(".key") }.toDouble(),
            usedBytes = files.sumOf { it.length() }.toDouble(),
            availableBytes = available,
            reason = "",
            message = "",
        )
      }

  private fun write(target: File, text: String) {
    val atomic = AtomicFile(target)
    val stream = atomic.startWrite()
    try {
      stream.write(text.toByteArray(Charsets.UTF_8))
      atomic.finishWrite(stream)
    } catch (error: IOException) {
      atomic.failWrite(stream)
      throw error
    }
  }

  internal companion object {
    const val MODULE_VERSION = 1
    private const val TAG = "AstryxStorage"

    fun valueResult(status: String, value: String, reason: String = "", message: String = "") =
        AstryxStorageSeamValueResult(status = status, value = value, reason = reason, message = message)

    fun writeResult(status: String, reason: String = "", message: String = "") = AstryxStorageSeamWriteResult(status = status, reason = reason, message = message)

    fun projectDataResult(status: String, namespace: String, isWebDataCleared: Boolean? = null, reason: String = "", message: String = "") =
        AstryxStorageSeamProjectDataResult(status = status, namespaceField = namespace, isWebDataCleared = isWebDataCleared, reason = reason, message = message)
  }
}
