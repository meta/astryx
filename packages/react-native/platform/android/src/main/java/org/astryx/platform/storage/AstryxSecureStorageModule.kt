// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxSecureStorage on Android: each value encrypted with AES-256-GCM under a key that
// lives in the Android Keystore (hardware-backed where the device has it; never leaves the Keystore, so it cannot be
// copied off the device), stored in the app's no-backup files directory
// (`<noBackupFilesDir>/AstryxSecureStorage/<namespace>/<sha256(key)>.value`, the key's name beside it in `….key`).
//
// Access: `whenUnlocked` uses a Keystore key created with setUnlockedDeviceRequired (API 28+), so a read while the
// device is locked resolves `locked`. Version 3: `whenUnlocked` before API 28, and any value other than the two classes,
// is `unsupported-option` (never a quietly weaker class); the constants list the classes this device accepts. `afterFirstUnlock` keys have no such
// requirement (Android's credential-encrypted storage already keeps app files unreadable before the first unlock).
// `thisDeviceOnly` is always true here: the Keystore key is device-bound and the no-backup directory is never backed up.
// EncryptedSharedPreferences (androidx.security) was not used: it is deprecated and would add a dependency.
//
// Limits: none of the module's own; meant for small secrets. Each value is one encrypted file.
package org.astryx.platform.storage

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableMap
import org.astryx.platform.AstryxReactModuleHost
import org.astryx.platform.NativeAstryxSecureStorageSpec
import org.astryx.platform.SeamGlue
import org.astryx.platform.booleanOrNull
import org.astryx.platform.seam.AstryxSecureStorageSeamSecureKeyRequest
import org.astryx.platform.seam.AstryxSecureStorageSeamSecureKeysResult
import org.astryx.platform.seam.AstryxSecureStorageSeamSecureListRequest
import org.astryx.platform.seam.AstryxSecureStorageSeamSecureSetRequest
import org.astryx.platform.seam.AstryxSecureStorageSeamSecureValueResult
import org.astryx.platform.seam.AstryxSecureStorageSeamSecureWriteResult
import org.astryx.platform.seam.AstryxSecureStorageModule as SecureStorageSeam

/**
 * Public: the React Native module `AstryxSecureStorage`, created by name through the package; its contract is the
 * JavaScript spec. The work is `seam` (AstryxSecureStorageWork, the generated `AstryxSecureStorageModule` interface);
 * each method below decodes the request map into its record and encodes the record it settles into the result map (same keys, order and types).
 */
public class AstryxSecureStorageModule(reactContext: ReactApplicationContext) : NativeAstryxSecureStorageSpec(reactContext) {
  override fun getName(): String = NAME

  /** The module's work, behind its native seam (AstryxSecureStorageWork): over this module's runtime and namespace. */
  internal val seam: SecureStorageSeam = AstryxSecureStorageWork(AstryxReactModuleHost(reactContext))

  // The module's behaviour revision (spec evolution rules, README; history in src/specs/NativeAstryxSecureStorage.ts).
  // Version 3 adds what this device can do: user presence is not built here (W3), biometry is not reported yet.
  override fun getTypedExportedConstants(): Map<String, Any> {
    val constants = seam.constants()
    return mapOf(
        "version" to constants.version.toInt(),
        "isUserPresenceAvailable" to (constants.isUserPresenceAvailable ?: false),
        "accessibleClasses" to (constants.accessibleClasses ?: emptyList()),
        "biometry" to (constants.biometry ?: ""),
    )
  }

  override fun getItem(request: ReadableMap, promise: Promise): Unit =
      seam.getItem(AstryxSecureStorageSeamSecureKeyRequest(key = request.string("key") ?: "", prompt = request.string("prompt")), SeamGlue.resultPromise(promise) { encode(it) })

  override fun setItem(request: ReadableMap, promise: Promise) {
    val key = request.string("key")
    val value = request.string("value")
    if (key == null || value == null) return StorageNamespace.run(promise) { failure("invalid-key", "A key and a string value are required") }
    seam.setItem(
        AstryxSecureStorageSeamSecureSetRequest(
            key = key,
            value = value,
            accessible = request.string("accessible"),
            thisDeviceOnly = request.booleanOrNull("thisDeviceOnly"),
            requireUserPresence = request.booleanOrNull("requireUserPresence"),
        ),
        SeamGlue.resultPromise(promise) { encode(it) })
  }

  override fun removeItem(request: ReadableMap, promise: Promise): Unit =
      seam.removeItem(AstryxSecureStorageSeamSecureKeyRequest(key = request.string("key") ?: ""), SeamGlue.resultPromise(promise) { encode(it) })

  override fun getAllKeys(request: ReadableMap, promise: Promise): Unit =
      seam.getAllKeys(AstryxSecureStorageSeamSecureListRequest(prefix = request.string("prefix")), SeamGlue.resultPromise(promise) { encode(it) })

  override fun clear(request: ReadableMap, promise: Promise): Unit =
      seam.clear(AstryxSecureStorageSeamSecureListRequest(prefix = request.string("prefix")), SeamGlue.resultPromise(promise) { encode(it) })

  internal companion object {
    const val MODULE_VERSION = AstryxSecureStorageWork.MODULE_VERSION
    const val NAME = "AstryxSecureStorage"

    // The records as the result maps the module has always resolved: status, reason, message, then the method's fields.
    internal fun encode(r: AstryxSecureStorageSeamSecureValueResult): WritableMap = failureOrResult(r.status, r.reason, r.message).apply { putString("value", r.value) }

    internal fun encode(r: AstryxSecureStorageSeamSecureWriteResult): WritableMap = failureOrResult(r.status, r.reason, r.message)

    internal fun encode(r: AstryxSecureStorageSeamSecureKeysResult): WritableMap =
        failureOrResult(r.status, r.reason, r.message).apply { putArray("keys", Arguments.fromList(r.keys)) }

    private fun failureOrResult(status: String, reason: String, message: String): WritableMap =
        Arguments.createMap().apply {
          putString("status", status)
          putString("reason", reason)
          putString("message", message)
        }
  }
}
