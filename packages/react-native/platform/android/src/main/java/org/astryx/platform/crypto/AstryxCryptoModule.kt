// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Bytes from java.security.SecureRandom (the platform's cryptographically secure
// generator), synchronously, for `crypto.getRandomValues` and `crypto.randomUUID` in a runtime
// (`installCryptoPolyfills()`; src/specs/NativeAstryxCrypto.ts). Stateless and app-data-free, so the app's runtime and
// every Preview project get the same module. Never logs the bytes; no fallback: out of range answers '' and the
// JavaScript side throws.
package org.astryx.platform.crypto

import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import org.astryx.platform.NativeAstryxCryptoSpec
import org.astryx.platform.seam.AstryxCryptoSeamRandomBytesRequest
import org.astryx.platform.seam.AstryxCryptoModule as CryptoSeam

/** Public: the React Native module `AstryxCrypto`, created by name through the package; its contract is the JavaScript spec. */
public class AstryxCryptoModule(reactContext: ReactApplicationContext) : NativeAstryxCryptoSpec(reactContext) {
  override fun getName(): String = NAME

  /** The module's work, behind its native seam (AstryxCryptoWork, the generated `AstryxCryptoModule` interface): secure random bytes. */
  internal val seam: CryptoSeam = AstryxCryptoWork()

  // The module's behaviour revision (spec evolution rules, README; history in src/specs/NativeAstryxCrypto.ts).
  override fun getTypedExportedConstants(): Map<String, Any> = mapOf("version" to seam.constants().version.toInt())

  // `byteLength` absent or null is out of range (NaN).
  override fun randomBytes(request: ReadableMap): String =
      seam.randomBytes(AstryxCryptoSeamRandomBytesRequest(byteLength = if (request.hasKey("byteLength") && !request.isNull("byteLength")) request.getDouble("byteLength") else Double.NaN))

  internal companion object {
    const val MODULE_VERSION = AstryxCryptoWork.MODULE_VERSION
    const val NAME = "AstryxCrypto"
  }
}
