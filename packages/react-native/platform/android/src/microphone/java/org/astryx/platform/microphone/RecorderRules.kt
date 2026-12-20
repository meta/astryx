// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The audio recorder's pure rules (the microphone capability; AstryxAudioRecorderWork.kt
// drives them): the start request's checks, the meter scale, the recorded time with pauses left out, and the file name.
// Plain Kotlin, no Android types, so the JVM tests (src/microphone/test) hold them.
package org.astryx.platform.microphone

import kotlin.math.log10

/** A start request, checked (rule R4: one object; the wrapper checks the same before anything crosses). */
internal data class RecorderOptions(val recordingId: String, val sampleRate: Int, val channels: Int, val bitRate: Int, val levelIntervalMs: Long, val format: String = "aac") {
  companion object {
    /** The options, or the `invalid-option` message. */
    fun parse(recordingId: String?, format: String?, sampleRate: Double, channels: Double, bitRate: Double, levelIntervalMs: Double): Pair<RecorderOptions?, String?> {
      if (recordingId.isNullOrEmpty()) return null to "A recordingId"
      if (format != "aac" && format != "wav") return null to "format: aac or wav"
      if (!(sampleRate >= 8000 && sampleRate == Math.floor(sampleRate) && sampleRate <= Int.MAX_VALUE)) return null to "sampleRate: a whole number of Hz from 8000"
      if (channels != 1.0 && channels != 2.0) return null to "channels: 1 or 2"
      // WAVE is uncompressed: its bit rate is the sample rate × channels × 16, so the option is not read.
      if (format == "aac" && !(bitRate >= 8000 && bitRate == Math.floor(bitRate) && bitRate <= Int.MAX_VALUE)) return null to "bitRate: a whole number from 8000"
      if (!(levelIntervalMs == 0.0 || levelIntervalMs >= 16) || levelIntervalMs.isNaN() || levelIntervalMs.isInfinite()) return null to "levelIntervalMs: 0, or 16 or more"
      return RecorderOptions(recordingId, sampleRate.toInt(), channels.toInt(), if (format == "aac") bitRate.toInt() else 0, Math.round(levelIntervalMs), format) to null
    }
  }
}

internal object RecorderLevels {
  /** MediaRecorder's largest amplitude (16-bit PCM). */
  const val FULL_SCALE = 32767.0

  /** dBFS of a linear amplitude 0–1 (0 → −160). */
  fun decibels(amplitude: Double): Double {
    if (!(amplitude > 0) || amplitude.isInfinite()) return -160.0
    return maxOf(-160.0, 20 * log10(amplitude))
  }

  /** −50…0 dBFS mapped to 0–1 (at or below −50 is 0): the meter scale both platforms report. */
  fun unit(db: Double): Double =
      when {
        db.isNaN() || db <= -50 -> 0.0
        db >= 0 -> 1.0
        else -> (db + 50) / 50
      }

  /** A MediaRecorder amplitude reading (the peak since the previous read) as dBFS. */
  fun fromAmplitude(amplitude: Int): Double = decibels(amplitude.coerceIn(0, FULL_SCALE.toInt()) / FULL_SCALE)
}

/** Recorded time: wall time while recording, pauses left out (`now` is a monotonic clock in ms). */
internal class RecordingClock(start: Long) {
  private var runningSince: Long? = start
  private var banked = 0L

  val isPaused: Boolean
    get() = runningSince == null

  fun pause(now: Long) {
    val since = runningSince ?: return
    banked += (now - since).coerceAtLeast(0)
    runningSince = null
  }

  fun resume(now: Long) {
    if (runningSince == null) runningSince = now
  }

  fun elapsed(now: Long): Long = banked + (runningSince?.let { (now - it).coerceAtLeast(0) } ?: 0L)
}

internal object RecordingNames {
  /** The file name for a recording id: `recording-<id>.m4a` (`.wav` for `wav`), anything but letters, digits, `-` and `_` as `_`. */
  fun fileName(recordingId: String, format: String = "aac"): String =
      "recording-" + recordingId.map { if (it.isLetterOrDigit() && it.code < 128 || it == '-' || it == '_') it else '_' }.joinToString("") + if (format == "wav") ".wav" else ".m4a"

  /** The file's MIME type: `audio/mp4` (aac) or `audio/wav`. */
  fun contentType(format: String): String = if (format == "wav") "audio/wav" else "audio/mp4"
}
