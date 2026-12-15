// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxBarcode's work behind its native seam (the generated AstryxBarcodeModule
// interface), with no engine type: codes in a still image, with ZXing (the camera view's decoder; no Google Play
// services). The image is read through the ContentResolver, decoded at most MAX_SIDE pixels on its long side and turned
// upright from its EXIF orientation; QR codes go through QRCodeMultiReader, other types through
// GenericMultipleBarcodeReader, each with the hybrid and then the global histogram binarizer. A runtime that is not the
// app's decodes only images it may read and asks the Preview boundary's `camera` capability first (its
// AstryxModuleHost). The engine calls `invalidate` when its runtime goes away (the decoding thread ends).
package org.astryx.platform.camera

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import com.google.zxing.BarcodeFormat
import com.google.zxing.BinaryBitmap
import com.google.zxing.DecodeHintType
import com.google.zxing.LuminanceSource
import com.google.zxing.MultiFormatReader
import com.google.zxing.RGBLuminanceSource
import com.google.zxing.Result
import com.google.zxing.common.GlobalHistogramBinarizer
import com.google.zxing.common.HybridBinarizer
import com.google.zxing.multi.GenericMultipleBarcodeReader
import com.google.zxing.multi.qrcode.QRCodeMultiReader
import java.util.concurrent.Executors
import org.astryx.platform.AstryxModuleHost
import org.astryx.platform.LogRedaction
import org.astryx.platform.PreviewCapability
import org.astryx.platform.PreviewDenial
import org.astryx.platform.network.AstryxProjectFiles
import org.astryx.platform.seam.AstryxBarcodeModule as BarcodeSeam
import org.astryx.platform.seam.AstryxBarcodeSeamConstants
import org.astryx.platform.seam.AstryxBarcodeSeamDecodeImageRequest
import org.astryx.platform.seam.AstryxBarcodeSeamDecodeImageResult
import org.astryx.platform.seam.AstryxBarcodeSeamDecodedImageCode
import org.astryx.platform.seam.AstryxSeamPromise

/** AstryxBarcode's work as its native seam: any engine calls it with typed values. */
internal class AstryxBarcodeWork(private val host: AstryxModuleHost) : BarcodeSeam {
  private val worker = Executors.newSingleThreadExecutor()

  private val context: Context
    get() = host.context

  private fun result(status: String, codes: List<AstryxBarcodeSeamDecodedImageCode> = emptyList(), width: Int = 0, height: Int = 0, reason: String = "", message: String = "") =
      AstryxBarcodeSeamDecodeImageResult(status = status, codes = codes, imageWidth = width.toDouble(), imageHeight = height.toDouble(), reason = reason, message = message)

  override fun constants(): AstryxBarcodeSeamConstants = AstryxBarcodeSeamConstants(version = MODULE_VERSION.toDouble())

  override fun isSupported(): Boolean = true

  override fun decodeImage(request: AstryxBarcodeSeamDecodeImageRequest, promise: AstryxSeamPromise<AstryxBarcodeSeamDecodeImageResult>) {
    val uri = request.uri
    val formats = request.types.mapNotNull { AstryxCodeFormats.FORMATS[it] }.distinct()
    if (formats.isEmpty()) {
      promise.resolve(result("unavailable", reason = "no-types", message = "None of the requested code types is supported."))
      return
    }
    // A Preview project decodes only images it may read (network/AstryxProjectFiles.kt).
    if (!AstryxProjectFiles.isAllowedLocalUri(context, host.namespace, uri)) {
      promise.resolve(result("failed", reason = "not-allowed", message = "A Preview project decodes only its own files (its cache or a picked photo)."))
      return
    }
    // The camera's consent (see the header): nothing is read before the person has allowed it.
    host.checkCapability(
        PreviewCapability.CAMERA,
        proceed = { decode(uri, formats, promise) },
        deny = { denial ->
          val action = PreviewCapability.CAMERA.action
          promise.resolve(result("failed", reason = "not-allowed", message = if (denial == PreviewDenial.BLOCKED) "This Preview project may not $action." else "The person did not allow this Preview project to $action."))
        },
    )
  }

  /** Reads and decodes `uri` on the worker; resolves `found`, `none` or `failed`. */
  private fun decode(uri: String, formats: List<BarcodeFormat>, promise: AstryxSeamPromise<AstryxBarcodeSeamDecodeImageResult>) {
    worker.execute {
      try {
        val image = readUpright(Uri.parse(uri))
        if (image == null) {
          promise.resolve(result("failed", reason = "unreadable", message = "The image could not be read."))
          return@execute
        }
        val (bitmap, fullWidth, fullHeight) = image
        val scale = fullWidth.toDouble() / bitmap.width
        val codes = decode(bitmap, formats).map { code ->
          AstryxBarcodeSeamDecodedImageCode(type = code.type, value = code.value, x = code.left * scale, y = code.top * scale, width = code.width * scale, height = code.height * scale)
        }
        bitmap.recycle()
        promise.resolve(if (codes.isEmpty()) result("none", width = fullWidth, height = fullHeight) else result("found", codes, fullWidth, fullHeight))
      } catch (error: Throwable) {
        promise.resolve(result("failed", reason = "error", message = LogRedaction.result(error.message ?: error.javaClass.simpleName)))
      }
    }
  }

  /** The image as decoded (long side at most MAX_SIDE) and upright, with its full upright size; null when unreadable. */
  private fun readUpright(uri: Uri): Triple<Bitmap, Int, Int>? {
    val resolver = context.contentResolver
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    // A bounds-only decode returns null by design: the sizes it fills in are the answer (none: not an image).
    val stream = resolver.openInputStream(uri) ?: return null
    stream.use { BitmapFactory.decodeStream(it, null, bounds) }
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null
    var sample = 1
    // At most MAX_SIDE on the long side (the doubling stops at the first sample that gets there; 8000 px → 2000).
    while (maxOf(bounds.outWidth, bounds.outHeight) / sample > MAX_SIDE) sample *= 2
    val options = BitmapFactory.Options().apply { inSampleSize = sample }
    val decoded = resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, options) } ?: return null
    val orientation = runCatching { resolver.openInputStream(uri)?.use { ExifInterface(it).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL) } }.getOrNull() ?: ExifInterface.ORIENTATION_NORMAL
    val matrix = Matrix()
    when (orientation) {
      ExifInterface.ORIENTATION_ROTATE_90 -> matrix.postRotate(90f)
      ExifInterface.ORIENTATION_ROTATE_180 -> matrix.postRotate(180f)
      ExifInterface.ORIENTATION_ROTATE_270 -> matrix.postRotate(270f)
      ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> matrix.postScale(-1f, 1f)
      ExifInterface.ORIENTATION_FLIP_VERTICAL -> matrix.postScale(1f, -1f)
      ExifInterface.ORIENTATION_TRANSPOSE -> matrix.apply { postRotate(90f); postScale(-1f, 1f) }
      ExifInterface.ORIENTATION_TRANSVERSE -> matrix.apply { postRotate(270f); postScale(-1f, 1f) }
    }
    val upright = if (matrix.isIdentity) decoded else Bitmap.createBitmap(decoded, 0, 0, decoded.width, decoded.height, matrix, true).also { if (it !== decoded) decoded.recycle() }
    val turned = orientation in setOf(ExifInterface.ORIENTATION_ROTATE_90, ExifInterface.ORIENTATION_ROTATE_270, ExifInterface.ORIENTATION_TRANSPOSE, ExifInterface.ORIENTATION_TRANSVERSE)
    return Triple(upright, if (turned) bounds.outHeight else bounds.outWidth, if (turned) bounds.outWidth else bounds.outHeight)
  }

  private data class Found(val type: String, val value: String, val left: Float, val top: Float, val width: Float, val height: Float)

  private fun decode(bitmap: Bitmap, formats: List<BarcodeFormat>): List<Found> {
    val pixels = IntArray(bitmap.width * bitmap.height)
    bitmap.getPixels(pixels, 0, bitmap.width, 0, 0, bitmap.width, bitmap.height)
    val source: LuminanceSource = RGBLuminanceSource(bitmap.width, bitmap.height, pixels)
    val hints = mapOf(DecodeHintType.POSSIBLE_FORMATS to formats, DecodeHintType.TRY_HARDER to true)
    val results = mutableListOf<Result>()
    for (binary in listOf(BinaryBitmap(HybridBinarizer(source)), BinaryBitmap(GlobalHistogramBinarizer(source)))) {
      if (BarcodeFormat.QR_CODE in formats) results += runCatching { QRCodeMultiReader().decodeMultiple(binary, hints).toList() }.getOrDefault(emptyList())
      val others = formats.filter { it != BarcodeFormat.QR_CODE }
      if (others.isNotEmpty()) {
        val reader = MultiFormatReader().apply { setHints(mapOf(DecodeHintType.POSSIBLE_FORMATS to others, DecodeHintType.TRY_HARDER to true)) }
        results += runCatching { GenericMultipleBarcodeReader(reader).decodeMultiple(binary).toList() }.getOrDefault(emptyList())
      }
      if (results.isNotEmpty()) break
    }
    val found = mutableListOf<Found>()
    for (result in results) {
      val type = AstryxCodeFormats.NAMES[result.barcodeFormat] ?: continue
      val value = result.text ?: continue
      val points = result.resultPoints?.filterNotNull().orEmpty()
      if (value.isEmpty() || points.isEmpty()) continue
      var left = points.minOf { it.x }
      var top = points.minOf { it.y }
      var right = points.maxOf { it.x }
      var bottom = points.maxOf { it.y }
      if (result.barcodeFormat == BarcodeFormat.QR_CODE) {
        // Finder-pattern centres: grow the box to the code's edge (as the camera path does).
        val growX = (right - left) * (AstryxCodeFormats.QR_FINDER_GROWTH - 1f) / 2f
        val growY = (bottom - top) * (AstryxCodeFormats.QR_FINDER_GROWTH - 1f) / 2f
        left = (left - growX).coerceAtLeast(0f)
        top = (top - growY).coerceAtLeast(0f)
        right = (right + growX).coerceAtMost(bitmap.width.toFloat())
        bottom = (bottom + growY).coerceAtMost(bitmap.height.toFloat())
      }
      val code = Found(type, value, left, top, right - left, bottom - top)
      if (found.none { it.type == code.type && it.value == code.value && kotlin.math.abs(it.left - code.left) < 8 && kotlin.math.abs(it.top - code.top) < 8 }) found += code
    }
    return found.sortedWith(compareBy<Found> { (it.top / maxOf(1f, it.height)).toInt() }.thenBy { it.left })
  }

  /** The runtime went away: the decoding thread ends after the work already queued. */
  fun invalidate() {
    worker.shutdown()
  }

  internal companion object {
    const val MODULE_VERSION = 1

    /** The long side the image is decoded at, at most (a QR code in a photo stays readable; memory stays bounded). */
    const val MAX_SIDE = 2048
  }
}
