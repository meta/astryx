// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.images

import java.util.Base64
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxImageHashTest {
  @Test
  fun decodesTheSharedVectors() {
    // test-vectors/image-hash.json: read by iOS's AstryxImageHashTests too, so both platforms draw the same placeholder.
    val text = javaClass.getResourceAsStream("/image-hash.json")!!.bufferedReader().readText()
    val rows =
        Regex("\\{\"kind\": \"(\\w+)\", \"hash\": \"([^\"]+)\", \"width\": (\\d+), \"height\": (\\d+), \"x\": (\\d+), \"y\": (\\d+), \"rgba\": \\[(\\d+), (\\d+), (\\d+), (\\d+)\\]\\}")
            .findAll(text)
            .toList()
    assertTrue("vectors read", rows.size >= 30)
    for (row in rows) {
      val values = row.groupValues
      val width = values[3].toInt()
      val height = values[4].toInt()
      val picture =
          if (values[1] == "blurhash") AstryxImageHash.blurhash(values[2], width, height) else AstryxImageHash.thumbhash(Base64.getDecoder().decode(values[2]))
      requireNotNull(picture) { "decodes ${values[2]}" }
      assertEquals(width, picture.width)
      assertEquals(height, picture.height)
      val argb = picture.argb[values[6].toInt() * width + values[5].toInt()]
      val got = intArrayOf((argb shr 16) and 255, (argb shr 8) and 255, argb and 255, (argb ushr 24) and 255)
      for (channel in 0 until 4) {
        val want = values[7 + channel].toInt()
        assertTrue("${values[2]} (${values[5]},${values[6]}) channel $channel: $got[$channel] vs $want", kotlin.math.abs(got[channel] - want) <= 1)
      }
    }
  }

  @Test
  fun refusesMalformedHashes() {
    assertNull(AstryxImageHash.blurhash("short"))
    assertNull(AstryxImageHash.blurhash("LEHV6nWB2yk8pyo0adR*.7kCMdn"))
    assertNull(AstryxImageHash.blurhash("LEHV6nWB2yk8pyo0adR*.7kCMd\"j"))
    assertNull(AstryxImageHash.thumbhash(byteArrayOf(1, 2, 3)))
    assertNull(AstryxImageHash.thumbhash(Base64.getDecoder().decode("1QcSHQRnh493V4dI")))
  }
}
