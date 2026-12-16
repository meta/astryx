// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Plain-text copy and paste over ClipboardManager. Android 13+ shows its own copy
// confirmation. In a Preview project's runtime (W2b, preview/AstryxCapabilityGate.kt): `setString` needs
// `clipboard-write`
// (allowed by default; refused: nothing is copied), `getString` needs `clipboard-read` (asks the person first;
// refused: the promise rejects with code `not-allowed`, which the JavaScript wrapper turns into
// `{ok: false, reason: 'not-allowed'}`; the host's onPreviewCapabilityDenied carries the refusal too). Version 2:
// `write({text})` resolves whether it copied (`not-allowed` when refused, `unavailable` without a clipboard service).
// Version 3: `detectPatterns` reads only the clip's description (Android 12+ URL confidence), never the clip.
package org.astryx.platform

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableMap
import com.facebook.react.bridge.ReactApplicationContext
import org.astryx.platform.SeamGlue
import org.astryx.platform.seam.AstryxClipboardSeamDetectPatternsRequest
import org.astryx.platform.seam.AstryxClipboardSeamDetectPatternsResult
import org.astryx.platform.seam.AstryxClipboardSeamWriteRequest
import org.astryx.platform.seam.AstryxClipboardSeamWriteResult
import org.astryx.platform.seam.AstryxClipboardModule as ClipboardSeam

/**
 * Public: the React Native module `AstryxClipboard`, created by name through the package; its contract is the JavaScript
 * spec. The work is `seam` (AstryxClipboardWork, the generated `AstryxClipboardModule` interface); each method below
 * decodes the request map into its record and encodes the record it settles into the result map (same keys, order and types).
 */
public class AstryxClipboardModule(reactContext: ReactApplicationContext) : NativeAstryxClipboardSpec(reactContext) {
  override fun getName(): String = NAME

  /** The module's work, behind its native seam (AstryxClipboardWork): the system clipboard behind this runtime's capability gate. */
  internal val seam: ClipboardSeam = AstryxClipboardWork(AstryxReactModuleHost(reactContext))

  // The module's behaviour revision (spec evolution rules, README; history in src/specs/NativeAstryxClipboard.ts).
  override fun getTypedExportedConstants(): Map<String, Any> = mapOf("version" to seam.constants().version.toInt())

  override fun isSupported(): Boolean = seam.isSupported()

  override fun setString(text: String): Unit = seam.setString(text)

  override fun write(request: ReadableMap, promise: Promise): Unit =
      seam.write(AstryxClipboardSeamWriteRequest(text = request.getString("text") ?: ""), SeamGlue.promise(promise) { encode(it) })

  // A requested pattern is a present `true`; any other present value must be a boolean.
  override fun detectPatterns(request: ReadableMap, promise: Promise): Unit =
      seam.detectPatterns(
          AstryxClipboardSeamDetectPatternsRequest(
              webURL = request.hasKey("webURL") && request.getBoolean("webURL"),
              webSearch = request.hasKey("webSearch") && request.getBoolean("webSearch"),
              number = request.hasKey("number") && request.getBoolean("number"),
          ),
          SeamGlue.promise(promise) { encode(it) })

  override fun getString(promise: Promise): Unit = seam.getString(SeamGlue.promise(promise) { it })

  // The records as the result maps the module has always resolved: status, reason, message, then the keys it knows.
  private fun encode(r: AstryxClipboardSeamWriteResult): WritableMap = header(r.status, r.reason, r.message)

  private fun encode(r: AstryxClipboardSeamDetectPatternsResult): WritableMap =
      header(r.status, r.reason, r.message).apply {
        r.webURL?.let { putBoolean("webURL", it) }
        r.webSearch?.let { putBoolean("webSearch", it) }
        r.number?.let { putBoolean("number", it) }
      }

  private fun header(status: String, reason: String, message: String): WritableMap =
      Arguments.createMap().apply {
        putString("status", status)
        putString("reason", reason)
        putString("message", message)
      }

  internal companion object {
    const val MODULE_VERSION = AstryxClipboardWork.MODULE_VERSION
    const val NAME = "AstryxClipboard"
  }
}
