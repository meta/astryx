// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of the audio recorder's pure rules (RecorderRules.kt): the start request's checks (the same the
// JavaScript wrapper makes before anything crosses), the meter scale both platforms report, the recorded time with pauses
// left out, and the file name a recording id gets.
package org.astryx.platform.microphone

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class RecorderRulesTest {
  @Test
  fun aGoodRequestParsesAndEveryBadOptionIsRefusedWithItsMessage() {
    val (options, error) = RecorderOptions.parse("rec-1", "aac", 44100.0, 1.0, 64000.0, 50.0)
    assertNull(error)
    assertEquals(RecorderOptions("rec-1", 44100, 1, 64000, 50), options)
    assertEquals(0L, RecorderOptions.parse("rec-1", "aac", 48000.0, 2.0, 128000.0, 0.0).first?.levelIntervalMs)
    val bad =
        listOf(
            RecorderOptions.parse("", "aac", 44100.0, 1.0, 64000.0, 50.0),
            RecorderOptions.parse("r", "flac", 44100.0, 1.0, 64000.0, 50.0),
            RecorderOptions.parse("r", "aac", 100.0, 1.0, 64000.0, 50.0),
            RecorderOptions.parse("r", "aac", 44100.5, 1.0, 64000.0, 50.0),
            RecorderOptions.parse("r", "aac", 44100.0, 3.0, 64000.0, 50.0),
            RecorderOptions.parse("r", "aac", 44100.0, 1.0, 10.0, 50.0),
            RecorderOptions.parse("r", "aac", 44100.0, 1.0, 64000.0, 5.0),
            RecorderOptions.parse("r", "aac", 44100.0, 1.0, 64000.0, Double.NaN),
        )
    for ((parsed, message) in bad) {
      assertNull(parsed)
      assertNotNull(message)
    }
  }

  @Test
  fun wavTakesAnyBitRateAndNamesItsFileAndType() {
    val (options, error) = RecorderOptions.parse("rec-2", "wav", 16000.0, 1.0, 0.0, 50.0)
    assertNull(error)
    assertEquals(RecorderOptions("rec-2", 16000, 1, 0, 50, "wav"), options)
    assertEquals("recording-rec-2.wav", RecordingNames.fileName("rec-2", "wav"))
    assertEquals("audio/wav", RecordingNames.contentType("wav"))
    assertEquals("audio/mp4", RecordingNames.contentType("aac"))
  }

  @Test
  fun theWaveHeaderDescribes16BitPcm() {
    val header = java.nio.ByteBuffer.wrap(WavHeader.bytes(44100, 2, 1000)).order(java.nio.ByteOrder.LITTLE_ENDIAN)
    assertEquals("RIFF", String(header.array(), 0, 4, Charsets.US_ASCII))
    assertEquals(1036, header.getInt(4))
    assertEquals("WAVEfmt ", String(header.array(), 8, 8, Charsets.US_ASCII))
    assertEquals(16, header.getInt(16))
    assertEquals(1, header.getShort(20).toInt())
    assertEquals(2, header.getShort(22).toInt())
    assertEquals(44100, header.getInt(24))
    assertEquals(176400, header.getInt(28))
    assertEquals(4, header.getShort(32).toInt())
    assertEquals(16, header.getShort(34).toInt())
    assertEquals("data", String(header.array(), 36, 4, Charsets.US_ASCII))
    assertEquals(1000, header.getInt(40))
    assertEquals(44, WavHeader.bytes(8000, 1, 0).size)
  }

  @Test
  fun theMeterMapsMinusFiftyToZeroAndFullScaleToOne() {
    assertEquals(0.0, RecorderLevels.unit(-80.0), 0.0)
    assertEquals(0.0, RecorderLevels.unit(-50.0), 0.0)
    assertEquals(0.5, RecorderLevels.unit(-25.0), 1e-9)
    assertEquals(1.0, RecorderLevels.unit(0.0), 0.0)
    assertEquals(1.0, RecorderLevels.unit(3.0), 0.0)
    assertEquals(-160.0, RecorderLevels.fromAmplitude(0), 0.0)
    assertEquals(0.0, RecorderLevels.fromAmplitude(32767), 1e-9)
    assertEquals(-6.02, RecorderLevels.fromAmplitude(16384), 0.01)
    // An amplitude past full scale is held at it.
    assertEquals(0.0, RecorderLevels.fromAmplitude(40000), 1e-9)
  }

  @Test
  fun theClockLeavesPausesOut() {
    val clock = RecordingClock(1000)
    assertEquals(500L, clock.elapsed(1500))
    clock.pause(1500)
    assertTrue(clock.isPaused)
    assertEquals(500L, clock.elapsed(9000))
    clock.pause(9500) // a second pause changes nothing
    clock.resume(10000)
    assertEquals(1500L, clock.elapsed(11000))
    clock.resume(10500) // resuming a running clock changes nothing
    assertEquals(1500L, clock.elapsed(11000))
  }

  @Test
  fun aRecordingIdBecomesASafeFileName() {
    assertEquals("recording-rec-abc_1.m4a", RecordingNames.fileName("rec-abc_1"))
    assertEquals("recording-_____x.m4a", RecordingNames.fileName("../é/x"))
  }
}
