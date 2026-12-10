// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: AstryxAudio version 5's levels of in-memory bytes on the device's own MediaExtractor
// and MediaCodec. A WAV tone built in memory (never a file) is read from three slices: the levels are the tone's peaks,
// and the app's cache, code cache, files, no-backup and external cache directories and java.io.tmpdir hold exactly the
// same files (name, size, modification time) before and after the read — nothing touched disk. Runs on an emulator:
// `:astryxdesign_react-native:connectedDebugAndroidTest`.
package org.astryx.platform.media

import androidx.test.platform.app.InstrumentationRegistry
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.roundToInt
import kotlin.math.sin
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

internal class AudioLevelsBytesNoDiskTest {
  private val context = InstrumentationRegistry.getInstrumentation().targetContext

  /** A 16-bit mono WAV of `frames` frames at `rate`, 0.5 then 0.25 amplitude halves, built in memory. */
  private fun wav(frames: Int, rate: Int): ByteArray {
    val data = ByteBuffer.allocate(44 + frames * 2).order(ByteOrder.LITTLE_ENDIAN)
    data.put("RIFF".toByteArray()).putInt(36 + frames * 2).put("WAVE".toByteArray())
    data.put("fmt ".toByteArray()).putInt(16).putShort(1).putShort(1).putInt(rate).putInt(rate * 2).putShort(2).putShort(16)
    data.put("data".toByteArray()).putInt(frames * 2)
    for (i in 0 until frames) {
      val amplitude = if (i < frames / 2) 0.5 else 0.25
      data.putShort((amplitude * sin(2 * PI * 440.0 * i / rate) * 32767).roundToInt().toShort())
    }
    return data.array()
  }

  private fun tree(dir: File?): Set<String> =
      dir?.walkTopDown()?.filter { it.isFile }?.map { "${it.absolutePath}|${it.length()}|${it.lastModified()}" }?.toSet() ?: emptySet()

  private fun disk(): Set<String> =
      listOf(context.cacheDir, context.codeCacheDir, context.filesDir, context.noBackupFilesDir, context.externalCacheDir, File(System.getProperty("java.io.tmpdir") ?: "/data/local/tmp"))
          .distinct()
          .flatMap { tree(it) }
          .toSet()

  @Test
  fun bytesReadFromMemoryGiveTheTonePeaksAndWriteNothing() {
    val bytes = wav(8192, 8000)
    val slices = listOf(bytes.copyOfRange(0, 30), bytes.copyOfRange(30, 9000), bytes.copyOfRange(9000, bytes.size))
    val before = disk()
    val chunked = mutableListOf<Float>()
    val result = AudioLevelsReader(context, null, 1024, 2, slices).read { levels, _ -> chunked.addAll(levels.toList()) }
    val after = disk()
    assertEquals("reason ${result.message}", "", result.reason)
    val levels = chunked + result.levels.toList()
    assertEquals(8, levels.size)
    assertEquals(8000, result.sampleRate)
    levels.forEachIndexed { i, level -> assertTrue("level $i = $level", abs(level - if (i < 4) 0.5f else 0.25f) < 0.01f) }
    assertEquals("no temp file: the in-memory read changed the app's directories", before, after)
  }

  @Test
  fun emptyOrGarbageBytesAnswerAReason() {
    assertEquals("bad-source", AudioLevelsReader(context, null, 1024, 0, listOf(ByteArray(0))).read(null).reason)
    val garbage = AudioLevelsReader(context, null, 1024, 0, listOf("not audio at all".toByteArray())).read(null).reason
    assertTrue(garbage, garbage in setOf("bad-source", "no-audio", "decode"))
  }
}
