// Copyright (c) Meta Platforms, Inc. and affiliates.

// The pure parts of AstryxImageView (JVM-tested in AstryxImageLayoutTest): where a picture sits for a fit and a
// position (CSS object-fit / object-position; the iOS twin is AstryxImageFrame in ios/images/AstryxImagePipeline.mm),
// the decode size a view needs, and whether encoded bytes are an animated picture.
package org.astryx.platform.images

import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.min

internal enum class ImageFit { COVER, CONTAIN, FILL, NONE, SCALE_DOWN }

internal object AstryxImageLayout {
  /** The picture's frame `[left, top, right, bottom]` in a `width` × `height` view; positions 0–1 per axis. */
  fun frame(naturalWidth: Float, naturalHeight: Float, width: Float, height: Float, fit: ImageFit, positionX: Float, positionY: Float): FloatArray {
    if (fit == ImageFit.FILL || naturalWidth <= 0f || naturalHeight <= 0f) return floatArrayOf(0f, 0f, width, height)
    val sx = width / naturalWidth
    val sy = height / naturalHeight
    val scale =
        when (fit) {
          ImageFit.CONTAIN -> min(sx, sy)
          ImageFit.NONE -> 1f
          ImageFit.SCALE_DOWN -> min(1f, min(sx, sy))
          else -> max(sx, sy)
        }
    val w = naturalWidth * scale
    val h = naturalHeight * scale
    val left = (width - w) * positionX.coerceIn(0f, 1f)
    val top = (height - h) * positionY.coerceIn(0f, 1f)
    return floatArrayOf(left, top, left + w, top + h)
  }

  /** The decoded size a `width` × `height` px view needs under `fit`, keeping the aspect ratio; null: the picture's own size. */
  fun decodeSize(naturalWidth: Int, naturalHeight: Int, width: Int, height: Int, fit: ImageFit): Pair<Int, Int>? {
    if (naturalWidth <= 0 || naturalHeight <= 0 || width <= 0 || height <= 0 || fit == ImageFit.NONE) return null
    val sx = width.toFloat() / naturalWidth
    val sy = height.toFloat() / naturalHeight
    val scale = if (fit == ImageFit.CONTAIN || fit == ImageFit.SCALE_DOWN) min(sx, sy) else max(sx, sy)
    if (scale >= 1f) return null
    return Pair(max(1, ceil(naturalWidth * scale).toInt()), max(1, ceil(naturalHeight * scale).toInt()))
  }

  /** Whether `bytes` start an animated picture: a GIF, an animated WebP (VP8X animation flag) or an APNG (acTL before IDAT). */
  fun isAnimated(bytes: ByteArray): Boolean {
    fun ascii(at: Int, text: String) = at + text.length <= bytes.size && text.indices.all { bytes[at + it] == text[it].code.toByte() }
    if (ascii(0, "GIF8")) return true
    if (ascii(0, "RIFF") && ascii(8, "WEBPVP8X")) return bytes.size > 20 && (bytes[20].toInt() and 0x02) != 0
    if (bytes.size > 8 && bytes[0] == 0x89.toByte() && ascii(1, "PNG")) {
      var at = 8
      while (at + 8 <= bytes.size) {
        val length = ((bytes[at].toInt() and 0xff) shl 24) or ((bytes[at + 1].toInt() and 0xff) shl 16) or ((bytes[at + 2].toInt() and 0xff) shl 8) or (bytes[at + 3].toInt() and 0xff)
        if (ascii(at + 4, "acTL")) return true
        if (ascii(at + 4, "IDAT") || length < 0) return false
        at += 12 + length
      }
    }
    return false
  }

  /** The bytes of a `data:` URL (base64 or percent-encoded), or null. */
  fun dataUrlBytes(url: String): ByteArray? {
    val comma = url.indexOf(',')
    if (!url.startsWith("data:", ignoreCase = true) || comma < 0) return null
    val payload = url.substring(comma + 1)
    // Percent-decoding only: a `+` is a base64 digit (or itself), never a space as in a form body.
    val text = runCatching { java.net.URLDecoder.decode(payload.replace("+", "%2B"), "UTF-8") }.getOrNull() ?: return null
    return if (url.substring(0, comma).endsWith(";base64", ignoreCase = true)) runCatching { java.util.Base64.getMimeDecoder().decode(text) }.getOrNull()
    else text.toByteArray(Charsets.UTF_8)
  }

  /** The cache a request was answered from, by the last producer Fresco reached: `memory`, `disk` or `network`. */
  fun cacheType(producer: String?): String =
      when {
        producer == null -> "network"
        producer.contains("MemoryCache") -> "memory"
        producer.contains("DiskCache") || producer.startsWith("Local") || producer.contains("Data") -> "disk"
        else -> "network"
      }
}
