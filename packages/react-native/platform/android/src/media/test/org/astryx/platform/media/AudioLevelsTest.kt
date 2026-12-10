// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of AudioLevels' reduction (AstryxAudio version 4): a generated tone's PCM → the expected peaks, the mono
// mix, 16-bit and float buffers, the partial last window, and a long stream whose memory is the levels alone. The
// MediaExtractor/MediaCodec decode itself is emulator evidence (the same generated tones).
package org.astryx.platform.media

import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.PI
import kotlin.math.sin
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class AudioLevelsTest {
  private fun tone(frames: Int, rate: Int, amplitude: (Int) -> Float, hz: Double = 440.0): FloatArray =
      FloatArray(frames) { amplitude(it) * sin(2 * PI * hz * it / rate).toFloat() }

  @Test
  fun aToneGivesItsPeakPerWindowAndThePartialLastWindowOneMore() {
    val samples = tone(8192, 8000, { if (it < 4096) 0.5f else 0.25f })
    val levels = FloatList()
    val reducer = PeakReducer(1024)
    reducer.addFrames(samples, 1, levels)
    reducer.finish(levels)
    assertEquals(8, levels.size)
    for (i in 0 until 8) assertEquals(if (i < 4) 0.5f else 0.25f, levels[i], 0.01f)
    val partial = FloatList()
    PeakReducer(3000).apply {
      addFrames(samples, 1, partial)
      finish(partial)
    }
    assertEquals(3, partial.size)
  }

  @Test
  fun eachFrameReadsItsLoudestChannelSoOutOfPhaseStereoNeverCancels() {
    val mono = tone(4096, 8000, { 1f }, hz = 300.0)
    val cancelling = FloatArray(8192) { if (it % 2 == 0) 0.8f * mono[it / 2] else -0.8f * mono[it / 2] }
    val silent = FloatList()
    PeakReducer(1024).addFrames(cancelling, 2, silent)
    assertEquals(4, silent.size)
    for (i in 0 until silent.size) assertEquals(0.8f, silent[i], 0.01f)
    val mixed = FloatArray(8192) { if (it % 2 == 0) 0.8f * mono[it / 2] else 0.4f * mono[it / 2] }
    val levels = FloatList()
    PeakReducer(1024).addFrames(mixed, 2, levels)
    for (i in 0 until levels.size) assertEquals(0.8f, levels[i], 0.01f)
  }

  @Test
  fun sixteenBitAndFloatBuffersReadTheSame() {
    val samples = tone(2048, 8000, { 0.5f })
    val pcm16 = ByteBuffer.allocate(samples.size * 2).order(ByteOrder.LITTLE_ENDIAN)
    samples.forEach { pcm16.putShort((it * 32767).toInt().toShort()) }
    pcm16.flip()
    val floats = ByteBuffer.allocate(samples.size * 4).order(ByteOrder.nativeOrder())
    samples.forEach { floats.putFloat(it) }
    floats.flip()
    val a = FloatList()
    val b = FloatList()
    PeakReducer(1024).addPcm16(pcm16, 1, a)
    PeakReducer(1024).addFloat(floats, 1, b)
    assertEquals(2, a.size)
    assertEquals(2, b.size)
    for (i in 0 until 2) assertEquals(b[i], a[i], 0.001f)
  }

  @Test
  fun levelsAreClampedToOne() {
    val levels = FloatList()
    PeakReducer(2).apply {
      addFrames(floatArrayOf(3f, -0.2f), 1, levels)
      addFrames(floatArrayOf(Float.NaN, 0.1f), 1, levels)
    }
    assertEquals(1f, levels[0], 0f)
    assertEquals(0.1f, levels[1], 0.0001f)
  }

  @Test
  fun aSixtyMinuteStreamKeepsOnlyItsLevels() {
    // 60 minutes at 8 kHz fed as 4,096-frame buffers through one reused buffer: the only growth is the levels list.
    val rate = 8000
    val total = rate * 60 * 60
    val block = FloatArray(4096)
    val levels = FloatList()
    val reducer = PeakReducer(1024)
    val runtime = Runtime.getRuntime()
    System.gc()
    val before = runtime.totalMemory() - runtime.freeMemory()
    var fed = 0
    while (fed < total) {
      val n = minOf(block.size, total - fed)
      for (i in 0 until n) block[i] = 0.6f * sin(2 * PI * 220.0 * (fed + i) / rate).toFloat()
      reducer.addFrames(if (n == block.size) block else block.copyOf(n), 1, levels)
      fed += n
    }
    reducer.finish(levels)
    System.gc()
    val after = runtime.totalMemory() - runtime.freeMemory()
    assertEquals((total + 1023) / 1024, levels.size)
    assertTrue("heap grew ${(after - before) / 1_048_576} MB", after - before < 16L * 1_048_576)
  }
}
