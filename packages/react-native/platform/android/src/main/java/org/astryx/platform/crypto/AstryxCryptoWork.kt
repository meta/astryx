// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxCrypto's work behind its native seam (the generated AstryxCryptoModule
// interface), with no engine type: bytes from java.security.SecureRandom (the platform's cryptographically secure
// generator), synchronously. Stateless and app-data-free, so every runtime gets the same answer. Never logs the bytes;
// no fallback: out of range answers '' and the caller throws.
package org.astryx.platform.crypto

import android.util.Base64
import java.security.SecureRandom
import org.astryx.platform.seam.AstryxCryptoSeamConstants
import org.astryx.platform.seam.AstryxCryptoSeamRandomBytesRequest
import org.astryx.platform.seam.AstryxCryptoModule as CryptoSeam

/** AstryxCrypto's work as its native seam: any engine calls it with typed values. */
internal class AstryxCryptoWork : CryptoSeam {
  override fun constants(): AstryxCryptoSeamConstants = AstryxCryptoSeamConstants(version = MODULE_VERSION.toDouble())

  override fun randomBytes(request: AstryxCryptoSeamRandomBytesRequest): String = encode(request.byteLength)

  internal companion object {
    const val MODULE_VERSION = 1

    /** The Web Crypto ceiling for one getRandomValues call. */
    const val MAX_BYTES = 65536

    private val random = SecureRandom()

    /** `byteLength` secure bytes; null when out of range (not a whole number from 0 to MAX_BYTES). */
    fun bytesFor(byteLength: Double): ByteArray? {
      if (byteLength.isNaN() || byteLength < 0 || byteLength > MAX_BYTES || byteLength != Math.floor(byteLength)) return null
      val bytes = ByteArray(byteLength.toInt())
      random.nextBytes(bytes)
      return bytes
    }

    /** `byteLength` secure bytes, base64 (no wrapping); '' when out of range or empty. */
    fun encode(byteLength: Double): String {
      val bytes = bytesFor(byteLength) ?: return ""
      return if (bytes.isEmpty()) "" else Base64.encodeToString(bytes, Base64.NO_WRAP)
    }
  }
}
