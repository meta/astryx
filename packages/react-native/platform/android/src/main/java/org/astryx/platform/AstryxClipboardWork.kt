// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxClipboard's work behind its native seam (the generated AstryxClipboardModule
// interface), with no engine type: plain-text copy and paste over ClipboardManager, behind the runtime's embedder
// capability check (its AstryxModuleHost): writing needs `clipboard-write`, reading and pattern detection
// `clipboard-read`. `detectPatterns` reads only the clip's description (Android 12+ URL confidence), never the clip.
package org.astryx.platform

import android.content.ClipData
import android.content.ClipDescription
import android.content.ClipboardManager
import android.content.Context
import android.os.Build
import android.view.textclassifier.TextClassifier
import org.astryx.platform.seam.AstryxClipboardSeamConstants
import org.astryx.platform.seam.AstryxClipboardSeamDetectPatternsRequest
import org.astryx.platform.seam.AstryxClipboardSeamDetectPatternsResult
import org.astryx.platform.seam.AstryxClipboardSeamWriteRequest
import org.astryx.platform.seam.AstryxClipboardSeamWriteResult
import org.astryx.platform.seam.AstryxSeamPromise
import org.astryx.platform.seam.AstryxClipboardModule as ClipboardSeam

/** AstryxClipboard's work as its native seam: any engine calls it with typed values. */
internal class AstryxClipboardWork(private val host: AstryxModuleHost) : ClipboardSeam {
  private val context: Context
    get() = host.context

  private val clipboard: ClipboardManager?
    get() = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager

  override fun constants(): AstryxClipboardSeamConstants = AstryxClipboardSeamConstants(version = MODULE_VERSION.toDouble())

  override fun isSupported(): Boolean = clipboard != null

  override fun setString(text: String) {
    host.checkCapability(ProjectCapability.CLIPBOARD_WRITE, proceed = { clipboard?.setPrimaryClip(ClipData.newPlainText(null, text)) }, deny = {})
  }

  /** Version 2: copies `text` and says whether it did; `not-allowed` under a namespaced runtime's block or a refusal. */
  override fun write(request: AstryxClipboardSeamWriteRequest, promise: AstryxSeamPromise<AstryxClipboardSeamWriteResult>) {
    val text = request.text
    val manager = clipboard ?: return promise.resolve(writeResult("error", "unavailable", "No clipboard service on this device."))
    host.checkCapability(
        ProjectCapability.CLIPBOARD_WRITE,
        proceed = {
          try {
            manager.setPrimaryClip(ClipData.newPlainText(null, text))
            promise.resolve(writeResult("ok", "", ""))
          } catch (error: Exception) {
            promise.resolve(writeResult("error", "error", error.javaClass.simpleName))
          }
        },
        deny = { reason -> promise.resolve(writeResult("error", "not-allowed", notAllowedMessage(ProjectCapability.CLIPBOARD_WRITE, reason))) },
    )
  }

  /**
   * Version 3: which requested patterns the clip probably holds, read from its description only (never the clip, so
   * no "pasted from" notice). Android 12+ classifies a clip's text in the background: `webURL` is the description's
   * TYPE_URL confidence (≥ 0.5) once classification is complete, left out while it is not; `webSearch` and `number`
   * have no TextClassifier entity type, so they are always left out (unknown). Below Android 12 every key is left out.
   * An empty or non-text clip holds none of them (every requested key false). A namespaced runtime asks `clipboard-read`.
   */
  override fun detectPatterns(request: AstryxClipboardSeamDetectPatternsRequest, promise: AstryxSeamPromise<AstryxClipboardSeamDetectPatternsResult>) {
    val wantsURL = request.webURL == true
    val wantsSearch = request.webSearch == true
    val wantsNumber = request.number == true
    val manager = clipboard ?: return promise.resolve(patternsResult("error", "unavailable", "No clipboard service on this device."))
    host.checkCapability(
        ProjectCapability.CLIPBOARD_READ,
        proceed = {
          try {
            val description = if (manager.hasPrimaryClip()) manager.primaryClipDescription else null
            val hasText = description != null && (description.hasMimeType(ClipDescription.MIMETYPE_TEXT_PLAIN) || description.hasMimeType("text/*"))
            val result =
                if (!hasText) {
                  patternsResult("ok", "", "", webURL = if (wantsURL) false else null, webSearch = if (wantsSearch) false else null, number = if (wantsNumber) false else null)
                } else if (wantsURL && description != null) {
                  patternsResult("ok", "", "", webURL = urlConfidence(description)?.let { it >= URL_CONFIDENCE })
                } else {
                  patternsResult("ok", "", "")
                }
            promise.resolve(result)
          } catch (error: Exception) {
            promise.resolve(patternsResult("error", "error", error.javaClass.simpleName))
          }
        },
        deny = { reason -> promise.resolve(patternsResult("error", "not-allowed", notAllowedMessage(ProjectCapability.CLIPBOARD_READ, reason))) },
    )
  }

  override fun getString(promise: AstryxSeamPromise<String>) {
    host.checkCapability(
        ProjectCapability.CLIPBOARD_READ,
        proceed = {
          val clip = clipboard?.primaryClip
          val text = if (clip != null && clip.itemCount > 0) clip.getItemAt(0).coerceToText(context)?.toString() else null
          promise.resolve(text ?: "")
        },
        deny = { reason -> promise.reject("not-allowed", notAllowedMessage(ProjectCapability.CLIPBOARD_READ, reason)) },
    )
  }

  /** The description's TYPE_URL confidence on Android 12+ once its classification is complete; else null (unknown). */
  private fun urlConfidence(description: ClipDescription): Float? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return null
    if (description.classificationStatus != ClipDescription.CLASSIFICATION_COMPLETE) return null
    return try {
      description.getConfidenceScore(TextClassifier.TYPE_URL)
    } catch (_: IllegalStateException) {
      null
    }
  }

  private fun writeResult(status: String, reason: String, message: String) = AstryxClipboardSeamWriteResult(status = status, reason = reason, message = message)

  private fun patternsResult(status: String, reason: String, message: String, webURL: Boolean? = null, webSearch: Boolean? = null, number: Boolean? = null) =
      AstryxClipboardSeamDetectPatternsResult(status = status, reason = reason, message = message, webURL = webURL, webSearch = webSearch, number = number)

  internal companion object {
    const val MODULE_VERSION = 1

    /** The TYPE_URL confidence at or above which `detectPatterns` answers `webURL: true`. */
    const val URL_CONFIDENCE = 0.5f
  }
}
