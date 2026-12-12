// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxSecureStorage's work behind its native seam (the generated
// AstryxSecureStorageModule interface), with no engine type: strings sealed with AES-GCM under an Android Keystore key
// per namespace and access class (`whenUnlocked` needs setUnlockedDeviceRequired, API 28+), one value file and one key
// file per entry in the runtime's namespace directory (its AstryxModuleHost's namespace; StorageSpace.secureDir), on
// the one storage thread. User presence is not built here.
package org.astryx.platform.storage

import android.content.Context
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.security.keystore.UserNotAuthenticatedException
import android.util.AtomicFile
import java.io.File
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import org.astryx.platform.AstryxModuleHost
import org.astryx.platform.LogRedaction
import org.astryx.platform.seam.AstryxSeamPromise
import org.astryx.platform.seam.AstryxSecureStorageSeamConstants
import org.astryx.platform.seam.AstryxSecureStorageSeamSecureKeyRequest
import org.astryx.platform.seam.AstryxSecureStorageSeamSecureKeysResult
import org.astryx.platform.seam.AstryxSecureStorageSeamSecureListRequest
import org.astryx.platform.seam.AstryxSecureStorageSeamSecureSetRequest
import org.astryx.platform.seam.AstryxSecureStorageSeamSecureValueResult
import org.astryx.platform.seam.AstryxSecureStorageSeamSecureWriteResult
import org.astryx.platform.seam.AstryxSecureStorageModule as SecureStorageSeam

/** AstryxSecureStorage's work as its native seam: any engine calls it with typed values. */
internal class AstryxSecureStorageWork(private val host: AstryxModuleHost) : SecureStorageSeam {
  private val context: Context
    get() = host.context

  private val directory: File
    get() = StorageSpace.secureDir(context, host.namespace)

  private fun file(key: String, extension: String) = File(directory, "${StorageSpace.sha256(key)}.$extension")

  private fun keys(prefix: String?): List<String> =
      (directory.listFiles() ?: emptyArray())
          .filter { it.name.endsWith(".key") }
          .mapNotNull { runCatching { AtomicFile(it).readFully().toString(Charsets.UTF_8) }.getOrNull() }
          .filter { prefix.isNullOrEmpty() || it.startsWith(prefix) }
          .sorted()

  /** The Keystore key for this namespace and access class, created on first use. */
  private fun secretKey(whenUnlocked: Boolean): SecretKey {
    val unlocked = whenUnlocked && Build.VERSION.SDK_INT >= 28
    val alias = keyAlias(host.namespace, unlocked)
    val store = KeyStore.getInstance(KEYSTORE).apply { load(null) }
    (store.getKey(alias, null) as? SecretKey)?.let { return it }
    val spec =
        KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .apply { if (unlocked) setUnlockedDeviceRequired(true) }
            .build()
    return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE).apply { init(spec) }.generateKey()
  }

  override fun constants(): AstryxSecureStorageSeamConstants =
      AstryxSecureStorageSeamConstants(version = MODULE_VERSION.toDouble(), isUserPresenceAvailable = false, accessibleClasses = accessibleClasses(), biometry = "")

  override fun getItem(request: AstryxSecureStorageSeamSecureKeyRequest, promise: AstryxSeamPromise<AstryxSecureStorageSeamSecureValueResult>) =
      StorageSpace.runSeam(promise) {
        val key = request.key.takeIf { it.isNotEmpty() } ?: return@runSeam valueResult("error", "", "invalid-key", "No key")
        val target = file(key, "value")
        if (!target.exists()) return@runSeam valueResult("missing", "")
        try {
          val bytes = AtomicFile(target).readFully()
          // Format: [version 1][access 0 = afterFirstUnlock, 1 = whenUnlocked][IV 12 bytes][ciphertext + GCM tag].
          if (bytes.size < 2 + IV_BYTES || bytes[0] != FORMAT) return@runSeam valueResult("error", "", "error", "Unreadable value")
          val cipher = Cipher.getInstance(TRANSFORMATION)
          cipher.init(Cipher.DECRYPT_MODE, secretKey(bytes[1] == 1.toByte()), GCMParameterSpec(128, bytes, 2, IV_BYTES))
          val plain = cipher.doFinal(bytes, 2 + IV_BYTES, bytes.size - 2 - IV_BYTES)
          valueResult("found", plain.toString(Charsets.UTF_8))
        } catch (error: UserNotAuthenticatedException) {
          valueResult("error", "", "locked", "Readable while the device is unlocked")
        } catch (error: Exception) {
          valueResult("error", "", if (error.javaClass.simpleName.contains("Unlock")) "locked" else "error", LogRedaction.result(error.message ?: error.javaClass.simpleName))
        }
      }

  override fun setItem(request: AstryxSecureStorageSeamSecureSetRequest, promise: AstryxSeamPromise<AstryxSecureStorageSeamSecureWriteResult>) =
      StorageSpace.runSeam(promise) {
        val key = request.key.takeIf { it.isNotEmpty() } ?: return@runSeam writeResult("error", "invalid-key", "A key and a string value are required")
        // Version 2: user presence needs a BiometricPrompt flow around every read (an auth-bound Keystore key); not built.
        if (request.requireUserPresence == true) {
          return@runSeam writeResult("error", "unsupported-option", "requireUserPresence is not built on Android")
        }
        val accessible = request.accessible?.takeIf { it.isNotEmpty() }
        if (accessible != null && accessible !in accessibleClasses()) {
          return@runSeam writeResult("error", "unsupported-option", "accessible: ${accessibleClasses().joinToString(" or ")} on this device")
        }
        val whenUnlocked = accessible == "whenUnlocked"
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.ENCRYPT_MODE, secretKey(whenUnlocked))
        val iv = cipher.iv
        if (iv.size != IV_BYTES) return@runSeam writeResult("error", "error", "Unexpected IV length ${iv.size}")
        val sealed = cipher.doFinal(request.value.toByteArray(Charsets.UTF_8))
        directory.mkdirs()
        write(file(key, "value"), byteArrayOf(FORMAT, if (whenUnlocked) 1 else 0) + iv + sealed)
        write(file(key, "key"), key.toByteArray(Charsets.UTF_8))
        writeResult("ok")
      }

  override fun removeItem(request: AstryxSecureStorageSeamSecureKeyRequest, promise: AstryxSeamPromise<AstryxSecureStorageSeamSecureWriteResult>) =
      StorageSpace.runSeam(promise) {
        val key = request.key.takeIf { it.isNotEmpty() } ?: return@runSeam writeResult("error", "invalid-key", "No key")
        AtomicFile(file(key, "value")).delete()
        AtomicFile(file(key, "key")).delete()
        writeResult("ok")
      }

  override fun getAllKeys(request: AstryxSecureStorageSeamSecureListRequest, promise: AstryxSeamPromise<AstryxSecureStorageSeamSecureKeysResult>) =
      StorageSpace.runSeam(promise) { AstryxSecureStorageSeamSecureKeysResult(status = "ok", keys = keys(request.prefix), reason = "", message = "") }

  override fun clear(request: AstryxSecureStorageSeamSecureListRequest, promise: AstryxSeamPromise<AstryxSecureStorageSeamSecureWriteResult>) =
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

  private fun write(target: File, bytes: ByteArray) {
    val atomic = AtomicFile(target)
    val stream = atomic.startWrite()
    try {
      stream.write(bytes)
      atomic.finishWrite(stream)
    } catch (error: Exception) {
      atomic.failWrite(stream)
      throw error
    }
  }

  internal companion object {
    const val MODULE_VERSION = 1

    fun valueResult(status: String, value: String, reason: String = "", message: String = "") =
        AstryxSecureStorageSeamSecureValueResult(status = status, value = value, reason = reason, message = message)

    fun writeResult(status: String, reason: String = "", message: String = "") =
        AstryxSecureStorageSeamSecureWriteResult(status = status, reason = reason, message = message)

    /** The `accessible` classes this device accepts (`whenUnlocked` needs setUnlockedDeviceRequired, API 28+). */
    internal fun accessibleClasses(sdk: Int = Build.VERSION.SDK_INT): List<String> =
        if (sdk >= 28) listOf("afterFirstUnlock", "whenUnlocked") else listOf("afterFirstUnlock")

    /** The Keystore alias of a namespace's key for one access class (clearProjectData deletes a project's two). */
    fun keyAlias(namespace: String, unlocked: Boolean) = "astryx.secure.$namespace.${if (unlocked) "whenUnlocked" else "afterFirstUnlock"}"
    private const val KEYSTORE = "AndroidKeyStore"
    private const val TRANSFORMATION = "AES/GCM/NoPadding"
    private const val IV_BYTES = 12
    private const val FORMAT: Byte = 1
  }
}
