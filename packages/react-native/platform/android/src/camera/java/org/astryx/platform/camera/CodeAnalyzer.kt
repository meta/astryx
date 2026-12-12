// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Code detection for AstryxCameraView: a CameraX ImageAnalysis analyzer that decodes the
// luma plane with ZXing (com.google.zxing:core, Apache-2.0, pure Java: no Google Play services and no native library).
//
// Per frame (KEEP_ONLY_LATEST, one background thread): copy the Y plane, crop it to the scan region (already mapped
// into this buffer's pixels by AstryxCameraView), decode with the requested formats (HybridBinarizer); when a 1D
// format is requested and nothing was found, decode the crop again turned a quarter turn (a barcode held level in a
// portrait preview runs top to bottom in the sensor's landscape buffer). The result's points come back in buffer
// pixels; AstryxCameraView turns them upright (`toUpright`: the frame's crop rect, then its rotation, the space
// CameraX's ImageProxyTransformFactory works in with rotation and crop on) and maps them to the view with
// CoordinateTransform; the scan region goes the other way (`fromUpright`).
//
// Corners are approximations ZXing's results allow: a QR code reports its three finder-pattern centres, so the fourth
// corner completes the parallelogram and the quad grows by QR_FINDER_GROWTH to reach the code's edge; a 1D barcode
// reports two end points on its scan line, widened across it by BARCODE_HALF_HEIGHT of its length; other formats use
// the box around their points. One code per frame (ZXing's MultiFormatReader).
package org.astryx.platform.camera

import android.graphics.PointF
import android.graphics.Rect
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import com.google.zxing.BarcodeFormat
import com.google.zxing.BinaryBitmap
import com.google.zxing.DecodeHintType
import com.google.zxing.MultiFormatReader
import com.google.zxing.NotFoundException
import com.google.zxing.PlanarYUVLuminanceSource
import com.google.zxing.ReaderException
import com.google.zxing.Result
import com.google.zxing.common.HybridBinarizer
import kotlin.math.hypot

/** One decoded code, its corners in the analysis buffer's pixels (unrotated). */
internal data class DecodedCode(val value: String, val type: String, val corners: List<PointF>)

internal class CodeAnalyzer(private val onDecoded: (image: ImageProxy, code: DecodedCode?) -> Unit) : ImageAnalysis.Analyzer {
  @Volatile var types: List<String> = emptyList()
    set(value) {
      field = value
      formatsDirty = true
    }

  /** The scan region in this buffer's pixels (unrotated), or null for the whole frame. Written on the main thread. */
  @Volatile var bufferRegion: Rect? = null

  private val reader = MultiFormatReader()
  @Volatile private var formatsDirty = true
  private var formats: List<BarcodeFormat> = emptyList()
  private var luma = ByteArray(0)

  override fun analyze(image: ImageProxy) {
    try {
      if (formatsDirty) {
        formatsDirty = false
        formats = types.mapNotNull { FORMATS[it] }
        reader.setHints(mapOf(DecodeHintType.POSSIBLE_FORMATS to formats))
      }
      if (formats.isEmpty()) {
        onDecoded(image, null)
        return
      }
      val width = image.width
      val height = image.height
      copyLuma(image, width, height)
      val crop = cropFor(bufferRegion, width, height)
      val code = decode(width, height, crop)
      onDecoded(image, code)
    } catch (_: Throwable) {
      onDecoded(image, null)
    } finally {
      image.close()
    }
  }

  private fun copyLuma(image: ImageProxy, width: Int, height: Int) {
    val plane = image.planes[0]
    val buffer = plane.buffer
    val rowStride = plane.rowStride
    val pixelStride = plane.pixelStride
    if (luma.size != width * height) luma = ByteArray(width * height)
    buffer.rewind()
    if (pixelStride == 1 && rowStride == width) {
      buffer.get(luma, 0, width * height)
      return
    }
    val row = ByteArray(rowStride)
    for (y in 0 until height) {
      buffer.position(y * rowStride)
      val length = minOf(rowStride, buffer.remaining())
      buffer.get(row, 0, length)
      for (x in 0 until width) luma[y * width + x] = row[x * pixelStride]
    }
  }

  private fun decode(width: Int, height: Int, crop: Rect): DecodedCode? {
    val source = PlanarYUVLuminanceSource(luma, width, height, crop.left, crop.top, crop.width(), crop.height(), false)
    decodeSource(source)?.let { result -> return toCode(result, crop, rotated = false) }
    if (formats.none { it in ONE_D }) return null
    val turned = rotateClockwise(crop, width)
    val rotatedSource = PlanarYUVLuminanceSource(turned, crop.height(), crop.width(), 0, 0, crop.height(), crop.width(), false)
    return decodeSource(rotatedSource)?.let { result -> toCode(result, crop, rotated = true) }
  }

  private fun decodeSource(source: PlanarYUVLuminanceSource): Result? =
      try {
        reader.decodeWithState(BinaryBitmap(HybridBinarizer(source)))
      } catch (_: NotFoundException) {
        null
      } catch (_: ReaderException) {
        null
      } finally {
        reader.reset()
      }

  /** The crop turned a quarter turn clockwise: output width = crop height. */
  private fun rotateClockwise(crop: Rect, width: Int): ByteArray {
    val w = crop.width()
    val h = crop.height()
    val out = ByteArray(w * h)
    for (oy in 0 until h) {
      val rowStart = (crop.top + oy) * width + crop.left
      val rx = h - 1 - oy
      for (ox in 0 until w) out[ox * h + rx] = luma[rowStart + ox]
    }
    return out
  }

  private fun toCode(result: Result, crop: Rect, rotated: Boolean): DecodedCode? {
    val type = NAMES[result.barcodeFormat] ?: return null
    val value = result.text ?: return null
    if (value.isEmpty()) return null
    // ZXing's points are in the decoded image (the crop, maybe turned): back to the crop, then to the buffer.
    val points =
        result.resultPoints.orEmpty().filterNotNull().map { point ->
          val x = if (rotated) point.y else point.x
          val y = if (rotated) crop.height() - 1 - point.x else point.y
          PointF(crop.left + x, crop.top + y)
        }
    if (points.isEmpty()) return null
    return DecodedCode(value, type, cornersFor(result.barcodeFormat, points))
  }

  companion object {
    /** How far a QR quad through its finder-pattern centres grows to reach the code's outer edge (AstryxCodeFormats). */
    const val QR_FINDER_GROWTH = AstryxCodeFormats.QR_FINDER_GROWTH
    /** A 1D barcode's box: half its height as a fraction of its scan line's length (an estimate). */
    const val BARCODE_HALF_HEIGHT = 0.18f

    val FORMATS: Map<String, BarcodeFormat> get() = AstryxCodeFormats.FORMATS
    val NAMES: Map<BarcodeFormat, String> get() = AstryxCodeFormats.NAMES
    private val ONE_D =
        setOf(
            BarcodeFormat.EAN_13,
            BarcodeFormat.EAN_8,
            BarcodeFormat.UPC_E,
            BarcodeFormat.CODE_128,
            BarcodeFormat.CODE_39,
            BarcodeFormat.CODE_93,
            BarcodeFormat.ITF,
            BarcodeFormat.CODABAR,
        )

    /** The crop for a region (clamped to the buffer; the whole buffer for none or an empty one). */
    fun cropFor(region: Rect?, width: Int, height: Int): Rect {
      val whole = Rect(0, 0, width, height)
      if (region == null) return whole
      val crop = Rect(region)
      if (!crop.intersect(whole) || crop.width() < 16 || crop.height() < 16) return whole
      return crop
    }

    /** Four corners for a format's result points (see the file comment). */
    fun cornersFor(format: BarcodeFormat, points: List<PointF>): List<PointF> {
      if (format == BarcodeFormat.QR_CODE && points.size >= 3) {
        // ZXing orders QR finder centres bottom-left, top-left, top-right.
        val (bottomLeft, topLeft, topRight) = points
        val bottomRight = PointF(bottomLeft.x + topRight.x - topLeft.x, bottomLeft.y + topRight.y - topLeft.y)
        return grow(listOf(topLeft, topRight, bottomRight, bottomLeft), QR_FINDER_GROWTH)
      }
      if (format in ONE_D && points.size >= 2) {
        val start = points.first()
        val end = points.last()
        if (hypot(end.x - start.x, end.y - start.y) > 0f) {
          // The scan line turned a quarter turn, scaled to the half height.
          val nx = -(end.y - start.y) * BARCODE_HALF_HEIGHT
          val ny = (end.x - start.x) * BARCODE_HALF_HEIGHT
          return listOf(PointF(start.x - nx, start.y - ny), PointF(end.x - nx, end.y - ny), PointF(end.x + nx, end.y + ny), PointF(start.x + nx, start.y + ny))
        }
      }
      val left = points.minOf { it.x }
      val right = points.maxOf { it.x }
      val top = points.minOf { it.y }
      val bottom = points.maxOf { it.y }
      return listOf(PointF(left, top), PointF(right, top), PointF(right, bottom), PointF(left, bottom))
    }

    /**
     * A buffer pixel in the upright, cropped image: subtract the crop's origin, then rotate clockwise by `rotation`
     * degrees (0, 90, 180, 270) within the crop.
     */
    fun toUpright(point: PointF, crop: Rect, rotation: Int): PointF {
      val x = point.x - crop.left
      val y = point.y - crop.top
      val w = crop.width().toFloat()
      val h = crop.height().toFloat()
      return when (((rotation % 360) + 360) % 360) {
        90 -> PointF(h - y, x)
        180 -> PointF(w - x, h - y)
        270 -> PointF(y, w - x)
        else -> PointF(x, y)
      }
    }

    /** The inverse of `toUpright`: a point of the upright, cropped image in buffer pixels. */
    fun fromUpright(point: PointF, crop: Rect, rotation: Int): PointF {
      val w = crop.width().toFloat()
      val h = crop.height().toFloat()
      val (x, y) =
          when (((rotation % 360) + 360) % 360) {
            90 -> point.y to h - point.x
            180 -> w - point.x to h - point.y
            270 -> w - point.y to point.x
            else -> point.x to point.y
          }
      return PointF(crop.left + x, crop.top + y)
    }

    private fun grow(quad: List<PointF>, factor: Float): List<PointF> {
      val cx = quad.sumOf { it.x.toDouble() }.toFloat() / quad.size
      val cy = quad.sumOf { it.y.toDouble() }.toFloat() / quad.size
      return quad.map { PointF(cx + (it.x - cx) * factor, cy + (it.y - cy) * factor) }
    }
  }
}
