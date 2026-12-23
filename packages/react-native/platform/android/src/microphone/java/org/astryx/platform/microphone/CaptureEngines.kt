// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The audio recorder's capture engines (the microphone capability;
// AstryxAudioRecorderModule.kt drives them): MediaRecorder for AAC in .m4a, and WavRecorder for 16-bit linear PCM in a
// WAVE file — MediaRecorder has no PCM output, so `wav` reads the microphone with AudioRecord on its own thread and
// writes the samples after a RIFF header whose sizes are filled in when it stops. Both answer the same calls (pause,
// resume, the peak since the last read, the routed input, the system-silencing callback), so the module drives either
// the same way.
package org.astryx.platform.microphone

import android.annotation.SuppressLint
import android.media.AudioDeviceInfo
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.MediaRecorder
import android.os.Build
import java.io.File
import java.io.RandomAccessFile
import java.util.concurrent.Executor
import kotlin.math.abs

/** What the recorder module asks of a capture engine. Every call on the module's recorder thread. */
internal interface CaptureEngine {
  fun pause()

  fun resume()

  /** Stops and finishes the file (a no-op when it already stopped). Throws when nothing usable was written. */
  fun stop()

  fun release()

  /** The largest 16-bit amplitude since the previous read (0 when none). */
  val maxAmplitude: Int

  val routedDevice: AudioDeviceInfo?

  /** API 29+: the system silencing this capture (another app took the microphone). */
  fun registerAudioRecordingCallback(executor: Executor, callback: AudioManager.AudioRecordingCallback)

  fun unregisterAudioRecordingCallback(callback: AudioManager.AudioRecordingCallback)
}

/** MediaRecorder as a capture engine (AAC in MPEG-4), set up and started by the module. */
internal class MediaRecorderEngine(private val recorder: MediaRecorder) : CaptureEngine {
  override fun pause(): Unit = recorder.pause()

  override fun resume(): Unit = recorder.resume()

  override fun stop(): Unit = recorder.stop()

  override fun release(): Unit = recorder.release()

  override val maxAmplitude: Int
    get() = recorder.maxAmplitude

  override val routedDevice: AudioDeviceInfo?
    get() = recorder.routedDevice

  override fun registerAudioRecordingCallback(executor: Executor, callback: AudioManager.AudioRecordingCallback) {
    if (Build.VERSION.SDK_INT >= 29) recorder.registerAudioRecordingCallback(executor, callback)
  }

  override fun unregisterAudioRecordingCallback(callback: AudioManager.AudioRecordingCallback) {
    if (Build.VERSION.SDK_INT >= 29) recorder.unregisterAudioRecordingCallback(callback)
  }
}

/**
 * The microphone into a WAVE file: 16-bit little-endian PCM at `sampleRate` Hz, `channels` channels. `start` throws when
 * the input cannot open (the module answers `no-input`); a write the disk refuses calls `onError` once and stops taking
 * samples (the file is kept up to there, its header filled in by `stop`). Pause stops the input (nothing is captured,
 * the microphone indicator goes off) and resume starts it again.
 */
internal class WavRecorder(private val file: File, private val sampleRate: Int, private val channels: Int, private val onError: (String) -> Unit) : CaptureEngine {
  private var record: AudioRecord? = null
  private var output: RandomAccessFile? = null
  private var reader: Thread? = null
  @Volatile private var running = false
  @Volatile private var peak = 0
  @Volatile private var failed = false
  private var dataBytes = 0L
  private val lock = Object()

  @SuppressLint("MissingPermission") // The module starts a recording only once RECORD_AUDIO is granted.
  fun start() {
    val channelMask = if (channels == 2) AudioFormat.CHANNEL_IN_STEREO else AudioFormat.CHANNEL_IN_MONO
    val minimum = AudioRecord.getMinBufferSize(sampleRate, channelMask, AudioFormat.ENCODING_PCM_16BIT)
    if (minimum <= 0) throw IllegalStateException("The input does not record $sampleRate Hz, $channels channel(s)")
    val created = AudioRecord(MediaRecorder.AudioSource.MIC, sampleRate, channelMask, AudioFormat.ENCODING_PCM_16BIT, minimum * 2)
    if (created.state != AudioRecord.STATE_INITIALIZED) {
      created.release()
      throw IllegalStateException("The input could not open")
    }
    record = created
    output = RandomAccessFile(file, "rw").apply {
      setLength(0)
      write(WavHeader.bytes(sampleRate, channels, 0))
    }
    startReading()
  }

  private fun startReading() {
    val source = record ?: return
    source.startRecording()
    running = true
    val buffer = ShortArray(maxOf(1024, sampleRate / 10 * channels))
    reader =
        Thread({
              val bytes = ByteArray(buffer.size * 2)
              while (running) {
                val read = source.read(buffer, 0, buffer.size)
                if (read <= 0) continue
                var loudest = 0
                for (i in 0 until read) {
                  val sample = buffer[i].toInt()
                  val magnitude = if (sample == Short.MIN_VALUE.toInt()) Short.MAX_VALUE.toInt() else abs(sample)
                  if (magnitude > loudest) loudest = magnitude
                  bytes[i * 2] = (sample and 0xff).toByte()
                  bytes[i * 2 + 1] = ((sample shr 8) and 0xff).toByte()
                }
                if (loudest > peak) peak = loudest
                if (failed) continue
                try {
                  synchronized(lock) {
                    output?.write(bytes, 0, read * 2)
                    dataBytes += read * 2L
                  }
                } catch (error: java.io.IOException) {
                  failed = true
                  onError(error.message ?: "The file could not be written")
                }
              }
            }, "AstryxWavRecorder")
            .apply {
              isDaemon = true
              start()
            }
  }

  private fun stopReading() {
    if (!running) return
    running = false
    runCatching { record?.stop() }
    reader?.join(2000)
    reader = null
  }

  override fun pause(): Unit = stopReading()

  override fun resume() {
    if (!running) startReading()
  }

  override fun stop() {
    stopReading()
    synchronized(lock) {
      val out = output ?: return
      output = null
      try {
        out.seek(0)
        out.write(WavHeader.bytes(sampleRate, channels, dataBytes))
      } finally {
        out.close()
      }
    }
  }

  override fun release() {
    stopReading()
    synchronized(lock) {
      runCatching { output?.close() }
      output = null
    }
    record?.release()
    record = null
  }

  override val maxAmplitude: Int
    get() = peak.also { peak = 0 }

  override val routedDevice: AudioDeviceInfo?
    get() = record?.routedDevice

  override fun registerAudioRecordingCallback(executor: Executor, callback: AudioManager.AudioRecordingCallback) {
    if (Build.VERSION.SDK_INT >= 29) record?.registerAudioRecordingCallback(executor, callback)
  }

  override fun unregisterAudioRecordingCallback(callback: AudioManager.AudioRecordingCallback) {
    if (Build.VERSION.SDK_INT >= 29) record?.unregisterAudioRecordingCallback(callback)
  }
}

/** The 44-byte RIFF/WAVE header of 16-bit PCM (plain Kotlin: the JVM tests hold it). */
internal object WavHeader {
  fun bytes(sampleRate: Int, channels: Int, dataBytes: Long): ByteArray {
    val data = dataBytes.coerceIn(0L, 0xFFFF_FFFFL - 36)
    val byteRate = sampleRate * channels * 2
    val out = java.nio.ByteBuffer.allocate(44).order(java.nio.ByteOrder.LITTLE_ENDIAN)
    out.put("RIFF".toByteArray(Charsets.US_ASCII))
    out.putInt((36 + data).toInt())
    out.put("WAVE".toByteArray(Charsets.US_ASCII))
    out.put("fmt ".toByteArray(Charsets.US_ASCII))
    out.putInt(16)
    out.putShort(1) // PCM
    out.putShort(channels.toShort())
    out.putInt(sampleRate)
    out.putInt(byteRate)
    out.putShort((channels * 2).toShort())
    out.putShort(16)
    out.put("data".toByteArray(Charsets.US_ASCII))
    out.putInt(data.toInt())
    return out.array()
  }
}
