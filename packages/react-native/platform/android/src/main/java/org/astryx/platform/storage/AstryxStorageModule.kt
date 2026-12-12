// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxStorage on Android: an async string key-value store kept as files in the app's
// internal storage (`<filesDir>/AstryxStorage/<namespace>/<sha256(key)>.value` and `….key`), each write atomic
// (AtomicFile). Internal storage is private to the app, kept across launches and included in Auto Backup like other app
// data. The namespace is the calling runtime's: `app`, or a Preview project's own `preview-<hash>`
// (StorageNamespace.kt).
//
// Limits: none of the module's own. A value is bounded by the free space of the data partition
// (`getInfo().availableBytes`, StorageManager's allocatable bytes) and by memory, since a value crosses into JavaScript
// as one string. DataStore was not used: it would add androidx.datastore for what a file per key already does.
package org.astryx.platform.storage

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableMap
import org.astryx.platform.AstryxReactModuleHost
import org.astryx.platform.NativeAstryxStorageSpec
import org.astryx.platform.SeamGlue
import org.astryx.platform.booleanOrNull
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

/**
 * Public: the React Native module `AstryxStorage`, created by name through the package; its contract is the JavaScript spec.
 * The work is `seam` (AstryxStorageWork, the generated `AstryxStorageModule` interface); each method below decodes the
 * request map into its record and encodes the record it settles into the result map (same keys, order and types).
 */
public class AstryxStorageModule(reactContext: ReactApplicationContext) : NativeAstryxStorageSpec(reactContext) {
  override fun getName(): String = NAME

  /** The module's work, behind its native seam (AstryxStorageWork): over this module's runtime and namespace. */
  internal val seam: StorageSeam = AstryxStorageWork(AstryxReactModuleHost(reactContext))

  // The module's behaviour revision (spec evolution rules, README; history in src/specs/NativeAstryxStorage.ts).
  override fun getTypedExportedConstants(): Map<String, Any> = mapOf("version" to seam.constants().version.toInt())

  override fun getItem(request: ReadableMap, promise: Promise): Unit =
      seam.getItem(AstryxStorageSeamKeyRequest(key = request.string("key") ?: ""), SeamGlue.resultPromise(promise) { encode(it) })

  override fun setItem(request: ReadableMap, promise: Promise) {
    val key = request.string("key")
    val value = request.string("value")
    if (key == null || value == null) return StorageNamespace.run(promise) { failure("invalid-key", "A key and a string value are required") }
    seam.setItem(AstryxStorageSeamSetRequest(key = key, value = value), SeamGlue.resultPromise(promise) { encode(it) })
  }

  override fun removeItem(request: ReadableMap, promise: Promise): Unit =
      seam.removeItem(AstryxStorageSeamKeyRequest(key = request.string("key") ?: ""), SeamGlue.resultPromise(promise) { encode(it) })

  override fun getAllKeys(request: ReadableMap, promise: Promise): Unit =
      seam.getAllKeys(AstryxStorageSeamListRequest(prefix = request.string("prefix")), SeamGlue.resultPromise(promise) { encode(it) })

  override fun clear(request: ReadableMap, promise: Promise): Unit =
      seam.clear(AstryxStorageSeamListRequest(prefix = request.string("prefix")), SeamGlue.resultPromise(promise) { encode(it) })

  override fun clearProjectData(request: ReadableMap, promise: Promise): Unit =
      seam.clearProjectData(AstryxStorageSeamProjectDataRequest(bundleUrl = request.string("bundleUrl") ?: ""), SeamGlue.resultPromise(promise) { encode(it) })

  override fun getInfo(request: ReadableMap, promise: Promise): Unit =
      seam.getInfo(AstryxStorageSeamInfoRequest(detail = request.booleanOrNull("detail")), SeamGlue.resultPromise(promise) { encode(it) })

  internal companion object {
    const val MODULE_VERSION = AstryxStorageWork.MODULE_VERSION
    const val NAME = "AstryxStorage"

    // The records as the result maps the module has always resolved: status, reason, message, then the method's fields.
    internal fun encode(r: AstryxStorageSeamValueResult): WritableMap = header(r.status, r.reason, r.message).apply { putString("value", r.value) }

    internal fun encode(r: AstryxStorageSeamWriteResult): WritableMap = header(r.status, r.reason, r.message)

    internal fun encode(r: AstryxStorageSeamKeysResult): WritableMap = header(r.status, r.reason, r.message).apply { putArray("keys", Arguments.fromList(r.keys)) }

    internal fun encode(r: AstryxStorageSeamProjectDataResult): WritableMap =
        header(r.status, r.reason, r.message).apply {
          putString("namespace", r.namespaceField)
          r.isWebDataCleared?.let { putBoolean("isWebDataCleared", it) }
        }

    internal fun encode(r: AstryxStorageSeamInfoResult): WritableMap =
        header(r.status, r.reason, r.message).apply {
          putString("namespace", r.namespaceField)
          putDouble("keyCount", r.keyCount)
          putDouble("usedBytes", r.usedBytes)
          putDouble("availableBytes", r.availableBytes)
        }

    private fun header(status: String, reason: String, message: String): WritableMap =
        Arguments.createMap().apply {
          putString("status", status)
          putString("reason", reason)
          putString("message", message)
        }
  }
}

/** A result map: `status`, empty `reason` and `message`. */
internal fun result(status: String): WritableMap =
    Arguments.createMap().apply {
      putString("status", status)
      putString("reason", "")
      putString("message", "")
    }

/** An `error` result with a closed reason and the platform's message. */
internal fun failure(reason: String, message: String?): WritableMap =
    Arguments.createMap().apply {
      putString("status", "error")
      putString("reason", reason)
      putString("message", message ?: "")
    }

/** A string key of the request, or null when absent or not a string. */
internal fun ReadableMap.string(key: String): String? =
    if (hasKey(key) && !isNull(key) && getType(key) == com.facebook.react.bridge.ReadableType.String) getString(key) else null
