// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of AstryxAudio version 5's in-memory source (AudioLevels.kt ByteSlicesDataSource): random reads across
// slice borders return the file's bytes exactly, the size is the slices' sum, reads past the end answer -1, and close
// lets go of the bytes. The MediaExtractor decode over it, and that nothing is written to disk, are emulator evidence
// (src/androidTest/…/media/AudioLevelsBytesNoDiskTest.kt).
package org.astryx.platform.media

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Test

class ByteSlicesDataSourceTest {
  private val whole = ByteArray(10_000) { (it * 31 + 7).toByte() }
  private val slices = listOf(whole.copyOfRange(0, 3), whole.copyOfRange(3, 4096), whole.copyOfRange(4096, 4096), whole.copyOfRange(4096, 10_000))

  @Test
  fun readsAnyRangeAcrossSliceBorders() {
    val source = ByteSlicesDataSource(slices)
    assertEquals(10_000L, source.size)
    for ((position, size) in listOf(0L to 1, 0L to 3, 2L to 5, 3L to 4093, 4095L to 2, 4000L to 6000, 9_999L to 10, 0L to 10_000)) {
      val buffer = ByteArray(size + 4)
      val read = source.readAt(position, buffer, 2, size)
      val expected = minOf(size.toLong(), 10_000L - position).toInt()
      assertEquals("read at $position", expected, read)
      assertArrayEquals("bytes at $position", whole.copyOfRange(position.toInt(), position.toInt() + expected), buffer.copyOfRange(2, 2 + expected))
    }
  }

  @Test
  fun pastTheEndAnswersMinusOneAndCloseLetsGo() {
    val source = ByteSlicesDataSource(slices)
    assertEquals(-1, source.readAt(10_000L, ByteArray(4), 0, 4))
    assertEquals(-1, source.readAt(-1L, ByteArray(4), 0, 4))
    assertEquals(0, source.readAt(5L, ByteArray(4), 0, 0))
    source.close()
    assertEquals(-1, source.readAt(0L, ByteArray(4), 0, 4))
  }
}
