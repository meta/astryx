// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.images

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxImageLayoutTest {
  private fun frame(fit: ImageFit, x: Float = 0.5f, y: Float = 0.5f) = AstryxImageLayout.frame(200f, 100f, 100f, 100f, fit, x, y)

  @Test
  fun fitsFollowCssObjectFit() {
    assertArrayEquals(floatArrayOf(-50f, 0f, 150f, 100f), frame(ImageFit.COVER), 0.01f)
    assertArrayEquals(floatArrayOf(0f, 25f, 100f, 75f), frame(ImageFit.CONTAIN), 0.01f)
    assertArrayEquals(floatArrayOf(0f, 0f, 100f, 100f), frame(ImageFit.FILL), 0.01f)
    assertArrayEquals(floatArrayOf(-50f, -0f, 150f, 100f), frame(ImageFit.NONE), 0.01f)
    assertArrayEquals(floatArrayOf(0f, 25f, 100f, 75f), frame(ImageFit.SCALE_DOWN), 0.01f)
    // Smaller than the view: scale-down keeps the natural size, contain grows it.
    assertArrayEquals(floatArrayOf(40f, 45f, 60f, 55f), AstryxImageLayout.frame(20f, 10f, 100f, 100f, ImageFit.SCALE_DOWN, 0.5f, 0.5f), 0.01f)
  }

  @Test
  fun positionPlacesTheOverflow() {
    assertArrayEquals(floatArrayOf(0f, 0f, 200f, 100f), frame(ImageFit.COVER, x = 0f), 0.01f)
    assertArrayEquals(floatArrayOf(-100f, 0f, 100f, 100f), frame(ImageFit.COVER, x = 1f), 0.01f)
    assertArrayEquals(floatArrayOf(0f, 0f, 100f, 50f), frame(ImageFit.CONTAIN, y = 0f), 0.01f)
    assertArrayEquals(floatArrayOf(0f, 50f, 100f, 100f), frame(ImageFit.CONTAIN, y = 2f), 0.01f)
  }

  @Test
  fun decodeSizeNeverUpscales() {
    assertEquals(Pair(200, 100), AstryxImageLayout.decodeSize(2000, 1000, 100, 100, ImageFit.COVER))
    assertEquals(Pair(100, 50), AstryxImageLayout.decodeSize(2000, 1000, 100, 100, ImageFit.CONTAIN))
    assertNull(AstryxImageLayout.decodeSize(50, 50, 100, 100, ImageFit.COVER))
    assertNull(AstryxImageLayout.decodeSize(2000, 1000, 100, 100, ImageFit.NONE))
  }

  @Test
  fun sniffsAnimatedFormats() {
    assertTrue(AstryxImageLayout.isAnimated("GIF89a".toByteArray()))
    val webp = "RIFF\u0000\u0000\u0000\u0000WEBPVP8X".toByteArray() + byteArrayOf(0, 0, 0, 0, 0x02, 0, 0, 0)
    assertTrue(AstryxImageLayout.isAnimated(webp))
    val stillWebp = "RIFF\u0000\u0000\u0000\u0000WEBPVP8X".toByteArray() + byteArrayOf(0, 0, 0, 0, 0x10, 0, 0, 0)
    assertFalse(AstryxImageLayout.isAnimated(stillWebp))
    val signature = byteArrayOf(0x89.toByte(), 'P'.code.toByte(), 'N'.code.toByte(), 'G'.code.toByte(), 13, 10, 26, 10)
    fun chunk(type: String, length: Int) = byteArrayOf(0, 0, 0, length.toByte()) + type.toByteArray() + ByteArray(length + 4)
    assertTrue(AstryxImageLayout.isAnimated(signature + chunk("IHDR", 13) + chunk("acTL", 8) + chunk("IDAT", 2)))
    assertFalse(AstryxImageLayout.isAnimated(signature + chunk("IHDR", 13) + chunk("IDAT", 2) + chunk("acTL", 8)))
    assertFalse(AstryxImageLayout.isAnimated(byteArrayOf(0xff.toByte(), 0xd8.toByte(), 0xff.toByte())))
  }

  @Test
  fun dataUrlBytesKeepBase64Plus() {
    // "+/8=" is the bytes FB FF; a form decoder would read the plus as a space.
    assertArrayEquals(byteArrayOf(0xfb.toByte(), 0xff.toByte()), AstryxImageLayout.dataUrlBytes("data:image/gif;base64,+/8="))
    assertArrayEquals("a+b c".toByteArray(), AstryxImageLayout.dataUrlBytes("data:text/plain,a+b%20c"))
    assertNull(AstryxImageLayout.dataUrlBytes("https://example.com/a.gif"))
  }

  @Test
  fun cacheTypeFromTheLastProducer() {
    assertEquals("memory", AstryxImageLayout.cacheType("BitmapMemoryCacheGetProducer"))
    assertEquals("memory", AstryxImageLayout.cacheType("EncodedMemoryCacheProducer"))
    assertEquals("disk", AstryxImageLayout.cacheType("DiskCacheProducer"))
    assertEquals("disk", AstryxImageLayout.cacheType("LocalFileFetchProducer"))
    assertEquals("network", AstryxImageLayout.cacheType("NetworkFetchProducer"))
    assertEquals("network", AstryxImageLayout.cacheType(null))
  }

  @Test
  fun trimLevelsThatRelease() {
    @Suppress("DEPRECATION")
    run {
      assertTrue(AstryxImageMemory.releases(android.content.ComponentCallbacks2.TRIM_MEMORY_RUNNING_CRITICAL))
      assertTrue(AstryxImageMemory.releases(android.content.ComponentCallbacks2.TRIM_MEMORY_BACKGROUND))
      assertFalse(AstryxImageMemory.releases(android.content.ComponentCallbacks2.TRIM_MEMORY_UI_HIDDEN))
    }
  }
}
