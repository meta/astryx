// Copyright (c) Meta Platforms, Inc. and affiliates.

// The image view's placeholder decoders (the iOS twin is ios/images/AstryxImageHash.mm): a blurhash (base 83, a few
// DCT components of the picture's colours) and a thumbhash (bytes, base64 in the prop: a DCT of luminance, two colour
// channels and alpha, with the picture's aspect ratio) decoded to a small picture the view shows, scaled smoothly,
// until the real one fades in. Pure (JVM-tested against platform/test-vectors/image-hash.json).
package org.astryx.platform.images

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sign

/** A decoded placeholder: `width` × `height` pixels, ARGB (Android's Bitmap order). */
internal class HashPicture(val width: Int, val height: Int, val argb: IntArray)

internal object AstryxImageHash {
  private const val BASE83 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#\$%*+,-.:;=?@[]^_{|}~"

  private fun decode83(text: String, from: Int, to: Int): Int? {
    var value = 0
    for (index in from until to) {
      val digit = BASE83.indexOf(text[index])
      if (digit < 0) return null
      value = value * 83 + digit
    }
    return value
  }

  private fun toLinear(value: Int): Double {
    val v = value / 255.0
    return if (v <= 0.04045) v / 12.92 else ((v + 0.055) / 1.055).pow(2.4)
  }

  private fun toSrgb(value: Double): Int {
    val v = value.coerceIn(0.0, 1.0)
    return if (v <= 0.0031308) (v * 12.92 * 255 + 0.5).toInt() else ((1.055 * v.pow(1 / 2.4) - 0.055) * 255 + 0.5).toInt()
  }

  private fun signPow(value: Double, exponent: Double): Double = sign(value) * abs(value).pow(exponent)

  /** A blurhash decoded at `width` × `height` (32 × 32 by default), or null for a malformed hash. */
  fun blurhash(hash: String, width: Int = 32, height: Int = 32): HashPicture? {
    if (hash.length < 6 || width <= 0 || height <= 0) return null
    val size = decode83(hash, 0, 1) ?: return null
    val ny = size / 9 + 1
    val nx = size % 9 + 1
    if (hash.length != 4 + 2 * nx * ny) return null
    val maxValue = ((decode83(hash, 1, 2) ?: return null) + 1) / 166.0
    val colours = Array(nx * ny) { DoubleArray(3) }
    for (index in 0 until nx * ny) {
      if (index == 0) {
        val dc = decode83(hash, 2, 6) ?: return null
        colours[0] = doubleArrayOf(toLinear(dc shr 16), toLinear((dc shr 8) and 255), toLinear(dc and 255))
      } else {
        val ac = decode83(hash, 4 + index * 2, 6 + index * 2) ?: return null
        val quantised = intArrayOf(ac / (19 * 19), (ac / 19) % 19, ac % 19)
        colours[index] = DoubleArray(3) { signPow((quantised[it] - 9) / 9.0, 2.0) * maxValue }
      }
    }
    val cosX = Array(nx) { i -> DoubleArray(width) { x -> cos(PI * x * i / width) } }
    val cosY = Array(ny) { j -> DoubleArray(height) { y -> cos(PI * y * j / height) } }
    val argb = IntArray(width * height)
    for (y in 0 until height) {
      for (x in 0 until width) {
        var r = 0.0
        var g = 0.0
        var b = 0.0
        for (j in 0 until ny) {
          for (i in 0 until nx) {
            val basis = cosX[i][x] * cosY[j][y]
            val colour = colours[i + j * nx]
            r += colour[0] * basis
            g += colour[1] * basis
            b += colour[2] * basis
          }
        }
        argb[y * width + x] = (0xff shl 24) or (toSrgb(r) shl 16) or (toSrgb(g) shl 8) or toSrgb(b)
      }
    }
    return HashPicture(width, height, argb)
  }

  /** A thumbhash's bytes decoded at their own size (at most 32 on the longer side), or null for malformed bytes. */
  fun thumbhash(hash: ByteArray): HashPicture? {
    if (hash.size < 5) return null
    fun byte(index: Int): Int = if (index < hash.size) hash[index].toInt() and 0xff else 0
    val header24 = byte(0) or (byte(1) shl 8) or (byte(2) shl 16)
    val header16 = byte(3) or (byte(4) shl 8)
    val lDc = (header24 and 63) / 63.0
    val pDc = ((header24 shr 6) and 63) / 31.5 - 1
    val qDc = ((header24 shr 12) and 63) / 31.5 - 1
    val lScale = ((header24 shr 18) and 31) / 31.0
    val hasAlpha = (header24 shr 23) != 0
    val pScale = ((header16 shr 3) and 63) / 63.0
    val qScale = ((header16 shr 9) and 63) / 63.0
    val isLandscape = (header16 shr 15) != 0
    val lx = max(3, if (isLandscape) (if (hasAlpha) 5 else 7) else header16 and 7)
    val ly = max(3, if (isLandscape) header16 and 7 else if (hasAlpha) 5 else 7)
    val aDc = if (hasAlpha) (byte(5) and 15) / 15.0 else 1.0
    val aScale = (byte(5) shr 4) / 15.0
    val acStart = if (hasAlpha) 6 else 5
    var acIndex = 0
    fun channel(nx: Int, ny: Int, scale: Double): DoubleArray {
      val ac = ArrayList<Double>()
      for (cy in 0 until ny) {
        var cx = if (cy == 0) 1 else 0
        while (cx * ny < nx * (ny - cy)) {
          ac += (((byte(acStart + (acIndex shr 1)) shr ((acIndex and 1) shl 2)) and 15) / 7.5 - 1) * scale
          acIndex += 1
          cx += 1
        }
      }
      return ac.toDoubleArray()
    }
    val lAc = channel(lx, ly, lScale)
    val pAc = channel(3, 3, pScale * 1.25)
    val qAc = channel(3, 3, qScale * 1.25)
    val aAc = if (hasAlpha) channel(5, 5, aScale) else DoubleArray(0)
    if (acStart + ((acIndex + 1) shr 1) > hash.size) return null
    val ratio = aspectRatio(hash)
    val width = (if (ratio > 1) 32.0 else 32 * ratio).roundToInt().coerceAtLeast(1)
    val height = (if (ratio > 1) 32 / ratio else 32.0).roundToInt().coerceAtLeast(1)
    val fx = DoubleArray(max(lx, if (hasAlpha) 5 else 3))
    val fy = DoubleArray(max(ly, if (hasAlpha) 5 else 3))
    val argb = IntArray(width * height)
    for (y in 0 until height) {
      for (x in 0 until width) {
        var l = lDc
        var p = pDc
        var q = qDc
        var a = aDc
        for (cx in fx.indices) fx[cx] = cos(PI / width * (x + 0.5) * cx)
        for (cy in fy.indices) fy[cy] = cos(PI / height * (y + 0.5) * cy)
        var j = 0
        for (cy in 0 until ly) {
          var cx = if (cy == 0) 1 else 0
          val fy2 = fy[cy] * 2
          while (cx * ly < lx * (ly - cy)) {
            l += lAc[j++] * fx[cx] * fy2
            cx += 1
          }
        }
        j = 0
        for (cy in 0 until 3) {
          var cx = if (cy == 0) 1 else 0
          val fy2 = fy[cy] * 2
          while (cx < 3 - cy) {
            val f = fx[cx] * fy2
            p += pAc[j] * f
            q += qAc[j] * f
            j += 1
            cx += 1
          }
        }
        if (hasAlpha) {
          j = 0
          for (cy in 0 until 5) {
            var cx = if (cy == 0) 1 else 0
            val fy2 = fy[cy] * 2
            while (cx < 5 - cy) {
              a += aAc[j++] * fx[cx] * fy2
              cx += 1
            }
          }
        }
        val b = l - 2.0 / 3.0 * p
        val r = (3 * l - b + q) / 2
        val g = r - q
        fun channel8(value: Double): Int = max(0.0, 255 * min(1.0, value)).toInt()
        argb[y * width + x] = (channel8(a) shl 24) or (channel8(r) shl 16) or (channel8(g) shl 8) or channel8(b)
      }
    }
    return HashPicture(width, height, argb)
  }

  /** A thumbhash's width divided by its height. */
  fun aspectRatio(hash: ByteArray): Double {
    if (hash.size < 5) return 1.0
    val header = hash[3].toInt() and 0xff
    val hasAlpha = (hash[2].toInt() and 0x80) != 0
    val isLandscape = (hash[4].toInt() and 0x80) != 0
    val lx = if (isLandscape) (if (hasAlpha) 5 else 7) else header and 7
    val ly = if (isLandscape) header and 7 else if (hasAlpha) 5 else 7
    return if (ly == 0) 1.0 else lx.toDouble() / ly
  }
}
